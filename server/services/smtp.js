// Minimal SMTP client (Node built-ins only): implicit TLS (port 465) or STARTTLS (port 587),
// AUTH PLAIN / LOGIN, one plain-text UTF-8 message per connection.
// Credentials are never sent over an unencrypted connection unless `allowInsecure` is set
// (local testing only).

import net from 'node:net';
import tls from 'node:tls';
import { randomUUID } from 'node:crypto';

export class SmtpError extends Error {
  constructor(message, { code, stage } = {}) {
    super(message);
    this.name = 'SmtpError';
    this.code = code;
    this.stage = stage;
  }
}

/** Remove CR/LF so values cannot inject extra headers. */
const oneLine = (value) => String(value ?? '').replace(/[\r\n]+/g, ' ').trim();

/** RFC 2047 encoded-word for non-ASCII header text. */
const encodeHeader = (value) => (/^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`);

const wrapBase64 = (text) => Buffer.from(text, 'utf8').toString('base64').replace(/.{1,76}/g, '$&\r\n');

/** Build an RFC 5322 message (text/plain, UTF-8, base64 body). */
export function buildMessage({ from, to, replyTo, subject, text, domain }) {
  const headers = [
    `From: ${oneLine(from)}`,
    `To: ${[].concat(to).map(oneLine).join(', ')}`,
    replyTo ? `Reply-To: ${oneLine(replyTo)}` : null,
    `Subject: ${encodeHeader(oneLine(subject))}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${randomUUID()}@${domain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ].filter(Boolean);
  return `${headers.join('\r\n')}\r\n\r\n${wrapBase64(text.replace(/\r?\n/g, '\r\n'))}`;
}

/** Line-based reader for multi-line SMTP replies ("250-…" … "250 …"). */
class Connection {
  constructor(socket, timeout) {
    this.timeout = timeout;
    this.attach(socket);
  }

  attach(socket) {
    this.socket = socket;
    this.buffer = '';
    this.lines = [];
    this.waiter = null;
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      this.buffer += chunk;
      let index;
      while ((index = this.buffer.indexOf('\n')) !== -1) {
        this.lines.push(this.buffer.slice(0, index).replace(/\r$/, ''));
        this.buffer = this.buffer.slice(index + 1);
      }
      this.flush();
    });
    socket.on('error', (err) => this.fail(err));
    socket.on('close', () => this.fail(new SmtpError('Connection closed by server', { stage: 'connection' })));
  }

  fail(err) {
    this.closedError = err;
    if (this.waiter) {
      const { reject, timer } = this.waiter;
      this.waiter = null;
      clearTimeout(timer);
      reject(err);
    }
  }

  flush() {
    if (!this.waiter) return;
    const end = this.lines.findIndex((l) => /^\d{3} /.test(l) || /^\d{3}$/.test(l));
    if (end === -1) return;
    const reply = this.lines.splice(0, end + 1);
    const { resolve, timer } = this.waiter;
    this.waiter = null;
    clearTimeout(timer);
    resolve({ code: Number(reply.at(-1).slice(0, 3)), lines: reply.map((l) => l.slice(4)) });
  }

  read(stage) {
    if (this.closedError && !this.lines.length) return Promise.reject(this.closedError);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiter = null;
        reject(new SmtpError(`Timed out waiting for the server (${stage})`, { stage }));
      }, this.timeout);
      this.waiter = { resolve, reject, timer };
      this.flush();
    });
  }

  async command(line, expected, stage) {
    this.socket.write(`${line}\r\n`);
    return this.expect(expected, stage);
  }

  async expect(expected, stage) {
    const reply = await this.read(stage);
    if (!expected.includes(reply.code)) {
      throw new SmtpError(`Unexpected SMTP reply ${reply.code} at ${stage}`, { code: reply.code, stage });
    }
    return reply;
  }
}

function connect({ host, port, secure, timeout, rejectUnauthorized }) {
  return new Promise((resolve, reject) => {
    const options = { host, port, servername: host, rejectUnauthorized };
    const socket = secure ? tls.connect(options) : net.connect({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new SmtpError(`Could not connect to ${host}:${port}`, { stage: 'connect' }));
    }, timeout);
    socket.once(secure ? 'secureConnect' : 'connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once('error', (err) => {
      clearTimeout(timer);
      reject(new SmtpError(`Connection error: ${err.code ?? err.message}`, { stage: 'connect' }));
    });
  });
}

function upgradeToTls(socket, { host, timeout, rejectUnauthorized }) {
  return new Promise((resolve, reject) => {
    socket.removeAllListeners('data');
    socket.removeAllListeners('close');
    socket.removeAllListeners('error');
    const secured = tls.connect({ socket, servername: host, rejectUnauthorized });
    const timer = setTimeout(() => reject(new SmtpError('STARTTLS handshake timed out', { stage: 'starttls' })), timeout);
    secured.once('secureConnect', () => {
      clearTimeout(timer);
      resolve(secured);
    });
    secured.once('error', (err) => {
      clearTimeout(timer);
      reject(new SmtpError(`TLS error: ${err.code ?? err.message}`, { stage: 'starttls' }));
    });
  });
}

const capabilities = (reply) => reply.lines.slice(1).map((l) => l.toUpperCase());

/**
 * Send one message.
 * @param {object} config  { host, port, secure, user, pass, allowInsecure, timeout, rejectUnauthorized }
 * @param {object} message { from, to, replyTo, subject, text }
 */
export async function sendMail(config, message) {
  const { host, port, secure = port === 465, user, pass, allowInsecure = false, timeout = 15000, rejectUnauthorized = true } = config;
  // Introduce ourselves with the sender's domain (not this machine's hostname).
  const helo = String(message.from).match(/@([\w.-]+)/)?.[1] ?? 'localhost';
  const socket = await connect({ host, port, secure, timeout, rejectUnauthorized });
  const conn = new Connection(socket, timeout);

  try {
    await conn.expect([220], 'greeting');
    let ehlo = await conn.command(`EHLO ${helo}`, [250], 'ehlo');
    let encrypted = secure;

    if (!encrypted && capabilities(ehlo).some((c) => c.startsWith('STARTTLS'))) {
      await conn.command('STARTTLS', [220], 'starttls');
      conn.attach(await upgradeToTls(conn.socket, { host, timeout, rejectUnauthorized }));
      encrypted = true;
      ehlo = await conn.command(`EHLO ${helo}`, [250], 'ehlo');
    }

    if (user) {
      if (!encrypted && !allowInsecure) {
        throw new SmtpError('Server offers no TLS; refusing to send credentials in plain text', { stage: 'auth' });
      }
      const auth = capabilities(ehlo).find((c) => c.startsWith('AUTH')) ?? '';
      if (auth.includes('PLAIN')) {
        const token = Buffer.from(`\0${user}\0${pass}`, 'utf8').toString('base64');
        await conn.command(`AUTH PLAIN ${token}`, [235], 'auth');
      } else {
        await conn.command('AUTH LOGIN', [334], 'auth');
        await conn.command(Buffer.from(user, 'utf8').toString('base64'), [334], 'auth');
        await conn.command(Buffer.from(pass, 'utf8').toString('base64'), [235], 'auth');
      }
    }

    const address = (value) => oneLine(value).match(/<([^>]+)>/)?.[1] ?? oneLine(value);
    await conn.command(`MAIL FROM:<${address(message.from)}>`, [250], 'mail-from');
    for (const rcpt of [].concat(message.to)) await conn.command(`RCPT TO:<${address(rcpt)}>`, [250, 251], 'rcpt-to');
    await conn.command('DATA', [354], 'data');

    const domain = address(message.from).split('@')[1] || 'localhost';
    const body = buildMessage({ ...message, domain })
      .split('\r\n')
      .map((line) => (line.startsWith('.') ? `.${line}` : line)) // dot-stuffing
      .join('\r\n');
    conn.socket.write(`${body}\r\n.\r\n`);
    await conn.expect([250], 'data-end');

    conn.socket.write('QUIT\r\n');
  } finally {
    setTimeout(() => conn.socket.destroy(), 100).unref();
  }
}
