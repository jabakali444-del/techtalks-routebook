import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { recordPayment } from "@/lib/payments/record-payment";
import { getDailyReconciliation } from "@/lib/reconciliation/daily-reconciliation";
import { correctSaleQuantity } from "./correct-sale-quantity";
import { recordSale } from "./record-sale";
import { recordVanLoad } from "@/lib/stock/record-van-load";

const CUSTOMER_ID = "88888888-8888-4888-8888-888888888888";
const PRODUCT_ID = "99999999-9999-4999-8999-999999999999";
const ACTOR_ID = "test-representative";

async function createPaidSale() {
  await recordVanLoad({
    requestId: randomUUID(),
    items: [{ productId: PRODUCT_ID, quantity: 100 }],
  }, ACTOR_ID);
  const savedSale = await recordSale({
    requestId: randomUUID(),
    customerId: CUSTOMER_ID,
    productId: PRODUCT_ID,
    quantity: 20,
    unitPriceCents: 200,
  }, ACTOR_ID);
  await recordPayment({ requestId: randomUUID(), saleId: savedSale.saleId, amountCents: 2500 }, ACTOR_ID);
  return prisma.sale.findUnique({ where: { id: savedSale.saleId } });
}

function correctionInput(sale, overrides = {}) {
  return {
    requestId: randomUUID(),
    saleId: sale.id,
    expectedVersion: sale.version,
    newQuantity: 15,
    reason: "Customer returned five units before closing.",
    ...overrides,
  };
}

async function currentStock() {
  const row = await prisma.vanStock.findUnique({ where: { productId: PRODUCT_ID } });
  return row?.quantity ?? null;
}

describe("correctSaleQuantity integration", () => {
  beforeAll(async () => {
    await prisma.customer.upsert({
      where: { id: CUSTOMER_ID },
      create: { id: CUSTOMER_ID, displayName: "Automated Correction Customer" },
      update: { displayName: "Automated Correction Customer", active: true },
    });
    await prisma.product.upsert({
      where: { id: PRODUCT_ID },
      create: { id: PRODUCT_ID, sku: "TEST-SALE-CORRECTION", name: "Correction Test Product", unit: "unit" },
      update: { name: "Correction Test Product", active: true },
    });
  });

  beforeEach(async () => {
    await prisma.saleCorrection.deleteMany({ where: { sale: { productId: PRODUCT_ID } } });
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
    await prisma.saleCorrection.deleteMany({ where: { sale: { productId: PRODUCT_ID } } });
    await prisma.payment.deleteMany({ where: { sale: { productId: PRODUCT_ID } } });
    await prisma.sale.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.vanLoad.deleteMany({ where: { items: { some: { productId: PRODUCT_ID } } } });
    await prisma.vanStock.deleteMany({ where: { productId: PRODUCT_ID } });
    await prisma.customer.deleteMany({ where: { id: CUSTOMER_ID } });
    await prisma.product.deleteMany({ where: { id: PRODUCT_ID } });
    await prisma.$disconnect();
  });

  it("loads 100, sells 20 for $40, collects $25, then corrects to 15 and keeps totals consistent", async () => {
    const sale = await createPaidSale();
    const result = await correctSaleQuantity(correctionInput(sale), ACTOR_ID);

    expect(result).toMatchObject({
      quantity: 15,
      version: 2,
      saleTotalCents: 3000,
      collectedCents: 2500,
      balanceDueCents: 500,
      stockRemaining: 85,
      replayed: false,
      correction: {
        reason: "Customer returned five units before closing.",
        oldQuantity: 20,
        newQuantity: 15,
        oldTotalCents: 4000,
        newTotalCents: 3000,
      },
    });
    expect(await currentStock()).toBe(85);
    expect(await prisma.payment.aggregate({ where: { saleId: sale.id }, _sum: { amountCents: true } }))
      .toMatchObject({ _sum: { amountCents: 2500 } });
    expect(await prisma.saleCorrection.count({ where: { saleId: sale.id } })).toBe(1);
  });

  it("replays the same correction request without applying it twice", async () => {
    const sale = await createPaidSale();
    const input = correctionInput(sale);
    const first = await correctSaleQuantity(input, ACTOR_ID);
    const retry = await correctSaleQuantity(input, ACTOR_ID);

    expect(retry).toMatchObject({ correctionId: first.correctionId, replayed: true, stockRemaining: 85, quantity: 15 });
    expect(await currentStock()).toBe(85);
    expect(await prisma.saleCorrection.count({ where: { saleId: sale.id } })).toBe(1);
  });

  it("rejects a request ID reused with different correction details", async () => {
    const sale = await createPaidSale();
    const input = correctionInput(sale);
    await correctSaleQuantity(input, ACTOR_ID);

    await expect(correctSaleQuantity({ ...input, newQuantity: 16 }, ACTOR_ID))
      .rejects.toMatchObject({ code: "CONFLICT" });
    expect(await currentStock()).toBe(85);
    expect(await prisma.saleCorrection.count({ where: { saleId: sale.id } })).toBe(1);
  });

  it("rejects a stale sale version without changing stock or audit history", async () => {
    const sale = await createPaidSale();
    await correctSaleQuantity(correctionInput(sale), ACTOR_ID);

    await expect(correctSaleQuantity(correctionInput(sale, {
      requestId: randomUUID(),
      newQuantity: 10,
      reason: "Attempted correction from an old screen.",
    }), ACTOR_ID)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await currentStock()).toBe(85);
    expect(await prisma.saleCorrection.count({ where: { saleId: sale.id } })).toBe(1);
  });

  it("rejects a corrected total below payments already collected", async () => {
    const sale = await createPaidSale();

    await expect(correctSaleQuantity(correctionInput(sale, { newQuantity: 12 }), ACTOR_ID))
      .rejects.toMatchObject({ code: "PAYMENT_EXCEEDS_BALANCE" });
    expect(await currentStock()).toBe(80);
    expect(await prisma.sale.findUnique({ where: { id: sale.id } })).toMatchObject({ quantity: 20, version: 1 });
    expect(await prisma.saleCorrection.count({ where: { saleId: sale.id } })).toBe(0);
  });

  it("rejects invalid quantities and blank reasons before writing", async () => {
    const sale = await createPaidSale();

    await expect(correctSaleQuantity(correctionInput(sale, { newQuantity: 0 }), ACTOR_ID))
      .rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(correctSaleQuantity(correctionInput(sale, { newQuantity: 20 }), ACTOR_ID))
      .rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(correctSaleQuantity(correctionInput(sale, { reason: "  " }), ACTOR_ID))
      .rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(await currentStock()).toBe(80);
    expect(await prisma.saleCorrection.count({ where: { saleId: sale.id } })).toBe(0);
  });

  it("rejects an increase that exceeds current van stock", async () => {
    const sale = await createPaidSale();
    await recordSale({
      requestId: randomUUID(), customerId: CUSTOMER_ID, productId: PRODUCT_ID, quantity: 75, unitPriceCents: 100,
    }, ACTOR_ID);

    await expect(correctSaleQuantity(correctionInput(sale, { newQuantity: 30 }), ACTOR_ID))
      .rejects.toMatchObject({ code: "INSUFFICIENT_STOCK" });
    expect(await currentStock()).toBe(5);
    expect(await prisma.sale.findUnique({ where: { id: sale.id } })).toMatchObject({ quantity: 20, version: 1 });
    expect(await prisma.saleCorrection.count({ where: { saleId: sale.id } })).toBe(0);
  });

  it("allows only one correction when two edits use the same sale version", async () => {
    const sale = await createPaidSale();
    const attempts = await Promise.allSettled([
      correctSaleQuantity(correctionInput(sale, { newQuantity: 15 }), ACTOR_ID),
      correctSaleQuantity(correctionInput(sale, { newQuantity: 16, reason: "Corrected after recount." }), ACTOR_ID),
    ]);

    expect(attempts.filter((attempt) => attempt.status === "fulfilled")).toHaveLength(1);
    const rejected = attempts.find((attempt) => attempt.status === "rejected");
    expect(rejected.reason).toMatchObject({ code: "CONFLICT" });
    expect(await prisma.saleCorrection.count({ where: { saleId: sale.id } })).toBe(1);
  });

  it("rolls back sale and stock updates if the audit insert fails, then safely retries", async () => {
    const sale = await createPaidSale();
    const input = correctionInput(sale);
    await prisma.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION routebook_test_reject_correction() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'injected audit failure'; END;
      $$ LANGUAGE plpgsql;
    `);
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER routebook_test_reject_correction
      BEFORE INSERT ON sale_corrections
      FOR EACH ROW EXECUTE FUNCTION routebook_test_reject_correction();
    `);
    try {
      await expect(correctSaleQuantity(input, ACTOR_ID)).rejects.toMatchObject({ code: "UNAVAILABLE" });
    } finally {
      await prisma.$executeRawUnsafe("DROP TRIGGER IF EXISTS routebook_test_reject_correction ON sale_corrections;");
      await prisma.$executeRawUnsafe("DROP FUNCTION IF EXISTS routebook_test_reject_correction();");
    }

    expect(await currentStock()).toBe(80);
    expect(await prisma.sale.findUnique({ where: { id: sale.id } })).toMatchObject({ quantity: 20, version: 1 });
    expect(await prisma.saleCorrection.count({ where: { saleId: sale.id } })).toBe(0);
    const retry = await correctSaleQuantity(input, ACTOR_ID);
    expect(retry).toMatchObject({ quantity: 15, stockRemaining: 85, balanceDueCents: 500, replayed: false });
    expect(await prisma.saleCorrection.count({ where: { saleId: sale.id } })).toBe(1);
  });

  it("shows the corrected sale, payments, stock, and audit in daily reconciliation", async () => {
    const sale = await createPaidSale();
    await correctSaleQuantity(correctionInput(sale), ACTOR_ID);
    const savedSale = await prisma.sale.findUnique({ where: { id: sale.id }, select: { businessDate: true } });
    const date = savedSale.businessDate.toISOString().slice(0, 10);

    const result = await getDailyReconciliation(date, ACTOR_ID);
    expect(result).toMatchObject({
      totalSalesCents: 3000,
      totalCollectedCents: 2500,
      totalOutstandingCents: 500,
    });
    expect(result.stock.find((item) => item.productId === PRODUCT_ID).quantity).toBe(85);
    expect(result.sales.find((item) => item.id === sale.id)).toMatchObject({
      quantity: 15,
      collectedCents: 2500,
      balanceDueCents: 500,
    });
    expect(result.loads).toHaveLength(1);
    expect(result.loads[0].lines).toEqual([{ productId: PRODUCT_ID, productName: "Correction Test Product", unit: "unit", quantity: 100 }]);
    expect(result.corrections).toHaveLength(1);
    expect(result.corrections[0]).toMatchObject({
      saleId: sale.id,
      oldQuantity: 20,
      newQuantity: 15,
      reason: "Customer returned five units before closing.",
    });
  });
});
