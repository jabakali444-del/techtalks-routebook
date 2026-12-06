import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_INT = 2_147_483_647;

export class VanLoadError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "VanLoadError";
    this.code = code;
  }
}

function validateInput(input, actorId) {
  if (!input || !UUID_PATTERN.test(input.requestId ?? "")) {
    throw new VanLoadError("INVALID_INPUT", "A valid request ID is required.");
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new VanLoadError("INVALID_INPUT", "Add at least one product to the load.");
  }
  if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 128) {
    throw new VanLoadError("UNAUTHENTICATED", "A signed-in representative is required.");
  }

  const seen = new Set();
  for (const item of input.items) {
    if (!item || !UUID_PATTERN.test(item.productId ?? "")) {
      throw new VanLoadError("INVALID_INPUT", "Choose a valid product.");
    }
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_INT) {
      throw new VanLoadError("INVALID_INPUT", "Quantity must be a positive whole number.");
    }
    const productId = item.productId.toLowerCase();
    if (seen.has(productId)) {
      throw new VanLoadError("INVALID_INPUT", "Choose each product only once.");
    }
    seen.add(productId);
  }
}

function fingerprint(items, actorId) {
  const normalized = JSON.stringify({
    actorId,
    items: items
      .map(({ productId, quantity }) => ({ productId: productId.toLowerCase(), quantity }))
      .sort((left, right) => left.productId.localeCompare(right.productId)),
  });
  return createHash("sha256").update(normalized).digest("hex");
}

function getBeirutBusinessDate() {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Beirut",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date()).split("-");
  return new Date(`${year}-${month}-${day}T00:00:00.000Z`);
}

function assertSameRequest(load, requestFingerprint, actorId) {
  if (!load || load.actorId !== actorId || load.fingerprint !== requestFingerprint) {
    throw new VanLoadError("CONFLICT", "This request ID was already used for different load data.");
  }
}

async function toResult(load, replayed, client = prisma) {
  const quantities = await client.vanStock.findMany({
    where: { productId: { in: load.items.map((item) => item.productId) } },
    select: { productId: true, quantity: true },
  });
  const quantityByProduct = new Map(quantities.map((stock) => [stock.productId, stock.quantity]));
  return {
    loadId: load.id,
    replayed,
    items: load.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      stockRemaining: quantityByProduct.get(item.productId) ?? 0,
    })),
  };
}

/** actorId must come from the trusted representative session, never the form. */
export async function recordVanLoad(input, actorId) {
  validateInput(input, actorId);
  const requestFingerprint = fingerprint(input.items, actorId);
  const items = input.items.map((item) => ({ ...item, productId: item.productId.toLowerCase() }));
  const productIds = items.map((item) => item.productId).sort();

  try {
    return await prisma.$transaction(async (tx) => {
      const prior = await tx.vanLoad.findUnique({
        where: { requestId: input.requestId },
        include: { items: true },
      });
      if (prior) {
        assertSameRequest(prior, requestFingerprint, actorId);
        return toResult(prior, true, tx);
      }

      const activeProducts = await tx.product.findMany({
        where: { id: { in: productIds }, active: true },
        select: { id: true },
      });
      if (activeProducts.length !== productIds.length) {
        throw new VanLoadError("NOT_FOUND", "One or more selected products are unavailable.");
      }

      // Create any missing stock rows first, then lock every row in a stable order.
      for (const productId of productIds) {
        await tx.vanStock.upsert({
          where: { productId },
          create: { productId, quantity: 0 },
          update: {},
        });
      }
      await tx.$queryRaw(Prisma.sql`
        SELECT "product_id"
        FROM "van_stock"
        WHERE "product_id" IN (${Prisma.join(productIds.map((productId) => Prisma.sql`${productId}::uuid`))})
        ORDER BY "product_id"
        FOR UPDATE
      `);

      const load = await tx.vanLoad.create({
        data: {
          requestId: input.requestId,
          fingerprint: requestFingerprint,
          actorId,
          businessDate: getBeirutBusinessDate(),
          items: { create: items.map(({ productId, quantity }) => ({ productId, quantity })) },
        },
        include: { items: true },
      });
      for (const item of items) {
        await tx.vanStock.update({
          where: { productId: item.productId },
          data: { quantity: { increment: item.quantity } },
        });
      }
      return toResult(load, false, tx);
    });
  } catch (error) {
    if (error instanceof VanLoadError) throw error;

    // A simultaneous exact retry may hit the unique request-ID constraint. The
    // losing transaction rolls back its stock updates before returning this load.
    if (error?.code === "P2002") {
      const prior = await prisma.vanLoad.findUnique({
        where: { requestId: input.requestId },
        include: { items: true },
      });
      if (prior) {
        assertSameRequest(prior, requestFingerprint, actorId);
        return toResult(prior, true);
      }
    }
    throw new VanLoadError("UNAVAILABLE", "Could not save the load. Retry the same request.");
  }
}
