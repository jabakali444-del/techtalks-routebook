"use client";

import { useSearchParams } from "next/navigation";
import styles from "../page.module.css";
import { loginAction } from "./actions";

export default function LoginForm() {
  const params = useSearchParams();
  const error = params.get("error");

  return (
    <form action={loginAction} className={styles.saleForm}>
      <div className={styles.field}>
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <div className={styles.field}>
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {error === "invalid" && <p className={styles.error} role="alert">Email or password is incorrect.</p>}
      {error === "configuration" && <p className={styles.error} role="alert">Local sign-in settings are missing. Check the setup instructions.</p>}
      <button className={styles.saveButton} type="submit">Sign in</button>
    </form>
  );
}
