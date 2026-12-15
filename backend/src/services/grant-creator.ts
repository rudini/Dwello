/**
 * #1685: an Einladungslink or a Zugangsschlüssel holds only while the Administrator who made it is one. Checked where it
 * is used, so one made while that Administrator lost the role holds no more than the others (security review)
 */

import { sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

/** True while `creator` (an address column) names an active Administrator, or none (made before #1685) */
export const madeByAdministrator = (creator: AnyPgColumn) =>
	sql`(${creator} is null or exists (select 1 from users as maker where maker.email = ${creator} and maker.active and maker.role = 'administrator'))`;
