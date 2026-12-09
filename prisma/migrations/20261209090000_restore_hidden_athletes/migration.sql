-- Every hidden athlete becomes active again (the studio's choice: nobody
-- training should ever be missing from the kiosk). From here on only an
-- admin hides anyone - the BoostApp sync no longer does.
UPDATE "User"
SET "isActive" = true,
    "autoHidden" = false,
    "boostInactiveSince" = NULL
WHERE "role" = 'ATHLETE'
  AND "isActive" = false;
