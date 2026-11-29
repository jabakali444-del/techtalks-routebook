"use client";

import { useState } from "react";
import styles from "../page.module.css";
import LoadLine from "./LoadLine";
import { saveVanLoad } from "./saveVanLoad";

export default function VanLoadForm({ products }) {
  const [rows, setRows] = useState([{ id: 1, productId: "", quantity: "" }]);
  const [nextId, setNextId] = useState(2);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const selectedIds = rows.map((row) => row.productId).filter(Boolean);
  const isValid =
    rows.length > 0 &&
    rows.every(
      (row) =>
        row.productId &&
        /^[0-9]+$/.test(row.quantity) &&
        Number(row.quantity) > 0
    ) &&
    new Set(selectedIds).size === selectedIds.length;

  function changeRow(id, field, value) {
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
    setMessage(null);
  }

  function addRow() {
    setRows((current) => [...current, { id: nextId, productId: "", quantity: "" }]);
    setNextId((current) => current + 1);
    setMessage(null);
  }

  function removeRow(id) {
    setRows((current) => current.filter((row) => row.id !== id));
    setMessage(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (!isValid || saving) return;

    setSaving(true);
    setMessage(null);

    try {
      const result = await saveVanLoad({
        requestId:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : String(Date.now()),
        items: rows.map((row) => ({
          productId: row.productId,
          quantity: Number(row.quantity),
        })),
      });

      if (!result.ok) throw new Error(result.error);

      setMessage({ type: "success", text: "Load saved successfully." });
      setRows([{ id: nextId, productId: "", quantity: "" }]);
      setNextId((current) => current + 1);
    } catch (error) {
      setMessage({
        type: "error",
        text: error.message || "Could not save. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={submit} noValidate>
      <div className={styles.cardHeading}>
        <div>
          <h1>Load van</h1>
          <p>Select products and enter the quantity for each one.</p>
        </div>
      </div>

      <div className={styles.labels}>
        <span>PRODUCT</span>
        <span>QUANTITY</span>
        <span />
      </div>

      {rows.map((row, index) => (
        <LoadLine
          key={row.id}
          row={row}
          index={index}
          products={products}
          selectedIds={selectedIds}
          canRemove={rows.length > 1}
          onChange={changeRow}
          onRemove={removeRow}
        />
      ))}

      <button className={styles.addButton} type="button" onClick={addRow}>
        + Add another product
      </button>

      <div className={styles.formFooter}>
        <span>Check the quantities before saving.</span>
        <button className={styles.saveButton} type="submit" disabled={!isValid || saving}>
          {saving ? "Saving..." : "Save load"}
        </button>
      </div>

      {message && (
        <p
          className={message.type === "success" ? styles.success : styles.error}
          role="status"
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
