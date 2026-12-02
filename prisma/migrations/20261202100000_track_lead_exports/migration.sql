BEGIN;

-- One record per transfer of saved leads to Studio Fi (email, download or marked by hand).
CREATE TABLE IF NOT EXISTS "LeadExport" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "mode" VARCHAR(20) NOT NULL,
  "requestId" VARCHAR(64) NOT NULL,
  "count" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LeadExport_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LeadExport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "LeadExport_requestId_key" ON "LeadExport"("requestId");
CREATE INDEX IF NOT EXISTS "LeadExport_userId_createdAt_idx" ON "LeadExport"("userId", "createdAt");

-- A saved lead remembers the first export that included it. Existing leads start as not exported.
ALTER TABLE "SavedLead" ADD COLUMN IF NOT EXISTS "exportedAt" TIMESTAMP(3);
ALTER TABLE "SavedLead" ADD COLUMN IF NOT EXISTS "exportId" TEXT;
CREATE INDEX IF NOT EXISTS "SavedLead_exportedAt_idx" ON "SavedLead"("exportedAt");
CREATE INDEX IF NOT EXISTS "SavedLead_exportId_idx" ON "SavedLead"("exportId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SavedLead_exportId_fkey') THEN
    ALTER TABLE "SavedLead" ADD CONSTRAINT "SavedLead_exportId_fkey"
      FOREIGN KEY ("exportId") REFERENCES "LeadExport"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
