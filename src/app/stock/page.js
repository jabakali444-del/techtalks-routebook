import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import styles from "../page.module.css";
import AppShell from "../components/AppShell";
import { requireCurrentActor } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

async function VanStockWorkspace() {
  await connection();
  try {
    await requireCurrentActor();
  } catch {
    redirect("/login");
  }

  const products = await prisma.product.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      unit: true,
      stock: { select: { quantity: true, updatedAt: true } },
    },
  });

  return (
      <main className={styles.main}>
        <section className={styles.card}>
          <div className={styles.cardHeading}>
            <h1>Van stock</h1>
            <p>Current quantities saved for this van.</p>
          </div>
          {products.length === 0 ? (
            <p className={styles.emptyState}>There are no active products yet. Add products before recording a van load.</p>
          ) : (
            <div className={styles.stockList}>
              {products.map((product) => (
                <div className={styles.stockRow} key={product.id}>
                  <div>
                    <strong>{product.name}</strong>
                    {product.stock?.updatedAt && (
                      <small>Updated {new Intl.DateTimeFormat("en", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Beirut",
                      }).format(product.stock.updatedAt)}</small>
                    )}
                  </div>
                  <span>{product.stock?.quantity ?? 0} {product.unit}</span>
                </div>
              ))}
            </div>
          )}
          <div className={styles.stockFooter}>
            <Link className={styles.stockLink} href="/">Load van</Link>
          </div>
        </section>
      </main>
  );
}
import { Suspense } from "react";

export default function VanStockPage() {
  return (
    <AppShell activePage="Van stock">
      <Suspense fallback={<main className={styles.main}><section className={styles.card}><p>Loading van stock…</p></section></main>}>
        <VanStockWorkspace />
      </Suspense>
    </AppShell>
  );
}
