import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { recordSale } from "@/lib/sales/record-sale";
import { recordPayment } from "./record-payment";

const CUSTOMER_ID = "44444444-4444-4444-8444-444444444444";
const PRODUCT_ID = "55555555-5555-4555-8555-555555555555";
const ACTOR_ID = "test-representative";

async function createSale() {
  const sale = await recordSale({
    requestId: randomUUID(),
    customerId: CUSTOMER_ID,
    productId: PRODUCT_ID,
    quantity: 20,
    unitPriceCents: 200,
  }, ACTOR_ID);
  return sale.saleId;
}

describe("recordPayment integration", () => {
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
        sku: "TEST-AUTOMATED-PAYMENT",
        name: "Automated Test Product",
        unit: "unit",
      },
      update: { name: "Automated Test Product", active: true },
    });
  });

  beforeEach(async () => {
    await prisma.payment.deleteMany({ where: { sale: { productId: PRODUCT_ID } } });
    await prisma.sale.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.vanStock.upsert({
      where: { productId: PRODUCT_ID },
      create: { productId: PRODUCT_ID, quantity: 100 },
      update: { quantity: 100 },
    });
  });

  afterAll(async () => {
    await prisma.payment.deleteMany({ where: { sale: { productId: PRODUCT_ID } } });
    await prisma.sale.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.vanStock.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.customer.deleteMany({ where: { id: CUSTOMER_ID } });
    await prisma.product.deleteMany({ where: { id: PRODUCT_ID } });
    await prisma.$disconnect();
  });

  it("shows a $15 balance after $25 and then $0 after the remaining $15 is paid", async () => {
    const saleId = await createSale();
    const first = await recordPayment({
      requestId: randomUUID(),
      saleId,
      amountCents: 2500,
    }, ACTOR_ID);
    expect(first.balanceDueCents).toBe(1500);

    const final = await recordPayment({
      requestId: randomUUID(),
      saleId,
      amountCents: 1500,
    }, ACTOR_ID);
    expect(final.balanceDueCents).toBe(0);

    const payments = await prisma.payment.findMany({ where: { saleId } });
    expect(payments.map((payment) => payment.amountCents).sort((a, b) => a - b)).toEqual([1500, 2500]);
  });

  it("returns an exact retry without recording another payment", async () => {
    const saleId = await createSale();
    const input = { requestId: randomUUID(), saleId, amountCents: 2500 };

    const first = await recordPayment(input, ACTOR_ID);
    const retry = await recordPayment(input, ACTOR_ID);

    expect(retry).toMatchObject({ paymentId: first.paymentId, replayed: true });
    expect(await prisma.payment.count({ where: { saleId } })).toBe(1);
  });

  it("rejects payments above the remaining balance without changing saved payments", async () => {
    const saleId = await createSale();
    await recordPayment({ requestId: randomUUID(), saleId, amountCents: 2500 }, ACTOR_ID);

    await expect(recordPayment({
      requestId: randomUUID(),
      saleId,
      amountCents: 1501,
    }, ACTOR_ID)).rejects.toMatchObject({ code: "PAYMENT_EXCEEDS_BALANCE" });

    expect(await prisma.payment.aggregate({
      where: { saleId },
      _sum: { amountCents: true },
    })).toMatchObject({ _sum: { amountCents: 2500 } });
  });

  it("does not allow concurrent payments to collect more than the sale total", async () => {
    const saleId = await createSale();
    const attempts = await Promise.allSettled([
      recordPayment({ requestId: randomUUID(), saleId, amountCents: 2500 }, ACTOR_ID),
      recordPayment({ requestId: randomUUID(), saleId, amountCents: 2500 }, ACTOR_ID),
    ]);

    expect(attempts.filter((attempt) => attempt.status === "fulfilled")).toHaveLength(1);
    const rejected = attempts.find((attempt) => attempt.status === "rejected");
    expect(rejected.reason).toMatchObject({ code: "PAYMENT_EXCEEDS_BALANCE" });
    expect(await prisma.payment.aggregate({
      where: { saleId },
      _sum: { amountCents: true },
    })).toMatchObject({ _sum: { amountCents: 2500 } });
  });
});
