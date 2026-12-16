import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
const out = 'out';
let count = 0;
async function visit(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, e.name);
    if (e.isDirectory()) { await visit(path); continue; }
    if (!e.name.endsWith('.html')) continue;
    // Legacy assets are separate applications with their own network/embedding requirements.
    if (await stat(join('public', relative(out, path))).then(()=>true, ()=>false)) continue;
    const source = await readFile(path, 'utf8');
    if (!/<head(?:\s[^>]*)?>/i.test(source)) throw new Error('Missing HTML head: ' + path);
    if (/http-equiv=["']Content-Security-Policy["']/i.test(source)) throw new Error('Existing CSP: ' + path);
    const hashes = new Set();
    for (const [, attrs, body] of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
      if (/(?:^|\s)src\s*=/i.test(attrs) || !body) continue;
      if (/\r/.test(body)) throw new Error('Unexpected script newline encoding: ' + path);
      hashes.add("'sha256-" + createHash('sha256').update(body, 'utf8').digest('base64') + "'");
    }
    const csp = [
      "default-src 'self'", "base-uri 'none'", "object-src 'none'",
      "script-src 'self' " + [...hashes].join(' '),
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' https: data: blob:",
      "connect-src 'self' https://garrawayf.github.io https://garraway-event-review-oct03.delpiero.chatgpt.site",
      "frame-src https://www.google.com",
      "form-action 'none'",
    ].map(s=>s.trim()).join('; ');
    await writeFile(path, source.replace(/<head(?:\s[^>]*)?>/i, h=>h+'<meta http-equiv="Content-Security-Policy" content="'+csp+'">'));
    count++;
  }
}
await visit(out);
if (!count) throw new Error('No exported HTML found');
console.log('Added CSP to ' + count + ' HTML pages');
