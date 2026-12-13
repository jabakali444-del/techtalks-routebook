import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import styles from "./page.module.css";
import AppShell from "./components/AppShell";
import VanLoadForm from "./components/VanLoadForm";
import { requireCurrentActor } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

async function LoadWorkspace() {
  await connection();
  try {
    await requireCurrentActor();
  } catch {
    redirect("/login");
  }

  const products = await prisma.product.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, unit: true },
  });

  return <main className={styles.main}><VanLoadForm products={products} /></main>;
}

export default function Home() {
  return (
    <AppShell activePage="Load van">
      <Suspense fallback={<main className={styles.main}><section className={styles.card}><p>Loading van load form…</p></section></main>}>
        <LoadWorkspace />
      </Suspense>
    </AppShell>
  );
}
