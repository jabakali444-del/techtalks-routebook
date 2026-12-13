import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import styles from "../page.module.css";
import AppShell from "../components/AppShell";
import SaleForm from "./SaleForm";
import { requireCurrentActor } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

async function SalesWorkspace() {
  await connection();
  try {
    await requireCurrentActor();
  } catch {
    redirect("/login");
  }

  const [customers, products] = await Promise.all([
    prisma.customer.findMany({
      where: { active: true },
      orderBy: { displayName: "asc" },
      select: { id: true, displayName: true },
    }),
    prisma.product.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        unit: true,
        stock: { select: { quantity: true } },
      },
    }),
  ]);

  return <SaleForm customers={customers} products={products} />;
}

export default function SalesPage() {
  return (
    <AppShell activePage="Sales">
      <main className={styles.main}>
        <Suspense fallback={<section className={styles.card}><p>Loading sales workspace…</p></section>}>
          <SalesWorkspace />
        </Suspense>
      </main>
    </AppShell>
  );
}
