// Project-request e-mail content. Pure (no Node APIs): shared by the Node server
// (server/services/notify.js) and the Cloudflare Worker (worker/index.js).

const ROLE_LABELS = { founder: 'Founder / owner', manager: 'Manager', it: 'IT / engineering', product: 'Product', operations: 'Operations', other: 'Other' };
const STAGE_LABELS = { idea: 'Just an idea', requirements: 'Requirements ready', replace: 'Replacing an existing system', extend: 'Extending an existing system' };

/** Plain-text e-mail body (English labels; the request language is included). */
export function formatDemoEmail(data, { id }) {
  const lines = [
    'New project request from the P2G Solution website',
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

/** Reply-To header value that points at the requester. */
export const replyToFor = (data) => `${data.name.replace(/[<>"]/g, '')} <${data.email}>`;
