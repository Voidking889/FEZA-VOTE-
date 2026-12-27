ALTER TABLE candidates
  ADD COLUMN application_access_hash text,
  ADD COLUMN withdrawn_at timestamptz;

CREATE TABLE election_registration_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('open','close')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  request_note text CHECK (request_note IS NULL OR char_length(request_note) <= 500),
  reviewed_by uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX election_registration_requests_one_pending_per_action
  ON election_registration_requests(election_id, action) WHERE status = 'pending';
CREATE INDEX election_registration_requests_review_queue
  ON election_registration_requests(status, created_at DESC);
