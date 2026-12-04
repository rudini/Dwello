-- #1527: the people who may use Dwello, with their role. An address the operator lists in ALLOWED_EMAILS gets its row
-- at its first sign-in (middleware/auth.ts); the Konten mit Passwort of an existing installation are its Administrators.
-- The Einladungslink is kept only as SHA-256 hash; a new one replaces the old one.
CREATE TABLE users (
	id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	email VARCHAR(255) NOT NULL UNIQUE,
	role VARCHAR(20) NOT NULL CHECK (role IN ('administrator', 'verwalter')),
	active BOOLEAN NOT NULL DEFAULT true,
	invitation_hash TEXT,
	invitation_expires_at TIMESTAMPTZ,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO users (email, role) SELECT email, 'administrator' FROM local_accounts;
