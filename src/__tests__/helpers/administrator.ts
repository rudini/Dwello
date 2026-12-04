/** #1527: the signed-in Administrator of a page's load or action, as hooks.server.ts sets it */
export const administrator = {
	user: {
		sub: 'admin',
		email: 'admin@example.com',
		name: 'Admin',
		provider: 'local',
		signedInAt: 0,
		role: 'administrator' as const
	}
};
