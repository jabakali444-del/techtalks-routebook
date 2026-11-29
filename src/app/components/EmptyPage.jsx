import styles from "../page.module.css";
import AppShell from "./AppShell";

export default function EmptyPage({ title }) {
  return (
    <AppShell activePage={title}>
      <main className={styles.main}>
        <h1 className={styles.pageTitle}>{title}</h1>
      </main>
    </AppShell>
  );
}
