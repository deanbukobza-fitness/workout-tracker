import { prisma } from '@/lib/prisma'
import { LEVEL_LABELS } from '@/lib/level-labels'

export { LEVEL_LABELS }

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
