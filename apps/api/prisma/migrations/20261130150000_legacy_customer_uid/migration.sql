ALTER TABLE "Customer" ADD COLUMN "legacyFirebaseUid" TEXT;
CREATE UNIQUE INDEX "Customer_legacyFirebaseUid_key" ON "Customer"("legacyFirebaseUid");
