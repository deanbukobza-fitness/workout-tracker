-- AlterTable
ALTER TABLE "User" ADD COLUMN "autoHidden" BOOLEAN NOT NULL DEFAULT false;

-- Accounts the old subscription sync hid on its own (unclaimed, subscription
-- inactive past the grace period). Accounts an admin hid stay manual.
UPDATE "User"
SET "autoHidden" = true
WHERE "isActive" = false
  AND "boostInactiveSince" IS NOT NULL
  AND "passwordHash" IS NULL;
