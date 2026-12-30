// A small mailbox for tests: takes mail on a local port and writes each one as an .html file. Usage: node scripts/mailbox.mjs <folder> [port]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';

const quoted = (t) => Buffer.from(t.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString('utf8');
export function readMail(raw) {
  const cut = raw.indexOf('\r\n\r\n'), head = raw.slice(0, cut).replace(/\r\n[ \t]+/g, ' '), body = raw.slice(cut + 4), field = (n) => head.match(new RegExp(`^${n}: (.*)$`, 'im'))?.[1]?.trim() ?? '';
  const how = field('Content-Transfer-Encoding').toLowerCase();
  return { to: field('To'), subject: field('Subject').replace(/=\?utf-8\?Q\?(.*?)\?=/gi, (_, t) => quoted(t.replace(/_/g, ' '))), html: how === 'base64' ? Buffer.from(body, 'base64').toString('utf8') : how === 'quoted-printable' ? quoted(body) : body };
}
export function mailbox(port, onMail) {
  const server = createServer((s) => {
    let text = '', data = false; const say = (t) => s.write(`${t}\r\n`); say('220 mailbox'); s.on('error', () => {});
    s.on('data', (d) => {
      text += d.toString('latin1');
      for (;;) {
        if (data) { const end = text.indexOf('\r\n.\r\n'); if (end < 0) return; onMail(readMail(text.slice(0, end).replace(/\r\n\.\./g, '\r\n.'))); text = text.slice(end + 5); data = false; say('250 ok'); continue; }
        const line = text.indexOf('\r\n'); if (line < 0) return; const word = text.slice(0, 4).toUpperCase(); text = text.slice(line + 2);
        if (word === 'DATA') { data = true; say('354 go on'); } else if (word === 'QUIT') { say('221 bye'); s.end(); } else say(word === 'EHLO' ? '250 mailbox' : '250 ok');
      }
    });
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done(server)));
}
if (process.argv[1]?.endsWith('mailbox.mjs')) {
  const [, , folder, port = 2525] = process.argv; mkdirSync(folder, { recursive: true }); let n = 0;
  await mailbox(Number(port), (m) => { n++; writeFileSync(`${folder}/${String(n).padStart(2, '0')}.html`, `<!DOCTYPE html><meta charset="utf-8"><title>${m.subject}</title>${m.html}`); console.log(n, m.to, '|', m.subject); });
  console.log(`Mailbox on port ${port}`);
}
