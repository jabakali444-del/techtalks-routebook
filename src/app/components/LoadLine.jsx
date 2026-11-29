import styles from "../page.module.css";

export default function LoadLine({ row, index, products, selectedIds, canRemove, onChange, onRemove }) {
  const product = products.find((item) => item.id === row.productId);
  const badQuantity = row.quantity !== "" && (!/^[0-9]+$/.test(row.quantity) || Number(row.quantity) < 1);
  return <div className={styles.row}>
    <div className={styles.field}><label htmlFor={"product-" + row.id}>Product</label><select id={"product-" + row.id} value={row.productId} onChange={(event) => onChange(row.id, "productId", event.target.value)} aria-label={"Product for row " + (index + 1)}>
      <option value="">Choose a product</option>{products.map((item) => <option key={item.id} value={item.id} disabled={selectedIds.includes(item.id) && item.id !== row.productId}>{item.name} - {item.size}</option>)}
    </select></div>
    <div className={styles.field}><label htmlFor={"quantity-" + row.id}>Quantity</label><div className={styles.quantity}><input id={"quantity-" + row.id} type="number" min="1" step="1" placeholder="0" value={row.quantity} onChange={(event) => onChange(row.id, "quantity", event.target.value)} aria-invalid={badQuantity} aria-label={"Quantity for row " + (index + 1)} /><span>{product ? product.unit : "units"}</span></div>{badQuantity && <small className={styles.fieldError}>Enter a whole number above zero.</small>}</div>
    <button className={styles.remove} type="button" disabled={!canRemove} onClick={() => onRemove(row.id)} aria-label={"Remove row " + (index + 1)}>x</button>
  </div>;
}
