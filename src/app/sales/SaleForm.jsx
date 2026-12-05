"use client";

import { useRef, useState } from "react";
import styles from "../page.module.css";
import { recordSaleAction } from "./actions";

export default function SaleForm({ customers, products }) {
  const formRef = useRef(null);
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
      const response = await recordSaleAction({
        requestId: id,
        customerId: form.get("customerId"),
        productId: form.get("productId"),
        quantity: form.get("quantity"),
        unitPrice: form.get("unitPrice"),
      });
      setResult(response);
      if (response.ok) {
        formRef.current?.reset();
        setRequestId(null);
      } else if (response.code === "CONFLICT" || response.code === "UNAUTHENTICATED") {
        setRequestId(null);
      }
    } catch {
      // Keep the same request ID so a retry after an uncertain response cannot double-save.
      setResult({ ok: false, error: "The result could not be confirmed. Retry without changing the sale." });
    } finally {
      setSaving(false);
    }
  }

  function changed() {
    setRequestId(null);
    setResult(null);
  }

  return (
    <section className={styles.card}>
      <div className={styles.cardHeading}>
        <div>
          <h1>Record a customer sale</h1>
          <p>Choose one active customer and product, then enter the quantity and unit price.</p>
        </div>
      </div>

      {customers.length === 0 || products.length === 0 ? (
        <p className={styles.error} role="status">
          {customers.length === 0 ? "No active customers are available." : "No active products are available."}
        </p>
      ) : (
        <form ref={formRef} className={styles.saleForm} onSubmit={submit}>
          <div className={styles.saleGrid}>
            <div className={styles.field}>
              <label htmlFor="customerId">Customer</label>
              <select id="customerId" name="customerId" required defaultValue="" onChange={changed}>
                <option value="" disabled>Choose a customer</option>
                {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.displayName}</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="productId">Product</label>
              <select id="productId" name="productId" required defaultValue="" onChange={changed}>
                <option value="" disabled>Choose a product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id} disabled={product.stock?.quantity < 1}>
                    {product.name} ({product.unit}; {product.stock?.quantity ?? 0} available)
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="quantity">Quantity</label>
              <input id="quantity" name="quantity" type="number" min="1" step="1" required onChange={changed} />
            </div>
            <div className={styles.field}>
              <label htmlFor="unitPrice">Unit price (USD)</label>
              <input id="unitPrice" name="unitPrice" type="number" min="0.01" step="0.01" inputMode="decimal" required onChange={changed} />
            </div>
          </div>

          <p className={styles.formHint}>The sale and stock decrease are saved together. Payments are recorded separately.</p>
          <button className={styles.saveButton} type="submit" disabled={saving}>
            {saving ? "Saving sale…" : "Save sale"}
          </button>
        </form>
      )}

      {result && (result.ok ? (
        <div className={styles.saleResult} role="status">
          <strong>{result.replayed ? "This sale was already saved." : "Sale saved."}</strong>
          <span>Total: ${(result.saleTotalCents / 100).toFixed(2)}</span>
          <span>Van stock remaining: {result.stockRemaining}</span>
        </div>
      ) : (
        <p className={styles.error} role="alert">{result.error}</p>
      ))}
    </section>
  );
}
