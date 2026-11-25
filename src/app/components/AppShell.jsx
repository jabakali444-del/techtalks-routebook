import Link from "next/link";
import styles from "../page.module.css";

const pages = [
  { title: "Overview", href: "/overview" },
  { title: "Load van", href: "/" },
  { title: "Van stock", href: "/stock" },
  { title: "Sales", href: "/sales" },
  { title: "Customers", href: "/customers" },
  { title: "Login", href: "/login" },
]; 

export default function AppShell({ children, activePage = "Load van" }) {
  return (
    <div className={styles.app}>
      <aside className={styles.sidebar}>
        <Link className={styles.brand} href="/">RouteBook</Link>
        <p className={styles.navTitle}>MENU</p>
        <nav className={styles.nav} aria-label="Main navigation">
          {pages.map((page) => (
            <Link
              key={page.title}
              className={activePage === page.title ? styles.active : ""}
              href={page.href}
              aria-current={activePage === page.title ? "page" : undefined}
            >
              {page.title}
            </Link>
          ))}
        </nav>
        <div className={styles.sidebarBottom}>
          <span className={styles.userMark}>U</span>
          <strong>User</strong>
        </div>
      </aside>
      <section className={styles.content}>
        <header className={styles.topbar}>
          <span>RouteBook <b>/</b> <strong>{activePage}</strong></span>
          <span className={styles.userTop}>User</span>
        </header>
        {children}
      </section>
    </div>
  );
}
