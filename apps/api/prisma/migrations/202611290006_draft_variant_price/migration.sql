ALTER TABLE "ProductVariant" ALTER COLUMN "priceCents" DROP NOT NULL;
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_price_required"
CHECK ("priceCents" IS NOT NULL OR "fulfillment" = 'unspecified');
