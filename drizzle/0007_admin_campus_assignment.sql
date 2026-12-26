-- Allow campus administrators to be assigned before an election exists.
-- Existing election administrators are backfilled from their current election.
ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS campus_id uuid REFERENCES campuses(id) ON DELETE CASCADE;

UPDATE admin_users a
SET campus_id = e.campus_id
FROM elections e
WHERE a.election_id = e.id
  AND a.campus_id IS NULL
  AND a.role = 'election_admin';

ALTER TABLE admin_users DROP CONSTRAINT IF EXISTS admin_users_check;
ALTER TABLE admin_users
  ADD CONSTRAINT admin_users_campus_scope_check CHECK (
    (role = 'super_admin' AND election_id IS NULL AND campus_id IS NULL)
    OR
    (role = 'election_admin' AND campus_id IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS admin_users_campus_idx ON admin_users(campus_id);
