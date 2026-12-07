-- #1528: the role Betrachter (viewer) reads every page and changes nothing (middleware/roles.ts)
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('administrator', 'manager', 'viewer'));
