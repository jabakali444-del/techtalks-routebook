"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentActor } from "@/lib/auth/session";
import { correctSaleQuantity, SaleCorrectionError } from "@/lib/sales/correct-sale-quantity";

export async function correctSaleQuantityAction(input) {
  let actor;
  try {
    actor = await requireCurrentActor();
  } catch {
    return { ok: false, code: "UNAUTHENTICATED", error: "Please sign in again before correcting a sale." };
  }

  try {
    const result = await correctSaleQuantity({
      requestId: input?.requestId,
      saleId: input?.saleId,
      expectedVersion: Number(input?.expectedVersion),
      newQuantity: Number(input?.newQuantity),
      reason: input?.reason,
    }, actor.actorId);
    revalidatePath("/overview");
    revalidatePath("/stock");
    revalidatePath("/customers");
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof SaleCorrectionError) {
      return { ok: false, code: error.code, error: error.message };
    }
    return { ok: false, code: "UNAVAILABLE", error: "Could not save the correction. Retry the same request." };
  }
}
