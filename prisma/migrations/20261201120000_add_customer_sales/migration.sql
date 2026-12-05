CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "display_name" VARCHAR(160) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "customers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "customers_display_name_not_empty" CHECK (length(trim("display_name")) > 0)
);

CREATE TABLE "sales" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "request_fingerprint" VARCHAR(128) NOT NULL,
    "customer_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "actor_id" VARCHAR(128) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price_cents" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "business_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sales_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sales_request_id_key" UNIQUE ("request_id"),
    CONSTRAINT "sales_quantity_positive" CHECK ("quantity" > 0),
    CONSTRAINT "sales_unit_price_positive" CHECK ("unit_price_cents" > 0),
    CONSTRAINT "sales_total_in_range" CHECK ("quantity"::BIGINT * "unit_price_cents"::BIGINT <= 2147483647),
    CONSTRAINT "sales_version_positive" CHECK ("version" > 0)
);

CREATE INDEX "sales_business_date_idx" ON "sales"("business_date");
CREATE INDEX "sales_customer_id_idx" ON "sales"("customer_id");
CREATE INDEX "sales_product_id_idx" ON "sales"("product_id");

ALTER TABLE "sales"
    ADD CONSTRAINT "sales_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "sales"
    ADD CONSTRAINT "sales_product_id_fkey"
    FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
