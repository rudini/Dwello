/**
 * #1527: the signed-in person's role, and the users page of the Administrator
 */

import { Elysia, t } from 'elysia';
import { ROLES } from '../db/schema';
import { administratorOnly, authMiddleware } from '../middleware/auth';
import { refusedWith } from '../services/coded-error';
import { acceptInvitation, addUser, changeUser, invitationEmail, listUsers, newInvitation } from '../services/user.service';

const refused = refusedWith({ EMAIL_UNUSABLE: 400, USER_EXISTS: 409, LAST_ADMINISTRATOR: 409, INVITATION_INVALID: 404, PASSWORD_TOO_SHORT: 400 });
const role = t.UnionEnum(ROLES);
const notFound = (set: { status?: number | string }) => {
	set.status = 404;
	return { error: 'User not found' };
};

export const userRoutes = new Elysia({ prefix: '/api/v1/users' })
	.use(authMiddleware)
	.get('/me', ({ user }) => ({ email: user.email, role: user.role }))
	.use(administratorOnly)
	.get('/', async () => ({ data: await listUsers() }))
	.post(
		'/',
		async ({ body, set }) => {
			try {
				const user = await addUser(body.email, body.role);
				set.status = 201;
				return user;
			} catch (error) {
				return refused(error, set);
			}
		},
		{ body: t.Object({ email: t.String({ maxLength: 255 }), role }) }
	)
	.patch(
		'/:id',
		async ({ params, body, set }) => {
			try {
				return (await changeUser(params.id, body)) ?? notFound(set);
			} catch (error) {
				return refused(error, set);
			}
		},
		{ body: t.Object({ role: t.Optional(role), active: t.Optional(t.Boolean()) }) }
	)
	.post('/:id/invitation', async ({ params, set }) => (await newInvitation(params.id)) ?? notFound(set));

/** Before the auth middleware: whoever holds an Einladungslink sets the password of its user (no session yet) */
export const invitationRoutes = new Elysia({ prefix: '/api/v1/invitations/:token' })
	.get('/', async ({ params, set }) => {
		try {
			return await invitationEmail(params.token);
		} catch (error) {
			return refused(error, set);
		}
	})
	.post(
		'/',
		async ({ params, body, set }) => {
			try {
				return await acceptInvitation(params.token, body.password);
			} catch (error) {
				return refused(error, set);
			}
		},
		{ body: t.Object({ password: t.String({ maxLength: 1024 }) }) }
	);
