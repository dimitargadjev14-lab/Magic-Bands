CREATE TABLE "CheckoutQuote" (
  "id" UUID PRIMARY KEY, "customerId" UUID, "input" JSONB NOT NULL, "quote" JSONB NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "CheckoutQuote_expiresAt_idx" ON "CheckoutQuote"("expiresAt");
CREATE TABLE "ShopOrder" (
  "id" UUID PRIMARY KEY, "quoteId" UUID NOT NULL UNIQUE, "accessHash" CHAR(64) NOT NULL UNIQUE,
  "customerId" UUID, "input" JSONB NOT NULL, "quote" JSONB NOT NULL, "reserved" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending','confirmed','cancelled','expired')),
  "paymentStatus" TEXT NOT NULL DEFAULT 'unpaid' CHECK ("paymentStatus" IN ('unpaid','paid','refunded')),
  "shipmentStatus" TEXT NOT NULL DEFAULT 'unprepared' CHECK ("shipmentStatus" IN ('unprepared','prepared','shipped','delivered','returned')),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "ShopOrder_status_expiresAt_idx" ON "ShopOrder"("status","expiresAt");
CREATE INDEX "ShopOrder_customerId_createdAt_idx" ON "ShopOrder"("customerId","createdAt");
CREATE TABLE "OrderOutbox" (
  "id" TEXT PRIMARY KEY, "orderId" UUID NOT NULL, "event" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0, "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sentAt" TIMESTAMP(3), "lease" TEXT
);
CREATE INDEX "OrderOutbox_sentAt_availableAt_idx" ON "OrderOutbox"("sentAt","availableAt");
