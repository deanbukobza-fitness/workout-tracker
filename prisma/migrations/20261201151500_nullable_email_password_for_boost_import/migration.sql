-- AlterTable: email and passwordHash become nullable - a bulk-imported
-- BoostApp customer is a real row before she claims it with credentials.
ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;
