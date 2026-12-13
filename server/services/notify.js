// Sends a validated project request to the S2N team by e-mail.

import { config, mailConfigured } from '../config.js';
import { sendMail } from './smtp.js';

const ROLE_LABELS = { founder: 'Founder / owner', manager: 'Manager', it: 'IT / engineering', product: 'Product', operations: 'Operations', other: 'Other' };
const STAGE_LABELS = { idea: 'Just an idea', requirements: 'Requirements ready', replace: 'Replacing an existing system', extend: 'Extending an existing system' };

export const isConfigured = mailConfigured;

/** Plain-text e-mail body (English labels; the request language is included). */
export function formatDemoEmail(data, { id }) {
  const lines = [
    'New project request from the S2N Solution website',
    '',
    `Name:            ${data.name}`,
    `Company:         ${data.company}`,
    `Role:            ${ROLE_LABELS[data.role] ?? data.role}`,
    `Phone:           ${data.phone}`,
    `Email:           ${data.email}`,
    `Starting point:  ${STAGE_LABELS[data.stage] ?? '—'}`,
    `Interested in:   ${data.interests.length ? data.interests.join(', ') : '—'}`,
    `Page language:   ${data.lang === 'ar' ? 'Arabic' : 'English'}`,
    '',
    'Message:',
    data.message || '—',
    '',
    `Reference: ${id}`,
    `Received:  ${new Date().toISOString()}`,
    '',
    'Reply to this e-mail to answer the requester directly.',
  ];
  return { subject: `Project request — ${data.company}`, text: lines.join('\n') };
}

/** Deliver one request. Throws on failure (caller logs the reference id). */
export async function sendDemoRequest(data, { id }) {
  const { subject, text } = formatDemoEmail(data, { id });
  await sendMail(config.smtp, {
    from: config.mail.from,
    to: config.mail.to,
    replyTo: `${data.name.replace(/[<>"]/g, '')} <${data.email}>`,
    subject,
    text,
  });
}
