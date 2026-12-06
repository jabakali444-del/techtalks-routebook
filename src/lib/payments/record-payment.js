import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_INT = 2_147_483_647;

export class PaymentOperationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "PaymentOperationError";
    this.code = code;
  }
}

function validatePaymentInput(input, actorId) {
  if (!input || !UUID_PATTERN.test(input.requestId ?? "")) {
    throw new PaymentOperationError("INVALID_INPUT", "A valid request ID is required.");
  }
  if (!UUID_PATTERN.test(input.saleId ?? "")) {
    throw new PaymentOperationError("INVALID_INPUT", "Choose a valid sale.");
  }
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents < 1 || input.amountCents > MAX_INT) {
    throw new PaymentOperationError("INVALID_INPUT", "Payment must be a positive amount in cents.");
  }
  if (typeof actorId !== "string" || actorId.trim().length === 0 || actorId.length > 128) {
    throw new PaymentOperationError("UNAUTHENTICATED", "A signed-in representative is required.");
  }
}

function fingerprint(input, actorId) {
  const normalized = JSON.stringify({
    actorId,
    saleId: input.saleId.toLowerCase(),
    amountCents: input.amountCents,
  });
  return createHash("sha256").update(normalized).digest("hex");
}

function toResult(payment, balanceDueCents, replayed = false) {
  return {
    paymentId: payment.id,
    amountCents: payment.amountCents,
    balanceDueCents,
    replayed,
  };
}

async function replayResult(tx, payment, requestFingerprint, actorId) {
  if (!payment || payment.actorId !== actorId || payment.fingerprint !== requestFingerprint) {
    throw new PaymentOperationError("CONFLICT", "This request ID was already used for different payment data.");
  }

  const [sale, collected] = await Promise.all([
    tx.sale.findUnique({
      where: { id: payment.saleId },
      select: { quantity: true, unitPriceCents: true },
    }),
    tx.payment.aggregate({
      where: { saleId: payment.saleId },
      _sum: { amountCents: true },
    }),
  ]);
  if (!sale) {
    throw new PaymentOperationError("NOT_FOUND", "The selected sale is unavailable.");
  }
  const balanceDueCents = sale.quantity * sale.unitPriceCents - (collected._sum.amountCents ?? 0);
  return toResult(payment, balanceDueCents, true);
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
export async function recordPayment(input, actorId) {
  validatePaymentInput(input, actorId);
  const requestFingerprint = fingerprint(input, actorId);

  try {
    return await prisma.$transaction(async (tx) => {
      const prior = await tx.payment.findUnique({ where: { requestId: input.requestId } });
      const saleIdToLock = prior?.saleId ?? input.saleId;
      const lockedSale = await tx.$queryRaw`
        SELECT id FROM sales WHERE id = ${saleIdToLock}::uuid FOR UPDATE
      `;
      if (lockedSale.length === 0) {
        throw new PaymentOperationError("NOT_FOUND", "The selected sale is unavailable.");
      }

      if (prior) return replayResult(tx, prior, requestFingerprint, actorId);

      const concurrentRetry = await tx.payment.findUnique({ where: { requestId: input.requestId } });
      if (concurrentRetry) return replayResult(tx, concurrentRetry, requestFingerprint, actorId);

      const sale = await tx.sale.findUnique({
        where: { id: input.saleId },
        select: { quantity: true, unitPriceCents: true },
      });
      if (!sale) {
        throw new PaymentOperationError("NOT_FOUND", "The selected sale is unavailable.");
      }

      const collected = await tx.payment.aggregate({
        where: { saleId: input.saleId },
        _sum: { amountCents: true },
      });
      const saleTotalCents = sale.quantity * sale.unitPriceCents;
      const balanceDueCents = saleTotalCents - (collected._sum.amountCents ?? 0);
      if (input.amountCents > balanceDueCents) {
        throw new PaymentOperationError("PAYMENT_EXCEEDS_BALANCE", "Payment cannot exceed the remaining amount due.");
      }

      const payment = await tx.payment.create({
        data: {
          requestId: input.requestId,
          fingerprint: requestFingerprint,
          saleId: input.saleId,
          actorId,
          amountCents: input.amountCents,
          businessDate: getBeirutBusinessDate(),
        },
      });

      return toResult(payment, balanceDueCents - input.amountCents);
    });
  } catch (error) {
    if (error instanceof PaymentOperationError) throw error;

    if (error?.code === "P2002") {
      const prior = await prisma.payment.findUnique({ where: { requestId: input.requestId } });
      if (prior) {
        return prisma.$transaction(async (tx) => {
          await tx.$queryRaw`
            SELECT id FROM sales WHERE id = ${prior.saleId}::uuid FOR UPDATE
          `;
          const latest = await tx.payment.findUnique({ where: { requestId: input.requestId } });
          return replayResult(tx, latest, requestFingerprint, actorId);
        });
      }
    }
    throw new PaymentOperationError("UNAVAILABLE", "The payment could not be saved. Please retry with the same request.");
  }
}
