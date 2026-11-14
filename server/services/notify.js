// Sends a validated demo request to the B360 team by e-mail.

import { config, mailConfigured } from '../config.js';
import { sendMail } from './smtp.js';

const ROLE_LABELS = { owner: 'Owner', principal: 'Principal', administrator: 'Administrator', it: 'IT', teacher: 'Teacher', other: 'Other' };
const STUDENT_LABELS = { 'under-250': 'Under 250', '250-500': '250–500', '500-1000': '500–1,000', 'over-1000': 'Over 1,000' };

export const isConfigured = mailConfigured;

/** Plain-text e-mail body (English labels; the request language is included). */
export function formatDemoEmail(data, { id }) {
  const lines = [
    'New demo request from the B360 website',
    '',
    `Name:            ${data.name}`,
    `School:          ${data.school}`,
    `Role:            ${ROLE_LABELS[data.role] ?? data.role}`,
    `Phone:           ${data.phone}`,
    `Email:           ${data.email}`,
    `Students:        ${STUDENT_LABELS[data.students] ?? '—'}`,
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
  return { subject: `Demo request — ${data.school}`, text: lines.join('\n') };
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
