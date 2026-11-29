CREATE TYPE "Role" AS ENUM ('customer', 'admin', 'superadmin');
CREATE TABLE "Customer" (
 "id" UUID NOT NULL PRIMARY KEY,
 "email" TEXT NOT NULL UNIQUE,
 "passwordHash" TEXT NOT NULL,
 "verifiedAt" TIMESTAMP(3),
 "disabled" BOOLEAN NOT NULL DEFAULT false,
 "role" "Role" NOT NULL DEFAULT 'customer',
 "locale" VARCHAR(2) NOT NULL DEFAULT 'bg' CHECK ("locale" IN ('bg', 'en')),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "RoleAudit" (
 "id" UUID NOT NULL PRIMARY KEY,
 "actorId" TEXT NOT NULL,
 "targetId" UUID NOT NULL,
 "previousRole" "Role" NOT NULL,
 "nextRole" "Role" NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "RoleAudit_targetId_createdAt_idx" ON "RoleAudit"("targetId", "createdAt");

CREATE TABLE "Session" (
 "tokenHash" CHAR(64) NOT NULL PRIMARY KEY,
 "customerId" UUID NOT NULL REFERENCES "Customer"("id") ON DELETE CASCADE,
 "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "Session_customerId_idx" ON "Session"("customerId");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE TABLE "AuthChallenge" (
 "tokenHash" CHAR(64) NOT NULL PRIMARY KEY,
 "customerId" UUID NOT NULL REFERENCES "Customer"("id") ON DELETE CASCADE,
 "kind" TEXT NOT NULL CHECK ("kind" IN ('verify', 'reset')),
 "expiresAt" TIMESTAMP(3) NOT NULL,
 UNIQUE("customerId", "kind")
);
