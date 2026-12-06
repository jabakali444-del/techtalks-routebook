import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { recordSale } from "./record-sale";

const CUSTOMER_ID = "22222222-2222-4222-8222-222222222222";
const PRODUCT_ID = "33333333-3333-4333-8333-333333333333";
const ACTOR_ID = "test-representative";

async function currentStock() {
  const stock = await prisma.vanStock.findUnique({
    where: { productId: PRODUCT_ID },
    select: { quantity: true },
  });
  return stock?.quantity ?? null;
}

describe("recordSale integration", () => {
  beforeAll(async () => {
    await prisma.customer.upsert({
      where: { id: CUSTOMER_ID },
      create: { id: CUSTOMER_ID, displayName: "Automated Test Customer" },
      update: { displayName: "Automated Test Customer", active: true },
    });
    await prisma.product.upsert({
      where: { id: PRODUCT_ID },
      create: {
        id: PRODUCT_ID,
        sku: "TEST-AUTOMATED-SALE",
        name: "Automated Test Product",
        unit: "unit",
      },
      update: { name: "Automated Test Product", active: true },
    });
  });

  beforeEach(async () => {
    await prisma.sale.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.vanStock.upsert({
      where: { productId: PRODUCT_ID },
      create: { productId: PRODUCT_ID, quantity: 100 },
      update: { quantity: 100 },
    });
  });

  afterAll(async () => {
    await prisma.sale.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.vanStock.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.customer.deleteMany({ where: { id: CUSTOMER_ID } });
    await prisma.product.deleteMany({ where: { id: PRODUCT_ID } });
    await prisma.$disconnect();
  });

  it("records a $40 sale of 20 units and leaves 80 in stock", async () => {
    const result = await recordSale({
      requestId: randomUUID(),
      customerId: CUSTOMER_ID,
      productId: PRODUCT_ID,
      quantity: 20,
      unitPriceCents: 200,
    }, ACTOR_ID);

    expect(result).toMatchObject({
      quantity: 20,
      unitPriceCents: 200,
      saleTotalCents: 4000,
      stockRemaining: 80,
      replayed: false,
    });
    expect(await currentStock()).toBe(80);
  });

  it("does not deduct stock twice when the same request is retried", async () => {
    const input = {
      requestId: randomUUID(),
      customerId: CUSTOMER_ID,
      productId: PRODUCT_ID,
      quantity: 20,
      unitPriceCents: 200,
    };

    const first = await recordSale(input, ACTOR_ID);
    const retry = await recordSale(input, ACTOR_ID);

    expect(first.saleId).toBe(retry.saleId);
    expect(first.replayed).toBe(false);
    expect(retry.replayed).toBe(true);
    expect(await currentStock()).toBe(80);
    expect(await prisma.sale.count({ where: { productId: PRODUCT_ID } })).toBe(1);
  });

  it("rejects a sale that exceeds available stock without changing data", async () => {
    await expect(recordSale({
      requestId: randomUUID(),
      customerId: CUSTOMER_ID,
      productId: PRODUCT_ID,
      quantity: 101,
      unitPriceCents: 200,
    }, ACTOR_ID)).rejects.toMatchObject({ code: "INSUFFICIENT_STOCK" });

    expect(await currentStock()).toBe(100);
    expect(await prisma.sale.count({ where: { productId: PRODUCT_ID } })).toBe(0);
  });

  it("rejects reuse of a request ID with different sale data", async () => {
    const requestId = randomUUID();
    await recordSale({
      requestId,
      customerId: CUSTOMER_ID,
      productId: PRODUCT_ID,
      quantity: 20,
      unitPriceCents: 200,
    }, ACTOR_ID);

    await expect(recordSale({
      requestId,
      customerId: CUSTOMER_ID,
      productId: PRODUCT_ID,
      quantity: 30,
      unitPriceCents: 200,
    }, ACTOR_ID)).rejects.toMatchObject({ code: "CONFLICT" });

    expect(await currentStock()).toBe(80);
    expect(await prisma.sale.count({ where: { productId: PRODUCT_ID } })).toBe(1);
  });

  it("prevents concurrent sales from overselling stock", async () => {
    const attempts = await Promise.allSettled([
      recordSale({
        requestId: randomUUID(),
        customerId: CUSTOMER_ID,
        productId: PRODUCT_ID,
        quantity: 60,
        unitPriceCents: 200,
      }, ACTOR_ID),
      recordSale({
        requestId: randomUUID(),
        customerId: CUSTOMER_ID,
        productId: PRODUCT_ID,
        quantity: 60,
        unitPriceCents: 200,
      }, ACTOR_ID),
    ]);

    expect(attempts.filter((attempt) => attempt.status === "fulfilled")).toHaveLength(1);
    const rejected = attempts.find((attempt) => attempt.status === "rejected");
    expect(rejected.reason).toMatchObject({ code: "INSUFFICIENT_STOCK" });
    expect(await currentStock()).toBe(40);
    expect(await prisma.sale.count({ where: { productId: PRODUCT_ID } })).toBe(1);
  });
});
