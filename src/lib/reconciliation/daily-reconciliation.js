import { prisma } from "@/lib/prisma";

export class ReconciliationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "ReconciliationError";
    this.code = code;
  }
}

export function getBeirutBusinessDateString(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Beirut",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function validateDateAndActor(dateString, actorId) {
  if (typeof actorId !== "string" || actorId.trim().length === 0 || actorId.length > 128) {
    throw new ReconciliationError("UNAUTHENTICATED", "A signed-in representative is required.");
  }
  if (typeof dateString !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    throw new ReconciliationError("INVALID_INPUT", "Choose a valid business date.");
  }
  const date = new Date(`${dateString}T00:00:00.000Z`);
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== dateString) {
    throw new ReconciliationError("INVALID_INPUT", "Choose a valid business date.");
  }
  return date;
}

function beirutMidnight(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const targetWallTime = Date.UTC(year, month - 1, day);
  let instant = targetWallTime;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Beirut",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(instant));
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    const displayedWallTime = Date.UTC(
      Number(values.year), Number(values.month) - 1, Number(values.day),
      Number(values.hour), Number(values.minute), Number(values.second),
    );
    instant += targetWallTime - displayedWallTime;
  }
  return new Date(instant);
}

function beirutDayRange(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
  return { start: beirutMidnight(dateString), end: beirutMidnight(nextDate) };
}

/** Reads a date-based reconciliation plus current on-hand stock from PostgreSQL. */
export async function getDailyReconciliation(dateString, actorId) {
  const businessDate = validateDateAndActor(dateString, actorId);
  const correctionRange = beirutDayRange(dateString);
  const [products, loads, sales, payments, corrections] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        unit: true,
        stock: { select: { quantity: true, updatedAt: true } },
      },
    }),
    prisma.vanLoad.findMany({
      where: { businessDate },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        createdAt: true,
        items: {
          select: {
            quantity: true,
            product: { select: { id: true, name: true, unit: true } },
          },
        },
      },
    }),
    prisma.sale.findMany({
      where: { businessDate },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        quantity: true,
        unitPriceCents: true,
        version: true,
        createdAt: true,
        customer: { select: { displayName: true } },
        product: { select: { id: true, name: true, unit: true } },
        payments: { select: { amountCents: true } },
      },
    }),
    prisma.payment.findMany({
      where: { businessDate },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        amountCents: true,
        createdAt: true,
        sale: {
          select: {
            id: true,
            customer: { select: { displayName: true } },
            product: { select: { name: true } },
          },
        },
      },
    }),
    prisma.saleCorrection.findMany({
      where: { createdAt: { gte: correctionRange.start, lt: correctionRange.end } },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        actorId: true,
        reason: true,
        oldQuantity: true,
        newQuantity: true,
        oldTotalCents: true,
        newTotalCents: true,
        beforeVersion: true,
        createdAt: true,
        sale: {
          select: {
            id: true,
            customer: { select: { displayName: true } },
            product: { select: { id: true, name: true, unit: true } },
          },
        },
      },
    }),
  ]);

  const stock = products.map((product) => ({
    productId: product.id,
    productName: product.name,
    unit: product.unit,
    quantity: product.stock?.quantity ?? 0,
    updatedAt: product.stock?.updatedAt?.toISOString() ?? null,
  }));
  const dailyLoads = loads.map((load) => ({
    id: load.id,
    createdAt: load.createdAt.toISOString(),
    lines: load.items.map((item) => ({
      productId: item.product.id,
      productName: item.product.name,
      unit: item.product.unit,
      quantity: item.quantity,
    })),
  }));
  const dailySales = sales.map((sale) => {
    const saleTotalCents = sale.quantity * sale.unitPriceCents;
    const collectedCents = sale.payments.reduce((total, payment) => total + payment.amountCents, 0);
    return {
      id: sale.id,
      quantity: sale.quantity,
      version: sale.version,
      unitPriceCents: sale.unitPriceCents,
      saleTotalCents,
      collectedCents,
      balanceDueCents: saleTotalCents - collectedCents,
      createdAt: sale.createdAt.toISOString(),
      customerName: sale.customer.displayName,
      product: sale.product,
    };
  });
  const dailyPayments = payments.map((payment) => ({
    id: payment.id,
    amountCents: payment.amountCents,
    createdAt: payment.createdAt.toISOString(),
    saleId: payment.sale.id,
    customerName: payment.sale.customer.displayName,
    productName: payment.sale.product.name,
  }));
  const dailyCorrections = corrections.map((correction) => ({
    id: correction.id,
    saleId: correction.sale.id,
    actorId: correction.actorId,
    customerName: correction.sale.customer.displayName,
    product: correction.sale.product,
    reason: correction.reason,
    oldQuantity: correction.oldQuantity,
    newQuantity: correction.newQuantity,
    oldTotalCents: correction.oldTotalCents,
    newTotalCents: correction.newTotalCents,
    beforeVersion: correction.beforeVersion,
    createdAt: correction.createdAt.toISOString(),
  }));

  return {
    businessDate: dateString,
    stock,
    loads: dailyLoads,
    sales: dailySales,
    totalSalesCents: dailySales.reduce((total, sale) => total + sale.saleTotalCents, 0),
    totalOutstandingCents: dailySales.reduce((total, sale) => total + sale.balanceDueCents, 0),
    payments: dailyPayments,
    totalCollectedCents: dailyPayments.reduce((total, payment) => total + payment.amountCents, 0),
    corrections: dailyCorrections,
  };
}
