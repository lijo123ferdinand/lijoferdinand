/* Principal Path — a personal Senior → Principal engineering guide.
   Vanilla JS, no build step: GitHub Pages serves this file as-is.
   Data lives in data/*.js (window.ROADMAP, window.DSA, window.EXTRAS).
   Progress stays in this browser's localStorage:
     rm-done   ticked keys (same key format as the original single-page roadmap)
     rm-theme  colour theme        rm-notes  notes per topic / story
     rm-log    ticks per day       rm-last   last topic opened
     rm-prefs  view toggles        rm-seed   one-time import of ticks carried over from Notion */
(() => {
'use strict';

const R = window.ROADMAP, D = window.DSA, X = window.EXTRAS;
const main = document.getElementById('main');
if (!R || !D || !X) { main.innerHTML = '<p class="empty">The data files did not load. Reload the page.</p>'; return; }

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC[c]);
const href = u => (/^https?:\/\//i.test(u || '') ? esc(u) : '#');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
};
const jget = (k, d) => { const v = store.get(k); if (v == null) return d; try { return JSON.parse(v); } catch (e) { return d; } };
const jset = (k, v) => store.set(k, JSON.stringify(v));
const fmtMin = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const pad = n => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ytId = u => { const m = /[?&]v=([\w-]{11})/.exec(u || '') || /youtu\.be\/([\w-]{11})/.exec(u || ''); return m ? m[1] : null; };
const PRIO = { core: 'Core', adv: 'Advanced', spec: 'Specialisation', rec: 'Recognition' };
const THEMES = [['midnight', 'Midnight', '#7dd3fc'], ['nebula', 'Nebula', '#c4a7ff'], ['ember', 'Ember', '#ffad7a'], ['reef', 'Reef', '#6ee7d2'], ['paper', 'Paper (light)', '#2563eb']];
const BG = { midnight: '#0b1020', nebula: '#100d20', ember: '#1b100d', reef: '#071a1b', paper: '#f5f6fa' };

/* ---------- state ---------- */
const savedDone = jget('rm-done', []);
const done = new Set(Array.isArray(savedDone) ? savedDone.filter(k => typeof k === 'string') : []);
const jobj = k => { const v = jget(k, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
let notes = jobj('rm-notes'), log = jobj('rm-log');
const prefs = Object.assign({ hideDone: false, taOnly: false, hideSolved: false, open: [] }, jobj('rm-prefs'));
if (!Array.isArray(prefs.open)) prefs.open = [];
const saveDone = () => jset('rm-done', [...done]);
const savePrefs = () => jset('rm-prefs', prefs);
if (!store.get('rm-seed')) { (D.seeds || []).forEach(k => done.add(k)); saveDone(); store.set('rm-seed', '1'); }

/* ---------- index ---------- */
const stages = R.stages;
const topics = [], T = Object.create(null), ITEM = Object.create(null);   // no prototype: ids come from the URL
const S = new Map();
const add = (scope, k) => { let a = S.get(scope); if (!a) S.set(scope, (a = [])); a.push(k); };
stages.forEach(st => st.topics.forEach(t => { t.stage = st; topics.push(t); T[t.id] = t; }));
topics.forEach(t => {
  const st = t.stage.id, proj = !!t.project;
  t.pmin = 0;
  t.groups.forEach((g, gi) => {
    g.items.forEach(it => {
      ITEM[it.k] = { n: it.n, t };
      ['learn', 'topic:' + t.id, 'stage:' + st, `g:${t.id}:${gi}`, 'tall:' + t.id, proj ? 'proj' : 'road'].forEach(s => add(s, it.k));
    });
    (g.practice || []).forEach(p => {
      t.pmin += p.m || 0;
      ['practice', 'tp:' + t.id, `gp:${t.id}:${gi}`, 'tall:' + t.id].forEach(s => add(s, p.k));
    });
  });
  ((t.build && t.build.checks) || []).forEach(c => ['build', 'tb:' + t.id, 'tall:' + t.id, 'capall'].forEach(s => add(s, c.k)));
  (t.questions || []).forEach(q => ['questions', 'tq:' + t.id, 'tall:' + t.id, 'proj', 'interview'].forEach(s => add(s, q.k)));
});
D.days.forEach(d => d.p.forEach(p => ['lc', 'day:' + d.n, 'lc:' + p.diff].forEach(s => add(s, p.k))));
(X.capstone || []).forEach(c => ['cap', 'capall'].forEach(s => add(s, c.k)));
(X.aicap || []).forEach(c => ['aicap', 'capall'].forEach(s => add(s, c.k)));
(X.readiness || []).forEach(c => ['ready', 'capall'].forEach(s => add(s, c.k)));
(X.stories || []).forEach(c => ['st', 'interview'].forEach(s => add(s, c.k)));
(X.sequence || []).forEach(c => add('seq', c.k));
(X.aipaths || []).forEach(c => add('aip', c.k));
S.forEach((a, s) => S.set(s, [...new Set(a)]));   // review days repeat LeetCode problems: count each key once
const roadTopics = topics.filter(t => !t.project), projTopics = topics.filter(t => t.project);
const seqOrder = [...new Set([...(X.sequence || []).flatMap(s => s.topics), ...roadTopics.map(t => t.id)])].filter(id => T[id]);

const count = scope => { const a = S.get(scope) || []; let d = 0; for (const k of a) if (done.has(k)) d++; return [d, a.length]; };
const isFull = id => { const [d, n] = count('topic:' + id); return n > 0 && d === n; };
const pminLeft = t => t.groups.reduce((a, g) => a + (g.practice || []).reduce((b, p) => b + (done.has(p.k) ? 0 : p.m || 0), 0), 0);

/* ---------- activity log ---------- */
function logAct(delta) {
  const k = dayKey(); const v = Math.max(0, (log[k] || 0) + delta);
  if (v) log[k] = v; else delete log[k];
  jset('rm-log', log);
}
function streak() {
  const d = new Date(); let s = 0;
  if (!log[dayKey(d)]) d.setDate(d.getDate() - 1);
  while (log[dayKey(d)]) { s++; d.setDate(d.getDate() - 1); }
  return s;
}
function bestStreak() {
  let best = 0, cur = 0, prev = null;
  Object.keys(log).filter(k => log[k] > 0).sort().forEach(k => {
    const t = new Date(k + 'T12:00:00').getTime();
    cur = prev !== null && Math.round((t - prev) / 864e5) === 1 ? cur + 1 : 1;
    best = Math.max(best, cur); prev = t;
  });
  return best;
}
const lastDays = n => { let s = 0; const d = new Date(); for (let i = 0; i < n; i++) { s += log[dayKey(d)] || 0; d.setDate(d.getDate() - 1); } return s; };

/* ---------- templates ---------- */
const chk = (k, label, cls = '') =>
  `<label class="ck ${cls}"><input type="checkbox" data-k="${esc(k)}"${done.has(k) ? ' checked' : ''}><span class="tx">${label}</span></label>`;
const row = (tag, k, inner, cls = '') => `<${tag} class="${cls}${done.has(k) ? ' done' : ''}" data-row="${esc(k)}">${inner}</${tag}>`;
const prog = (scope, cls = '') => `<div class="bar ${cls}" data-c="${scope}"><i></i></div>`;
const badge = t => (t.prio ? `<span class="badge ${t.prio}">${PRIO[t.prio]}</span>` : '') + (t.new ? '<span class="badge new">New</span>' : '');
const tchips = ids => (ids || []).filter(id => T[id]).map(id => `<a class="chip" href="#/t/${id}">${esc(T[id].name)}</a>`).join('');

function vchip(v, forKey) {
  const id = ytId(v.u), ta = v.l === 'ta', play = id && !v.ne;
  const tip = `${v.t}${v.d ? ' · ' + v.d : ''}${v.ne ? ' · opens on YouTube' : ''}`;
  return `<a class="v ${ta ? 'ta' : 'en'}" href="${href(v.u)}" target="_blank" rel="noopener"${play ? ` data-yt="${id}"` : ''}` +
    `${forKey ? ` data-for="${esc(forKey)}"` : ''} data-title="${esc(v.t)}" title="${esc(tip)}"><i>${ta ? 'த' : '▶'}</i>` +
    `<b>${esc(v.c || 'Video')}</b>${v.d ? `<s>${esc(v.d)}</s>` : ''}</a>`;
}
function dchip(d) {
  const id = ytId(d.u);
  return `<a class="v doc" href="${href(d.u)}" target="_blank" rel="noopener"${id ? ` data-yt="${id}"` : ''} data-title="${esc(d.t)}" title="${esc(d.t)}">` +
    `<i>${id ? '▷' : '📄'}</i><b>${esc(d.t)}</b></a>`;
}
const itemRow = it => row('li', it.k,
  chk(it.k, esc(it.n) + (it.new ? '<span class="nw">NEW</span>' : '')) +
  `<span class="vs">${it.v.map(v => vchip(v, it.k)).join('')}${(it.docs || []).map(dchip).join('')}</span>`,
  'it' + (it.v.some(v => v.l === 'ta') ? ' has-ta' : ''));

function tcard(t) {
  const pr = S.has('tp:' + t.id);
  return `<a class="card tcard" href="#/t/${t.id}" data-prio="${t.prio || ''}" data-fullc="topic:${t.id}">
    <h3>${esc(t.name)} ${t.project ? `<span class="badge tag">${esc(t.tag || 'Project')}</span>` : badge(t)}</h3>
    <p>${esc(t.project ? t.stack || t.summary : t.summary || '')}</p>
    <div class="meta"><span>Learn <b data-c="topic:${t.id}"></b></span>${pr ? `<span>Practice <b data-c="tp:${t.id}"></b></span>` : ''}` +
    `${S.has('tq:' + t.id) ? `<span>Questions <b data-c="tq:${t.id}"></b></span>` : ''}${t.pmin ? `<span>⏱ ${fmtMin(t.pmin)}</span>` : ''}</div>
    ${prog('topic:' + t.id)}</a>`;
}
const section = (id, title, sub, body, cls = '') =>
  `<section class="card mt ${cls}" id="${id}"><h2>${title}${sub ? ` <small class="muted" style="font-size:12.5px;font-weight:500">${sub}</small>` : ''}</h2>${body}</section>`;

/* ---------- progress painting ---------- */
function paint(root = document) {
  const cache = {};
  const get = s => cache[s] || (cache[s] = count(s));
  $$('[data-c]', root).forEach(el => {
    const [d, n] = get(el.dataset.c), pct = n ? Math.round((d * 100) / n) : 0;
    if (el.classList.contains('bar') || el.classList.contains('mini')) el.firstElementChild.style.width = (n ? (d * 100) / n : 0) + '%';
    else if (el.classList.contains('ring')) { el.style.setProperty('--p', pct); $('b', el).textContent = pct + '%'; }
    else el.textContent = el.dataset.f === 'pct' ? pct + '%' : `${d} / ${n}`;
  });
  $$('[data-fullc]', root).forEach(el => { const [d, n] = get(el.dataset.fullc); el.classList.toggle('full', n > 0 && d === n); });
  $$('[data-streak]', root).forEach(el => { el.textContent = streak(); });
  $$('[data-pmin]', root).forEach(el => { const t = T[el.dataset.pmin]; el.textContent = t ? fmtMin(pminLeft(t)) : ''; });
}

/* ---------- sidebar ---------- */
const NAV = [
  ['home', '#/', '◎', 'Dashboard'],
  ['roadmap', '#/roadmap', '▦', 'Roadmap', 'road'],
  ['dsa', '#/dsa', 'λ', 'DSA plan', 'lc', 'frac'],
  ['capstones', '#/capstones', '⬢', 'Capstones', 'capall'],
  ['interview', '#/interview', '❝', 'Interview prep', 'interview'],
  ['projects', '#/projects', '◆', 'My projects', 'proj'],
  ['settings', '#/settings', '⚙', 'Settings'],
];
const side = document.getElementById('side');
function renderSide() {
  side.innerHTML = `<a class="brand" href="#/"><span class="logo">P</span><span>Principal Path<small>Senior → Principal guide</small></span></a>
  <nav class="nav" aria-label="Main">${NAV.map(([r, h, i, t, c, f]) =>
    `<a href="${h}" data-nav="${r}"><span class="ico" aria-hidden="true">${i}</span>${t}${c ? `<span class="cnt" data-c="${c}"${f ? '' : ' data-f="pct"'}></span>` : ''}</a>`).join('')}</nav>
  <h6>Stages</h6>
  ${stages.map(st => {
    const open = prefs.open.includes(st.id);
    return `<div class="st${open ? ' open' : ''}" data-st="${st.id}"><button type="button" aria-expanded="${open}"><em>${esc(st.num)}</em><span class="nm">${esc(st.name)}</span>` +
      `<span class="pc" data-c="stage:${st.id}" data-f="pct"></span><span class="chev" aria-hidden="true">›</span></button><ul>${st.topics.map(t =>
        `<li><a href="#/t/${t.id}" data-topic="${t.id}" data-fullc="topic:${t.id}"><span class="nm">${esc(t.name)}</span><span class="mini" data-c="tall:${t.id}"><i></i></span></a></li>`).join('')}</ul></div>`;
  }).join('')}`;
}
function setStageOpen(id, open) {
  const el = $(`.st[data-st="${id}"]`, side); if (!el) return;
  el.classList.toggle('open', open); $('button', el).setAttribute('aria-expanded', open);
  prefs.open = prefs.open.filter(x => x !== id); if (open) prefs.open.push(id); savePrefs();
}

/* ---------- views ---------- */
function viewHome() {
  const cur = (() => { const last = jget('rm-last', null); if (last && T[last] && !isFull(last)) return T[last]; return seqOrder.map(id => T[id]).find(t => !isFull(t.id)) || topics[0]; })();
  const next = [];
  cur.groups.forEach(g => g.items.forEach(it => { if (!done.has(it.k) && next.length < 5) next.push([g, it]); }));
  const day = D.days.find(d => d.p.some(p => !done.has(p.k))) || D.days[D.days.length - 1];
  const dayLeft = day.p.filter(p => !done.has(p.k)).slice(0, 5);
  const [ld] = count('learn');
  return `
  <section class="card hero">
    <div><p class="crumb">${ld ? 'Welcome back' : 'Start here'}</p>
      <h1>Senior → Principal, one tick at a time</h1>
      <p class="lead">${esc(X.objective)}</p>
      <div class="row mt"><a class="btn pri" href="#/t/${cur.id}">Continue: ${esc(cur.name)} →</a><a class="btn" href="#/dsa?d=${day.n}">LeetCode day ${day.n}</a><a class="btn ghost" href="#/roadmap">Full roadmap</a></div>
    </div>
    <div class="ring" data-c="learn" aria-label="Overall progress"><div><span><b>0%</b><small>learned</small></span></div></div>
  </section>
  <div class="grid g4 mt">
    <div class="card tile"><div class="n" data-c="learn"></div><div class="l">Subtopics learned</div>${prog('learn')}</div>
    <div class="card tile"><div class="n" data-c="practice"></div><div class="l">Practice tasks done</div>${prog('practice', 'pr')}</div>
    <div class="card tile"><div class="n" data-c="lc"></div><div class="l">LeetCode solved</div>${prog('lc', 'ac')}</div>
    <div class="card tile"><div class="n">🔥 <span data-streak></span></div><div class="l">Day streak · best ${bestStreak()}</div><div class="kv"><span>Last 30 days</span><b>${lastDays(30)} ticks</b></div></div>
  </div>
  <div class="grid g2 mt">
    <section class="card"><div class="row"><h2>Up next</h2><span class="sp"></span><a class="muted" href="#/t/${cur.id}">${esc(cur.name)} →</a></div>
      ${next.length ? `<ul class="learn" style="padding:0">${next.map(([g, it]) => itemRow(it).replace('<span class="tx">', `<span class="tx"><small class="muted">${esc(g.name)}</small><br>`)).join('')}</ul>` : '<p class="empty">Every subtopic here is ticked. Pick the next topic from the roadmap.</p>'}
    </section>
    <section class="card"><div class="row"><h2>LeetCode · day ${day.n}</h2><span class="sp"></span><b data-c="day:${day.n}"></b></div>
      <p class="muted">${esc(day.t)}${day.learn ? ` · <a class="muted" href="${href(day.learn.u)}" target="_blank" rel="noopener">learn first ↗</a>` : ''}</p>
      <table class="lctable"><tbody>${dayLeft.map(lcRow).join('') || '<tr><td class="empty">Day complete.</td></tr>'}</tbody></table>
    </section>
  </div>
  <section class="card mt"><div class="row"><h2>Activity</h2><span class="sp"></span>
    <span class="legend">Less <i style="background:var(--panel2)"></i><i style="background:color-mix(in srgb,var(--done) 35%,var(--panel2))"></i><i style="background:color-mix(in srgb,var(--done) 60%,var(--panel2))"></i><i style="background:var(--done)"></i> More</span></div>
    ${heatmap()}</section>
  <h2 class="mt2">Stages</h2>
  <div class="grid g3">${stages.map(st => `<a class="card stagecard" href="${st.projects ? '#/projects' : `#/roadmap?s=${st.id}`}">
    <span class="num">STAGE ${esc(st.num)}</span><h3>${esc(st.name)}</h3><p>${esc(st.projects ? 'Five questions deep on every project I list.' : st.blurb)}</p>
    <div class="kv"><span>${st.topics.length} topics</span><b data-c="stage:${st.id}"></b></div>${prog('stage:' + st.id)}</a>`).join('')}</div>`;
}

function heatmap() {
  const end = new Date(); end.setHours(12, 0, 0, 0);
  const start = new Date(end); start.setDate(start.getDate() - 7 * 26 + 1); start.setDate(start.getDate() - start.getDay());
  const cells = [];
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const k = dayKey(d), n = log[k] || 0, l = n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 11 ? 3 : 4;
    cells.push(`<i data-l="${l}" title="${k}: ${n} tick${n === 1 ? '' : 's'}"></i>`);
  }
  return `<div class="heat" role="img" aria-label="Ticks per day over the last 26 weeks">${cells.join('')}</div>`;
}

function viewRoadmap(q) {
  return `<p class="crumb">Roadmap</p><h1>The roadmap</h1><p class="lead">${esc(X.objective)}</p><p class="muted">${esc(X.howto)}</p>
  <div class="row mt" role="group" aria-label="Filter topics"><span class="muted">Show</span>
    <button class="chip" data-prio-f="" aria-pressed="true">All</button>${(X.priority || []).map(p => `<button class="chip" data-prio-f="${p.id}" aria-pressed="false" title="${esc(p.d)}">${esc(p.n)}</button>`).join('')}
    <span class="sp"></span><button class="chip" data-act="hideFull" aria-pressed="false">Hide finished topics</button></div>
  ${section('sequence', 'Learning sequence', 'the order to work through it', `<ol class="seq" style="list-style:none;padding:0;margin:0">${(X.sequence || []).map(s =>
    row('li', s.k, `${chk(s.k, esc(s.t))}<div class="chips" style="margin:6px 0 4px 28px">${tchips(s.topics)}</div>`)).join('')}</ol>`)}
  ${stages.filter(st => !st.projects).map(st => `<section id="st-${st.id}">
    <div class="stageh"><div><span class="num">STAGE ${esc(st.num)}</span><h2>${esc(st.name)}</h2><p>${esc(st.blurb)}</p></div>
      <div class="sbar"><div class="kv"><span>Learned</span><b data-c="stage:${st.id}"></b></div>${prog('stage:' + st.id)}</div></div>
    <div class="grid g3">${st.topics.map(tcard).join('')}</div></section>`).join('')}
  <a class="card stagecard mt2" href="#/projects"><span class="num">STAGE 10</span><h3>My projects — study map</h3><p>Every project I list on a résumé, broken into what I must be able to explain, plus the interview questions each one invites.</p>${prog('proj')}</a>`;
}

function viewProjects() {
  const st = stages.find(s => s.projects);
  return `<p class="crumb"><a href="#/roadmap">Roadmap</a> / My projects</p><h1>My projects — study map</h1>
  <p class="lead">${esc(st ? st.blurb : '')}</p>${st && st.order ? `<p class="muted">${esc(st.order)}</p>` : ''}
  <div class="kv mt"><span>Subtopics and interview questions</span><b data-c="proj"></b></div>${prog('proj')}
  <h2 class="sr">Projects</h2>
  <div class="grid g2 mt">${projTopics.map(tcard).join('')}</div>`;
}

function viewTopic(id, q) {
  const t = T[id]; if (!t) return viewNotFound();
  jset('rm-last', id);
  const st = t.stage, list = t.project ? projTopics : roadTopics, i = list.indexOf(t), prev = list[i - 1], next = list[i + 1];
  const hasPr = S.has('tp:' + t.id), hasTa = t.groups.some(g => g.items.some(it => it.v.some(v => v.l === 'ta')));
  const groups = t.groups.map((g, gi) => {
    const pr = g.practice || [], pm = pr.reduce((a, p) => a + (p.m || 0), 0);
    const full = g.items.every(it => done.has(it.k)) && pr.every(p => done.has(p.k));
    return `<details class="grp" id="g${gi}"${full ? '' : ' open'}>
      <summary><h3>${esc(g.name)}</h3><span class="c"><span><b data-c="g:${t.id}:${gi}"></b> learned</span>${pr.length ? `<span><b data-c="gp:${t.id}:${gi}"></b> practised</span>` : ''}${prog(`g:${t.id}:${gi}`)}</span></summary>
      <div class="gbody"${pr.length ? '' : ' style="grid-template-columns:minmax(0,1fr)"'}>
        <ul class="learn">${g.items.map(itemRow).join('')}</ul>
        ${pr.length ? `<aside class="practice" aria-label="Practice on your own: ${esc(g.name)}"><h4>Practice on your own <span>⏱ ${fmtMin(pm)}</span></h4>
          <p class="hint">After the learn list: closed book first, then check against the videos.</p>
          <ul>${pr.map(p => row('li', p.k, chk(p.k, `${esc(p.t)}<span class="min">⏱ ${fmtMin(p.m || 0)}</span>`, 'pr'))).join('')}</ul></aside>` : ''}
      </div></details>`;
  }).join('');
  const b = t.build;
  return `<nav class="crumb" aria-label="Breadcrumb"><a href="#/${t.project ? 'projects' : 'roadmap'}">${t.project ? 'My projects' : 'Roadmap'}</a>` +
    `${t.project ? '' : `<span>/</span><a href="#/roadmap?s=${st.id}">${esc(st.num)} · ${esc(st.name)}</a>`}</nav>
  <div class="thead"><div>
      <h1>${esc(t.name)}</h1>
      <div class="row">${t.project ? `<span class="badge tag">${esc(t.tag || 'Project')}</span>` : badge(t)}${t.stack ? `<span class="muted">${esc(t.stack)}</span>` : ''}` +
      `${t.repo ? `<a class="chip" href="${href(t.repo)}" target="_blank" rel="noopener">Repository ↗</a>` : ''}</div>
      <p class="lead mt">${esc(t.summary || '')}</p>
    </div>
    <aside class="card tstats" aria-label="Topic progress">
      <div class="kv" style="margin-top:0"><span>Learn</span><b data-c="topic:${t.id}"></b></div>${prog('topic:' + t.id)}
      ${hasPr ? `<div class="kv"><span>Practice</span><b data-c="tp:${t.id}"></b></div>${prog('tp:' + t.id, 'pr')}<div class="kv"><span>Practice time left</span><b data-pmin="${t.id}"></b></div>` : ''}
      ${b ? `<div class="kv"><span>Build it</span><b data-c="tb:${t.id}"></b></div>${prog('tb:' + t.id, 'pr')}` : ''}
      ${S.has('tq:' + t.id) ? `<div class="kv"><span>Interview drill</span><b data-c="tq:${t.id}"></b></div>${prog('tq:' + t.id, 'ac')}` : ''}
    </aside></div>
  <div class="toolbar">
    <button class="btn" data-act="expand">Expand all</button><button class="btn" data-act="collapse">Collapse all</button>
    <button class="btn" data-act="hideDone" aria-pressed="${prefs.hideDone}">Hide done</button>
    ${hasTa ? `<button class="btn" data-act="taOnly" aria-pressed="${prefs.taOnly}">Tamil only</button>` : ''}
    <span class="sp"></span>
    ${b ? '<button class="btn ghost" data-jump="build">Build it ↓</button>' : ''}${t.questions ? '<button class="btn ghost" data-jump="drill">Interview drill ↓</button>' : ''}` +
    `${t.reading && t.reading.length ? '<button class="btn ghost" data-jump="reading">Reading ↓</button>' : ''}<button class="btn ghost" data-jump="notes">Notes ↓</button>
  </div>
  <h2 class="sr">Sections</h2>
  ${groups}
  ${b ? section('build', 'Build it', 'your own project for this topic', `<h3>${esc(b.t)}</h3><p class="muted">${esc(b.d)}</p>
    <div class="kv"><span>Definition of done</span><b data-c="tb:${t.id}"></b></div>${prog('tb:' + t.id, 'pr')}
    <ul class="checks">${b.checks.map(c => row('li', c.k, chk(c.k, esc(c.t), 'pr'))).join('')}</ul>`, 'build') : ''}
  ${t.questions ? section('drill', 'Interview drill', 'tick only when you can answer out loud, without notes',
    `<ul class="checks">${t.questions.map(qq => row('li', qq.k, chk(qq.k, esc(qq.t)))).join('')}</ul>`) : ''}
  ${t.reading && t.reading.length ? section('reading', 'Further reading', 'official docs and references',
    `<ul class="reading">${t.reading.map(r => `<li><a href="${href(r.u)}" target="_blank" rel="noopener">${esc(r.t)} ↗</a><span>${esc(r.n)}</span></li>`).join('')}</ul>`) : ''}
  ${section('notes', 'My notes', 'saved in this browser', `<textarea data-note="t:${t.id}" aria-label="Notes for ${esc(t.name)}" placeholder="What clicked, what to revisit, links to my own code…">${esc(notes['t:' + t.id] || '')}</textarea><p class="saved"></p>`)}
  <nav class="pn" aria-label="Previous and next topic">${prev ? `<a class="card" href="#/t/${prev.id}"><small>← Previous</small><br><b>${esc(prev.name)}</b></a>` : '<span></span>'}` +
    `${next ? `<a class="card r" href="#/t/${next.id}"><small>Next →</small><br><b>${esc(next.name)}</b></a>` : '<span></span>'}</nav>`;
}

const lcRow = p => row('tr', p.k,
  `<td>${chk(p.k, `<span class="muted">#${p.num}</span> <a class="t" href="${href(p.u)}" target="_blank" rel="noopener">${esc(p.t)}</a>` +
    `${p.review ? '<span class="tagx">review</span>' : ''}${p.prem ? '<span class="tagx">premium</span>' : ''}`)}</td>` +
  `<td class="d"><span class="diff ${esc(p.diff)}">${esc(p.diff)}</span></td><td class="s">${p.v ? vchip(p.v, p.k) : ''}</td>`, 'lc');

function viewDsa(q) {
  const cur = (D.days.find(d => d.p.some(p => !done.has(p.k))) || {}).n;
  return `<p class="crumb">DSA plan</p><h1>29-day LeetCode plan</h1>
  <p class="lead">One pattern a day, in Python. Solve before watching; if stuck for 25 minutes, watch the first half of the solution, close it and finish alone. Re-solve "review" problems a week later.</p>
  <div class="grid g4 mt">
    <div class="card tile"><div class="n" data-c="lc"></div><div class="l">Solved</div>${prog('lc', 'ac')}</div>
    ${['Easy', 'Medium', 'Hard'].map(df => `<div class="card tile"><div class="n" data-c="lc:${df}"></div><div class="l"><span class="diff ${df}">${df}</span></div>${prog('lc:' + df)}</div>`).join('')}
  </div>
  <div class="days mt">${D.days.map(d => `<a class="day${d.n === cur ? ' cur' : ''}" href="#/dsa?d=${d.n}" data-fullc="day:${d.n}" data-day="${d.n}"><b>DAY ${d.n}</b><span>${esc(d.t)}</span>${prog('day:' + d.n)}</a>`).join('')}</div>
  <div class="row mt" role="group" aria-label="Filter problems"><span class="muted">Difficulty</span>
    ${['', 'Easy', 'Medium', 'Hard'].map(df => `<button class="chip" data-diff-f="${df}" aria-pressed="${df === ''}">${df || 'All'}</button>`).join('')}
    <span class="sp"></span><button class="chip" data-act="hideSolved" aria-pressed="${prefs.hideSolved}">Hide solved</button></div>
  ${D.days.map(d => `<section class="card mt" id="day-${d.n}"><div class="row"><h2 style="margin:0">Day ${d.n} · ${esc(d.t)}</h2><span class="sp"></span><b data-c="day:${d.n}"></b></div>
    ${d.learn ? `<p class="muted" style="margin-top:6px">Learn first: <a href="${href(d.learn.u)}" target="_blank" rel="noopener" style="color:var(--accent)">${esc(d.learn.t)} ↗</a></p>` : ''}
    ${d.note ? `<p class="muted">${esc(d.note)}</p>` : ''}
    <table class="lctable"><tbody>${d.p.map(lcRow).join('')}</tbody></table></section>`).join('')}`;
}

function viewCapstones() {
  const list = (arr, withTopics) => `<ul class="checks">${(arr || []).map(c =>
    row('li', c.k, chk(c.k, esc(c.t)) + (withTopics && c.topics && c.topics.length ? `<div class="chips" style="margin:6px 0 2px 28px">${tchips(c.topics)}</div>` : ''))).join('')}</ul>`;
  const builds = topics.filter(t => t.build);
  return `<p class="crumb">Capstones</p><h1>Capstones &amp; readiness</h1>
  <p class="lead">The roadmap ends in evidence: one large marketplace system, AI builds that prove depth, and an honest readiness review.</p>
  ${section('cap', 'Marketplace capstone', 'build it in this order', `<div class="kv"><span>Progress</span><b data-c="cap"></b></div>${prog('cap', 'pr')}${list(X.capstone, true)}`)}
  ${section('aicap', 'AI capstones', 'pick the ones that match your path', `<div class="kv"><span>Progress</span><b data-c="aicap"></b></div>${prog('aicap', 'pr')}${list(X.aicap)}`)}
  ${section('aipaths', 'AI specialisation paths', 'one primary, one adjacent', list(X.aipaths, true))}
  ${section('builds', 'Build-it projects', 'one per topic', `<table class="lctable"><tbody>${builds.map(t =>
    `<tr class="lc"><td><a class="t" href="#/t/${t.id}?i=build"><b>${esc(t.build.t)}</b></a><br><small class="muted">${esc(t.name)}</small></td><td class="s"><b data-c="tb:${t.id}"></b></td><td style="width:120px">${prog('tb:' + t.id, 'pr')}</td></tr>`).join('')}</tbody></table>`)}
  ${section('ready', 'Readiness review', 'tick only when you could defend it in an interview loop', `<div class="kv"><span>Ready</span><b data-c="ready"></b></div>${prog('ready', 'ac')}${list(X.readiness)}`)}`;
}

function viewInterview() {
  return `<p class="crumb">Interview prep</p><h1>Interview prep</h1>
  <p class="lead">Behavioural stories, project deep-dives and coding. Practise every story out loud as problem → evidence → options → my call → result, in under three minutes.</p>
  <div class="grid g3 mt">
    <div class="card tile"><div class="n" data-c="st"></div><div class="l">Stories practised</div>${prog('st', 'ac')}</div>
    <div class="card tile"><div class="n" data-c="questions"></div><div class="l">Project questions I can answer</div>${prog('questions', 'ac')}</div>
    <a class="card tile" href="#/dsa"><div class="n" data-c="lc"></div><div class="l">LeetCode solved →</div>${prog('lc', 'ac')}</a>
  </div>
  ${section('stories', 'Story bank', 'tick once you have told it out loud', `<ul class="checks">${(X.stories || []).map(s => row('li', s.k,
    `${chk(s.k, esc(s.t))}<details style="margin:6px 0 0 28px"${notes['n:' + s.k] ? ' open' : ''}><summary class="muted" style="cursor:pointer;font-size:13px">Notes</summary>` +
    `<textarea data-note="n:${esc(s.k)}" style="min-height:90px;margin-top:6px" aria-label="Notes for story: ${esc(s.t)}" placeholder="Situation, numbers, what I decided and why…">${esc(notes['n:' + s.k] || '')}</textarea><p class="saved"></p></details>`)).join('')}</ul>`)}
  ${section('pq', 'Project deep-dive questions', 'the same ticks as each project page', projTopics.filter(t => t.questions).map(t =>
    `<h3 class="mt"><a href="#/t/${t.id}">${esc(t.name)} →</a> <small class="muted" data-c="tq:${t.id}"></small></h3><ul class="checks">${t.questions.map(qq => row('li', qq.k, chk(qq.k, esc(qq.t)))).join('')}</ul>`).join(''))}
  ${section('roles', 'Company &amp; role research', '', `<p class="muted">Work through <a href="#/t/career" style="color:var(--accent);text-decoration:underline">Company &amp; role research</a> before applying, then read real job posts:</p>
    <div class="chips">${(X.roles || []).map(r => `<a class="chip" href="${href(r.u)}" target="_blank" rel="noopener">${esc(r.t)} ↗</a>`).join('')}</div>`)}`;
}

function viewSettings() {
  const st = R.stats || {}, theme = currentTheme();
  const docs = topics.reduce((a, t) => a + t.groups.reduce((b, g) => b + g.items.reduce((c, it) => c + (it.docs || []).length, 0), 0), 0);
  return `<p class="crumb">Settings</p><h1>Settings</h1>
  ${section('theme', 'Theme', '', `<div class="row">${THEMES.map(([id, n, c]) => `<button class="btn" data-theme-set="${id}" aria-pressed="${id === theme}"><span style="width:12px;height:12px;border-radius:50%;background:${c};display:inline-block"></span>${n}</button>`).join('')}</div>`)}
  ${section('data', 'Your progress', '', `<p class="muted">Ticks, notes and activity are stored only in this browser. Export a backup to move to another device; importing merges with what is here.</p>
    <div class="row"><button class="btn pri" data-act="export">Export backup</button>
    <button class="btn" data-act="pick">Import backup</button><input type="file" accept="application/json,.json" data-act="import" aria-label="Backup file" hidden>
    <button class="btn danger" data-act="reset">Reset all progress</button></div><p class="saved" id="datamsg" role="status"></p>`)}
  ${section('keys', 'Keyboard', '', `<p><kbd>/</kbd> or <kbd>Ctrl</kbd> <kbd>K</kbd> search · <kbd>Esc</kbd> close dialogs · <kbd>Ctrl</kbd>-click a video to open it on YouTube</p>`)}
  ${section('about', 'About this guide', '', `<div class="grid g4">${[['Topics', st.topics], ['Subtopics', st.items], ['Videos', st.videos], ['Tamil videos', st.tamil], ['Docs', docs], ['Practice tasks', st.practice], ['Build projects', st.builds], ['LeetCode problems', st.lc_problems]].map(([l, n]) =>
    `<div class="tile" style="padding:6px 0"><div class="n">${esc(n)}</div><div class="l">${l}</div></div>`).join('')}</div>
    <p class="muted mt">Topics merged from my Senior → Principal Notion roadmap. Each subtopic links a YouTube explainer (▶ English, த Tamil) checked for availability when the guide was generated; 📄 links go to official docs. Practice tasks and build projects are written to be done on your own after each section.</p>`)}`;
}

const viewNotFound = () => `<h1>Not found</h1><p class="lead">That page does not exist.</p><a class="btn pri" href="#/">Go to the dashboard</a>`;

/* ---------- router ---------- */
function parseHash() {
  const h = location.hash.slice(1);
  if (h && !h.startsWith('/')) {            // links from the old single-page roadmap: #python, #s3
    if (T[h]) return { r: 't', id: h, q: {}, legacy: '#/t/' + h };
    if (/^s\d+$/.test(h)) return { r: 'roadmap', q: { s: h }, legacy: '#/roadmap?s=' + h };
    return { r: 'home', q: {}, legacy: '#/' };
  }
  const [path, qs] = (h || '/').split('?');
  const parts = path.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
  return { r: parts[0] || 'home', id: parts[1], q: Object.fromEntries(new URLSearchParams(qs || '')) };
}
const TITLES = { home: 'Dashboard', roadmap: 'Roadmap', dsa: 'DSA plan', capstones: 'Capstones', interview: 'Interview prep', projects: 'My projects', settings: 'Settings' };
function render() {
  flushNotes();
  if (!vov.hidden) closeVideo();
  if (!sov.hidden) closeSearch();
  const p = parseHash();
  if (p.legacy) history.replaceState(null, '', p.legacy);
  const views = { __proto__: null, home: viewHome, roadmap: viewRoadmap, projects: viewProjects, dsa: viewDsa, capstones: viewCapstones, interview: viewInterview, settings: viewSettings };
  main.innerHTML = p.r === 't' ? viewTopic(p.id, p.q) : (views[p.r] || viewNotFound)(p.q);
  main.insertAdjacentHTML('beforeend', '<footer class="mt2 muted" style="font-size:12.5px;border-top:1px solid var(--line);padding-top:14px">Progress is saved in this browser only. Export a backup from <a href="#/settings" style="text-decoration:underline">Settings</a>.</footer>');
  document.title = `${p.r === 't' && T[p.id] ? T[p.id].name : TITLES[p.r] || 'Not found'} · Principal Path`;
  document.body.classList.toggle('hide-done', !!prefs.hideDone);
  document.body.classList.toggle('ta-only', !!prefs.taOnly);
  document.body.classList.toggle('hide-solved', !!prefs.hideSolved);
  $$('.nav a', side).forEach(a => a.classList.toggle('on', a.dataset.nav === (p.r === 't' ? (T[p.id] && T[p.id].project ? 'projects' : 'roadmap') : p.r)));
  $$('[data-topic]', side).forEach(a => a.classList.toggle('on', p.r === 't' && a.dataset.topic === p.id));
  if (p.r === 't' && T[p.id]) {
    const sid = T[p.id].stage.id; if (!prefs.open.includes(sid)) setStageOpen(sid, true);
    const a = $(`[data-topic="${p.id}"]`, side); if (a) a.scrollIntoView({ block: 'nearest' });
  }
  setNav(false);
  paint();
  const target = p.q.i ? (p.q.i === 'build' ? document.getElementById('build') : $(`[data-row="${CSS.escape(p.q.i)}"]`))
    : p.q.s ? document.getElementById('st-' + p.q.s) : p.q.d ? document.getElementById('day-' + p.q.d) : null;
  if (target) {
    const det = target.closest('details'); if (det) det.open = true;
    target.classList.add('reveal');         // a linked row shows even when a filter would hide it
    requestAnimationFrame(() => { target.scrollIntoView({ block: p.q.i ? 'center' : 'start' }); if (p.q.i) target.classList.add('flash'); });
  } else window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

/* ---------- interactions ---------- */
function setDone(k, on) {
  if (on === done.has(k)) return;
  if (on) done.add(k); else done.delete(k);
  saveDone(); logAct(on ? 1 : -1);
  $$(`input[data-k="${CSS.escape(k)}"]`).forEach(x => { x.checked = on; const r = x.closest('[data-row]'); if (r) r.classList.toggle('done', on); });
  paint();
}
document.addEventListener('change', e => {
  const el = e.target;
  if (el.matches('input[data-k]')) setDone(el.dataset.k, el.checked);
  else if (el.matches('input[data-act="import"]')) importFile(el);
});

const pendingNotes = new Map();             // note key -> textarea with unsaved text
let noteTimer;
function flushNotes() {
  clearTimeout(noteTimer);
  if (!pendingNotes.size) return;
  pendingNotes.forEach((ta, k) => { if (ta.value.trim()) notes[k] = ta.value; else delete notes[k]; });
  const ok = jset('rm-notes', notes);
  pendingNotes.forEach(ta => {
    const msg = ta.parentElement.querySelector('.saved');
    if (msg) msg.textContent = ok ? `Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Could not save: browser storage is full or blocked.';
  });
  pendingNotes.clear();
}
document.addEventListener('input', e => {
  const ta = e.target.closest('textarea[data-note]'); if (!ta) return;
  const msg = ta.parentElement.querySelector('.saved'); if (msg) msg.textContent = 'Saving…';
  pendingNotes.set(ta.dataset.note, ta);
  clearTimeout(noteTimer); noteTimer = setTimeout(flushNotes, 400);
});
window.addEventListener('pagehide', flushNotes);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushNotes(); });

function setNav(open) {
  document.body.classList.toggle('nav-open', open);
  $('.burger').setAttribute('aria-expanded', open);
}

let resetArmed = 0;
document.addEventListener('click', e => {
  const t = e.target;
  const yt = t.closest('a[data-yt]');
  if (yt && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) { e.preventDefault(); openVideo(yt); return; }
  const stb = t.closest('.st > button');
  if (stb) { const id = stb.parentElement.dataset.st; setStageOpen(id, !stb.parentElement.classList.contains('open')); return; }
  if (t.closest('.burger')) { setNav(!document.body.classList.contains('nav-open')); return; }
  if (document.body.classList.contains('nav-open') && !t.closest('.side')) { setNav(false); return; }
  if (t.closest('[data-skip]')) { e.preventDefault(); main.focus(); return; }
  if (t.closest('#sbtn')) { openSearch(); return; }
  const th = t.closest('[data-theme-set]'); if (th) { setTheme(th.dataset.themeSet); return; }
  const jump = t.closest('[data-jump]');
  if (jump) { const el = document.getElementById(jump.dataset.jump); if (el) { el.scrollIntoView({ block: 'start' }); const f = $('textarea', el); if (f && jump.dataset.jump === 'notes') f.focus({ preventScroll: true }); } return; }
  const pf = t.closest('[data-prio-f]');
  if (pf) { $$('[data-prio-f]').forEach(b => b.setAttribute('aria-pressed', b === pf)); filterCards(); return; }
  const df = t.closest('[data-diff-f]');
  if (df) { $$('[data-diff-f]').forEach(b => b.setAttribute('aria-pressed', b === df)); const v = df.dataset.diffF; $$('tr.lc[data-row]').forEach(r => { r.style.display = !v || r.querySelector('.diff.' + v) ? '' : 'none'; }); return; }
  const act = t.closest('button[data-act]'); if (!act) return;
  const a = act.dataset.act;
  if (a === 'expand' || a === 'collapse') $$('details.grp').forEach(d => { d.open = a === 'expand'; });
  else if (a === 'hideDone' || a === 'taOnly' || a === 'hideSolved') {
    prefs[a] = !prefs[a]; savePrefs(); act.setAttribute('aria-pressed', prefs[a]);
    document.body.classList.toggle({ hideDone: 'hide-done', taOnly: 'ta-only', hideSolved: 'hide-solved' }[a], prefs[a]);
  } else if (a === 'hideFull') { act.setAttribute('aria-pressed', act.getAttribute('aria-pressed') !== 'true'); filterCards(); }
  else if (a === 'export') exportData();
  else if (a === 'pick') $('input[data-act="import"]').click();
  else if (a === 'reset') {
    const msg = $('#datamsg');
    if (Date.now() - resetArmed > 5000) { resetArmed = Date.now(); act.textContent = 'Click again to erase everything'; if (msg) msg.textContent = 'This clears every tick, note and the activity log in this browser.'; setTimeout(() => { if (act.isConnected) act.textContent = 'Reset all progress'; }, 5000); return; }
    done.clear(); notes = {}; log = {}; saveDone(); jset('rm-notes', notes); jset('rm-log', log); resetArmed = 0;
    render(); const m2 = $('#datamsg'); if (m2) m2.textContent = 'All progress cleared.';
  }
});
function filterCards() {
  const pr = ($('[data-prio-f][aria-pressed="true"]') || {}).dataset; const p = pr ? pr.prioF : '';
  const hide = ($('[data-act="hideFull"]') || {}).getAttribute && $('[data-act="hideFull"]').getAttribute('aria-pressed') === 'true';
  $$('.tcard').forEach(c => { c.style.display = (!p || c.dataset.prio === p) && !(hide && c.classList.contains('full')) ? '' : 'none'; });
  $$('section[id^="st-"]').forEach(s => { s.style.display = $$('.tcard', s).some(c => c.style.display !== 'none') ? '' : 'none'; });
}

/* ---------- theme ---------- */
const currentTheme = () => { const t = store.get('rm-theme'); return THEMES.some(x => x[0] === t) ? t : 'midnight'; };
function setTheme(n) {
  if (!THEMES.some(x => x[0] === n)) n = 'midnight';
  document.documentElement.dataset.theme = n; store.set('rm-theme', n);
  const m = $('meta[name="theme-color"]'); if (m) m.content = BG[n];
  $$('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeSet === n));
}

/* ---------- video modal ---------- */
const setInert = on => $$('.app, .skip').forEach(x => { x.inert = on; });   // page behind an open dialog
const vov = document.getElementById('vov'); let vReturn = null;
function openVideo(a) {
  const id = a.dataset.yt; vReturn = a;
  const title = a.dataset.title || a.title || 'Video';
  $('#player').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" title="${esc(title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  $('#vttl').textContent = title.split(' — ')[0];
  $('#vch').textContent = [title.split(' — ')[1], (a.querySelector('s') || {}).textContent].filter(Boolean).join(' · ');
  $('#vopen').href = 'https://www.youtube.com/watch?v=' + id;
  const k = a.dataset.for, mark = $('#vmark');
  if (k && (ITEM[k] || k.startsWith('lc:'))) {
    mark.hidden = false; mark.innerHTML = chk(k, `Mark “${esc(ITEM[k] ? ITEM[k].n : (a.closest('[data-row]') || {}).textContent || k)}” done`);
  } else { mark.hidden = true; mark.innerHTML = ''; }
  vov.hidden = false; setInert(true); document.body.style.overflow = 'hidden'; $('#vclose').focus();
}
function closeVideo() { $('#player').innerHTML = ''; vov.hidden = true; setInert(false); document.body.style.overflow = ''; if (vReturn && vReturn.isConnected) vReturn.focus(); }
vov.addEventListener('click', e => { if (e.target === vov || e.target.closest('#vclose')) closeVideo(); });

/* ---------- search ---------- */
const sov = document.getElementById('sov'), sq = document.getElementById('sq'), sres = document.getElementById('sres');
let SX = null, sel = 0, sReturn = null;
const GROUPS = ['Pages', 'Topics', 'Subtopics', 'Practice', 'Build projects', 'LeetCode', 'Projects', 'Capstones', 'Interview'];
function buildSearch() {
  SX = [];
  const push = (g, t, s, h, x) => SX.push({ g, t, s, h, x: (t + ' ' + x).toLowerCase() });
  NAV.forEach(([r, h, , t]) => push('Pages', t, '', h, ''));
  topics.forEach(t => {
    push(t.project ? 'Projects' : 'Topics', t.name, t.project ? t.tag || '' : t.stage.name, '#/t/' + t.id, (t.summary || '') + ' ' + (t.stack || ''));
    t.groups.forEach(g => {
      g.items.forEach(it => push('Subtopics', it.n, t.name, `#/t/${t.id}?i=${encodeURIComponent(it.k)}`, g.name + ' ' + t.name));
      (g.practice || []).forEach(p => push('Practice', p.t, t.name, `#/t/${t.id}?i=${encodeURIComponent(p.k)}`, t.name));
    });
    if (t.build) push('Build projects', t.build.t, t.name, `#/t/${t.id}?i=build`, t.build.d);
    (t.questions || []).forEach(q => push('Interview', q.t, t.name, `#/t/${t.id}?i=${encodeURIComponent(q.k)}`, ''));
  });
  const seen = new Set();                   // review days repeat problems: list each once
  D.days.forEach(d => d.p.forEach(p => seen.has(p.k) || seen.add(p.k) && push('LeetCode', `${p.num}. ${p.t}`, `Day ${d.n} · ${d.t}`, `#/dsa?i=${encodeURIComponent(p.k)}`, d.t + ' ' + p.diff)));
  [...(X.capstone || []), ...(X.aicap || []), ...(X.readiness || [])].forEach(c => push('Capstones', c.t, '', `#/capstones?i=${encodeURIComponent(c.k)}`, ''));
  (X.stories || []).forEach(s => push('Interview', s.t, 'Story bank', `#/interview?i=${encodeURIComponent(s.k)}`, ''));
}
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function runSearch() {
  if (!SX) buildSearch();
  const q = sq.value.trim().toLowerCase(), toks = q.split(/\s+/).filter(Boolean);
  let res;
  if (!toks.length) res = SX.filter(r => r.g === 'Pages');
  else {
    res = SX.filter(r => toks.every(tk => r.x.includes(tk)));
    const score = r => { const tl = r.t.toLowerCase(); return (tl.startsWith(q) ? 0 : tl.includes(q) ? 1 : 2) + GROUPS.indexOf(r.g) * 0.01; };
    res.sort((a, b) => score(a) - score(b));
  }
  const by = {}; res.forEach(r => { (by[r.g] = by[r.g] || []).length < 8 && by[r.g].push(r); });
  const re = toks.length ? new RegExp('(' + toks.map(reEsc).join('|') + ')', 'gi') : null;
  const hl = s => (re ? s.split(re).map((x, j) => (j % 2 ? `<mark>${esc(x)}</mark>` : esc(x))).join('') : esc(s));
  let i = 0;
  sres.innerHTML = GROUPS.filter(g => by[g]).map(g => `<div role="group" aria-label="${g}"><h6 role="presentation">${g}</h6>` + by[g].map(r =>
    `<a href="${r.h}" role="option" id="sr${i}" data-i="${i++}">${hl(r.t)}${r.s ? `<span>${esc(r.s)}</span>` : ''}</a>`).join('') + '</div>').join('') ||
    `<p class="empty" role="option" aria-disabled="true" style="padding:12px">Nothing matches “${esc(sq.value)}”.</p>`;
  sel = 0; markSel();
}
function markSel() {
  const all = $$('a[data-i]', sres); all.forEach((a, j) => { a.classList.toggle('sel', j === sel); a.setAttribute('aria-selected', j === sel); });
  if (all[sel]) { all[sel].scrollIntoView({ block: 'nearest' }); sq.setAttribute('aria-activedescendant', all[sel].id); } else sq.removeAttribute('aria-activedescendant');
}
function openSearch() { sReturn = document.activeElement; sov.hidden = false; setInert(true); sq.value = ''; runSearch(); sq.focus(); }
function closeSearch() { sov.hidden = true; setInert(false); if (sReturn && sReturn.isConnected) sReturn.focus(); }
sq.addEventListener('input', runSearch);
sq.addEventListener('keydown', e => {
  const n = $$('a[data-i]', sres).length;
  if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(n - 1, sel + 1); markSel(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); markSel(); }
  else if (e.key === 'Enter') { const a = $$('a[data-i]', sres)[sel]; if (a) { e.preventDefault(); closeSearch(); navigate(a.getAttribute('href')); } }
});
sov.addEventListener('click', e => {
  if (e.target === sov) { closeSearch(); return; }
  const a = e.target.closest('a[data-i]'); if (a && !e.ctrlKey && !e.metaKey) { e.preventDefault(); closeSearch(); navigate(a.getAttribute('href')); }
});
function navigate(h) { if (location.hash === h) render(); else location.hash = h; }

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (!vov.hidden) closeVideo(); else if (!sov.hidden) closeSearch();
    else if (document.body.classList.contains('nav-open')) { setNav(false); $('.burger').focus(); }
    return;
  }
  const dlg = !vov.hidden ? vov : !sov.hidden ? sov : null;
  if (e.key === 'Tab' && dlg) {             // keep keyboard focus inside the open dialog
    const f = $$('a[href], button, input, iframe', dlg).filter(x => x.offsetParent), edge = e.shiftKey ? f[0] : f[f.length - 1];
    if (document.activeElement === edge || !dlg.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); }
    return;
  }
  const el = document.activeElement, typing = el && (/^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|file)$/.test(el.type)));
  if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
    if (!vov.hidden) return;
    e.preventDefault(); if (sov.hidden) openSearch(); else closeSearch();
  }
});

/* ---------- backup ---------- */
function exportData() {
  const data = { app: 'principal-path', version: 1, exported: new Date().toISOString(), done: [...done], notes, log, prefs, theme: currentTheme() };
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `principal-path-progress-${dayKey()}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  const m = $('#datamsg'); if (m) m.textContent = `Exported ${done.size} ticks and ${Object.keys(notes).length} notes.`;
}
// Keep both versions when a backup and this browser disagree; importing twice changes nothing.
const mergeNote = (mine, theirs) => (!mine || theirs.includes(mine) ? theirs : mine.includes(theirs) ? mine : `${mine}\n\n--- imported ---\n${theirs}`);
function importFile(input) {
  const f = input.files && input.files[0], m = $('#datamsg'); if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result), ticks = Array.isArray(d) ? d : d.done;
      if (!Array.isArray(ticks)) throw new Error('no ticks');
      const before = done.size; ticks.forEach(k => { if (typeof k === 'string') done.add(k); }); saveDone();
      if (d.notes && typeof d.notes === 'object') { Object.entries(d.notes).forEach(([k, v]) => { if (typeof v === 'string' && v.trim()) notes[k] = mergeNote(notes[k], v); }); jset('rm-notes', notes); }
      if (d.log && typeof d.log === 'object') { Object.entries(d.log).forEach(([k, v]) => { if (/^\d{4}-\d\d-\d\d$/.test(k) && Number.isFinite(+v) && v > 0) log[k] = Math.max(log[k] || 0, +v); }); jset('rm-log', log); }
      render(); const m2 = $('#datamsg'); if (m2) m2.textContent = `Imported: ${done.size - before} new ticks merged.`;
    } catch (err) { if (m) m.textContent = 'That file is not a Principal Path backup.'; }
  };
  rd.readAsText(f); input.value = '';
}

/* ---------- start ---------- */
renderSide();
setTheme(currentTheme());
window.addEventListener('hashchange', render);
// Another tab changed something: update in place, so typing here is never interrupted.
function syncFromStorage() {
  const d = jget('rm-done', []);
  done.clear(); (Array.isArray(d) ? d : []).forEach(k => { if (typeof k === 'string') done.add(k); });
  notes = jobj('rm-notes'); log = jobj('rm-log');
  $$('input[data-k]').forEach(x => { x.checked = done.has(x.dataset.k); const r = x.closest('[data-row]'); if (r) r.classList.toggle('done', x.checked); });
  $$('textarea[data-note]').forEach(ta => { if (ta !== document.activeElement && !pendingNotes.has(ta.dataset.note)) ta.value = notes[ta.dataset.note] || ''; });
  paint();
}
window.addEventListener('storage', e => { if (e.key === null || /^rm-(done|notes|log)$/.test(e.key)) syncFromStorage(); });
window.addEventListener('pageshow', e => { if (e.persisted) syncFromStorage(); });
render();
})();
