-- FEZA VOTE initial PostgreSQL schema
-- Apply to a NEW empty database. Never run against production voter data without a reviewed migration plan.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE election_status AS ENUM ('draft', 'scheduled', 'open', 'closed', 'published', 'cancelled');
CREATE TYPE results_visibility AS ENUM ('hidden', 'turnout_only', 'live', 'after_close');
CREATE TYPE candidate_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE admin_role AS ENUM ('super_admin', 'election_admin');

CREATE TABLE campuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug IN ('feza-boys', 'feza-girls', 'feza-primary')),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE elections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id uuid NOT NULL REFERENCES campuses(id),
  name text NOT NULL,
  status election_status NOT NULL DEFAULT 'draft',
  accent_color text NOT NULL DEFAULT '#FF6B00',
  opens_at timestamptz,
  closes_at timestamptz,
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  results_visibility results_visibility NOT NULL DEFAULT 'turnout_only',
  results_published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (closes_at IS NULL OR opens_at IS NULL OR closes_at > opens_at),
  CHECK (registration_closes_at IS NULL OR registration_opens_at IS NULL OR registration_closes_at > registration_opens_at),
  UNIQUE (id, campus_id)
);

CREATE INDEX elections_campus_status_idx ON elections(campus_id, status);

CREATE TABLE admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid REFERENCES elections(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role admin_role NOT NULL DEFAULT 'election_admin',
  is_active boolean NOT NULL DEFAULT true,
  failed_attempts int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((role = 'super_admin' AND election_id IS NULL) OR (role = 'election_admin' AND election_id IS NOT NULL))
);

CREATE TABLE admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  ip_address inet,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX admin_sessions_admin_active_idx ON admin_sessions(admin_id, expires_at) WHERE revoked_at IS NULL;

CREATE TABLE positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  display_order int NOT NULL DEFAULT 0,
  max_selections int NOT NULL DEFAULT 1 CHECK (max_selections > 0),
  allow_abstain boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, election_id),
  UNIQUE (election_id, title)
);

CREATE TABLE voters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  student_id text NOT NULL,
  full_name text NOT NULL,
  voting_code_hash text NOT NULL,
  has_voted boolean NOT NULL DEFAULT false,
  failed_attempts int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  code_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (election_id, student_id),
  UNIQUE (election_id, id)
);
CREATE INDEX voters_election_voted_idx ON voters(election_id, has_voted);

CREATE TABLE candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  student_id text NOT NULL,
  position_id uuid NOT NULL,
  full_name text NOT NULL,
  photo_url text,
  slogan varchar(100),
  manifesto text,
  status candidate_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES admin_users(id),
  reviewed_at timestamptz,
  rejection_reason text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (position_id, election_id) REFERENCES positions(id, election_id) ON DELETE CASCADE,
  FOREIGN KEY (election_id, student_id) REFERENCES voters(election_id, student_id) ON DELETE CASCADE,
  UNIQUE (election_id, student_id),
  UNIQUE (id, election_id, position_id)
);
CREATE INDEX candidates_public_idx ON candidates(election_id, position_id) WHERE status = 'approved';

-- Ballots deliberately contain no voter_id. The application must issue and consume
-- one-time anonymous voting credentials so identity and selections are not joined.
CREATE TABLE ballots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  cast_at timestamptz NOT NULL DEFAULT now(),
  cast_hour timestamptz NOT NULL DEFAULT date_trunc('hour', now()),
  receipt_hash text NOT NULL UNIQUE,
  UNIQUE (id, election_id)
);
CREATE INDEX ballots_election_cast_hour_idx ON ballots(election_id, cast_hour);

CREATE TABLE votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL,
  ballot_id uuid NOT NULL,
  position_id uuid NOT NULL,
  candidate_id uuid,
  is_abstain boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (ballot_id, election_id) REFERENCES ballots(id, election_id) ON DELETE CASCADE,
  FOREIGN KEY (position_id, election_id) REFERENCES positions(id, election_id) ON DELETE CASCADE,
  FOREIGN KEY (candidate_id, election_id, position_id) REFERENCES candidates(id, election_id, position_id),
  CHECK ((is_abstain AND candidate_id IS NULL) OR (NOT is_abstain AND candidate_id IS NOT NULL)),
  UNIQUE (ballot_id, position_id, candidate_id)
);
CREATE INDEX votes_results_idx ON votes(election_id, position_id, candidate_id);

CREATE TABLE election_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  position_id uuid NOT NULL,
  candidate_id uuid,
  is_abstain boolean NOT NULL DEFAULT false,
  vote_count bigint NOT NULL DEFAULT 0 CHECK (vote_count >= 0),
  vote_percentage numeric(7,4) NOT NULL DEFAULT 0,
  rank int,
  is_winner boolean NOT NULL DEFAULT false,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (position_id, election_id) REFERENCES positions(id, election_id) ON DELETE CASCADE,
  FOREIGN KEY (candidate_id, election_id, position_id) REFERENCES candidates(id, election_id, position_id),
  CHECK ((is_abstain AND candidate_id IS NULL) OR (NOT is_abstain AND candidate_id IS NOT NULL)),
  UNIQUE (election_id, position_id, candidate_id, is_abstain)
);

CREATE UNIQUE INDEX election_results_candidate_unique_idx
  ON election_results(election_id, position_id, candidate_id)
  WHERE candidate_id IS NOT NULL;
CREATE UNIQUE INDEX election_results_abstain_unique_idx
  ON election_results(election_id, position_id)
  WHERE is_abstain;

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid REFERENCES elections(id) ON DELETE SET NULL,
  admin_id uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('admin', 'system', 'voter')),
  event text NOT NULL,
  target_type text,
  target_id uuid,
  ip_address inet,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_election_created_idx ON audit_logs(election_id, created_at DESC);

CREATE TABLE voter_code_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  election_id uuid NOT NULL,
  voter_id uuid NOT NULL,
  admin_id uuid NOT NULL REFERENCES admin_users(id),
  event text NOT NULL CHECK (event IN ('reset', 'resend', 'unlock')),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (election_id, voter_id) REFERENCES voters(election_id, id)
);
CREATE INDEX voter_code_events_voter_idx ON voter_code_events(election_id, voter_id, created_at DESC);

CREATE VIEW election_turnout AS
SELECT
  e.id AS election_id,
  COUNT(v.id)::bigint AS total_voters,
  COUNT(v.id) FILTER (WHERE v.has_voted)::bigint AS voted,
  CASE WHEN COUNT(v.id) = 0 THEN 0::numeric
    ELSE ROUND(100.0 * COUNT(v.id) FILTER (WHERE v.has_voted) / COUNT(v.id), 2)
  END AS turnout_pct
FROM elections e
LEFT JOIN voters v ON v.election_id = e.id
GROUP BY e.id;

-- Public database role should receive SELECT only on a carefully scoped API/view,
-- never on voters, ballots, votes, admin_sessions, or audit_logs.

-- Enforce ballot rules at the database boundary. Multiple selections are allowed
-- only up to positions.max_selections; abstention is exclusive for that position.
ALTER TABLE votes DROP CONSTRAINT votes_ballot_id_position_id_key;

CREATE UNIQUE INDEX votes_one_choice_per_position_idx
  ON votes(ballot_id, position_id)
  WHERE is_abstain OR candidate_id IS NOT NULL;
-- The trigger below handles configurable max_selections; the index above protects
-- the common single-choice case only where the position is configured as single-choice.
DROP INDEX votes_one_choice_per_position_idx;

CREATE OR REPLACE FUNCTION enforce_vote_rules()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  configured_max int;
  configured_abstain boolean;
  current_count int;
  already_abstained boolean;
BEGIN
  PERFORM 1 FROM elections
  WHERE id = NEW.election_id AND status = 'open'
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Election is not open for voting';
  END IF;

  PERFORM 1 FROM ballots
  WHERE id = NEW.ballot_id AND election_id = NEW.election_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ballot does not belong to this election';
  END IF;

  SELECT max_selections, allow_abstain
    INTO configured_max, configured_abstain
  FROM positions
  WHERE id = NEW.position_id AND election_id = NEW.election_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Position does not belong to this election';
  END IF;

  IF NEW.is_abstain THEN
    IF NOT configured_abstain THEN
      RAISE EXCEPTION 'Abstention is not allowed for this position';
    END IF;
    IF EXISTS (
      SELECT 1 FROM votes
      WHERE ballot_id = NEW.ballot_id AND position_id = NEW.position_id
    ) THEN
      RAISE EXCEPTION 'Cannot abstain after selecting a candidate';
    END IF;
  ELSE
    IF NOT EXISTS (
      SELECT 1 FROM candidates
      WHERE id = NEW.candidate_id
        AND election_id = NEW.election_id
        AND position_id = NEW.position_id
        AND status = 'approved'
    ) THEN
      RAISE EXCEPTION 'Candidate is not approved for this position';
    END IF;
    IF EXISTS (
      SELECT 1 FROM votes
      WHERE ballot_id = NEW.ballot_id
        AND position_id = NEW.position_id
        AND is_abstain
    ) THEN
      RAISE EXCEPTION 'Cannot select a candidate after abstaining';
    END IF;
  END IF;

  SELECT COUNT(*) INTO current_count
  FROM votes
  WHERE ballot_id = NEW.ballot_id AND position_id = NEW.position_id;

  IF current_count >= configured_max THEN
    RAISE EXCEPTION 'Maximum selections reached for this position';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER votes_enforce_rules_before_insert
BEFORE INSERT ON votes
FOR EACH ROW EXECUTE FUNCTION enforce_vote_rules();

-- The trigger serializes inserts by locking the ballot row, enforcing the
-- max_selections rule without an invalid cross-table partial-index predicate.
