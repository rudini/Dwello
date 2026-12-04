/**
 * Configuration Routes
 * API endpoints for application configuration management
 */

import { Elysia, t } from 'elysia';
import {
	getAllConfig,
	creditorMissing,
	getConfig,
	setConfig,
	setMultipleConfig,
	deleteConfig,
	CONFIG_KEYS,
	type ConfigKey
} from '../services/config.service';
import { authMiddleware, onlyAdministrator } from '../middleware/auth';
import { errorBody, fieldsRefused } from '../services/coded-error';
import { askingWhenSwitched } from '../services/update.service';
import { paymentPartWarning } from '../services/statement-pdf.service';

// #1527: every stored setting is on «Absender und Konto», the Administrator's; the search for new versions
// («Einstellungen» › «Updates») is everyone's
const senderFields = ({ user, status }: { user: { role: string }; status: (code: 403, body: typeof onlyAdministrator) => unknown }, keys: string[]) =>
	user.role !== 'administrator' && keys.some((key) => key !== 'update_check') ? status(403, onlyAdministrator) : undefined;

export const configRoutes = new Elysia({ prefix: '/api/v1/config' })
	.use(authMiddleware)
	// Get all configuration values
	.get('/', async () => {
		const config = await getAllConfig();
		return {
			data: config,
			keys: Object.keys(CONFIG_KEYS),
			// #690: what the stored IBAN lacks, by the rule of the save; the settings mark it on opening
			creditorMissing: await creditorMissing({ iban: config.iban ?? '' }),
			// the warning of a statement with a Zahlteil: whose address is incomplete (review 690-1 C-1, Weber 690 W-1, W-2)
			paymentPartWarning: await paymentPartWarning()
		};
	})

	// Get a single configuration value
	.get(
		'/:key',
		async ({ params, set }) => {
			if (!(params.key in CONFIG_KEYS)) {
				set.status = 404;
				return { error: `Unknown configuration key: ${params.key}` };
			}

			const value = await getConfig(params.key as ConfigKey);
			const configDef = CONFIG_KEYS[params.key as ConfigKey];

			return {
				key: params.key,
				value,
				type: configDef.type,
				default: configDef.default
			};
		},
		{
			params: t.Object({
				key: t.String()
			})
		}
	)

	// Update all configuration values at once
	.put(
		'/',
		async ({ body, set }) => {
			const { account_holder_separate: separate, ...typed } = body;
			// #1453: a switched search for new versions asks GitHub at once
			const refused = await askingWhenSwitched(typed.update_check, () =>
				setMultipleConfig(typed as Partial<Record<ConfigKey, string>>, separate === 'true')
			);
			if (refused.length) {
				set.status = 400;
				return fieldsRefused(refused);
			}

			const updatedConfig = await getAllConfig();
			return {
				message: 'Configuration updated',
				data: updatedConfig
			};
		},
		{
			beforeHandle: (context) => senderFields(context, Object.keys(context.body)),
			body: t.Object({
				management_fee_pct: t.Optional(t.String()),
				default_heating_profile_id: t.Optional(t.String()),
				default_distribution_key_id: t.Optional(t.String()),
				company_name: t.Optional(t.String()),
				company_address: t.Optional(t.String()),
				company_postal_code: t.Optional(t.String()),
				company_city: t.Optional(t.String()),
				company_phone: t.Optional(t.String()),
				company_email: t.Optional(t.String()),
				iban: t.Optional(t.String()),
				account_holder_name: t.Optional(t.String()),
				account_holder_address: t.Optional(t.String()),
				account_holder_postal_code: t.Optional(t.String()),
				account_holder_city: t.Optional(t.String()),
				account_holder_separate: t.Optional(t.String()), // #1166: the form's checkbox cleared, not stored
				payment_deadline_days: t.Optional(t.String()),
				reminder_after_days: t.Optional(t.String()),
				default_language: t.Optional(t.String()),
				update_check: t.Optional(t.String())
			})
		}
	)

	// Set a single configuration value
	.put(
		'/:key',
		async ({ params, body, set }) => {
			if (!(params.key in CONFIG_KEYS)) {
				set.status = 404;
				return { error: `Unknown configuration key: ${params.key}` };
			}

			try {
				const config = await setConfig(params.key as ConfigKey, body.value);
				return {
					message: 'Configuration updated',
					key: config.key,
					value: config.value
				};
			} catch (error) {
				set.status = 400;
				return errorBody(error, 'Failed to update configuration');
			}
		},
		{
			beforeHandle: (context) => senderFields(context, [context.params.key]),
			params: t.Object({
				key: t.String()
			}),
			body: t.Object({
				value: t.String()
			})
		}
	)

	// Delete (reset) a configuration value
	.delete(
		'/:key',
		async ({ params, set }) => {
			if (!(params.key in CONFIG_KEYS)) {
				set.status = 404;
				return { error: `Unknown configuration key: ${params.key}` };
			}

			await deleteConfig(params.key as ConfigKey);

			const defaultValue = CONFIG_KEYS[params.key as ConfigKey].default;

			return {
				message: 'Configuration reset to default',
				key: params.key,
				value: defaultValue !== null ? String(defaultValue) : null
			};
		},
		{
			beforeHandle: (context) => senderFields(context, [context.params.key]),
			params: t.Object({
				key: t.String()
			})
		}
	);
