import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { recordPayment } from "@/lib/payments/record-payment";
import { recordSale } from "@/lib/sales/record-sale";
import { recordVanLoad } from "./record-van-load";

const CUSTOMER_ID = "66666666-6666-4666-8666-666666666666";
const PRODUCT_ID = "77777777-7777-4777-8777-777777777777";
const ACTOR_ID = "test-representative";

async function currentStock() {
  const stock = await prisma.vanStock.findUnique({
    where: { productId: PRODUCT_ID },
    select: { quantity: true },
  });
  return stock?.quantity ?? null;
}

describe("recordVanLoad integration", () => {
  beforeAll(async () => {
    await prisma.customer.upsert({
      where: { id: CUSTOMER_ID },
      create: { id: CUSTOMER_ID, displayName: "Van Load Integration Customer" },
      update: { displayName: "Van Load Integration Customer", active: true },
    });
    await prisma.product.upsert({
      where: { id: PRODUCT_ID },
      create: {
        id: PRODUCT_ID,
        sku: "TEST-VAN-LOAD-INTEGRATION",
        name: "Van Load Integration Product",
        unit: "units",
      },
      update: { name: "Van Load Integration Product", active: true },
    });
  });

  beforeEach(async () => {
    await prisma.payment.deleteMany({ where: { sale: { productId: PRODUCT_ID } } });
    await prisma.sale.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.vanLoad.deleteMany({ where: { items: { some: { productId: PRODUCT_ID } } } });
    await prisma.vanStock.upsert({
      where: { productId: PRODUCT_ID },
      create: { productId: PRODUCT_ID, quantity: 0 },
      update: { quantity: 0 },
    });
  });

  afterAll(async () => {
    await prisma.payment.deleteMany({ where: { sale: { productId: PRODUCT_ID } } });
    await prisma.sale.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.vanLoad.deleteMany({ where: { items: { some: { productId: PRODUCT_ID } } } });
    await prisma.vanStock.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.customer.deleteMany({ where: { id: CUSTOMER_ID } });
    await prisma.product.deleteMany({ where: { id: PRODUCT_ID } });
    await prisma.$disconnect();
  });

  it("adds a 100-unit load once when the same request is retried", async () => {
    const input = { requestId: randomUUID(), items: [{ productId: PRODUCT_ID, quantity: 100 }] };
    const first = await recordVanLoad(input, ACTOR_ID);
    const retry = await recordVanLoad(input, ACTOR_ID);

    expect(retry).toMatchObject({ loadId: first.loadId, replayed: true });
    expect(await currentStock()).toBe(100);
    expect(await prisma.vanLoad.count({ where: { items: { some: { productId: PRODUCT_ID } } } })).toBe(1);
  });

  it("rejects reusing a load request ID with different quantities", async () => {
    const requestId = randomUUID();
    await recordVanLoad({ requestId, items: [{ productId: PRODUCT_ID, quantity: 100 }] }, ACTOR_ID);

    await expect(recordVanLoad({
      requestId,
      items: [{ productId: PRODUCT_ID, quantity: 90 }],
    }, ACTOR_ID)).rejects.toMatchObject({ code: "CONFLICT" });

    expect(await currentStock()).toBe(100);
  });

  it("loads 100, sells 20 for $40, receives $25, and leaves 80 units and $15 due", async () => {
    await recordVanLoad({
      requestId: randomUUID(),
      items: [{ productId: PRODUCT_ID, quantity: 100 }],
    }, ACTOR_ID);

    const sale = await recordSale({
      requestId: randomUUID(),
      customerId: CUSTOMER_ID,
      productId: PRODUCT_ID,
      quantity: 20,
      unitPriceCents: 200,
    }, ACTOR_ID);
    const payment = await recordPayment({
      requestId: randomUUID(),
      saleId: sale.saleId,
      amountCents: 2500,
    }, ACTOR_ID);

    expect(sale.saleTotalCents).toBe(4000);
    expect(sale.stockRemaining).toBe(80);
    expect(payment.balanceDueCents).toBe(1500);
    expect(await currentStock()).toBe(80);
  });

  it("rejects a non-positive quantity without creating a load or changing stock", async () => {
    await expect(recordVanLoad({
      requestId: randomUUID(),
      items: [{ productId: PRODUCT_ID, quantity: 0 }],
    }, ACTOR_ID)).rejects.toMatchObject({ code: "INVALID_INPUT" });

    expect(await currentStock()).toBe(0);
    expect(await prisma.vanLoad.count({ where: { items: { some: { productId: PRODUCT_ID } } } })).toBe(0);
  });
});
