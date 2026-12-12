"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./overview.module.css";
import { correctSaleQuantityAction } from "./actions";

function money(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function clockTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Beirut",
  }).format(new Date(value));
}

export default function ReconciliationView({ businessDate, reconciliation, loadError }) {
  const router = useRouter();
  const [selectedSale, setSelectedSale] = useState(null);
  const [newQuantity, setNewQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [requestId, setRequestId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  function openCorrection(sale) {
    setSelectedSale(sale);
    setNewQuantity(String(sale.quantity));
    setReason("");
    setRequestId(crypto.randomUUID());
    setFeedback(null);
  }

  function closeCorrection() {
    if (saving) return;
    setSelectedSale(null);
    setNewQuantity("");
    setReason("");
    setRequestId(null);
  }

  async function submitCorrection(event) {
    event.preventDefault();
    if (!selectedSale || saving) return;
    const id = requestId ?? crypto.randomUUID();
    setRequestId(id);
    setSaving(true);
    setFeedback(null);
    try {
      const result = await correctSaleQuantityAction({
        requestId: id,
        saleId: selectedSale.id,
        expectedVersion: selectedSale.version,
        newQuantity,
        reason,
      });
      if (!result.ok) {
        setFeedback({ ok: false, message: result.error });
        if (result.code === "CONFLICT") {
          setRequestId(null);
          setSelectedSale(null);
          router.refresh();
        } else if (result.code === "UNAUTHENTICATED") {
          setRequestId(null);
        }
        return;
      }
      setSelectedSale(null);
      setRequestId(null);
      setFeedback({
        ok: true,
        message: `Correction saved. Stock: ${result.stockRemaining} units; collected: ${money(result.collectedCents)}; due: ${money(result.balanceDueCents)}.`,
      });
      router.refresh();
    } catch {
      setFeedback({ ok: false, message: "The result could not be confirmed. Retry without changing the correction." });
    } finally {
      setSaving(false);
    }
  }

  const quantity = Number(newQuantity);
  const previewTotal = selectedSale && Number.isSafeInteger(quantity) ? quantity * selectedSale.unitPriceCents : 0;
  const previewDue = selectedSale ? previewTotal - selectedSale.collectedCents : 0;
  const currentStock = selectedSale
    ? reconciliation?.stock.find((item) => item.productId === selectedSale.product.id)?.quantity ?? 0
    : 0;
  const maxQuantity = selectedSale ? currentStock + selectedSale.quantity : undefined;

  return (
    <main className={styles.main}>
      <section className={styles.card}>
        <header className={styles.heading}>
          <div>
            <p className={styles.eyebrow}>VAN MANAGEMENT</p>
            <h1>Daily reconciliation</h1>
            <p>Review stock, sales, payments, and outstanding balances for a business date.</p>
          </div>
          <form className={styles.dateForm} method="get">
            <label htmlFor="business-date">Business date</label>
            <input id="business-date" type="date" name="date" value={businessDate} onChange={(event) => event.currentTarget.form.requestSubmit()} />
          </form>
        </header>

        {loadError && <p className={styles.error} role="alert">{loadError}</p>}
        {feedback && <p className={feedback.ok ? styles.success : styles.error} role="status">{feedback.message}</p>}

        {reconciliation && (
          <>
            <section className={styles.metrics} aria-label="Daily totals">
              <article><span>Products with stock</span><strong>{reconciliation.stock.length}</strong></article>
              <article><span>Loads on this date</span><strong>{reconciliation.loads.length}</strong></article>
              <article><span>Sales on this date</span><strong>{money(reconciliation.totalSalesCents)}</strong></article>
              <article><span>Payments received this date</span><strong>{money(reconciliation.totalCollectedCents)}</strong></article>
              <article><span>Due on this date’s sales</span><strong>{money(reconciliation.totalOutstandingCents)}</strong></article>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeading}><h2>Current stock</h2><span>{reconciliation.stock.length} products</span></div>
              {reconciliation.stock.length === 0 ? <p className={styles.empty}>No active products are available.</p> : (
                <div className={styles.stockList}>
                  {reconciliation.stock.map((item) => <div className={styles.stockRow} key={item.productId}>
                    <strong>{item.productName}</strong><span>{item.quantity} {item.unit}</span>
                  </div>)}
                </div>
              )}
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeading}><h2>Loads</h2><span>{reconciliation.loads.length} records</span></div>
              {reconciliation.loads.length === 0 ? <p className={styles.empty}>No van loads were recorded for this date.</p> : (
                <ul className={styles.activityList}>{reconciliation.loads.map((load) => <li key={load.id}>
                  <div><strong>{load.lines.map((line) => `${line.productName}: ${line.quantity} ${line.unit}`).join(" · ")}</strong><span>{clockTime(load.createdAt)}</span></div>
                </li>)}</ul>
              )}
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeading}><h2>Sales</h2><span>{reconciliation.sales.length} records</span></div>
              {reconciliation.sales.length === 0 ? <p className={styles.empty}>No sales were recorded for this date.</p> : (
                <div className={styles.tableWrap}>
                  <table>
                    <thead><tr><th>Customer</th><th>Product</th><th>Quantity</th><th>Total</th><th>Collected</th><th>Due</th><th>Action</th></tr></thead>
                    <tbody>{reconciliation.sales.map((sale) => <tr key={sale.id}>
                      <td>{sale.customerName}</td><td>{sale.product.name}</td><td>{sale.quantity} {sale.product.unit}</td>
                      <td>{money(sale.saleTotalCents)}</td><td>{money(sale.collectedCents)}</td><td>{money(sale.balanceDueCents)}</td>
                      <td><button className={styles.secondaryButton} type="button" onClick={() => openCorrection(sale)}>Correct sale</button></td>
                    </tr>)}</tbody>
                  </table>
                </div>
              )}
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeading}><h2>Payments received</h2><span>{reconciliation.payments.length} records</span></div>
              {reconciliation.payments.length === 0 ? <p className={styles.empty}>No payments were recorded for this date.</p> : (
                <ul className={styles.activityList}>{reconciliation.payments.map((payment) => <li key={payment.id}>
                  <div><strong>{payment.customerName}</strong><span>{payment.productName} · {clockTime(payment.createdAt)}</span></div>
                  <strong>{money(payment.amountCents)}</strong>
                </li>)}</ul>
              )}
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeading}><h2>Sale correction audit</h2><span>{reconciliation.corrections.length} records</span></div>
              {reconciliation.corrections.length === 0 ? <p className={styles.empty}>No sale corrections were recorded for this date.</p> : (
                <ul className={styles.auditList}>{reconciliation.corrections.map((correction) => <li key={correction.id}>
                  <div><strong>{correction.customerName} · {correction.product.name}</strong><span>{correction.oldQuantity} → {correction.newQuantity} {correction.product.unit} · {clockTime(correction.createdAt)}</span><p>{correction.reason}</p></div>
                  <span>{money(correction.oldTotalCents)} → {money(correction.newTotalCents)}</span>
                </li>)}</ul>
              )}
            </section>
          </>
        )}
      </section>

      {selectedSale && <div className={styles.overlay}>
        <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="correction-title">
          <header className={styles.modalHeading}><div><p className={styles.eyebrow}>SALE CORRECTION</p><h2 id="correction-title">{selectedSale.customerName} · {selectedSale.product.name}</h2></div>
            <button className={styles.closeButton} type="button" onClick={closeCorrection} aria-label="Close correction">×</button>
          </header>
          <p className={styles.modalIntro}>Enter the corrected sold quantity and explain why it changed. Existing payments stay recorded.</p>
          <form onSubmit={submitCorrection}>
            <label className={styles.field}>Corrected quantity
              <input type="number" min="1" max={maxQuantity} step="1" value={newQuantity} required onChange={(event) => { setNewQuantity(event.target.value); setRequestId(null); }} />
            </label>
            <label className={styles.field}>Reason for correction
              <textarea maxLength={500} value={reason} required onChange={(event) => { setReason(event.target.value); setRequestId(null); }} placeholder="Explain why this sale needs a correction." />
            </label>
            <div className={styles.preview}>
              <h3>Updated totals preview</h3>
              <div><span>Quantity before → after</span><strong>{selectedSale.quantity} → {Number.isSafeInteger(quantity) ? quantity : "—"} {selectedSale.product.unit}</strong></div>
              <div><span>Sale total</span><strong>{money(previewTotal)}</strong></div>
              <div><span>Already collected (unchanged)</span><strong>{money(selectedSale.collectedCents)}</strong></div>
              <div><span>Balance due</span><strong>{money(previewDue)}</strong></div>
              <div><span>Stock after correction</span><strong>{currentStock + selectedSale.quantity - (Number.isSafeInteger(quantity) ? quantity : 0)} {selectedSale.product.unit}</strong></div>
            </div>
            {feedback && !feedback.ok && <p className={styles.error} role="alert">{feedback.message}</p>}
            <footer className={styles.modalActions}>
              <button className={styles.cancelButton} type="button" onClick={closeCorrection} disabled={saving}>Cancel</button>
              <button className={styles.primaryButton} type="submit" disabled={saving || previewDue < 0 || quantity < 1 || quantity === selectedSale.quantity || quantity > maxQuantity || !reason.trim()}>{saving ? "Saving…" : "Save correction"}</button>
            </footer>
          </form>
        </section>
      </div>}
    </main>
  );
}
