-- AlterTable: soft-delete flag for athletes - "deleting" one from
-- /admin/athletes hides her (and blocks login) without losing her history.
ALTER TABLE "User" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;
