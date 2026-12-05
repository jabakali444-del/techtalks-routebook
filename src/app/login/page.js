import { Suspense } from "react";
import styles from "../page.module.css";
import AppShell from "../components/AppShell";
import LoginForm from "./LoginForm";

export default function LoginPage() {
  return (
    <AppShell activePage="Login">
      <main className={styles.main}>
        <section className={styles.card}>
          <h1>Representative sign in</h1>
          <p>Sign in to record customer sales and update van stock.</p>
          <Suspense fallback={<p>Loading sign-in form…</p>}>
            <LoginForm />
          </Suspense>
        </section>
      </main>
    </AppShell>
  );
}
