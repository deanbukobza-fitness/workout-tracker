-- CreateEnum
CREATE TYPE "EquipmentType" AS ENUM ('BARBELL_OLYMPIC', 'BARBELL_SHORT', 'DUMBBELL', 'KETTLEBELL', 'CABLE', 'BODYWEIGHT', 'BAND');

-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN     "equipment" "EquipmentType",
ADD COLUMN     "bandAssists" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "WorkoutSet" ADD COLUMN     "bands" TEXT[] DEFAULT ARRAY[]::TEXT[];
