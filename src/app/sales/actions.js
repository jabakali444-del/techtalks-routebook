"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentActor } from "@/lib/auth/session";
import { recordSale, SaleOperationError } from "@/lib/sales/record-sale";

function parsePriceCents(value) {
  if (typeof value !== "string" || !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export async function recordSaleAction(input) {
  let actor;
  try {
    actor = await requireCurrentActor();
  } catch {
    return { ok: false, code: "UNAUTHENTICATED", error: "Please sign in again before saving a sale." };
  }

  const quantity = Number(input?.quantity);
  const unitPriceCents = parsePriceCents(input?.unitPrice);
  if (!Number.isSafeInteger(quantity) || unitPriceCents === null) {
    return { ok: false, code: "INVALID_INPUT", error: "Enter a whole quantity and a valid price." };
  }

  try {
    const sale = await recordSale({
      requestId: input.requestId,
      customerId: input.customerId,
      productId: input.productId,
      quantity,
      unitPriceCents,
    }, actor.actorId);
    revalidatePath("/sales");
    revalidatePath("/stock");
    return { ok: true, ...sale };
  } catch (error) {
    if (error instanceof SaleOperationError) {
      return { ok: false, code: error.code, error: error.message };
    }
    return { ok: false, code: "UNAVAILABLE", error: "Could not save the sale. Retry the same request." };
  }
}
