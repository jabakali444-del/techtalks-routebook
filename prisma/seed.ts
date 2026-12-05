import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.customer.upsert({
    where: { id: "11111111-1111-4111-8111-111111111111" },
    update: {},
    create: {
      id: "11111111-1111-4111-8111-111111111111",
      displayName: "Demo Shop",
    },
  });

  const product = await prisma.product.upsert({
    where: { sku: "TEST-01" },
    // Keep any team edits to the existing reference record.
    update: {},
    create: {
      sku: "TEST-01",
      name: "Demo Product",
      unit: "unit",
    },
  });

  // Create the opening balance only once. Re-running seed never resets stock.
  await prisma.vanStock.upsert({
    where: { productId: product.id },
    update: {},
    create: { productId: product.id, quantity: 0 },
  });
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
