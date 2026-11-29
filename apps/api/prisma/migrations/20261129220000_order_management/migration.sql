ALTER TABLE "ShopOrder" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "shipmentNumber" TEXT,
ADD COLUMN "tracking" JSONB;
CREATE UNIQUE INDEX "ShopOrder_shipmentNumber_key" ON "ShopOrder"("shipmentNumber");
CREATE TABLE "OrderAudit" (
  "id" UUID NOT NULL, "orderId" UUID NOT NULL, "actorId" UUID NOT NULL,
  "command" JSONB NOT NULL, "action" TEXT NOT NULL, "note" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderAudit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OrderAudit_orderId_createdAt_idx" ON "OrderAudit"("orderId", "createdAt");
