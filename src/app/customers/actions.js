"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentActor } from "@/lib/auth/session";
import { PaymentOperationError, recordPayment } from "@/lib/payments/record-payment";

function parseAmountCents(value) {
  if (typeof value !== "string" || !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export async function recordPaymentAction(input) {
  let actor;
  try {
    actor = await requireCurrentActor();
  } catch {
    return { ok: false, code: "UNAUTHENTICATED", error: "Please sign in again before recording a payment." };
  }

  const amountCents = parseAmountCents(input?.amount);
  if (amountCents === null) {
    return { ok: false, code: "INVALID_INPUT", error: "Enter a valid payment amount." };
  }

  try {
    const payment = await recordPayment({
      requestId: input.requestId,
      saleId: input.saleId,
      amountCents,
    }, actor.actorId);
    revalidatePath("/customers");
    return { ok: true, ...payment };
  } catch (error) {
    if (error instanceof PaymentOperationError) {
      return { ok: false, code: error.code, error: error.message };
    }
    return { ok: false, code: "UNAVAILABLE", error: "Could not record the payment. Retry the same request." };
  }
}
