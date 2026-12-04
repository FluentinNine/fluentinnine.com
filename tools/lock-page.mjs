// Fluent in Nine: lock the Participant Resources page.
//
// Reads the UNLOCKED copy of the page (kept on Katie's E drive, never in this repo),
// encrypts everything between the LOCKED CONTENT markers with AES-256-GCM
// (key derived from the participant code with PBKDF2-SHA256), and writes the
// public, encrypted resources.html with a branded unlock screen.
//
// Usage:
//   FIN_CODE="the-participant-code" node tools/lock-page.mjs <unlocked.html> [output.html]
//   Add --new-code when the participant code changes (makes a fresh salt).
//
// The code is never written to disk or committed. tools/lock-config.json holds only the
// salt and iteration count, which are not secret. Keeping the same salt while the code
// stays the same means participants who chose "Remember me" stay unlocked after updates.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const configPath = join(here, 'lock-config.json');
const args = process.argv.slice(2);
const newCode = args.includes('--new-code');
const [src, out = join(here, '..', 'resources.html')] = args.filter(a => !a.startsWith('--'));

if (!src) { console.error('Give the path to the unlocked page.'); process.exit(1); }
const raw = process.env.FIN_CODE;
if (!raw) { console.error('Set FIN_CODE to the participant code.'); process.exit(1); }

// Same normalization the browser uses: forgiving about capitals and spaces.
const normalize = s => s.trim().toLowerCase().replace(/\s+/g, '-');
const code = normalize(raw);

const START = '<!-- LOCKED CONTENT START -->';
const END = '<!-- LOCKED CONTENT END -->';
const html = readFileSync(src, 'utf8');
const a = html.indexOf(START), b = html.indexOf(END);
if (a < 0 || b < a) { console.error('Locked content markers not found.'); process.exit(1); }
const secret = html.slice(a + START.length, b);

const b64 = buf => Buffer.from(buf).toString('base64');
let config;
if (existsSync(configPath) && !newCode) {
  config = JSON.parse(readFileSync(configPath, 'utf8'));
} else {
  config = { salt: b64(crypto.getRandomValues(new Uint8Array(16))), iterations: 600000 };
  writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n');
}

const enc = new TextEncoder();
const baseKey = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey(
  { name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(config.salt, 'base64'), iterations: config.iterations },
  baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const iv = crypto.getRandomValues(new Uint8Array(12));
const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(secret));

const payload = JSON.stringify({ salt: config.salt, iterations: config.iterations, iv: b64(iv), data: b64(cipher) });

const gate = `
<section class="page-hero">
  <div class="wrap">
    <p class="eyebrow">Participant Resources</p>
    <h1>Welcome back.</h1>
    <p class="italic">Know thyself. Stay curious about others.</p>
  </div>
</section>
<section class="section wash">
  <div class="wrap">
    <form class="unlock" id="unlock" autocomplete="off">
      <h2>Enter your workshop code</h2>
      <p>You’ll find it in your workshop welcome email or on the slides from your session.</p>
      <label for="fin-code">Workshop code</label>
      <input id="fin-code" name="code" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" required>
      <label class="remember"><input type="checkbox" id="fin-remember" checked> Remember me on this device</label>
      <button class="btn btn-primary" type="submit">Unlock</button>
      <p class="unlock-msg" id="fin-msg" role="status" aria-live="polite"></p>
      <p class="unlock-help">Don’t have a code? <a href="mailto:katie@fluentinnine.com?subject=Participant%20Resources%20code">Email Katie</a>.</p>
    </form>
  </div>
</section>`;

const script = `
<script>
(function () {
  var P = ${payload};
  var STORE = 'fin-resources-key';
  var main = document.getElementById('main');
  var form = document.getElementById('unlock');
  var msg = document.getElementById('fin-msg');
  var bytes = function (s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); };
  var store = {
    get: function () { try { return localStorage.getItem(STORE); } catch (e) { return null; } },
    set: function (v) { try { localStorage.setItem(STORE, v); } catch (e) {} },
    clear: function () { try { localStorage.removeItem(STORE); } catch (e) {} }
  };
  function open(key) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(P.iv) }, key, bytes(P.data)).then(function (buf) {
      main.innerHTML = new TextDecoder().decode(buf);
      document.title = 'Participant Resources | Fluent in Nine';
    });
  }
  function derive(code) {
    var norm = code.trim().toLowerCase().replace(/\\s+/g, '-');
    return crypto.subtle.importKey('raw', new TextEncoder().encode(norm), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(P.salt), iterations: P.iterations },
        base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
    });
  }
  if (!window.crypto || !crypto.subtle) { msg.textContent = 'This browser can’t unlock the page. Please try a current version of Chrome, Edge, Safari, or Firefox.'; return; }
  var saved = store.get();
  if (saved) {
    crypto.subtle.importKey('raw', bytes(saved), 'AES-GCM', true, ['decrypt']).then(open).catch(store.clear);
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = form.querySelector('button');
    btn.disabled = true; msg.textContent = 'Unlocking…';
    var k, remember = document.getElementById('fin-remember').checked;
    derive(document.getElementById('fin-code').value).then(function (key) { k = key; return open(key); }).then(function () {
      if (remember) {
        return crypto.subtle.exportKey('raw', k).then(function (r) { store.set(btoa(String.fromCharCode.apply(null, new Uint8Array(r)))); });
      }
    }).catch(function () {
      btn.disabled = false;
      msg.textContent = 'That code didn’t match. Check the spelling and try again.';
    });
  });
})();
</script>`;

const page = html.slice(0, a) + gate + html.slice(b + END.length)
  .replace('</body>', script + '\n</body>');
writeFileSync(out, page.replace(/<!-- UNLOCKED SOURCE NOTE[\s\S]*?-->\n?/, ''));
console.log('Locked page written to', out);
