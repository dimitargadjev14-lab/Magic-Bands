CREATE TABLE "ProductTranslation" (
  "productId" UUID NOT NULL REFERENCES "Product"("id") ON DELETE CASCADE,
  "locale" VARCHAR(2) NOT NULL CHECK ("locale" IN ('bg', 'en')),
  "name" TEXT NOT NULL CHECK (length(trim("name")) > 0),
  PRIMARY KEY ("productId", "locale")
);
INSERT INTO "ProductTranslation" ("productId", "locale", "name") SELECT "id", 'bg', "name" FROM "Product";
