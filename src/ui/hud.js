// Always-reachable controls in the top right corner (language, music, help), the explanation of the place one is standing at
// (button at the bottom, or F) and a short caption that says what a pressed key has just done.
import { LANGS, NATIVE, lang, t } from './text.js';
import { SPOTS } from '../core/layout.js';
const PREF = 'minsokchon-gwana'; const load = () => { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch { return {}; } };
const cap = (k, label, cls = '') => `<kbd data-k="${k}" class="${cls}">${label}</kbd>`;
const row = (keys, text) => `<li><span>${keys}</span>${text}</li>`, act = (k, text) => `<li><button type="button" data-act="${k}"><span>${cap(k, k.slice(3))}</span>${text}</button></li>`;
const head = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function createHud({ music, actions }) {
  const pref = { help: true, music: true, volume: .7, place: .8, ...load() }, save = () => { try { localStorage.setItem(PREF, JSON.stringify(pref)); } catch { /* private mode: settings last for this visit only */ } };
  music.on = pref.music; music.volume = pref.volume; music.place = pref.place;
  const ui = document.createElement('aside'), say = document.createElement('div'); ui.id = 'ui'; say.id = 'say'; document.body.append(ui, say); let near = null, open = null, timer = 0; const $ = (s, r = ui) => r.querySelector(s);
  const draw = () => {
    const L = t(); ui.setAttribute('aria-label', L.panel);
    ui.innerHTML = `<div class="langs" role="group" aria-label="${L.language}">${LANGS.map(([k, name, tag]) => `<button type="button" data-lang="${k}" lang="${tag}" aria-pressed="${k === lang.now}">${name}</button>`).join('')}</div>
    <div class="tabs"><button type="button" data-act="KeyM" aria-pressed="${pref.music}">${L.music} <em>${pref.music ? L.on : L.off}</em>${cap('KeyM', 'M')}</button><button type="button" data-act="KeyH" aria-controls="help" aria-expanded="${pref.help}">${L.help}${cap('KeyH', 'H')}</button></div>
    <section id="help" aria-label="${L.panel}" ${pref.help ? '' : 'hidden'}>
      <div class="pads"><figure><div class="pad">${cap('KeyW', 'W', 'up')}${cap('KeyA', 'A')}${cap('KeyS', 'S')}${cap('KeyD', 'D')}</div><figcaption>${L.walk}</figcaption></figure><figure><div class="pad">${cap('ArrowUp', '↑', 'up')}${cap('ArrowLeft', '←')}${cap('ArrowDown', '↓')}${cap('ArrowRight', '→')}</div><figcaption>${L.look}</figcaption></figure></div>
      <ul>${row(cap('Shift', 'Shift', 'w'), L.run)}${row(cap('KeyQ', 'Q') + cap('KeyE', 'E'), L.turn)}${row(`<b>${L.mouse}</b>`, L.mouseDo)}${row(cap('Escape', 'Esc', 'w'), L.esc)}</ul>
      <ul class="acts">${['KeyT', 'KeyN', 'KeyG', 'KeyI', 'KeyJ'].map((k) => act(k, L[k])).join('')}${act('KeyF', L.info)}</ul>
      <div class="vol"><div class="now">${L.now}<b>${L.pieces[music.piece][0]}</b></div><label>${L.volume}<input type="range" data-v="volume" min="0" max="1" step="0.05" value="${pref.volume}"></label><label>${L.place}<input type="range" data-v="place" min="0" max="1" step="0.05" value="${pref.place}"></label></div>
      <p>${L.about}</p><p>${L.terrain('<a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Terrain Tiles</a>')}<br>${L.credit(`<a href="https://www.gugak.go.kr/digitaleum/" target="_blank" rel="noopener">${L.gugak}</a>`)}</p>
    </section>`; place();
  };
  const place = () => { // the explanation: closed = one button, open = a card
    const L = t(), id = open || near; say.className = open ? 'open' : ''; if (!id) { say.innerHTML = ''; return; } const [name, text] = L.spots[id], nat = NATIVE[id].filter((n, i) => n && n !== name && !(lang.now === 'ko' && !i)).join(' ');
    say.innerHTML = open ? `<article aria-live="polite"><h2>${head(name)}</h2>${nat ? `<div class="native" lang="ko">${nat}</div>` : ''}<p>${text}</p><button type="button" data-act="KeyF">${L.close}${cap('KeyF', 'F')}</button></article>` : `<button type="button" data-act="KeyF">${cap('KeyF', 'F')}${L.open(name)}</button>`;
  };
  const caption = (k, on) => { const s = t().said[k]; if (s) tell(s[on ? 1 : 0]); };
  const tell = (s) => { let c = $('#cap', document); if (!c) { c = document.createElement('div'); c.id = 'cap'; c.setAttribute('role', 'status'); document.body.append(c); } c.textContent = s; c.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => c.classList.remove('on'), 4600); };
  music.onpiece = (id) => { const s = t().pieces[id], b = $('.now b'); if (b) b.textContent = s[0]; tell(s.join(/zh|ja/.test(lang.now) ? '。' : '. ')); }; // every new piece says what it is
  const run = (k) => {
    if (k === 'KeyH') { pref.help = !pref.help; save(); draw(); } else if (k === 'KeyM') { pref.music = music.toggle(); save(); draw(); caption(k, pref.music); }
    else if (k === 'KeyJ') { music.next(); if (!pref.music) { pref.music = true; save(); draw(); } }
    else if (k === 'KeyF') { if (open) open = null; else open = near; place(); } else if (actions[k]) caption(k, actions[k]());
  };
  draw();
  const click = (e) => { const b = e.target.closest('button'); if (!b) return; const by = e.detail, l = b.dataset.lang, a = b.dataset.act; if (l) { lang.set(l); draw(); if (!by) $(`[data-lang=${l}]`).focus(); return; } run(a); const n = document.querySelector(`#ui .tabs [data-act=${a}], #ui .acts [data-act=${a}], #say [data-act=${a}]`); if (by) document.activeElement?.blur?.(); else n?.focus(); };
  ui.addEventListener('click', click); say.addEventListener('click', click);
  ui.addEventListener('input', (e) => { const v = e.target, k = v.dataset.v; if (!k) return; pref[k] = +v.value; if (k === 'volume') { music.setVolume(pref.volume); if (!pref.music && pref.volume > 0) { pref.music = music.toggle(true); $('[data-act=KeyM]').setAttribute('aria-pressed', 'true'); $('[data-act=KeyM] em').textContent = t().on; } } else music.setPlace(pref.place); save(); });
  ui.addEventListener('pointerup', (e) => { if (e.target.dataset?.v) e.target.blur(); });
  const lit = (code, on) => document.querySelectorAll(`[data-k="${code.replace(/^Shift.*/, 'Shift')}"]`).forEach((k) => k.classList.toggle('on', on));
  addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.repeat) return lit(e.code, true); if (e.code !== 'KeyM' && e.code !== 'KeyJ') music.unlock(); if (e.code === 'KeyM' && music.on && !music.ctx) music.unlock(); else if (/^Key[HMFTNGIJ]$/.test(e.code)) run(e.code); else if (e.code === 'Escape' && open) { open = null; place(); } lit(e.code, true); });
  addEventListener('keyup', (e) => lit(e.code, false)); addEventListener('blur', () => document.querySelectorAll('kbd.on').forEach((k) => k.classList.remove('on')));
  addEventListener('pointerdown', (e) => { if (!e.target.closest?.('[data-act=KeyM], [data-act=KeyJ]')) music.unlock(); });
  const D = (s, p) => Math.hypot(p.x - s.x, p.z - s.z) / s.r;
  /** Call now and then with the viewer's position: offers the explanation of the closest place. */
  const update = (p) => { let best = null, b = 1; for (const s of SPOTS) { const d = D(s, p) - (s.id === near ? .08 : 0); if (d < b) { b = d; best = s.id; } } let ch = best !== near; near = best; if (open && open !== near && D(SPOTS.find((s) => s.id === open), p) > 1.25) { open = null; ch = true; } if (ch) place(); };
  return { el: ui, pref, update, run, get state() { return { near, open, lang: lang.now }; } };
}
