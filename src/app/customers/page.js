import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import AppShell from "../components/AppShell";
import styles from "../page.module.css";
import CustomerAccounts from "./CustomerAccounts";
import { requireCurrentActor } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

async function CustomerAccountsWorkspace() {
  await connection();
  try {
    await requireCurrentActor();
  } catch {
    redirect("/login");
  }

  let customers;
  try {
    const records = await prisma.customer.findMany({
      orderBy: { displayName: "asc" },
      select: {
        id: true,
        displayName: true,
        sales: {
          orderBy: [{ businessDate: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            quantity: true,
            unitPriceCents: true,
            businessDate: true,
            createdAt: true,
            product: { select: { name: true, unit: true } },
            payments: {
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                amountCents: true,
                businessDate: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });

    customers = records.map((customer) => {
      const sales = customer.sales.map((sale) => {
        const saleTotalCents = sale.quantity * sale.unitPriceCents;
        const paidCents = sale.payments.reduce((sum, payment) => sum + payment.amountCents, 0);
        return { ...sale, saleTotalCents, paidCents, balanceDueCents: saleTotalCents - paidCents };
      });

      return {
        ...customer,
        sales,
        totalSalesCents: sales.reduce((sum, sale) => sum + sale.saleTotalCents, 0),
        totalPaymentsCents: sales.reduce((sum, sale) => sum + sale.paidCents, 0),
        balanceDueCents: sales.reduce((sum, sale) => sum + sale.balanceDueCents, 0),
      };
    });
  } catch (error) {
    console.error("Could not load customer accounts.", error);
    return (
      <section className={styles.card}>
        <h1 className={styles.pageTitle}>Customer accounts</h1>
        <p className={styles.error} role="alert">
          Customer accounts could not be loaded. Please refresh the page and try again.
        </p>
      </section>
    );
  }

  return <CustomerAccounts customers={customers} />;
}

export default function CustomersPage() {
  return (
    <AppShell activePage="Customers">
      <main className={styles.main}>
        <Suspense fallback={
          <section className={styles.card}>
            <p role="status">Loading customer accounts…</p>
          </section>
        }>
          <CustomerAccountsWorkspace />
        </Suspense>
      </main>
    </AppShell>
  );
}
