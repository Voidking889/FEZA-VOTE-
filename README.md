# FEZA VOTE

A campus-separated student election platform for Feza Boys, Feza Girls and Feza Primary.

## Product specification — v2

This document is the implementation blueprint for the public website, voter journey, election results, administration and API.

### Campuses and isolation

Three independent campus elections are addressed by slug:

- `/feza-boys`
- `/feza-girls`
- `/feza-primary`

Each campus has its own voters, candidates, positions, administrators, election schedule and results. Enforce isolation on the server and in the database using the election/campus relationship (including `election_id`) on every request.

Access rules:
- A voter session is valid only for its own campus.
- An election administrator can access only their assigned campus/election.
- A super administrator can manage all campuses.
- Never rely on client-side hiding as an authorization control.

### Design system

- Dark slate background `#0f172a`, radial glow `#1e293b`; light theme `#f8fafc`.
- Feza orange `#FF6B00` for primary actions; green `#10b981` and amber `#fbbf24` as campus accents.
- Poppins typography, translucent glass panels, backdrop blur, subtle borders/shadows and drifting blurred color orbs.
- Mobile-first responsive layouts.
- Sticky glass header on all pages; campus accent is read from `elections.accent_color`.

### Public routes

- `/` — landing page with hero, animated 3D ballot box, three campus cards, election status/schedule/counts and rules link.
- `/rules` — voting, conduct and system-use guidance.
- `/[campus]` — campus home, election status/schedule, candidate registration, vote, results and positions.
- `/[campus]/register` — registration form (only while registration is open); photo preview, slogan (100 characters), manifesto; submission awaits approval.
- `/[campus]/candidates` — approved candidates grouped by position; candidate manifesto sheet.

### Voter journey

Progress indicator: 1 Sign in, 2 Ballot, 3 Review.

- `/[campus]/vote` — student ID and voting code; closed-election notice; clear errors and lockout after repeated failures.
- `/[campus]/vote/ballot` — one fieldset per position, candidate cards and optional No vote; campus-colored selection; sticky progress/review bar.
- `/[campus]/vote/review` — choices, change links, irreversible-vote warning, cast/change actions.
- `/[campus]/vote/done` — ballot animation, vote confirmation and results timing; end session; returning voters see already-voted state.

### Results policy

While an election is open, the public sees turnout only (percentage and vote count), never candidate totals. On close, publish full results automatically by writing `election_results`, setting election status to `published`, and recording `results_published_at`.

The `results_visibility` enum supports `turnout_only` (default), `live`, `after_close` and `hidden`. Enforce this policy on the server/API, not just in the UI. Campus administrators may see full live totals in their authorized dashboard.

- `/[campus]/results` — open: turnout ring, votes cast/eligible voters and closing countdown; closed/published: ranked candidates by position, vote counts, percentage bars, winner badge, abstentions and turnout; not started/hidden: explanatory message. Refresh automatically only for public turnout view.

Candidate status enum: `pending`, `approved`, `rejected`; default `pending`.

### Admin routes

- `/admin/login` — email/password login and role-based redirect.
- `/admin` — super-admin overview of all campuses and new-election action.
- `/admin/elections/new` — super-admin election creation.
- `/admin/[campus]` — campus dashboard with eligible/voted/turnout/time-left metrics, votes-per-hour chart and authorized live position totals.
- `/admin/[campus]/settings` — name, accent, schedule and results visibility.
- `/admin/[campus]/positions` — sortable positions, CRUD, max selections and abstention setting.
- `/admin/[campus]/candidates` — pending/approved/rejected review tabs and approve/reject/edit actions.
- `/admin/[campus]/voters` — search, CSV import/error report, code reset/resend, unlock and import history.
- `/admin/[campus]/control` — confirmed open/close/publish actions; close triggers publication.
- `/admin/[campus]/results` — full results, winners and CSV/PDF exports.
- `/admin/[campus]/audit` — filterable security/activity log; never record vote choices.
- `/admin/admins` — super-admin-only creation/deactivation of election administrators.

### API routes

- `POST /api/admin/login`, `POST /api/admin/logout`
- `POST /api/voter/login`
- `POST /api/vote`
- `POST /api/[campus]/candidates`
- `GET /api/[campus]/results` (must enforce `results_visibility`)
- Admin CRUD under `/api/admin/[campus]/...`; every operation verifies the authenticated administrator's election scope and role.

### Data and security requirements

- PostgreSQL is the system of record.
- One vote per eligible voter per election/position; enforce transactionally with database constraints.
- Keep ballot choices separate from voter identity and audit logs. Never expose individual choices to administrators.
- Use hashed credentials/codes, secure sessions, rate limiting, server-side validation and authorization, audit events without choices, backups and concurrency tests.
- A secret ballot requires a carefully designed anonymous credential/ballot protocol; do not claim perfect anonymity without independent security review.
- Do not use real voter data or conduct a real election until security, privacy, recovery and operational reviews are complete.

## Current implementation status

The repository currently contains the project foundation and landing page only. The routes and features above are requirements, not claims that they are already implemented. Authentication, PostgreSQL schema, ballot handling, administration and publication workflow still need to be built and tested.

## Development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Never commit production credentials, voter data, login codes or secrets to this public repository.


## Database addendum — v2.1 (apply on top of the v2 schema)

This addendum extends the earlier schema; it does not replace the existing tables or constraints.

### New enums

```sql
CREATE TYPE results_visibility AS ENUM (
  'hidden', 'turnout_only', 'live', 'after_close'
);

CREATE TYPE candidate_status AS ENUM (
  'pending', 'approved', 'rejected'
);
```

### Elections additions

Add to `elections`:

```sql
results_visibility results_visibility NOT NULL DEFAULT 'turnout_only',
registration_opens_at timestamptz,
registration_closes_at timestamptz,
CHECK (
  registration_opens_at IS NULL
  OR registration_closes_at IS NULL
  OR registration_closes_at > registration_opens_at
)
```

The election status `published` is set automatically only after closing and writing the final results.

### Candidates additions

Add to `candidates`:

```sql
status candidate_status NOT NULL DEFAULT 'pending',
reviewed_by uuid NULL REFERENCES admin_users(id),
reviewed_at timestamptz,
rejection_reason text,
submitted_at timestamptz DEFAULT now()
```

Only `approved` candidates may appear on public candidate pages or ballots. Registration must verify that `student_id` exists in `voters` for the same `election_id`. Keep the existing `UNIQUE (election_id, student_id)` constraint so a student can submit at most one candidate row per election.

### Admin login protection

Add to `admin_users`:

```sql
failed_attempts int DEFAULT 0,
locked_until timestamptz
```

Create `admin_sessions`:

```sql
CREATE TABLE admin_sessions (
  id uuid PRIMARY KEY,
  admin_id uuid NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash text UNIQUE NOT NULL,
  ip_address inet,
  user_agent text,
  created_at timestamptz,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
```

Store only a hash of the session token. Enforce expiry and revocation on every authenticated admin request.

### Voter code event history

Create `voter_code_events` to record administrative reset, resend and unlock actions:

```sql
CREATE TABLE voter_code_events (
  id uuid PRIMARY KEY,
  election_id uuid NOT NULL,
  voter_id uuid NOT NULL,
  admin_id uuid NOT NULL REFERENCES admin_users(id),
  event text NOT NULL CHECK (event IN ('reset', 'resend', 'unlock')),
  created_at timestamptz DEFAULT now(),
  FOREIGN KEY (election_id, voter_id)
    REFERENCES voters (election_id, id)
);
```

Ensure `voters(election_id, id)` has a matching UNIQUE or PRIMARY KEY constraint so the composite foreign key is valid.

### Public turnout view

Create a restricted view exposing aggregate turnout only; it must never include candidate or position vote counts:

```sql
CREATE VIEW election_turnout AS
SELECT
  election_id,
  COUNT(*) AS total_voters,
  COUNT(*) FILTER (WHERE has_voted) AS voted,
  CASE
    WHEN COUNT(*) = 0 THEN 0
    ELSE ROUND(
      100.0 * COUNT(*) FILTER (WHERE has_voted) / COUNT(*),
      2
    )
  END AS turnout_pct
FROM voters
GROUP BY election_id;
```

Grant public/API access only to this aggregate view as appropriate; do not grant public access to raw voter or vote tables.

### Results and publication transaction

Public results API behavior:
1. If status is `open` and visibility is `turnout_only`, return only the matching `election_turnout` row.
2. If status is `open` and visibility is `live`, return live candidate totals only if that override is intentionally enabled.
3. If visibility is `hidden`, do not return public results.
4. For `after_close`, do not return candidate totals until the election is closed/published.

When closing an election, use one database transaction to:
- Aggregate votes into `election_results`, including the abstain row.
- Set `is_winner` and rank for each applicable result.
- Set election status to `published` and `results_published_at = now()`.

The close operation must be idempotent and concurrency-safe so retries cannot publish duplicate result rows or race with vote submissions. Define deterministic tie handling for winners.

Admin dashboards may query live totals directly from `votes`, but every query must be scoped to the authenticated administrator's `election_id` (super admins are separately authorized).

The votes-per-hour chart reads from `ballots.cast_hour`.

### Additional vote constraints

- A trigger or server-side transactional check must reject a vote for a candidate unless that candidate's status is `approved` at cast time.
- For positions with `max_selections = 1`, enforce at most one `votes` row per `(ballot_id, position_id)`, using a database constraint/index where the schema permits.
- Keep the existing one-vote-per-voter/position safeguards and test concurrent submissions.

