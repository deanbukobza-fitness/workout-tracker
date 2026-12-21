-- CreateTable
CREATE TABLE "DailyPlanExercise" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "position" INTEGER NOT NULL,
    "stationNumber" INTEGER NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyPlanExercise_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DailyPlanExercise_date_idx" ON "DailyPlanExercise"("date");

-- CreateIndex
CREATE UNIQUE INDEX "DailyPlanExercise_date_position_key" ON "DailyPlanExercise"("date", "position");

-- AddForeignKey
ALTER TABLE "DailyPlanExercise" ADD CONSTRAINT "DailyPlanExercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;
