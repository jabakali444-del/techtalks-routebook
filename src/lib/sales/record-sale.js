import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_INT = 2_147_483_647;

export class SaleOperationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "SaleOperationError";
    this.code = code;
  }
}

function validateSaleInput(input, actorId) {
  if (!input || !UUID_PATTERN.test(input.requestId ?? "")) {
    throw new SaleOperationError("INVALID_INPUT", "A valid request ID is required.");
  }
  if (!UUID_PATTERN.test(input.customerId ?? "") || !UUID_PATTERN.test(input.productId ?? "")) {
    throw new SaleOperationError("INVALID_INPUT", "Choose a valid customer and product.");
  }
  if (!Number.isSafeInteger(input.quantity) || input.quantity < 1 || input.quantity > MAX_INT) {
    throw new SaleOperationError("INVALID_INPUT", "Quantity must be a positive whole number.");
  }
  if (!Number.isSafeInteger(input.unitPriceCents) || input.unitPriceCents < 1 || input.unitPriceCents > MAX_INT) {
    throw new SaleOperationError("INVALID_INPUT", "Unit price must be a positive amount in cents.");
  }
  if (input.quantity * input.unitPriceCents > MAX_INT) {
    throw new SaleOperationError("INVALID_INPUT", "Sale total is above the supported limit.");
  }
  if (typeof actorId !== "string" || actorId.trim().length === 0 || actorId.length > 128) {
    throw new SaleOperationError("UNAUTHENTICATED", "A signed-in representative is required.");
  }
}

function fingerprint(input, actorId) {
  const normalized = JSON.stringify({
    actorId,
    customerId: input.customerId.toLowerCase(),
    productId: input.productId.toLowerCase(),
    quantity: input.quantity,
    unitPriceCents: input.unitPriceCents,
  });
  return createHash("sha256").update(normalized).digest("hex");
}

function toResult(sale, stockRemaining, replayed = false) {
  return {
    saleId: sale.id,
    quantity: sale.quantity,
    unitPriceCents: sale.unitPriceCents,
    saleTotalCents: sale.quantity * sale.unitPriceCents,
    stockRemaining,
    replayed,
  };
}

function replayResult(sale, requestFingerprint, actorId, stockRemaining) {
  if (!sale || sale.actorId !== actorId || sale.fingerprint !== requestFingerprint) {
    throw new SaleOperationError("CONFLICT", "This request ID was already used for different sale data.");
  }
  return toResult(sale, stockRemaining, true);
}

function getBeirutBusinessDate() {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Beirut",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date()).split("-");
  return new Date(`${year}-${month}-${day}T00:00:00.000Z`);
}

/** actorId must come from a trusted server-side session, never from form input. */
export async function recordSale(input, actorId) {
  validateSaleInput(input, actorId);
  const requestFingerprint = fingerprint(input, actorId);

  try {
    return await prisma.$transaction(async (tx) => {
      const prior = await tx.sale.findUnique({ where: { requestId: input.requestId } });
      if (prior) {
        const stock = await tx.vanStock.findUnique({
          where: { productId: prior.productId },
          select: { quantity: true },
        });
        return replayResult(prior, requestFingerprint, actorId, stock?.quantity ?? null);
      }

      const [customer, product] = await Promise.all([
        tx.customer.findFirst({ where: { id: input.customerId, active: true }, select: { id: true } }),
        tx.product.findFirst({ where: { id: input.productId, active: true }, select: { id: true } }),
      ]);
      if (!customer || !product) {
        throw new SaleOperationError("NOT_FOUND", "The selected customer or product is unavailable.");
      }

      // A conditional decrement is atomic: concurrent sales cannot oversell stock.
      const changed = await tx.vanStock.updateMany({
        where: { productId: input.productId, quantity: { gte: input.quantity } },
        data: { quantity: { decrement: input.quantity } },
      });
      if (changed.count !== 1) {
        // Under concurrent exact retries, the first transaction may have committed
        // while this conditional stock update waited for its row lock.
        const concurrentRetry = await tx.sale.findUnique({ where: { requestId: input.requestId } });
        if (concurrentRetry) {
          const stock = await tx.vanStock.findUnique({
            where: { productId: concurrentRetry.productId },
            select: { quantity: true },
          });
          return replayResult(concurrentRetry, requestFingerprint, actorId, stock?.quantity ?? null);
        }
        throw new SaleOperationError("INSUFFICIENT_STOCK", "There is not enough van stock for this sale.");
      }

      const sale = await tx.sale.create({
        data: {
          requestId: input.requestId,
          fingerprint: requestFingerprint,
          customerId: input.customerId,
          productId: input.productId,
          actorId,
          quantity: input.quantity,
          unitPriceCents: input.unitPriceCents,
          businessDate: getBeirutBusinessDate(),
        },
      });
      const stock = await tx.vanStock.findUnique({
        where: { productId: input.productId },
        select: { quantity: true },
      });
      return toResult(sale, stock.quantity);
    });
  } catch (error) {
    if (error instanceof SaleOperationError) throw error;

    // A concurrent exact retry may lose the unique request-ID race. Its transaction
    // rolls back, then it returns the already committed sale or reports a conflict.
    if (error?.code === "P2002") {
      const prior = await prisma.sale.findUnique({ where: { requestId: input.requestId } });
      if (prior) {
        const stock = await prisma.vanStock.findUnique({
          where: { productId: prior.productId },
          select: { quantity: true },
        });
        return replayResult(prior, requestFingerprint, actorId, stock?.quantity ?? null);
      }
    }
    throw new SaleOperationError("UNAVAILABLE", "The sale could not be saved. Please retry with the same request.");
  }
}
