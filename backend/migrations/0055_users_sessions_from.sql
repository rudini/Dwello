-- A session that began before a user was deactivated stays ended after the user is active again: the time of the last
-- deactivation; a session holds only when it began later (middleware/roles.ts)
ALTER TABLE users ADD COLUMN sessions_from TIMESTAMPTZ;
