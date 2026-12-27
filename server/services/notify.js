// Sends a validated project request to the P2G team by e-mail.

import { config, mailConfigured } from '../config.js';
import { formatDemoEmail, replyToFor } from './demo-email.js';
import { sendMail } from './smtp.js';

export { formatDemoEmail };
export const isConfigured = mailConfigured;

/** Deliver one request. Throws on failure (caller logs the reference id). */
export async function sendDemoRequest(data, { id }) {
  const { subject, text } = formatDemoEmail(data, { id });
  await sendMail(config.smtp, {
    from: config.mail.from,
    to: config.mail.to,
    replyTo: replyToFor(data),
    subject,
    text,
  });
}
