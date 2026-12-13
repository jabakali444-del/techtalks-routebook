import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import AppShell from "../components/AppShell";
import ReconciliationView from "./ReconciliationView";
import { requireCurrentActor } from "@/lib/auth/session";
import { getBeirutBusinessDateString, getDailyReconciliation } from "@/lib/reconciliation/daily-reconciliation";

async function OverviewWorkspace({ searchParams }) {
  await connection();
  let actor;
  try {
    actor = await requireCurrentActor();
  } catch {
    redirect("/login");
  }

  const query = await searchParams;
  const businessDate = typeof query?.date === "string" ? query.date : getBeirutBusinessDateString();
  let reconciliation = null;
  let loadError = null;
  try {
    reconciliation = await getDailyReconciliation(businessDate, actor.actorId);
  } catch (error) {
    loadError = error?.code === "INVALID_INPUT"
      ? "Choose a valid business date."
      : "The reconciliation could not be loaded. Check the database connection and refresh.";
  }

  return <ReconciliationView
    businessDate={reconciliation?.businessDate ?? businessDate}
    reconciliation={reconciliation}
    loadError={loadError}
  />;
}

export default function OverviewPage({ searchParams }) {
  return (
    <AppShell activePage="Overview">
      <Suspense fallback={<main><p role="status">Loading daily reconciliation…</p></main>}>
        <OverviewWorkspace searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}
