-- Secure, single-use password recovery tokens for campus administrators.
CREATE TABLE IF NOT EXISTS admin_password_resets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  request_ip inet
);
CREATE INDEX IF NOT EXISTS admin_password_resets_admin_created_idx
  ON admin_password_resets(admin_id, created_at DESC);
CREATE INDEX IF NOT EXISTS admin_password_resets_expiry_idx
  ON admin_password_resets(expires_at);
