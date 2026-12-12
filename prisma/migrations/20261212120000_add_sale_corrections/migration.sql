CREATE TABLE "sale_corrections" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "request_fingerprint" VARCHAR(128) NOT NULL,
    "sale_id" UUID NOT NULL,
    "actor_id" VARCHAR(128) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "old_quantity" INTEGER NOT NULL,
    "new_quantity" INTEGER NOT NULL,
    "old_total_cents" INTEGER NOT NULL,
    "new_total_cents" INTEGER NOT NULL,
    "before_version" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sale_corrections_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sale_corrections_request_id_key" UNIQUE ("request_id"),
    CONSTRAINT "sale_corrections_sale_id_before_version_key" UNIQUE ("sale_id", "before_version"),
    CONSTRAINT "sale_corrections_reason_not_empty" CHECK (length(trim("reason")) > 0),
    CONSTRAINT "sale_corrections_quantities_positive" CHECK ("old_quantity" > 0 AND "new_quantity" > 0),
    CONSTRAINT "sale_corrections_versions_positive" CHECK ("before_version" > 0),
    CONSTRAINT "sale_corrections_totals_nonnegative" CHECK ("old_total_cents" > 0 AND "new_total_cents" > 0)
);

CREATE INDEX "sale_corrections_sale_id_created_at_idx" ON "sale_corrections"("sale_id", "created_at");

ALTER TABLE "sale_corrections"
    ADD CONSTRAINT "sale_corrections_sale_id_fkey"
    FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
