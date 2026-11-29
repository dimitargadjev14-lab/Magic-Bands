ALTER TABLE "Product" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "legacyId" TEXT,
  ADD COLUMN "categoryBg" TEXT NOT NULL DEFAULT 'Гривни',
  ADD COLUMN "categoryEn" TEXT NOT NULL DEFAULT 'Bracelets',
  ADD COLUMN "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
CREATE UNIQUE INDEX "Product_legacyId_key" ON "Product" ("legacyId");
ALTER TABLE "ProductTranslation" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
CREATE TABLE "ProductVariant" (
  "sku" TEXT PRIMARY KEY,
  "productId" UUID NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT,
  "nameBg" TEXT NOT NULL, "nameEn" TEXT NOT NULL,
  "priceCents" INTEGER NOT NULL CHECK ("priceCents" > 0),
  "fulfillment" TEXT NOT NULL CHECK ("fulfillment" IN ('stock', 'made_to_order', 'unspecified')),
  "stock" INTEGER, "active" BOOLEAN NOT NULL DEFAULT true,
  CHECK (("fulfillment" = 'stock' AND "stock" IS NOT NULL AND "stock" >= 0)
    OR ("fulfillment" <> 'stock' AND "stock" IS NULL))
);
CREATE INDEX "ProductVariant_productId_idx" ON "ProductVariant" ("productId");
INSERT INTO "ProductVariant" ("sku","productId","nameBg","nameEn","priceCents","fulfillment","stock")
SELECT 'MB-' || "id", "id", 'Стандартен', 'Standard', GREATEST("priceCents",1), 'unspecified', NULL FROM "Product";
CREATE TABLE "ProductMedia" ("id" UUID PRIMARY KEY);
