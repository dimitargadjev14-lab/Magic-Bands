ALTER TABLE "Product" ADD COLUMN "customizable" BOOLEAN NOT NULL DEFAULT false;
-- Identify the imported custom model without publishing or changing its fulfillment.
UPDATE "Product" SET "customizable" = true WHERE "legacyId" = '105';
