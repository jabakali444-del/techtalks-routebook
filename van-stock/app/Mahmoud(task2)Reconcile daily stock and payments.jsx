import "./Mahmoud(task2)Reconcile daily stock and payments.css";
"use client";

import { useState } from "react";
import "./Project.css";

const initialSales = [
  {
    id: "SALE-001",
    product: "Demo Product",
    quantity: 20,
    price: 2,
    collected: 25,
    version: 1,
  },
];

export default function Project() {
  const [businessDate, setBusinessDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  const [sales, setSales] = useState(initialSales);
  const [selectedSale, setSelectedSale] = useState(null);
  const [correctedQuantity, setCorrectedQuantity] = useState("");
  const [reason, setReason] = useState("");

  const loadedStock = 100;

  const totalSales = sales.reduce(
    (total, sale) => total + sale.quantity * sale.price,
    0
  );

  const totalCollected = sales.reduce(
    (total, sale) => total + sale.collected,
    0
  );

  const remainingStock = loadedStock - sales.reduce(
    (total, sale) => total + sale.quantity,
    0
  );

  const outstanding = totalSales - totalCollected;

  function openCorrection(sale) {
    setSelectedSale(sale);
    setCorrectedQuantity(String(sale.quantity));
    setReason("");
  }

  function closeCorrection() {
    setSelectedSale(null);
    setCorrectedQuantity("");
    setReason("");
  }

  function handleCorrection(event) {
    event.preventDefault();

    const quantity = Number(correctedQuantity);

    if (!reason.trim()) {
      alert("Please enter a correction reason.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 0) {
      alert("Enter a valid quantity.");
      return;
    }

    if (quantity > loadedStock) {
      alert("The corrected quantity cannot exceed loaded stock.");
      return;
    }

    // Frontend demonstration only.
    // Replace this with your Next.js API request.
    setSales((previousSales) =>
      previousSales.map((sale) =>
        sale.id === selectedSale.id
          ? {
              ...sale,
              quantity,
              version: sale.version + 1,
            }
          : sale
      )
    );

    closeCorrection();
  }

  const correctedTotal =
    selectedSale && Number(correctedQuantity) >= 0
      ? Number(correctedQuantity) * selectedSale.price
      : 0;

  const correctedStock =
    selectedSale &&
    correctedQuantity !== "" &&
    Number(correctedQuantity) >= 0
      ? remainingStock + selectedSale.quantity - Number(correctedQuantity)
      : remainingStock;

  const correctedDue =
    selectedSale &&
    correctedQuantity !== "" &&
    Number(correctedQuantity) >= 0
      ? correctedTotal - selectedSale.collected
      : 0;

  return (
    <main className="reconciliation">
      <header className="reconciliation-header">
        <div>
          <p className="eyebrow">VAN MANAGEMENT</p>
          <h1>Daily Reconciliation</h1>
          <p className="subtitle">
            Review your stock, sales, and collections for the day.
          </p>
        </div>

        <div className="date-control">
          <label htmlFor="business-date">Business date</label>
          <input
            id="business-date"
            type="date"
            value={businessDate}
            onChange={(event) => setBusinessDate(event.target.value)}
          />
        </div>
      </header>

      <section className="summary-grid">
        <article className="summary-card">
          <span className="summary-label">Loaded Stock</span>
          <h2>{loadedStock}</h2>
          <p>Units loaded</p>
        </article>

        <article className="summary-card">
          <span className="summary-label">Remaining Stock</span>
          <h2>{remainingStock}</h2>
          <p>Units available</p>
        </article>

        <article className="summary-card">
          <span className="summary-label">Total Sales</span>
          <h2>${totalSales.toFixed(2)}</h2>
          <p>Sales value</p>
        </article>

        <article className="summary-card">
          <span className="summary-label">Payments Collected</span>
          <h2>${totalCollected.toFixed(2)}</h2>
          <p>Money received</p>
        </article>
      </section>

      <section className="balance-card">
        <div>
          <span className="summary-label">Outstanding Balance</span>
          <h2>${outstanding.toFixed(2)}</h2>
          <p>Amount still owed by customers</p>
        </div>

        <div className="balance-status">
          <span className="status-dot"></span>
          Reconciliation overview
        </div>
      </section>

      <section className="sales-section">
        <div className="section-heading">
          <div>
            <h2>Sales</h2>
            <p>Review and correct recorded sales.</p>
          </div>

          <span className="sales-count">
            {sales.length} {sales.length === 1 ? "sale" : "sales"}
          </span>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Sale ID</th>
                <th>Product</th>
                <th>Quantity</th>
                <th>Unit Price</th>
                <th>Total</th>
                <th>Collected</th>
                <th>Due</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {sales.map((sale) => {
                const total = sale.quantity * sale.price;
                const due = total - sale.collected;

                return (
                  <tr key={sale.id}>
                    <td className="sale-id">{sale.id}</td>
                    <td>{sale.product}</td>
                    <td>{sale.quantity}</td>
                    <td>${sale.price.toFixed(2)}</td>
                    <td>${total.toFixed(2)}</td>
                    <td>${sale.collected.toFixed(2)}</td>
                    <td>
                      <span className={due > 0 ? "due-value" : "paid-value"}>
                        ${due.toFixed(2)}
                      </span>
                    </td>
                    <td>
                      <button
                        className="correction-button"
                        onClick={() => openCorrection(sale)}
                      >
                        Correct Sale
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {selectedSale && (
        <div className="modal-overlay">
          <section
            className="correction-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="correction-title"
          >
            <div className="modal-header">
              <div>
                <p className="eyebrow">SALE CORRECTION</p>
                <h2 id="correction-title">Correct {selectedSale.id}</h2>
              </div>

              <button
                className="close-button"
                onClick={closeCorrection}
                aria-label="Close correction form"
              >
                ×
              </button>
            </div>

            <p className="modal-description">
              Update the sale quantity and provide a reason for the correction.
            </p>

            <form onSubmit={handleCorrection}>
              <div className="form-group">
                <label htmlFor="corrected-quantity">
                  Corrected quantity
                </label>
                <input
                  id="corrected-quantity"
                  type="number"
                  min="0"
                  max={loadedStock}
                  value={correctedQuantity}
                  onChange={(event) =>
                    setCorrectedQuantity(event.target.value)
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="correction-reason">
                  Correction reason
                </label>
                <textarea
                  id="correction-reason"
                  placeholder="Explain why this sale needs to be corrected..."
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  required
                />
              </div>

              <div className="correction-preview">
                <h3>Correction Preview</h3>

                <div className="preview-row">
                  <span>New sale total</span>
                  <strong>${correctedTotal.toFixed(2)}</strong>
                </div>

                <div className="preview-row">
                  <span>New remaining stock</span>
                  <strong>{correctedStock} units</strong>
                </div>

                <div className="preview-row">
                  <span>New outstanding balance</span>
                  <strong>${correctedDue.toFixed(2)}</strong>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={closeCorrection}
                >
                  Cancel
                </button>

                <button type="submit" className="save-button">
                  Save Correction
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
