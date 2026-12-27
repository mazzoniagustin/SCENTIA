-- Restauraciones de racha ("comodín"): un día cubierto por persona. Cupo de 3 por mes calendario (lo valida el servidor).
-- Aditivo: crea una tabla nueva, no modifica filas existentes.
-- `day` = día cubierto ("YYYY-MM-DD", hora de Buenos Aires); `month` = "YYYY-MM" en que se usó el comodín (cupo).
-- Prisma no conoce los CHECK: se aplican a mano con este archivo (no con `db push`).
-- Sin políticas de RLS, como el resto del esquema: solo accede el servidor.
-- Aplicar dentro de una transacción, con respaldo previo (npx tsx scripts/backup-db.ts).

BEGIN;

CREATE TABLE "StreakRestore" (
  "userId"    TEXT         NOT NULL,
  "day"       TEXT         NOT NULL,
  "month"     TEXT         NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StreakRestore_pkey" PRIMARY KEY ("userId", "day"),
  CONSTRAINT "StreakRestore_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "StreakRestore_day_format" CHECK ("day" ~ '^\d{4}-\d{2}-\d{2}$'),
  CONSTRAINT "StreakRestore_month_format" CHECK ("month" ~ '^\d{4}-\d{2}$')
);

CREATE INDEX "StreakRestore_userId_month_idx" ON "StreakRestore" ("userId", "month");

ALTER TABLE "StreakRestore" ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Reversión:
--   BEGIN;
--   DROP TABLE "StreakRestore";
--   COMMIT;
