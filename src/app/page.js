import styles from "./page.module.css";
import AppShell from "./components/AppShell";
import VanLoadForm from "./components/VanLoadForm";

const products = [
  { id: "water", name: "Natural Water", size: "500 ml", unit: "bottles" },
  { id: "juice", name: "Orange Juice", size: "1 L", unit: "cartons" },
  { id: "milk", name: "Full Cream Milk", size: "1 L", unit: "cartons" },
];

export default function Home() {
  return (
    <AppShell activePage="Load van">
      <main className={styles.main}>
        <VanLoadForm products={products} />
      </main>
    </AppShell>
  );
}
