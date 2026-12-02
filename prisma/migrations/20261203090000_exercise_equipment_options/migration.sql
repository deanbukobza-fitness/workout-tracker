-- An exercise can now be performed with several kinds of equipment: the
-- single nullable column becomes a list, keeping any type already assigned.
ALTER TABLE "Exercise" ALTER COLUMN "equipment" TYPE "EquipmentType"[]
  USING CASE WHEN "equipment" IS NULL THEN ARRAY[]::"EquipmentType"[] ELSE ARRAY["equipment"] END;
ALTER TABLE "Exercise" ALTER COLUMN "equipment" SET DEFAULT ARRAY[]::"EquipmentType"[];
ALTER TABLE "Exercise" ALTER COLUMN "equipment" SET NOT NULL;

-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN     "compareByTotal" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "WorkoutSet" ADD COLUMN     "equipment" "EquipmentType";
