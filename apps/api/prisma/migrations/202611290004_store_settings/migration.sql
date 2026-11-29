CREATE TABLE "StoreSettings" (
  "id" INTEGER NOT NULL PRIMARY KEY DEFAULT 1 CHECK ("id" = 1),
  "contactEmail" TEXT
);
INSERT INTO "StoreSettings" ("id", "contactEmail") VALUES (1, NULL);
