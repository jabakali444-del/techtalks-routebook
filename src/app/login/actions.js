"use server";

import { redirect } from "next/navigation";
import { createRepresentativeSession, verifyRepresentativeCredentials } from "@/lib/auth/session";

export async function loginAction(formData) {
  const email = formData.get("email");
  const password = formData.get("password");

  if (!verifyRepresentativeCredentials(email, password)) {
    redirect("/login?error=invalid");
  }

  try {
    await createRepresentativeSession();
  } catch {
    redirect("/login?error=configuration");
  }
  redirect("/sales");
}
