"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentActor } from "@/lib/auth/session";
import { recordVanLoad, VanLoadError } from "@/lib/stock/record-van-load";

export async function saveVanLoad(input) {
  let actor;
  try {
    actor = await requireCurrentActor();
  } catch {
    return { ok: false, code: "UNAUTHENTICATED", error: "Please sign in before saving a van load." };
  }

  try {
    const load = await recordVanLoad({
      requestId: input?.requestId,
      items: Array.isArray(input?.items)
        ? input.items.map((item) => ({ productId: item?.productId, quantity: Number(item?.quantity) }))
        : input?.items,
    }, actor.actorId);
    revalidatePath("/");
    revalidatePath("/stock");
    revalidatePath("/sales");
    revalidatePath("/overview");
    return { ok: true, ...load };
  } catch (error) {
    if (error instanceof VanLoadError) {
      return { ok: false, code: error.code, error: error.message };
    }
    return { ok: false, code: "UNAVAILABLE", error: "Could not save the load. Retry the same request." };
  }
}
