-- #1685: the Administrator who created an Einladungslink or a Zugangsschlüssel, by e-mail address; once that user is
-- deactivated or gets another role, both end (user-change.service.ts). Rows from before have none and end as before
ALTER TABLE users ADD COLUMN invited_by VARCHAR(255);
ALTER TABLE access_keys ADD COLUMN created_by VARCHAR(255);
