-- Atomic, idempotent close-and-publish operation.
-- Call this function from the authorized admin close action.
CREATE OR REPLACE FUNCTION close_and_publish_election(p_election_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  current_status election_status;
BEGIN
  SELECT status INTO current_status
  FROM elections
  WHERE id = p_election_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Election not found';
  END IF;

  IF current_status = 'published' THEN
    RETURN;
  END IF;

  IF current_status NOT IN ('open', 'closed') THEN
    RAISE EXCEPTION 'Only an open or already-closed election can be published';
  END IF;

  UPDATE elections
  SET status = 'closed', updated_at = now()
  WHERE id = p_election_id;

  DELETE FROM election_results WHERE election_id = p_election_id;

  WITH position_totals AS (
    SELECT p.id AS position_id,
           COUNT(v.id)::bigint AS total_votes
    FROM positions p
    LEFT JOIN votes v
      ON v.position_id = p.id
     AND v.election_id = p_election_id
    WHERE p.election_id = p_election_id
    GROUP BY p.id
  ),
  candidate_counts AS (
    SELECT c.id AS candidate_id,
           c.position_id,
           COALESCE(COUNT(v.id), 0)::bigint AS vote_count,
           pt.total_votes
    FROM candidates c
    JOIN position_totals pt ON pt.position_id = c.position_id
    LEFT JOIN votes v
      ON v.candidate_id = c.id
     AND v.position_id = c.position_id
     AND v.election_id = p_election_id
    WHERE c.election_id = p_election_id
      AND c.status = 'approved'
    GROUP BY c.id, c.position_id, pt.total_votes
  ),
  ranked AS (
    SELECT *,
      DENSE_RANK() OVER (
        PARTITION BY position_id ORDER BY vote_count DESC
      ) AS candidate_rank
    FROM candidate_counts
  )
  INSERT INTO election_results (
    election_id, position_id, candidate_id, is_abstain,
    vote_count, vote_percentage, rank, is_winner, calculated_at
  )
  SELECT p_election_id, position_id, candidate_id, false,
         vote_count,
         CASE WHEN total_votes = 0 THEN 0
              ELSE ROUND(100.0 * vote_count / total_votes, 4) END,
         candidate_rank,
         (candidate_rank = 1 AND vote_count > 0),
         now()
  FROM ranked
  ON CONFLICT DO UPDATE SET
    vote_count = EXCLUDED.vote_count,
    vote_percentage = EXCLUDED.vote_percentage,
    rank = EXCLUDED.rank,
    is_winner = EXCLUDED.is_winner,
    calculated_at = EXCLUDED.calculated_at;

  INSERT INTO election_results (
    election_id, position_id, candidate_id, is_abstain,
    vote_count, vote_percentage, rank, is_winner, calculated_at
  )
  SELECT p_election_id, p.id, NULL, true,
         COUNT(v.id)::bigint,
         CASE WHEN pt.total_votes = 0 THEN 0
              ELSE ROUND(100.0 * COUNT(v.id) / pt.total_votes, 4) END,
         NULL, false, now()
  FROM positions p
  JOIN position_totals pt ON pt.position_id = p.id
  LEFT JOIN votes v
    ON v.position_id = p.id
   AND v.election_id = p_election_id
   AND v.is_abstain
  WHERE p.election_id = p_election_id
    AND p.allow_abstain
  GROUP BY p.id, pt.total_votes
  ON CONFLICT DO UPDATE SET
    vote_count = EXCLUDED.vote_count,
    vote_percentage = EXCLUDED.vote_percentage,
    calculated_at = EXCLUDED.calculated_at;

  UPDATE elections
  SET status = 'published',
      results_published_at = now(),
      updated_at = now()
  WHERE id = p_election_id;
END;
$$;

-- Make the public turnout view usable without granting raw voter access.
-- Apply grants to a dedicated API database role after creating that role.
