const REPO = 'ferloom/Wireless-Device-Battery-Monitor';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const root = document.documentElement;
// ---- language (LANG and T come from the head) ----
if (LANG !== 'en') {
  $$('[data-t]').forEach(e => e.innerHTML = T[e.dataset.t]);
  $$('[data-ta]').forEach(e => e.dataset.ta.split(' ').forEach(p => { const [a, k] = p.split('='); e.setAttribute(a, T[k]); }));
}
const LOCALE = LANG + '-u-nu-latn', num = n => n.toLocaleString(LOCALE);
$$('[data-lang]').forEach(b => {
  if (b.dataset.lang === LANG) { b.setAttribute('aria-current', 'true'); $('.pick .flag').style.cssText = b.firstChild.style.cssText; }
  b.onclick = () => { try { localStorage.setItem('lang', b.dataset.lang); } catch {} root.classList.add('wait'); setTimeout(() => location.reload(), calm ? 0 : 200); };
});
$$('a[href^="http"]').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });

// ---- the page's own battery: full at the top, empty at the bottom ----
// The colours change where BatteryHub's do with its default 15 % warning.
const COLORS = [[11, [255, 92, 92]], [17, [245, 207, 75]], [31, [245, 207, 75]], [38, [108, 203, 95]], [101, [108, 203, 95]]];
function colorAt(pct) {
  let i = COLORS.findIndex(c => pct < c[0]);
  if (i < 0) i = COLORS.length - 1;
  if (i === 0) return COLORS[0][1];
  const [a, ca] = COLORS[i - 1], [b, cb] = COLORS[i], t = (pct - a) / (b - a);
  return ca.map((v, k) => Math.round(v + (cb[k] - v) * t));
}
const icon = $('.cellicon i');
let resting = 0; // the timer that runs out once the page stands still
function pageBattery() {
  const left = 1 - clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight));
  const color = `rgb(${colorAt(left * 100)})`;
  icon.style.setProperty('--left', Math.max(.05, left)); icon.style.setProperty('--lvl', color);
  // A variable on <html> restyles the whole page, and starting a film takes a few frames: both wait until the scrolling stops.
  clearTimeout(resting);
  resting = setTimeout(() => { resting = 0; root.style.setProperty('--lvl', color); $$('video.v').forEach(play); }, 140);
}

// ---- scroll battery ----
const cell = $('#cell');
function gauge() {
  const p = clamp(scrollY / (root.scrollHeight - innerHeight || 1), 0, 1), left = Math.round(100 - p * 100);
  cell.style.display = root.scrollHeight > innerHeight ? '' : 'none'; // nothing to scroll
  cell.style.setProperty('--p', p); cell.dataset.l = left > 45 ? 'ok' : left > 12 ? 'mid' : 'low';
  cell.lastChild.textContent = left > 2 || !T ? left + '%' : T.recharge;
}
addEventListener('scroll', gauge, {passive: true}); new ResizeObserver(gauge).observe(document.body);
const pull = e => { const b = cell.getBoundingClientRect(); scrollTo({top: clamp((e.clientY - b.top) / b.height, 0, 1) * (root.scrollHeight - innerHeight), behavior: 'instant'}); };
cell.addEventListener('pointerdown', e => {
  if (T && cell.lastChild.textContent === T.recharge) return flood('#6ccb5f', () => {
    scrollTo({top: 0, behavior: 'instant'});
  }, true);
  cell.setPointerCapture(e.pointerId); pull(e); cell.onpointermove = pull;
});
for (const k of ['pointerup', 'pointercancel']) cell.addEventListener(k, () => cell.onpointermove = null);

// ---- a wave that washes over the page while it jumps somewhere else ----
const juice = $('#juice'), ease = x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2;
function flood(color, jump, charging) {
  if (calm) return jump();
  if (!juice.hasAttribute('hidden')) return;
  const [wave, label] = juice.children, t0 = performance.now(), hold = charging ? 520 : 60; let jumped = false;
  wave.style.fill = color; juice.removeAttribute('hidden');
  requestAnimationFrame(function step(now) {
    const e = now - t0, W = innerWidth, H = innerHeight, a = clamp(e / 650, 0, 1), b = clamp((e - 650 - hold) / 700, 0, 1);
    const edge = (x, k) => H * (1 - ease(x)) + Math.sin(x * Math.PI) * H * .07 * (Math.sin(k * 7 + e / 130) + .5 * Math.sin(k * 13 - e / 90)), line = x => Array.from({length: 49}, (_, i) => (i * W / 48).toFixed(0) + ' ' + edge(x, i / 48).toFixed(1));
    wave.setAttribute('d', 'M' + line(a).join('L') + 'L' + (b ? line(b).reverse().join('L') : `${W} ${H}L0 ${H}`) + 'Z');
    label.textContent = charging ? Math.round(ease(clamp(e / (650 + hold), 0, 1)) * 100) + '%' : ''; label.style.opacity = clamp(a * 3 - 1.4, 0, 1) * (1 - clamp(b * 4, 0, 1));
    if (a === 1 && !jumped) { jumped = true; jump(); }
    if (b < 1) requestAnimationFrame(step); else juice.setAttribute('hidden', '');
  });
}

// ---- hero: liquid in a battery (WebGL 2, no library) ----
const hero = $('#hero');
let level = .82, speed = 0, lastY = scrollY, drawHero = () => {};
function heroScroll() {
  const p = clamp(scrollY / Math.max(1, hero.offsetHeight - innerHeight));
  const pct = Math.round(82 - 71 * ramp(p, .04, .62));
  level = (82 - 71 * ramp(p, .04, .62)) / 100;
  $('#pct').textContent = pct + '%';
  $('#pct').style.color = pct <= 15 ? 'var(--red)' : '';
  const out = ramp(p, .14, .42), into = ramp(p, .5, .72), intro = $('#intro').style, warn = $('#warn').style;
  intro.opacity = 1 - out; intro.transform = `translateY(${-out * 90}px)`; intro.visibility = out >= 1 ? 'hidden' : '';
  // The controller's card drains with the page: its film runs from 34 % (0.7 s) to 11 %.
  const d = $('#drain');
  if (p > .02 && !d.dataset.on) {
    d.dataset.on = 1;
    d.onloadeddata = d.onseeked = heroScroll; // it may load, or finish a jump, after the scrolling stopped
    // A film is only seekable from a server that sends ranges, or from memory.
    if (location.protocol === 'file:') d.src = d.dataset.src;
    else fetch(d.dataset.src).then(r => r.blob()).then(b => { d.src = URL.createObjectURL(b); d.preload = 'auto'; }).catch(() => {});
  }
  const at = (21 + 7 * (34 - clamp(level * 100, 11, 34))) / 30 + .05;
  if (d.readyState > 0 && !d.seeking && Math.abs(d.currentTime - at) > .03) d.currentTime = at;
  $('#float').style.cssText = `opacity:${1 - out};translate:0 ${-out * 200}px;visibility:${out >= 1 ? 'hidden' : 'visible'}`;
  warn.opacity = into; warn.visibility = into > 0 ? 'visible' : 'hidden'; warn.transform = `translateY(${(1 - into) * 140}px) rotate(${(1 - into) * -5}deg)`;
}
function liquid() {
  const cv = $('#liquid'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const N = 64, y = new Float32Array(N), v = new Float32Array(N);
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, shader(gl.VERTEX_SHADER, `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`));
  gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
uniform vec2 r;uniform float t,l;uniform vec3 c;uniform float h[${N}];out vec4 o;
float wave(float x){float k=clamp(x,0.,1.)*float(${N - 1});int i=int(min(floor(k),float(${N - 2})));float f=k-float(i),a=h[max(i-1,0)],b=h[i],c=h[i+1],d=h[min(i+2,int(63))];return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));}
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
float light(vec2 p){float a=0.;for(int i=0;i<3;i++){p+=vec2(sin(p.y*1.7+t*.5),cos(p.x*1.5-t*.4))*.7;a+=abs(sin(p.x+p.y));p*=1.35;}return pow(1.-a/3.,5.);}
void main(){
 vec2 u=gl_FragCoord.xy/r;float a=r.x/r.y;vec2 q=vec2(u.x*a,u.y);
 float s=l+wave(u.x)+.006*sin(q.x*7.+t*1.3)+.004*sin(q.x*13.-t*1.9);
 float b=l+.018-wave(1.-u.x)*.5+.012*sin(q.x*4.-t*.9);
 float d=s-u.y,e=b-u.y;
 vec3 col=vec3(.055,.06,.064)+c*.10*exp(-max(-d,0.)*7.);
 col=mix(col,c*.34,smoothstep(-.001,.002,e));
 float in_=smoothstep(-.0015,.0015,d);
 vec3 w=mix(c*.62,c*.17,smoothstep(0.,.42,d));
 w=mix(w,c*.09,smoothstep(.4,1.,d));
 w+=c*light(q*3.2+vec2(0,t*.12))*.75*exp(-d*3.2);
 for(int i=0;i<16;i++){float f=float(i),z=hash(f+9.);float yy=fract(hash(f)+t*(.025+.05*z));
  vec2 k=vec2(hash(f+3.)*a+.012*sin(t*2.+f),yy*l);float R=.003+.008*z,m=length(q-k);
  w+=c*(smoothstep(R,R-.002,m)*.12+smoothstep(.0022,0.,abs(m-R))*.55)*smoothstep(0.,.05,d);}
 col=mix(col,w,in_);
 col+=(c*.8+.2)*exp(-abs(d)*r.y/2.2)*.85;
 o=vec4(col,1);}`));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return console.error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  const at = Object.fromEntries(['r', 't', 'l', 'c', 'h'].map(n => [n, gl.getUniformLocation(pr, n)]));
  let shown = calm ? level : 0, seen = true, running = false;
  const fit = () => {
    const k = Math.min(devicePixelRatio, 1.5) * (innerWidth > 2200 ? .7 : 1);
    cv.width = Math.max(1, cv.clientWidth * k); cv.height = Math.max(1, cv.clientHeight * k);
    gl.viewport(0, 0, cv.width, cv.height);
    if (calm) draw(4000);
  };
  const push = (x, f) => { const i = Math.round(x * (N - 1)); for (let k = -3; k <= 3; k++) if (v[i + k] !== undefined) v[i + k] += f * (1 - Math.abs(k) / 4); };
  function draw(ms) {
    for (let step = 0; step < 2; step++) {
      for (let i = 0; i < N; i++) v[i] = (v[i] + ((y[i - 1] ?? y[i]) + (y[i + 1] ?? y[i]) - 2 * y[i]) * .22 - y[i] * .006) * .985;
      for (let i = 0; i < N; i++) y[i] = clamp(y[i] + v[i], -.09, .09);
      for (let i = 1; i < N - 1; i++) y[i] += (y[i - 1] + y[i + 1] - 2 * y[i]) * .12;
    }
    shown += (level - shown) * (calm ? 1 : .07);
    gl.uniform2f(at.r, cv.width, cv.height); gl.uniform1f(at.t, ms / 1000 % 1000); gl.uniform1f(at.l, shown);
    gl.uniform3fv(at.c, colorAt(calm ? level * 100 : Math.max(shown, level) * 100).map(x => x / 255)); gl.uniform1fv(at.h, y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(ms) {
    if (!seen || document.hidden) { running = false; return; }
    if (Math.abs(speed) > .5) { const f = clamp(speed / 12000, -.003, .003); push(0, f); push(1, -f); speed *= .8; }
    draw(ms); requestAnimationFrame(frame);
  }
  const go = () => { if (!running && seen && !calm && !document.hidden) { running = true; requestAnimationFrame(frame); } };
  addEventListener('resize', fit); fit();
  if (calm) { drawHero = () => draw(4000); return; }
  let px = 0;
  $('.cell').addEventListener('pointermove', e => {
    const b = cv.getBoundingClientRect(), x = clamp((e.clientX - b.left) / b.width), near = 1 - clamp(Math.abs((e.clientY - b.top) / b.height - (1 - shown)) * 2.2);
    push(x, -clamp(Math.abs(e.clientX - px) / 9000, 0, .006) * (.25 + near)); px = e.clientX;
    const f = $('#float video').style; f.setProperty('--rx', (x - .5) * 22 + 'deg'); f.setProperty('--ry', ((e.clientY - b.top) / b.height - .5) * -16 + 'deg');
  });
  $('.cell').addEventListener('pointerdown', e => { const b = cv.getBoundingClientRect(); push(clamp((e.clientX - b.left) / b.width), -.03); });
  // Nobody touches it: a drop falls in now and then.
  setInterval(() => { if (running) push(.08 + Math.random() * .84, -.012 - Math.random() * .012); }, 2600);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(cv);
  document.addEventListener('visibilitychange', go);
  cv.addEventListener('webglcontextlost', () => { seen = false; });
  go();
}

let ticking = false;
function onScroll() {
  ticking = false;
  speed += scrollY - lastY; lastY = scrollY;
  pageBattery();
  if (hero) { if (scrollY < hero.offsetHeight + 100) { heroScroll(); drawHero(); } belts(); }
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);

// ---- brand belts: faster while scrolling ----
let beltAnims = null, boost = 0, beltTimer = 0;
function belts() {
  if (calm) return;
  beltAnims ??= $$('.belt ul').flatMap(u => u.getAnimations());
  boost = clamp(Math.abs(speed) / 18, boost, 7);
  if (beltTimer) return;
  beltTimer = setInterval(() => {
    boost *= .9; if (scrollY > hero.offsetHeight) speed *= .5;
    beltAnims.forEach(a => a.playbackRate = 1 + boost);
    if (boost < .05) { clearInterval(beltTimer); beltTimer = 0; }
  }, 50);
}

// ---- pictures that move: films of the app's own drawing, playing only while they are seen ----
const inView = new WeakSet();
function play(v) {
  const hiddenCard = v.parentElement.id === 'cards' && !v.classList.contains('on');
  if (calm || document.hidden || !inView.has(v) || hiddenCard) v.pause(); else if (!resting) v.play().catch(() => {});
}
const watch = new IntersectionObserver(es => es.forEach(e => { e.isIntersecting ? inView.add(e.target) : inView.delete(e.target); play(e.target); }), { rootMargin: '120px' });
$$('video.v').forEach(v => watch.observe(v));
document.addEventListener('visibilitychange', () => $$('video.v').forEach(play));

/** `f` every `ms`, only while `sel` is on screen. */
function every(sel, ms, f) {
  if (calm) return;
  let seen = false;
  new IntersectionObserver(([e]) => seen = e.isIntersecting, { threshold: .2 }).observe($(sel));
  setInterval(() => { if (seen && !document.hidden) f(); }, ms);
}

if (hero) {
  // A long headline gets smaller until it takes two lines (three on a narrow screen) and clears the card and the percentage.
  const h1 = $('.intro h1'), card = $('#float');
  const fit = () => {
    h1.style.fontSize = '';
    for (let s = parseFloat(getComputedStyle(h1).fontSize); s > 34; s *= .95) {
      h1.style.fontSize = s + 'px';
      const rows = new Set([...h1.children].map(e => e.offsetTop)).size;
      const c = card.getBoundingClientRect(), n = $('#pct').getBoundingClientRect(), hit = [...h1.children].some(e => {
        const b = e.getBoundingClientRect(); // the top quarter of an em is padding
        return c.width && b.right > c.left - 20 && b.bottom > c.top - 10 || b.right > n.left && b.top + s * .24 < n.bottom - n.height * .1;
      });
      if (rows <= (innerWidth < 640 ? 3 : 2) && h1.scrollWidth <= h1.clientWidth + 1 && !hit) break;
    }
  };
  if (LANG !== 'en') { fit(); addEventListener('resize', fit); document.fonts.ready.then(fit); }
  heroScroll(); liquid();

  // ---- taskbar demo ----
  // Where each device stands in the pictures (share of their width), and the picture's width in px at 100 %.
  const STRIPS = {
    line: [336, [[0.0000,0.1658], [0.1658,0.3376], [0.3376,0.5482], [0.5482,0.7259], [0.7259,0.9861]]],
    ring: [217, [[0.0000,0.1985], [0.1985,0.3923], [0.3923,0.5862], [0.5862,0.7800], [0.7800,0.9785]]],
    bar: [404, [[0.0000,0.1797], [0.1797,0.3644], [0.3644,0.5804], [0.5804,0.7700], [0.7700,0.9885]]],
    stack: [234, [[0.0000,0.1667], [0.1667,0.3291], [0.3291,0.5385], [0.5385,0.7009], [0.7009,0.9801]]]
  };
  const strip = $('#strip'), cards = $$('#cards video'), names = [T.mouse, T.headset, T.keyboard, T.controller, T.earbuds];
  let on = 0, style = 'line', touched = false;
  const zones = names.map((n, i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button' });
    b.setAttribute('aria-label', n);
    for (const ev of ['pointerenter', 'focus', 'click']) b.addEventListener(ev, () => { touched = true; show(i); });
    strip.append(b); return b;
  });
  function show(i) {
    if (i !== on) cards[i].currentTime = 0;
    on = i;
    const box = $('#cards').getBoundingClientRect(), w = parseFloat(strip.style.width), [a, b] = STRIPS[style][1][i];
    const right = strip.getBoundingClientRect().right, half = Math.min(cards[i].width, box.width) / 2;
    $('#cards').style.setProperty('--x', clamp(right - w + w * (a + b) / 2 - box.left, half, box.width - half) + 'px');
    cards.forEach((c, k) => { c.classList.toggle('on', k === i); play(c); });
    zones.forEach((z, k) => z.classList.toggle('on', k === i));
  }
  function place() {
    const [w, z] = STRIPS[style], room = $('.taskbar').clientWidth - $('#clock').offsetWidth - ($('.taskbar').clientWidth < 500 ? 26 : 80);
    strip.style.width = Math.min(w * 1.6, room) + 'px';
    zones.forEach((b, i) => { b.style.left = z[i][0] * 100 + '%'; b.style.width = (z[i][1] - z[i][0]) * 100 + '%'; });
    show(on);
  }
  $$('#styles button').forEach(b => b.onclick = () => {
    $$('#styles button').forEach(x => x.setAttribute('aria-pressed', x === b));
    style = b.dataset.s; const v = $('#stripvid'); v.style.opacity = 0;
    setTimeout(() => { v.poster = `vid/strip-${style}.webp${V}`; v.src = `vid/strip-${style}.mp4${V}`; v.style.opacity = 1; place(); play(v); }, calm ? 0 : 160);
  });
  addEventListener('resize', place); place();
  every('.stage', 4200, () => { if (!touched) show((on + 1) % cards.length); });
  const tick = () => { const d = new Date(); $('#clock').innerHTML = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '<br>' + d.toLocaleDateString(); };
  tick(); setInterval(tick, 10000);

  // ---- bento ----
  $$('.t').forEach(t => t.addEventListener('pointermove', e => { const b = t.getBoundingClientRect(); t.style.setProperty('--mx', e.clientX - b.left + 'px'); t.style.setProperty('--my', e.clientY - b.top + 'px'); }));
  // Sample readings: hours from now, level.
  const pts = [[-12, 58], [-11.4, 72], [-10.7, 92], [-10, 91], [-8.5, 88], [-7, 86], [-5.5, 80], [-4, 78], [-2.5, 74], [-1, 72], [0, 71], [12, 49]];
  const lv = h => { const i = Math.max(1, pts.findIndex(p => p[0] >= h)), [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]); };
  const X = h => (h + 12) * 25, Y = l => 200 - (l - 30) / 70 * 200, line = list => 'M' + list.map(p => `${X(p[0])} ${Y(p[1]).toFixed(1)}`).join('L');
  $('.past').setAttribute('d', line(pts.slice(0, -1))); $('.ahead').setAttribute('d', line(pts.slice(-2))); $('.area').setAttribute('d', line(pts.slice(0, -1)) + 'V200H0Z');
  const plot = $('#plot'), tip = plot.querySelector('output'); $('.now').style.top = Y(71) / 2 + '%';
  let plotTouched = false, warnTouched = false, dpiTouched = false, colourTouched = false;
  const point = x => {
    const w = plot.clientWidth, h = x * 24 - 12, m = Math.round(Math.abs(h) * 60);
    plot.classList.add('on'); $('.cur').style.left = x * 100 + '%'; tip.style.left = clamp(x * w, 80, w - 80) + 'px';
    const when = `${Math.floor(m / 60)} h ${m % 60} min`;
    tip.textContent = `${Math.round(lv(h))}%, ${m < 5 ? T.now : h < 0 ? T.ago.replace('{time}', when) : T.in.replace('{t}', when)}`;
  };
  plot.addEventListener('pointermove', e => { plotTouched = true; const b = plot.getBoundingClientRect(); point(clamp((e.clientX - b.left) / b.width)); });
  plot.addEventListener('pointerleave', () => plotTouched = false);
  every('#plot', 33, () => { if (!plotTouched) point(.5 - .46 * Math.cos(performance.now() / 2600)); });

  // Every tile shows itself until someone takes over.
  const LIMITS = [5, 10, 15, 20, 30, 40, 50], limit = () => { const l = LIMITS[$('#wr').value]; $('#wl').textContent = l + '%'; $('#wv').style.color = 24 <= l ? 'var(--red)' : ''; };
  $('#wr').oninput = () => { warnTouched = true; limit(); }; limit();
  let way = 1;
  every('.warnat', 900, () => { if (warnTouched) return; const v = +$('#wr').value; if (v + way > 6 || v + way < 0) way = -way; $('#wr').value = v + way; limit(); });
  const dpis = $$('#dpi button'), dpi = i => { $('#dpi').style.setProperty('--i', i); dpis.forEach((x, k) => x.setAttribute('aria-pressed', k === i)); };
  dpis.forEach((b, i) => b.onclick = () => { dpiTouched = true; dpi(i); });
  let di = 1; every('#dpi', 1500, () => { if (!dpiTouched) dpi(di = (di + 1) % 4); });
  const sws = $$('#sw button'), paint = b => $('#sw').style.setProperty('--c', b.style.getPropertyValue('--c'));
  sws.forEach(b => b.onclick = () => { colourTouched = true; paint(b); });
  let si = 0; every('#sw', 1300, () => { if (!colourTouched) paint(sws[si = (si + 1) % sws.length]); });
  // The month moves on: each day goes left, charged when it got low.
  const days = $$('.days i'), hs = days.map(d => +d.style.getPropertyValue('--h'));
  every('.days', 700, () => {
    const last = hs.at(-1); hs.shift(); hs.push(last < .2 ? 1 : last - .06 - Math.random() * .08);
    days.forEach((d, i) => { d.style.setProperty('--h', hs[i]); d.className = hs[i] === 1 ? 'chg' : hs[i] < .2 ? 'low' : ''; });
  });
  // Your data: it runs about and never gets out of the box.
  const box = $('#box'), bits = calm ? [] : Array.from({ length: 26 }, () => {
    const el = box.appendChild(document.createElement('i'));
    return { el, x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * 5, vy: (Math.random() - .5) * 5 };
  });
  bits.forEach(b => { b.x *= box.clientWidth - 12; b.y *= box.clientHeight - 12; });
  let boxSeen = false;
  const bounce = () => {
    if (!boxSeen || document.hidden) return;
    const w = box.clientWidth - 12, h = box.clientHeight - 12;
    for (const b of bits) {
      b.x += b.vx; b.y += b.vy;
      if (b.x < 0 || b.x > w) { b.vx = -b.vx; b.x = clamp(b.x, 0, w); }
      if (b.y < 0 || b.y > h) { b.vy = -b.vy; b.y = clamp(b.y, 0, h); }
      b.el.style.transform = `translate(${b.x}px,${b.y}px)`;
    }
    requestAnimationFrame(bounce);
  };
  const boxOn = () => { boxSeen = true; requestAnimationFrame(bounce); };
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !boxSeen) boxOn(); else if (!e.isIntersecting) boxSeen = false; }).observe(box);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && boxSeen) boxOn(); });

  // ---- themes ----
  // [name, dark, background, text, accent]: BatteryHub's own list (src/palettes.rs).
  const THEMES = [["Black Vanilla",1,"#090908","#fff9e9","#ffe4a9"],["Umber",1,"#1c1b19","#faf8f4","#efc48e"],["Graphite",1,"#15181a","#f5f8f8","#9ddcbe"],["Onyx",1,"#090909","#f7f7f7","#e8e8e8"],["Slate",1,"#181a22","#f5f6ff","#b8bcff"],["Pine",1,"#101a16","#f1f9f0","#b3da8c"],["Ocean",1,"#0c1726","#eff8ff","#7aceff"],["Plum",1,"#211723","#fcf3fe","#e4acff"],["Ember",1,"#201512","#fff7f2","#ffab7d"],["Neon",1,"#111118","#f8f8ff","#8c9aff"],["Aurora",1,"#0b141e","#f3faff","#66e3c3"],["Sunset",1,"#201723","#fff4fa","#ffaa79"],["Volt",1,"#10120f","#f5faed","#c5fc55"],["Gray",1,"#26272a","#f5f5f6","#c9cdd4"],["Pearl",0,"#e9eef5","#16283d","#214fae"],["Linen",0,"#eee9df","#30281e","#884315"],["Sage",0,"#e4ece6","#142d20","#136146"],["Lilac",0,"#edeaf5","#2b2140","#633aa4"],["Snow",0,"#e9eaec","#191b20","#25282f"],["Vanilla",0,"#f4ecd8","#312819","#805306"],["Sakura",0,"#f6e5ec","#401c30","#a12764"],["Lagoon",0,"#dbeeed","#102e31","#006264"],["Apricot",0,"#fae6da","#3f231b","#a14018"],["Matcha",0,"#e7edd8","#273018","#49640b"],["Glacier",0,"#dcecf6","#142f45","#055881"],["Cherry",0,"#f1e5e3","#391f24","#971f34"],["Prism",0,"#e8eaf7","#202544","#4840a9"],["Silver",0,"#cfd2d6","#15181d","#2f3a4a"]];
  const wheel = $('#wheel'), sec = $('#themes'), pics = THEMES.map(([n], i) => {
    const im = Object.assign(new Image(699, 540), { alt: `A card in the ${n} theme`, className: 'far' });
    im.onclick = () => { themeTouched = true; theme(i); }; wheel.append(im); return im;
  });
  const knobs = THEMES.map(([n, , back, , accent], i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', title: n });
    b.setAttribute('aria-label', n); b.style.cssText = `--c:${accent};--b:${back}`;
    b.onclick = () => { themeTouched = true; theme(i); }; $('#dots28').append(b); return b;
  });
  let ti = 3, themeTouched = false;
  function theme(i) {
    ti = i;
    const [n, , back, text, accent] = THEMES[i], N = THEMES.length;
    sec.style.cssText = `--tb:${back};--tt:${text};--ta:${accent}`;
    $('#tname').textContent = n;
    pics.forEach((im, k) => {
      const o = ((k - i + N * 1.5) % N) - N / 2, a = Math.abs(o);
      im.style.setProperty('--o', o); im.style.setProperty('--a', Math.min(a, 4)); im.classList.toggle('far', a > 3);
      if (a <= 4 && !im.src && nearThemes) im.src = `img/theme-${THEMES[k][0].toLowerCase().replaceAll(' ', '-')}.webp${V}`;
    });
    knobs.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  }
  let nearThemes = false; theme(3);
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { nearThemes = true; theme(ti); io.disconnect(); } }, { rootMargin: '800px' }).observe(sec);
  every('#wheel', 1900, () => { if (!themeTouched) theme((ti + 1) % THEMES.length); });

  // The four looks and the full screen sing the same line.
  const songs = $$('.player video');
  every('.player', 2000, () => songs.slice(1).forEach(v => { if (!v.paused && v.readyState > 2 && Math.abs(v.currentTime - songs[0].currentTime) > .25) v.currentTime = songs[0].currentTime; }));

  // ---- GitHub: the numbers in the page are real ones from when it was built, then live ones ----
  const odo = (el, text) => {
    if (calm) { el.textContent = text; return; }
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', text);
    el.innerHTML = [...text].map((c, i) => /\d/.test(c) ? `<span class="d"><span style="transition-delay:${i * 70}ms">${[...'0123456789'].map(n => `<b>${n}</b>`).join('')}</span></span>` : c).join('');
    el.dataset.v = text;
    if (el.dataset.seen) { el.offsetWidth; spin(el); }
  };
  const spin = el => { el.dataset.seen = 1; [...el.dataset.v].filter(c => /\d/.test(c)).forEach((c, i) => el.querySelectorAll('.d>span')[i].style.transform = `translateY(${-c}em)`); };
  $$('.odo').forEach(e => odo(e, num(+e.textContent.replace(/\D/g, ''))));
  if (LANG !== 'en') $('#measured').textContent = new Date(2026, 11, 23).toLocaleDateString(LOCALE, { dateStyle: 'long' });
  const point10 = num(1.5)[1];
  $$('td, .dots strong').forEach(e => e.textContent = e.textContent.replace('.', point10));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target.dataset.v) { spin(e.target); io.unobserve(e.target); } }), { threshold: .3 });
  $$('.odo').forEach(e => io.observe(e));
  const set = (k, v) => $$(`[data-stat="${k}"]`).forEach(e => { const s = typeof v === 'number' ? num(v) : v; e.classList.contains('odo') ? (e.dataset.v ?? e.textContent) !== s && odo(e, s) : e.textContent = s; });
  const info = $('#barinfo'), bars = $$('#bars li');
  let bi = bars.length - 1, barTouched = false;
  const bar = i => { bi = i; bars.forEach((b, k) => b.classList.toggle('on', k === i)); info.textContent = `${bars[i].dataset.v}: ${num(+bars[i].dataset.n.replace(/\D/g, ''))}`; };
  bar(bi);
  $('#bars').addEventListener('pointerover', e => { const i = bars.indexOf(e.target); if (i >= 0) { barTouched = true; bar(i); } });
  $('#bars').addEventListener('pointerleave', () => barTouched = false);
  every('#bars', 700, () => { if (!barTouched) bar((bi + 1) % bars.length); });
  const api = p => fetch(`https://api.github.com/repos/${REPO}${p}`).then(r => r.ok ? r.json() : Promise.reject(r.status));
  api('').then(r => { set('stars', r.stargazers_count); set('forks', r.forks_count); }).catch(() => {});
  (async () => {
    const all = [];
    for (let page = 1; page <= 5; page++) { const part = await api(`/releases?per_page=100&page=${page}`); all.push(...part); if (part.length < 100) break; }
    const newest = all.find(r => !r.prerelease && !r.draft);
    if (newest) set('version', newest.tag_name);
    set('releases', all.length);
    set('downloads', all.reduce((n, r) => n + r.assets.reduce((m, a) => m + a.download_count, 0), 0));
  })().catch(() => {});
  api('/contributors?per_page=60').then(list => {
    for (const u of list.filter(u => u.type === 'User')) {
      const a = Object.assign(document.createElement('a'), { href: u.html_url, target: '_blank', rel: 'noopener', title: u.login });
      a.append(Object.assign(new Image(54, 54), { src: `${u.avatar_url}&s=108`, alt: u.login, loading: 'lazy' }));
      const li = document.createElement('li'); li.append(a); $('#people').append(li);
      const twin = li.cloneNode(true); twin.firstChild.tabIndex = -1; $('#people2').append(twin);
    }
  }).catch(() => {});

  // ---- the donate button is the charger ----
  const end = $('#end'), don = $('#donate');
  for (const ev of ['pointerenter', 'focus']) don.addEventListener(ev, () => end.classList.add('charge'));
  if (matchMedia('(hover: none)').matches) new IntersectionObserver(([e]) => end.classList.toggle('charge', e.isIntersecting), { threshold: .9 }).observe($('.end .actions'));
  for (const ev of ['pointerleave', 'blur']) don.addEventListener(ev, () => end.classList.remove('charge'));
}

// Buttons lean towards the mouse.
if (!calm && matchMedia('(hover: hover)').matches) $$('.actions .btn').forEach(b => {
  b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.setProperty('--tx', (e.clientX - r.left - r.width / 2) * .16 + 'px'); b.style.setProperty('--ty', (e.clientY - r.top - r.height / 2) * .28 + 'px'); });
  b.addEventListener('pointerleave', () => { b.style.removeProperty('--tx'); b.style.removeProperty('--ty'); });
});

// ---- devices page ----
const q = $('#q');
if (q) {
  let tab = location.hash === '#unsupported' ? 'unsupported' : 'supported';
  const lists = Object.fromEntries($$('.list').map(l => [l.id, [...l.children].map(el => [el, el.textContent.toLowerCase()])]));
  const usualHint = $('#hint').textContent;
  $('#entries').hidden = LANG === 'en';
  // Entries shorten ids that share a vendor ("0ECB:2125 / 213B"), so a full id is also looked for in its two halves.
  const has = (text, w) => {
    const id = /^([0-9a-f]{4}):([0-9a-f]{4})$/.exec(w);
    return text.includes(w) || !!id && text.includes(id[1] + ':') && new RegExp(`(?<![0-9a-f:])${id[2]}(?![0-9a-f]|:[0-9a-f])`).test(text);
  };
  const show = () => {
    let words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    const n = {}, found = w => Object.values(lists).flat().some(([, text]) => w.every(x => has(text, x)));
    // One entry often covers a whole family ("Razer: mice, keyboards"), so an unlisted model falls back to its brand.
    const family = words.length > 1 && !found(words) && found(words.slice(0, 1));
    if (family) words = words.slice(0, 1);
    $('#hint').textContent = family ? T.fam.replace('{q}', () => words[0]) : usualHint;
    for (const [id, items] of Object.entries(lists)) {
      n[id] = 0;
      for (const [el, text] of items) { const hit = words.every(w => has(text, w)); el.hidden = !hit; n[id] += hit; }
      $('#' + id).hidden = id !== tab;
      $(`[data-tab=${id}] em`).textContent = n[id];
      $(`[data-tab=${id}]`).setAttribute('aria-pressed', id === tab);
    }
    const other = tab === 'supported' ? 'unsupported' : 'supported';
    $('#none').hidden = n[tab] > 0;
    $('#other').hidden = !n[other]; $('#other').textContent = `${other === 'supported' ? T.sup : T.uns}: ${n[other]}`;
    $('#other').onclick = () => go(other);
    $$('#quick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.brand.toLowerCase() === q.value.trim().toLowerCase()));
  };
  const go = t => { const f = () => { tab = t; history.replaceState(null, '', '#' + t); show(); }; document.startViewTransition && !calm ? document.startViewTransition(f) : f(); };
  $$('[data-tab]').forEach(b => b.onclick = () => go(b.dataset.tab));
  $$('#quick button').forEach(b => b.onclick = () => { q.value = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.brand; show(); });
  q.oninput = show;
  // The empty box types what people look for.
  const asks = ['Logitech G PRO', 'AirPods', '1532:', 'Arctis Nova', 'DualSense', 'Keychron'], usual = q.placeholder;
  let ask = 0, len = 0, back = false;
  if (!calm) setInterval(() => {
    if (document.hidden || document.activeElement === q || q.value) { q.placeholder = usual; return; }
    const w = asks[ask];
    if (!back && len > w.length + 12) back = true;
    len += back ? -1 : 1;
    if (back && len > w.length) len = w.length;
    if (len <= 0) { back = false; len = 0; ask = (ask + 1) % asks.length; }
    q.placeholder = asks[ask].slice(0, len) || ' ';
  }, 85);
  addEventListener('hashchange', () => { tab = location.hash === '#unsupported' ? 'unsupported' : 'supported'; show(); });
  addEventListener('keydown', e => { if (e.key === '/' && document.activeElement !== q) { e.preventDefault(); q.focus(); } });
  show();
}
onScroll();
root.classList.remove('wait');
