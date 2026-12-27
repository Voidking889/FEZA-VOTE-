-- Allow permanent campus-admin deletion without deleting election or operational history.
-- References to deleted administrators become anonymous; operational records remain.

ALTER TABLE election_close_requests ALTER COLUMN requested_by DROP NOT NULL;
ALTER TABLE election_close_requests DROP CONSTRAINT IF EXISTS election_close_requests_requested_by_fkey;
ALTER TABLE election_close_requests ADD CONSTRAINT election_close_requests_requested_by_fkey
  FOREIGN KEY (requested_by) REFERENCES admin_users(id) ON DELETE SET NULL;

ALTER TABLE election_registration_requests ALTER COLUMN requested_by DROP NOT NULL;
ALTER TABLE election_registration_requests DROP CONSTRAINT IF EXISTS election_registration_requests_requested_by_fkey;
ALTER TABLE election_registration_requests ADD CONSTRAINT election_registration_requests_requested_by_fkey
  FOREIGN KEY (requested_by) REFERENCES admin_users(id) ON DELETE SET NULL;

ALTER TABLE election_open_requests ALTER COLUMN requested_by DROP NOT NULL;
ALTER TABLE election_open_requests DROP CONSTRAINT IF EXISTS election_open_requests_requested_by_fkey;
ALTER TABLE election_open_requests ADD CONSTRAINT election_open_requests_requested_by_fkey
  FOREIGN KEY (requested_by) REFERENCES admin_users(id) ON DELETE SET NULL;

ALTER TABLE voter_code_events ALTER COLUMN admin_id DROP NOT NULL;
ALTER TABLE voter_code_events DROP CONSTRAINT IF EXISTS voter_code_events_admin_id_fkey;
ALTER TABLE voter_code_events ADD CONSTRAINT voter_code_events_admin_id_fkey
  FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE SET NULL;

ALTER TABLE candidates DROP CONSTRAINT IF EXISTS candidates_reviewed_by_fkey;
ALTER TABLE candidates ADD CONSTRAINT candidates_reviewed_by_fkey
  FOREIGN KEY (reviewed_by) REFERENCES admin_users(id) ON DELETE SET NULL;
