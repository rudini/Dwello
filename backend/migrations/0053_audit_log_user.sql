-- #1529: the e-mail address of the user who signed in or made the change; empty for entries from before the user
-- management and for those Dwello writes itself (an expired Zugangsschlüssel, a call of an AI program)
ALTER TABLE audit_log ADD COLUMN user_email VARCHAR(255);
