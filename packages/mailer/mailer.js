import fs from 'node:fs/promises';
import net from 'node:net';
import tls from 'node:tls';
import { basename, join } from 'node:path';

export async function sendToKindle({ to, from, subject, text, attachmentName, attachmentBuffer, dataDir = './data', smtpUrl = process.env.SMTP_URL }) {
  if (!/@kindle\.com$/i.test(to) && !/@free\.kindle\.com$/i.test(to)) {
    throw new Error('Kindle email must end with @kindle.com or @free.kindle.com');
  }
  const message = buildEmail({ to, from, subject, text, attachmentName, attachmentBuffer });
  if (!smtpUrl) return writeOutbox({ dataDir, message, subject });
  await sendSmtp({ smtpUrl, from, to, message });
  return { transport: 'smtp', to };
}

export function buildEmail({ to, from, subject, text, attachmentName, attachmentBuffer }) {
  const boundary = `sak_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const safeName = basename(attachmentName || 'document.epub').replace(/[^a-z0-9._-]/gi, '_');
  return [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject || 'Send to Kindle document'}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=utf-8',
    '',
    text || 'Attached for Kindle delivery.',
    '',
    `--${boundary}`,
    `Content-Type: application/epub+zip; name="${safeName}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${safeName}"`,
    '',
    attachmentBuffer.toString('base64').match(/.{1,76}/g)?.join('\r\n') || '',
    `--${boundary}--`,
    ''
  ].join('\r\n');
}

async function writeOutbox({ dataDir, message, subject }) {
  const outbox = join(dataDir, 'outbox');
  await fs.mkdir(outbox, { recursive: true });
  const filename = `${Date.now()}-${String(subject || 'document').replace(/[^a-z0-9]+/gi, '-').slice(0, 60)}.eml`;
  const path = join(outbox, filename);
  await fs.writeFile(path, message);
  return { transport: 'outbox', path };
}

async function sendSmtp({ smtpUrl, from, to, message }) {
  const url = new URL(smtpUrl);
  const port = Number(url.port || (url.protocol === 'smtps:' ? 465 : 587));
  const secure = url.protocol === 'smtps:';
  const socket = secure ? tls.connect(port, url.hostname) : net.connect(port, url.hostname);
  socket.setEncoding('utf8');
  const read = createReader(socket);
  await read.expect(220);
  await command(socket, read, `EHLO ${url.hostname}`, 250);
  if (!secure) {
    await command(socket, read, 'STARTTLS', 220);
    const secureSocket = tls.connect({ socket, servername: url.hostname });
    secureSocket.setEncoding('utf8');
    const secureRead = createReader(secureSocket);
    await command(secureSocket, secureRead, `EHLO ${url.hostname}`, 250);
    await authenticate(secureSocket, secureRead, url);
    await smtpEnvelope(secureSocket, secureRead, from, to, message);
    return;
  }
  await authenticate(socket, read, url);
  await smtpEnvelope(socket, read, from, to, message);
}

async function authenticate(socket, read, url) {
  if (!url.username) return;
  const auth = Buffer.from(`\0${decodeURIComponent(url.username)}\0${decodeURIComponent(url.password)}`).toString('base64');
  await command(socket, read, `AUTH PLAIN ${auth}`, 235);
}

async function smtpEnvelope(socket, read, from, to, message) {
  await command(socket, read, `MAIL FROM:<${from}>`, 250);
  await command(socket, read, `RCPT TO:<${to}>`, 250);
  await command(socket, read, 'DATA', 354);
  socket.write(`${message.replace(/\r?\n\./g, '\r\n..')}\r\n.\r\n`);
  await read.expect(250);
  await command(socket, read, 'QUIT', 221);
}

function command(socket, read, line, expected) {
  socket.write(`${line}\r\n`);
  return read.expect(expected);
}

function createReader(socket) {
  let buffer = '';
  socket.on('data', (chunk) => { buffer += chunk; });
  return {
    expect(code) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`SMTP timeout waiting for ${code}`)), 15000);
        const check = () => {
          const lines = buffer.split(/\r?\n/).filter(Boolean);
          const last = lines.findLast((line) => /^\d{3} /.test(line));
          if (!last) return;
          buffer = '';
          clearTimeout(timer);
          if (!last.startsWith(String(code))) reject(new Error(`SMTP expected ${code}, got ${last}`));
          else resolve(last);
        };
        socket.once('data', check);
        check();
      });
    }
  };
}
