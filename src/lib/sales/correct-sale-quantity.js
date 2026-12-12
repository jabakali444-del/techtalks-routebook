import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_INT = 2_147_483_647;

export class SaleCorrectionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "SaleCorrectionError";
    this.code = code;
  }
}

function validateActor(actorId) {
  if (typeof actorId !== "string" || actorId.trim().length === 0 || actorId.length > 128) {
    throw new SaleCorrectionError("UNAUTHENTICATED", "A signed-in representative is required.");
  }
}

function validateInput(input, actorId) {
  validateActor(actorId);
  if (!input || !UUID_PATTERN.test(input.requestId ?? "") || !UUID_PATTERN.test(input.saleId ?? "")) {
    throw new SaleCorrectionError("INVALID_INPUT", "A valid request ID and sale are required.");
  }
  if (!Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 1) {
    throw new SaleCorrectionError("INVALID_INPUT", "A valid sale version is required.");
  }
  if (!Number.isSafeInteger(input.newQuantity) || input.newQuantity < 1 || input.newQuantity > MAX_INT) {
    throw new SaleCorrectionError("INVALID_INPUT", "Corrected quantity must be a positive whole number.");
  }
  if (typeof input.reason !== "string" || input.reason.trim().length === 0 || input.reason.trim().length > 500) {
    throw new SaleCorrectionError("INVALID_INPUT", "Enter a correction reason of 1 to 500 characters.");
  }
}

function makeFingerprint(input, actorId) {
  return createHash("sha256").update(JSON.stringify({
    actorId,
    saleId: input.saleId.toLowerCase(),
    expectedVersion: input.expectedVersion,
    newQuantity: input.newQuantity,
    reason: input.reason.trim(),
  })).digest("hex");
}

function ensureSameRequest(correction, fingerprint, actorId) {
  if (!correction || correction.actorId !== actorId || correction.fingerprint !== fingerprint) {
    throw new SaleCorrectionError("CONFLICT", "This request ID was already used for different correction data.");
  }
}

async function makeResult(tx, sale, correction, replayed) {
  const [stock, paymentTotal] = await Promise.all([
    tx.vanStock.findUnique({ where: { productId: sale.productId }, select: { quantity: true } }),
    tx.payment.aggregate({ where: { saleId: sale.id }, _sum: { amountCents: true } }),
  ]);
  const collectedCents = paymentTotal._sum.amountCents ?? 0;
  const saleTotalCents = sale.quantity * sale.unitPriceCents;
  return {
    correctionId: correction.id,
    saleId: sale.id,
    quantity: sale.quantity,
    version: sale.version,
    unitPriceCents: sale.unitPriceCents,
    saleTotalCents,
    collectedCents,
    balanceDueCents: saleTotalCents - collectedCents,
    stockRemaining: stock?.quantity ?? null,
    correction: {
      reason: correction.reason,
      oldQuantity: correction.oldQuantity,
      newQuantity: correction.newQuantity,
      oldTotalCents: correction.oldTotalCents,
      newTotalCents: correction.newTotalCents,
      createdAt: correction.createdAt.toISOString(),
    },
    replayed,
  };
}

/** Atomically updates the sale, its stock balance, and the append-only audit row. */
export async function correctSaleQuantity(input, actorId) {
  validateInput(input, actorId);
  const requestFingerprint = makeFingerprint(input, actorId);

  try {
    return await prisma.$transaction(async (tx) => {
      const priorAtStart = await tx.saleCorrection.findUnique({ where: { requestId: input.requestId } });
      const saleIdToLock = priorAtStart?.saleId ?? input.saleId;
      const lockedSale = await tx.$queryRaw`
        SELECT id FROM sales WHERE id = ${saleIdToLock}::uuid FOR UPDATE
      `;
      if (lockedSale.length === 0) {
        throw new SaleCorrectionError("NOT_FOUND", "The selected sale is unavailable.");
      }

      // Read again after the lock so parallel exact retries replay the committed result.
      const prior = await tx.saleCorrection.findUnique({ where: { requestId: input.requestId } });
      if (prior) {
        ensureSameRequest(prior, requestFingerprint, actorId);
        const latestSale = await tx.sale.findUnique({ where: { id: prior.saleId } });
        if (!latestSale) throw new SaleCorrectionError("NOT_FOUND", "The selected sale is unavailable.");
        return makeResult(tx, latestSale, prior, true);
      }

      const sale = await tx.sale.findUnique({ where: { id: input.saleId } });
      if (!sale) throw new SaleCorrectionError("NOT_FOUND", "The selected sale is unavailable.");
      if (sale.version !== input.expectedVersion) {
        throw new SaleCorrectionError("CONFLICT", "This sale changed. Refresh it before correcting it.");
      }
      if (sale.quantity === input.newQuantity) {
        throw new SaleCorrectionError("INVALID_INPUT", "The corrected quantity must differ from the current quantity.");
      }

      const oldTotalCents = sale.quantity * sale.unitPriceCents;
      const newTotalCents = input.newQuantity * sale.unitPriceCents;
      if (!Number.isSafeInteger(newTotalCents) || newTotalCents > MAX_INT) {
        throw new SaleCorrectionError("INVALID_INPUT", "Corrected sale total is above the supported limit.");
      }

      const payments = await tx.payment.aggregate({ where: { saleId: sale.id }, _sum: { amountCents: true } });
      const collectedCents = payments._sum.amountCents ?? 0;
      if (newTotalCents < collectedCents) {
        throw new SaleCorrectionError(
          "PAYMENT_EXCEEDS_BALANCE",
          "The corrected total cannot be less than payments already collected.",
        );
      }

      // Lock stock after sale, matching the reviewed TDD lock order.
      const lockedStock = await tx.$queryRaw`
        SELECT quantity FROM van_stock WHERE product_id = ${sale.productId}::uuid FOR UPDATE
      `;
      if (lockedStock.length === 0) {
        throw new SaleCorrectionError("NOT_FOUND", "Van stock for this product is unavailable.");
      }
      const stockBefore = Number(lockedStock[0].quantity);
      const stockAfter = stockBefore + sale.quantity - input.newQuantity;
      if (stockAfter < 0) {
        throw new SaleCorrectionError("INSUFFICIENT_STOCK", "There is not enough stock to increase this sale.");
      }
      if (stockAfter > MAX_INT) {
        throw new SaleCorrectionError("INVALID_INPUT", "Corrected stock is above the supported limit.");
      }
      if (stockAfter !== stockBefore) {
        await tx.vanStock.update({ where: { productId: sale.productId }, data: { quantity: stockAfter } });
      }

      const updatedSale = await tx.sale.update({
        where: { id: sale.id },
        data: { quantity: input.newQuantity, version: { increment: 1 } },
      });
      const correction = await tx.saleCorrection.create({
        data: {
          requestId: input.requestId,
          fingerprint: requestFingerprint,
          saleId: sale.id,
          actorId,
          reason: input.reason.trim(),
          oldQuantity: sale.quantity,
          newQuantity: input.newQuantity,
          oldTotalCents,
          newTotalCents,
          beforeVersion: sale.version,
        },
      });
      return makeResult(tx, updatedSale, correction, false);
    });
  } catch (error) {
    if (error instanceof SaleCorrectionError) throw error;

    // A request-ID collision can only replay if its saved actor and payload match.
    if (error?.code === "P2002") {
      const prior = await prisma.saleCorrection.findUnique({ where: { requestId: input.requestId } });
      if (prior) {
        ensureSameRequest(prior, requestFingerprint, actorId);
        return prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM sales WHERE id = ${prior.saleId}::uuid FOR UPDATE`;
          const latestSale = await tx.sale.findUnique({ where: { id: prior.saleId } });
          if (!latestSale) throw new SaleCorrectionError("NOT_FOUND", "The selected sale is unavailable.");
          return makeResult(tx, latestSale, prior, true);
        });
      }
    }
    throw new SaleCorrectionError("UNAVAILABLE", "The correction could not be saved. Retry the same request.");
  }
}
