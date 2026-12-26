CREATE TABLE campus_admin_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id uuid NOT NULL REFERENCES campuses(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
  username text NOT NULL CHECK (username ~ '^[a-z0-9_-]{3,40}$'),
  email text NOT NULL,
  password_hash text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX campus_admin_applications_pending_email_unique
  ON campus_admin_applications (lower(email)) WHERE status = 'pending';
CREATE UNIQUE INDEX campus_admin_applications_pending_username_unique
  ON campus_admin_applications (username) WHERE status = 'pending';
CREATE INDEX campus_admin_applications_review_idx
  ON campus_admin_applications (status, created_at DESC);
