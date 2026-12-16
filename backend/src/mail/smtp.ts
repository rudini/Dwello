import nodemailer from 'nodemailer';
import { required, type MailEnv, type MailTransport } from './types';

const LOCAL = ['localhost', '127.0.0.1', '::1'];

/**
 * SMTP server (own mail server or provider such as Infomaniak, Microsoft 365)
 * SMTP_HOST, SMTP_PORT (587), SMTP_SECURE ("true" for implicit TLS on 465), SMTP_USER, SMTP_PASSWORD
 */
export function smtpTransport(env: MailEnv, from: string): MailTransport {
	const host = required(env, 'SMTP_HOST');
	const transporter = nodemailer.createTransport({
		host,
		port: Number(env.SMTP_PORT ?? 587),
		secure: env.SMTP_SECURE === 'true',
		// password and mails cross the network only encrypted: no STARTTLS, no sending; a server on this machine may go without
		requireTLS: !LOCAL.includes(host),
		auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined
	});

	return {
		async send({ to, subject, text, attachments = [] }) {
			const info = await transporter.sendMail({ from, to, subject, text, attachments });
			return { id: info.messageId };
		}
	};
}
