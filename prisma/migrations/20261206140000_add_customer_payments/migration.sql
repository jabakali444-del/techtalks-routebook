CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "request_fingerprint" VARCHAR(128) NOT NULL,
    "sale_id" UUID NOT NULL,
    "actor_id" VARCHAR(128) NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "business_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payments_request_id_key" UNIQUE ("request_id"),
    CONSTRAINT "payments_amount_positive" CHECK ("amount_cents" > 0)
);

CREATE INDEX "payments_sale_id_idx" ON "payments"("sale_id");
CREATE INDEX "payments_business_date_idx" ON "payments"("business_date");

ALTER TABLE "payments"
    ADD CONSTRAINT "payments_sale_id_fkey"
    FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
