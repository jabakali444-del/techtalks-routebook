import Link from "next/link";
import { connection } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { logoutAction } from "../login/logout-action";
import styles from "../page.module.css";

export default async function AuthControls() {
  await connection();
  const actor = await getCurrentActor();
  if (!actor) return <Link className={styles.userTop} href="/login">Sign in</Link>;

  return (
    <form action={logoutAction}>
      <button className={styles.logoutButton} type="submit">Sign out</button>
    </form>
  );
}
