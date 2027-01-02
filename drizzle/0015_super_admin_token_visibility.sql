-- Keep the original hash for secure token validation while allowing
-- authenticated super admins to view the issued token inventory.
-- Existing rows remain NULL because their original values cannot be recovered.
ALTER TABLE voting_tokens
  ADD COLUMN IF NOT EXISTS token_value text;

CREATE UNIQUE INDEX IF NOT EXISTS voting_tokens_token_value_unique_idx
  ON voting_tokens(token_value)
  WHERE token_value IS NOT NULL;
