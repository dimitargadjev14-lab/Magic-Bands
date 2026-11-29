CREATE TABLE "Product" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "priceCents" INTEGER NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'EUR',
  "active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "Product_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Product_price_nonnegative" CHECK ("priceCents" >= 0),
  CONSTRAINT "Product_currency_eur" CHECK ("currency" = 'EUR'),
  CONSTRAINT "Product_name_nonempty" CHECK (length(trim("name")) > 0)
);
