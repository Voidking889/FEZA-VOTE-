-- Campus-scoped one-time voting token inventory.
-- Each election may issue at most 600 tokens for its campus.
CREATE TABLE voting_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL,
  campus_id uuid NOT NULL,
  token_hash text NOT NULL UNIQUE,
  token_suffix text NOT NULL CHECK (token_suffix IN ('febo', 'fegi', 'fepri')),
  generated_by uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  generated_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz,
  FOREIGN KEY (election_id, campus_id) REFERENCES elections(id, campus_id) ON DELETE CASCADE
);

CREATE INDEX voting_tokens_election_usage_idx
  ON voting_tokens(election_id, used_at);

CREATE INDEX voting_tokens_campus_election_idx
  ON voting_tokens(campus_id, election_id);
