import { Elysia } from 'elysia';
import { authMiddleware } from '../middleware/auth';
import { endSession } from '../services/session.service';

/** #1701: «Abmelden» ends the session on the server; a session from before has no identifier and ends with its cookie */
export const sessionRoutes = new Elysia({ prefix: '/api/v1/auth/logout' }).use(authMiddleware).post('/', async ({ user }) => {
	if (user.sid) await endSession(user.sid, user.lifetime);
	return { ended: Boolean(user.sid) };
});
