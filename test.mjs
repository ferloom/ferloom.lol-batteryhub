// The search for a device by its VID:PID. Run by build.py.
import vm from 'node:vm';
import fs from 'fs';
import assert from 'assert';
import {execFileSync} from 'node:child_process';
const has = eval(fs.readFileSync('app.js', 'utf8').match(/const has = (\(text, w\) => \{[\s\S]*?\n  \});/)[1]);
const entry = 'dongles 0ecb:2125 / 213b / 2127 and their cables 2126 / 219b: read-only. nova (3537:100f, 1040), 1532:0a58';
for (const id of ['0ecb:2125', '0ecb:213b', '0ecb:219b', '3537:1040', '1532:0a58', 'nova']) assert(has(entry, id), id);
for (const id of ['0ecb:9999', '0ecb:0a58', '1234:213b']) assert(!has(entry, id), id);

// Every page: one title, h1, description and canonical; no text left unfilled; every link and file leads somewhere; the languages name each other.
const dirs = ['', ...fs.readdirSync('.').filter(d => /^[a-z]{2}(-[a-z]{2})?$/.test(d)).map(d => d + '/')], seen = new Set();
assert.equal(dirs.length, 23);
for (const d of dirs) for (const f of fs.readdirSync('./' + d).filter(f => f.endsWith('.html'))) {
  const h = fs.readFileSync(d + f, 'utf8'), one = r => { const m = [...h.matchAll(r)]; assert.equal(m.length, 1, `${d + f}: ${m.length} x ${r}`); return m[0][1]; };
  const url = one(/<link rel="canonical" href="([^"]+)"/g); one(/<title>([^<]{15,})<\/title>/g); one(/<meta name="description" content="([^"]{20,})"/g); one(/<h1[^>]*>([\s\S]+?)<\/h1>/g);
  assert(!seen.has(url), url); seen.add(url);
  assert(!/\{\{|data-t="\w+"><\/(?!i>)/.test(h), d + f + ' has an empty text');
  for (const [, u] of h.matchAll(/ (?:href|src|poster|data-src)="(?!https?:|#)([^"?#]+)/g)) assert(fs.existsSync(u[0] === '/' ? u.slice(1) : d + u), `${d + f} -> ${u}`);
  for (const u of ['favicon.ico" sizes="any"', 'favicon.png"', 'apple-touch-icon.png"']) assert(h.includes(`href="/${u}`), `${d + f}: no ${u}`);
  const alt = [...h.matchAll(/hreflang="[\w-]+" href="(https[^"]+)"/g)].map(m => m[1]);
  assert(alt.length === 24 && alt.includes(url), d + f);
  for (const p of ['compare', 'logitech', 'razer', 'steelseries', 'attack-shark', 'mouse-battery-windows-11', 'headset-battery-taskbar', 'battery-without-g-hub-synapse', 'windows-11-battery-widget']) assert(h.includes(`<a href="${p}.html">`), `${d + f}: no link to ${p}`);
  assert.equal([...h.matchAll(/ data-offer="[^"|]+\|[^"|]+\|[^"|]+"/g)].length, 23, d + f); // the question about the language is on every page
  for (const [, j] of h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) JSON.parse(j);
}
assert.equal(seen.size, 23 * 13); // every page in every language
// An address without a language opens in the saved one, only there, and every English page does it.
for (const d of dirs) for (const f of ['index', 'devices-list', 'privacy', 'changelog', 'compare', 'razer', 'root/', 'root/gear/', 'root/donate/', 'root/privacy/'].map(p => p.startsWith('root/') ? 'root/' + d + p.slice(5) + 'index.html' : d + p + '.html')) {
  const code = fs.readFileSync(f, 'utf8').match(/<script>(try\{const l=.*?)<\/script>/)?.[1]; assert.equal(!!code, !d, f); if (d) continue;
  const open = (saved, referrer = '', type = 'navigate') => { let to = null; vm.runInNewContext(code, {localStorage: {getItem: () => saved}, document: {referrer}, performance: {getEntriesByType: () => [{type}]}, location: {origin: 'https://x', pathname: '/a/b', search: '?q', hash: '#h', replace: u => to = u}}); return to; };
  assert.deepEqual([open('pl'), open('zh-CN'), open('en'), open(null), open('1'), open('//evil.com'), open('pl', 'https://x/'), open('pl', '', 'back_forward'), open('pl', 'https://y/')], ['/pl/a/b?q#h', '/zh-cn/a/b?q#h', null, null, null, null, null, null, '/pl/a/b?q#h'], f);
}
const map = fs.readFileSync('sitemap.xml', 'utf8');
assert.deepEqual([...map.matchAll(/<loc>([^<]+)/g)].map(m => m[1]).sort(), [...seen].sort());

// The questions on the start page: the data for search engines says what the page says.
for (const d of dirs) {
  const h = fs.readFileSync(d + 'index.html', 'utf8'), bare = s => s.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const data = [...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(j => j['@type'] === 'FAQPage').mainEntity.flatMap(q => [q.name, q.acceptedAnswer.text]);
  assert.equal(data.length, 12); assert.deepEqual([...h.slice(h.indexOf('id="faq"')).matchAll(/data-t="[qa]\d">(.*?)<\/(?:h3|p)>/g)].map(m => bare(m[1])), data, d);
}

// The downloads: two files for Windows, nothing to click for the systems that are not out.
for (const d of dirs) {
  const os = fs.readFileSync(d + 'index.html', 'utf8').match(/<div class="os"[\s\S]+?<ol>/)[0], [win, mac, lin] = os.split('<article').slice(1);
  assert.match(win, /releases\/download\/(v[\d.]+)\/BatteryHub-Taskbar-Setup-\1\.exe"[^>]*>x64<.+\/\1\/BatteryHub-[\w-]*\1-arm64\.exe"[^>]*>ARM64</, d);
  for (const s of [mac, lin]) assert(!s.includes('<a ') && s.includes('<span>x64</span><span>ARM64</span>'), d);
}

// The change log: every release once, the newest open, every group with something in it.
const log = fs.readFileSync('changelog.html', 'utf8'), versions = [...log.matchAll(/<details class="dev ver[^>]* id="(v[\d.]+)"/g)].map(m => m[1]);
assert(versions.length >= 42 && new Set(versions).size === versions.length && versions.at(-1) === 'v1.0', versions.join());
assert.equal([...log.matchAll(/<details class="dev ver[^>]* open>/g)].length, 1); assert(log.includes(`id="${versions[0]}" open`)); assert(!/<ul><\/ul>|<div class="log"><p class="src">/.test(log));

// Every old address under ferloom.lol/batteryhub leads in one step to the page's own address on the new domain.
const rules = [...fs.readFileSync('server/ferloomlol.conf', 'utf8').matchAll(/rewrite "(.+?)" (\S+) permanent;/g)].map(m => [new RegExp(m[1]), m[2]]);
const moved = p => { const [r, to] = rules.find(([r]) => r.test(p)); return p.replace(r, to); }, home = 'https://batteryhub.dev/';
assert.equal(rules.length, 4); assert(seen.has(home));
for (const u of seen) for (const old of [u, u.endsWith('/') ? u + 'index.html' : u + '.html', ...(u !== home && u.endsWith('/') ? [u.slice(0, -1)] : [])]) assert.equal(moved('/batteryhub/' + old.slice(home.length)), u);
assert.equal(moved('/batteryhub/vid/card-mouse.mp4'), home + 'vid/card-mouse.mp4');

// ferloom.lol: every page has its own address and names the others, and every link inside leads somewhere.
const own = new Set();
for (const d of dirs) for (const p of ['', 'gear/', 'donate/', 'privacy/']) {
  const f = 'root/' + d + p + 'index.html', h = fs.readFileSync(f, 'utf8'), url = 'https://ferloom.lol/' + d + p;
  assert(h.includes(`<link rel="canonical" href="${url}">`), f); own.add(url); assert(!/\{\{[A-Z]|data-t="\w+"><\/(?!i>)/.test(h), f + ' has an empty text');
  new vm.Script([...h.matchAll(/<script>(.*?)<\/script>/gs)].map(m => m[1]).join('\n'), {filename: f}); // a syntax error or a name declared twice stops a whole page
  assert.equal([...h.matchAll(/<title>[^<]{5,}<\/title>/g)].length, 1, f); assert.equal([...h.matchAll(/ aria-current=true/g)].length, 1, f); assert.equal([...h.matchAll(/ data-offer="/g)].length, 23, f);
  assert(h.includes('href="https://tryfresh.fun/">Fresh11<'), f);
  if (p === 'donate/') assert(h.includes(`class="privacy" href="https://batteryhub.dev/${d}">BatteryHub</a><a class="privacy"`), f); if (p !== 'privacy/') assert(h.includes(`href="/${d}privacy/"`), f);
  const alt = [...h.matchAll(/<link rel="alternate" hreflang="[\w-]+" href="([^"]+)"/g)].map(m => m[1]); assert(alt.length === 24 && alt.includes(url), f);
  for (const [, u] of h.matchAll(/ (?:href|src|poster)="(?!https?:|#)([^"?]+)/g)) { assert(u[0] === '/', f + ' ' + u); assert(fs.existsSync('root' + u + (u.endsWith('/') ? 'index.html' : '')), f + ' -> ' + u); }
  for (const [, u] of h.matchAll(/ href="(https:\/\/batteryhub\.dev\/[^"]*)"/g)) assert(seen.has(u), f + ' -> ' + u);
}
assert(fs.readFileSync('fresh/index.html', 'utf8').includes('Coming soon'));
assert.deepEqual([...fs.readFileSync('root/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)/g)].map(m => m[1]).sort(), [...own].sort());
execFileSync(process.execPath, ['--check', 'root/gear/3d.js']); // the models: syntax, and the pictures shown without WebGL
for (const [, u] of fs.readFileSync('root/gear/index.html', 'utf8').matchAll(/data-still="([^"]+)/g)) assert(fs.statSync('root' + u).size, u);
