import { boolean, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

// #1527: the roles of a user; #1528: the Betrachter ('viewer') only reads
export const ROLES = ['administrator', 'manager', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

// #1527: who may use Dwello and with which role; the Einladungslink only as SHA-256 hash (user.service.ts)
export const users = pgTable('users', {
	id: uuid('id').defaultRandom().primaryKey(),
	email: varchar('email', { length: 255 }).notNull().unique(),
	role: varchar('role', { length: 20 }).$type<Role>().notNull(),
	active: boolean('active').notNull().default(true),
	invitationHash: text('invitation_hash'),
	invitationExpiresAt: timestamp('invitation_expires_at', { withTimezone: true }),
	// #1685: the Administrator who made the Einladungslink; cleared with it
	invitedBy: varchar('invited_by', { length: 255 }),
	// the last deactivation: a session that began before it does not hold (middleware/roles.ts)
	sessionsFrom: timestamp('sessions_from', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});
