"use server";

import { redirect } from "next/navigation";
import { clearRepresentativeSession } from "@/lib/auth/session";

export async function logoutAction() {
  await clearRepresentativeSession();
  redirect("/login");
}
