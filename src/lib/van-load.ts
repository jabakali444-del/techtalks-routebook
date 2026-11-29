
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

type VanLoadItemInput = {
  productId: string;
  quantity: number;
};

type SaveVanLoadInput = {
  requestId: string;
  actorId: string;
  businessDate: Date;
  items: VanLoadItemInput[];
};

export class VanLoadError extends Error {
  constructor(
    message: string,
    public code: string
  ) {
    super(message);
    this.name = "VanLoadError";
  }
}

function fingerprintRequest(items: VanLoadItemInput[]) {
  const normalized = [...items]
    .sort((a, b) => a.productId.localeCompare(b.productId));

  return createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex");
}

export async function saveVanLoad(input: SaveVanLoadInput) {
  const { requestId, actorId, businessDate, items } = input;

 
  // Validate request
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
    throw new VanLoadError("Invalid request ID", "INVALID_REQUEST");
  }

  if (!actorId?.trim()) {
    throw new VanLoadError("Actor ID is required", "INVALID_ACTOR");
  }

  if (!(businessDate instanceof Date) || Number.isNaN(businessDate.getTime())) {
    throw new VanLoadError("Invalid business date", "INVALID_DATE");
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new VanLoadError("At least one item is required", "EMPTY_ITEMS");
  }

  const seenProducts = new Set<string>();

  for (const item of items) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.productId)) {
      throw new VanLoadError("Invalid product ID", "INVALID_PRODUCT_ID");
    }

    if (seenProducts.has(item.productId)) {
      throw new VanLoadError(
        "Duplicate product in request",
        "DUPLICATE_PRODUCT"
      );
    }

    seenProducts.add(item.productId);

    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      throw new VanLoadError(
        "Quantity must be a positive whole number",
        "INVALID_QUANTITY"
      );
    }
  }


  const fingerprint = fingerprintRequest(items);

  try {
    return await prisma.$transaction(async (tx) => {
      // Check for an existing request
      const existing = await tx.vanLoad.findUnique({
        where: { requestId },
        include: { items: true },
      });

      if (existing) {
        if (existing.fingerprint !== fingerprint) {
          throw new VanLoadError(
            "Request ID was already used with different data",
            "IDEMPOTENCY_CONFLICT"
          );
        }

        return existing;
      }

      // Validate products
      const productIds = items.map((item) => item.productId);

      const products = await tx.product.findMany({
        where: {
          id: { in: productIds },
          active: true,
        },
        select: { id: true },
      });

      if (products.length !== items.length) {
        throw new VanLoadError(
          "One or more products do not exist or are inactive",
          "INVALID_PRODUCT"
        );
      }

      // Create load and its items
      const load = await tx.vanLoad.create({
        data: {
          requestId,
          fingerprint,
          actorId,
          businessDate,
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
          },
        },
        include: { items: true },
      });

      // Increase van stock
      for (const item of items) {
        await tx.vanStock.upsert({
          where: { productId: item.productId },
          update: {
            quantity: { increment: item.quantity },
          },
          create: {
            productId: item.productId,
            quantity: item.quantity,
          },
        });
      }

      return load;
    });
  } catch (error) {
    // Handle concurrent retries using the unique requestId constraint
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existing = await prisma.vanLoad.findUnique({
        where: { requestId },
        include: { items: true },
      });

      if (existing) {
        if (existing.fingerprint !== fingerprint) {
          throw new VanLoadError(
            "Request ID was already used with different data",
            "IDEMPOTENCY_CONFLICT"
          );
        }

        return existing;
      }
    }

    throw error;
  }
}
