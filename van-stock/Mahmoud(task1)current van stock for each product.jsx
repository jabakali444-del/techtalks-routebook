
"use client";

import { useEffect, useState } from "react";

export default function Home() {
  const [stock, setStock] = useState([]);
  const [product, setProduct] = useState("");
  const [quantity, setQuantity] = useState("");
  const [requestId, setRequestId] = useState("load-001");
  const [message, setMessage] = useState("");

  // Load saved stock when the page opens
  useEffect(() => {
    const savedStock = localStorage.getItem("vanStock");

    if (savedStock) {
      setStock(JSON.parse(savedStock));
    }
  }, []);

  function handleLoad(e) {
    e.preventDefault();

    const amount = Number(quantity);

    if (!product.trim() || !requestId.trim() || amount <= 0) {
      setMessage("Enter a product, request ID, and quantity greater than 0.");
      return;
    }

    // Read the latest saved data
    const savedStock = JSON.parse(
      localStorage.getItem("vanStock") || "[]"
    );

    const savedRequests = JSON.parse(
      localStorage.getItem("loadRequests") || "[]"
    );

    // Do not process the same request twice
    if (savedRequests.includes(requestId.trim())) {
      setStock(savedStock);
      setMessage("This load request was already processed.");
      return;
    }

    // Find the product in stock
    const existingProduct = savedStock.find(
      (item) => item.product.toLowerCase() === product.trim().toLowerCase()
    );

    let updatedStock;

    if (existingProduct) {
      updatedStock = savedStock.map((item) =>
        item.product.toLowerCase() === product.trim().toLowerCase()
          ? { ...item, quantity: item.quantity + amount }
          : item
      );
    } else {
      updatedStock = [
        ...savedStock,
        {
          product: product.trim(),
          quantity: amount,
        },
      ];
    }

    const updatedRequests = [...savedRequests, requestId.trim()];

    // Save stock and processed requests
    localStorage.setItem("vanStock", JSON.stringify(updatedStock));
    localStorage.setItem("loadRequests", JSON.stringify(updatedRequests));

    setStock(updatedStock);
    setMessage("Stock loaded successfully.");
  }

  return (
    <main className="container">
      <h1>Van Stock</h1>
      <p>Current stock available in the van</p>

      <form onSubmit={handleLoad} className="loadForm">
        <h2>Load Products</h2>

        <label>Product Name</label>
        <input
          value={product}
          onChange={(e) => setProduct(e.target.value)}
          placeholder="Example: Water Bottle"
        />

        <label>Quantity</label>
        <input
          type="number"
          min="1"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Example: 100"
        />

        <label>Load Request ID</label>
        <input
          value={requestId}
          onChange={(e) => setRequestId(e.target.value)}
          placeholder="Example: load-001"
        />

        <button type="submit">Submit Load</button>

        {message && <p>{message}</p>}
      </form>

      <section className="stockSection">
        <h2>Current Stock</h2>

        {stock.length === 0 ? (
          <p>No products in stock.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Quantity</th>
              </tr>
            </thead>

            <tbody>
              {stock.map((item) => (
                <tr key={item.product}>
                  <td>{item.product}</td>
                  <td>{item.quantity} units</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
