-- Data only, no schema change.
-- Until now a workout was created as soon as an exercise screen opened, so
-- opening one and leaving without saving left an empty workout (no sets)
-- that still counted as a workout. Workouts are now created on the first
-- save; this removes the empty ones left from before. A workout with no
-- sets holds no performance data. Ones from the last hour are kept, in case
-- someone is on that screen right now.
DELETE FROM "WorkoutSession" ws
WHERE NOT EXISTS (SELECT 1 FROM "WorkoutSet" s WHERE s."sessionId" = ws.id)
  AND ws."loggedAt" < now() - interval '1 hour';
