ALTER TABLE "ShopOrder" ADD COLUMN "number" SERIAL NOT NULL;
CREATE UNIQUE INDEX "ShopOrder_number_key" ON "ShopOrder"("number");
