-- CreateTable
CREATE TABLE "SyncStatus" (
    "kind" TEXT NOT NULL,
    "lastRunAt" TIMESTAMP(3) NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "created" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,

    CONSTRAINT "SyncStatus_pkey" PRIMARY KEY ("kind")
);
