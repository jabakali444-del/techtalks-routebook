CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "sku" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "unit" VARCHAR(32) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "products_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "products_sku_key" UNIQUE ("sku"),
    CONSTRAINT "products_sku_not_empty" CHECK (length(trim("sku")) > 0),
    CONSTRAINT "products_name_not_empty" CHECK (length(trim("name")) > 0),
    CONSTRAINT "products_unit_not_empty" CHECK (length(trim("unit")) > 0)
);

CREATE TABLE "van_stock" (
    "product_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "van_stock_pkey" PRIMARY KEY ("product_id"),
    CONSTRAINT "van_stock_quantity_nonnegative" CHECK ("quantity" >= 0)
);

CREATE TABLE "van_loads" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "request_fingerprint" VARCHAR(128) NOT NULL,
    "actor_id" VARCHAR(128) NOT NULL,
    "business_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "van_loads_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "van_loads_request_id_key" UNIQUE ("request_id")
);

CREATE TABLE "van_load_items" (
    "id" UUID NOT NULL,
    "load_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    CONSTRAINT "van_load_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "van_load_items_load_id_product_id_key" UNIQUE ("load_id", "product_id"),
    CONSTRAINT "van_load_items_quantity_positive" CHECK ("quantity" > 0)
);

CREATE INDEX "van_loads_business_date_idx" ON "van_loads"("business_date");
CREATE INDEX "van_load_items_product_id_idx" ON "van_load_items"("product_id");

ALTER TABLE "van_stock"
    ADD CONSTRAINT "van_stock_product_id_fkey"
    FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "van_load_items"
    ADD CONSTRAINT "van_load_items_load_id_fkey"
    FOREIGN KEY ("load_id") REFERENCES "van_loads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "van_load_items"
    ADD CONSTRAINT "van_load_items_product_id_fkey"
    FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
