import { prisma } from '@/lib/prisma'

// Fixed, studio-wide levels - the 5th strengthlevel.com tier (Elite) is
// dropped on purpose, it's too far from what's relevant for studio athletes
export const LEVEL_LABELS = ['מתאמנת', 'מבינה עניין', 'מתקדמת', 'מקצוענית']

// Gives an exercise the studio's level placeholders (thresholds set later
// per exercise) - for exercises that arrive from workout-builder
export async function ensureDefaultBenchmarks(exerciseId: string) {
  await prisma.$transaction(
    LEVEL_LABELS.map((label, i) =>
      prisma.benchmark.upsert({
        where: { exerciseId_levelOrder: { exerciseId, levelOrder: i + 1 } },
        update: {},
        create: { exerciseId, label, minWeight: 0, levelOrder: i + 1 },
      })
    )
  )
}
