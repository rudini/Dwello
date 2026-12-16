-- #1701: a session ended with «Abmelden»: its identifier, refused from then on, also a copy of the session
-- (middleware/auth.ts); a row goes once every session it names has expired: the sign-out plus the session's lifetime
CREATE TABLE ended_sessions (
	sid UUID PRIMARY KEY,
	ended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	expires_at TIMESTAMPTZ NOT NULL
);
