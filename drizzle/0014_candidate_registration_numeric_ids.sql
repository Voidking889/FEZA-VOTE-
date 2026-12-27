-- Candidate applications no longer require a preloaded voter record.
-- Keep the election + Student ID uniqueness rule to enforce one application per election.
ALTER TABLE candidates
  DROP CONSTRAINT IF EXISTS candidates_election_id_student_id_fkey;
