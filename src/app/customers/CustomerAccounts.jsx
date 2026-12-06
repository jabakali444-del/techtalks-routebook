"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "../page.module.css";
import { recordPaymentAction } from "./actions";

function formatCurrency(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function formatDate(date) {
  return new Date(date).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function PaymentForm({ sale }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [requestId, setRequestId] = useState(null);
  const [result, setResult] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;

    const form = new FormData(event.currentTarget);
    const id = requestId || crypto.randomUUID();
    setRequestId(id);
    setSaving(true);
    setResult(null);

    try {
      const response = await recordPaymentAction({
        requestId: id,
        saleId: sale.id,
        amount: form.get("amount"),
      });
      setResult(response);
      if (response.ok) {
        setRequestId(null);
        router.refresh();
      } else if (response.code === "CONFLICT" || response.code === "UNAUTHENTICATED") {
        setRequestId(null);
      }
    } catch {
      setResult({ ok: false, error: "The result could not be confirmed. Retry without changing the payment." });
    } finally {
      setSaving(false);
    }
  }

  function changed() {
    setRequestId(null);
    setResult(null);
  }

  return (
    <form className={styles.paymentForm} onSubmit={submit}>
      <label className={styles.paymentLabel} htmlFor={`payment-${sale.id}`}>
        Record payment (USD)
      </label>
      <div className={styles.paymentControls}>
        <input
          id={`payment-${sale.id}`}
          name="amount"
          type="number"
          min="0.01"
          max={(sale.balanceDueCents / 100).toFixed(2)}
          step="0.01"
          inputMode="decimal"
          defaultValue={(sale.balanceDueCents / 100).toFixed(2)}
          required
          onChange={changed}
        />
        <button className={styles.saveButton} type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save payment"}
        </button>
      </div>
      {result && (result.ok ? (
        <p className={styles.success} role="status">
          Payment saved. Remaining on this sale: {formatCurrency(result.balanceDueCents)}.
        </p>
      ) : (
        <p className={styles.error} role="alert">{result.error}</p>
      ))}
    </form>
  );
}

export default function CustomerAccounts({ customers }) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id ?? "");
  const customer = customers.find((item) => item.id === selectedCustomerId);

  if (customers.length === 0) {
    return (
      <section className={styles.card}>
        <h1 className={styles.pageTitle}>Customer accounts</h1>
        <p className={styles.emptyState}>No customers are available yet.</p>
      </section>
    );
  }

  return (
    <section className={styles.card}>
      <div className={styles.accountHeading}>
        <div>
          <h1 className={styles.pageTitle}>Customer accounts</h1>
          <p>Review saved sales, payments, and the balance due for each customer.</p>
        </div>
        <div className={styles.accountSelector}>
          <label htmlFor="account-customer">Customer</label>
          <select
            id="account-customer"
            value={selectedCustomerId}
            onChange={(event) => setSelectedCustomerId(event.target.value)}
          >
            {customers.map((item) => (
              <option key={item.id} value={item.id}>{item.displayName}</option>
            ))}
          </select>
        </div>
      </div>

      {customer && (
        <>
          <div className={styles.balanceSummary} aria-label={`${customer.displayName} account totals`}>
            <div><span>Sales</span><strong>{formatCurrency(customer.totalSalesCents)}</strong></div>
            <div><span>Payments</span><strong>{formatCurrency(customer.totalPaymentsCents)}</strong></div>
            <div className={styles.balanceDue}><span>Balance due</span><strong>{formatCurrency(customer.balanceDueCents)}</strong></div>
          </div>

          <h2 className={styles.historyTitle}>Transaction history</h2>
          {customer.sales.length === 0 ? (
            <p className={styles.emptyState}>No sales have been recorded for this customer.</p>
          ) : (
            <div className={styles.accountSales}>
              {customer.sales.map((sale) => (
                <article className={styles.accountSale} key={sale.id}>
                  <div className={styles.accountSaleHeader}>
                    <div>
                      <h3>{sale.product.name}</h3>
                      <p>{sale.quantity} {sale.product.unit} · {formatDate(sale.businessDate)}</p>
                    </div>
                    <strong>{formatCurrency(sale.saleTotalCents)}</strong>
                  </div>
                  {sale.payments.length > 0 && (
                    <ul className={styles.paymentHistory} aria-label="Recorded payments">
                      {sale.payments.map((payment) => (
                        <li key={payment.id}>
                          <span>Payment · {formatDate(payment.businessDate)}</span>
                          <strong>−{formatCurrency(payment.amountCents)}</strong>
                        </li>
                      ))}
                    </ul>
                  )}
                  {sale.payments.length === 0 && (
                    <p className={styles.noPayments}>No payments recorded.</p>
                  )}
                  <div className={styles.saleBalance}>
                    <span>Due on this sale</span>
                    <strong>{formatCurrency(sale.balanceDueCents)}</strong>
                  </div>
                  {sale.balanceDueCents > 0 && <PaymentForm sale={sale} />}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
