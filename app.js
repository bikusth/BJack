/* BJack — personal cut tracker. Single-user PWA, data in localStorage, synced to Google Sheets via Apps Script. */
'use strict';

/* ---------- constants ---------- */
const STORE_KEY = 'bjack:v1';
const DEFAULT_CFG = {
  name: 'Bikrant', calGoal: 2080, waterGoal: 110, stepsGoal: 8000,
  startWeight: 196, goalWeight: 180, startDate: '2026-12-03', endDate: '2027-02-28',
  protein: 180, carbs: 205, fat: 55, drinkCap: 3, apiUrl: '', token: ''
};

// [name, amount label, kcal, P, C, F]
const MEALS = [
  { id: 'breakfast', name: 'Breakfast', when: 'After training', items: [
    ['Oats (dry)', '80 g', 304, 10.6, 54, 5.3], ['Skim milk', '300 ml', 102, 10.2, 15, 0.3],
    ['Peanut butter', '16 g', 94, 3.5, 3.5, 8], ['Whey protein', '1 scoop', 120, 24, 3, 1.5], ['Cinnamon', 'to taste', 0, 0, 0, 0]] },
  { id: 'lunch', name: 'Lunch', when: 'Midday', items: [
    ['Whole eggs', '2 large', 143, 12.6, 0.7, 9.5], ['Ground turkey 93%, cooked', '100 g', 235, 27.1, 0, 14.1],
    ['Black beans', '75 g', 99, 6.7, 17.8, 0.4], ['Sweet potato', '100 g', 90, 2, 20.7, 0.2],
    ['Greek yogurt + sriracha', '60 g', 37, 5.6, 3.4, 0]] },
  { id: 'dinner', name: 'Dinner', when: 'Masala chicken', items: [
    ['Masala chicken, cooked', '200 g', 374, 62, 0, 12.2], ['White rice, cooked', '150 g', 195, 4.1, 42.3, 0.5],
    ['Broccoli', '150 g', 51, 4.2, 9.9, 0.6], ['Greek yogurt + hot sauce', '60 g', 34, 5.6, 2.4, 0]] },
  { id: 'treat', name: 'Night treat', when: 'After dinner', items: [
    ['Banana', '1 small', 89, 1.1, 22.8, 0.3], ['Blueberries', '75 g', 43, 0.5, 10.9, 0.2]] }
];
MEALS.forEach(m => { m.tot = m.items.reduce((a, i) => ({ cal: a.cal + i[2], p: a.p + i[3], c: a.c + i[4], f: a.f + i[5] }), { cal: 0, p: 0, c: 0, f: 0 }); });

// type: w = weight x reps, r = reps only (bodyweight / rounds), c = cardio (mins, cal)
const PLAN = {
  1: { dow: 1, name: 'Monday', ex: [['Hack squat', 3, '5–8', 'w'], ['Incline bench press', 3, '5–8', 'w'], ['Seated cable row', 3, '6–8', 'w'], ['Seated leg curl', 3, '10–12', 'w'], ['Lateral raise', 2, '12–15', 'w'], ['Triceps pushdown', 2, '10–15', 'w'], ['Calf raise', 3, '12–15', 'w'], ['Treadmill', 1, 'mins + cal', 'c']] },
  2: { dow: 3, name: 'Wednesday', ex: [['Leg press', 3, '8–10', 'w'], ['Romanian deadlift', 3, '8', 'w'], ['Lat pulldown', 3, '6–8', 'w'], ['Overhead press', 3, '5–8', 'w'], ['Chest-supported DB row', 3, '8–10', 'w'], ['Deficit pushups', 2, 'to failure', 'r'], ['Leg extension', 3, '10–15', 'w'], ['Barbell curl', 2, 'to failure', 'w'], ['Abs circuit', 1, 'rounds', 'r'], ['Treadmill', 1, 'mins + cal', 'c']] },
  3: { dow: 5, name: 'Friday', ex: [['Hack squat', 3, '5–8', 'w'], ['Bench press', 3, '5–8', 'w'], ['Machine row', 3, '6–8', 'w'], ['Seated chest fly', 2, '10–15', 'w'], ['Seated leg curl', 2, '10–12', 'w'], ['Lateral raise', 2, '12–15', 'w'], ['Single-arm triceps ext.', 2, '10–15', 'w'], ['Abs circuit', 1, 'rounds', 'r'], ['Treadmill', 1, 'mins + cal', 'c']] }
};

const THEMES = {
  fresh: { name: 'Graphite', chip: 'Fresh start', bg: '#0B0C0F', card: '#15171C', border: '#23262D', nav: '#101216', input: '#0F1115', line2: '#2C3039', accent: '#5B9BFF', accent2: '#A6C8FF', accentLine: '#2A4673', tint: '#142037', onAccent: '#08111F', muted: '#9AA0AA', text2: '#BCC1CA',
    pie: { p: '#5B9BFF', c: '#59D4E8', f: '#F2D06B', a: '#B794F6', l: '#3A414E', o: '#FF4D6D' } },
  crushing: { name: 'Evergreen', chip: 'Crushing it', bg: '#07120E', card: '#0E1C16', border: '#1C3128', nav: '#0A1712', input: '#0A1511', line2: '#24392F', accent: '#3DD68C', accent2: '#A3EBC6', accentLine: '#1F5A3D', tint: '#10291E', onAccent: '#04140C', muted: '#8FAA9C', text2: '#BBD1C5',
    pie: { p: '#3DD68C', c: '#2BB3A3', f: '#C8E27A', a: '#7FA8F0', l: '#2E4A3D', o: '#FF5C6C' } },
  gymOnly: { name: 'Dusk', chip: 'Gym strong, kitchen weak', bg: '#0D0B16', card: '#171427', border: '#29243F', nav: '#110E1D', input: '#110F1E', line2: '#332D4D', accent: '#A78BFA', accent2: '#D6CAFF', accentLine: '#4A3D7A', tint: '#1F1937', onAccent: '#150E2E', muted: '#A39CBD', text2: '#C8C2DD',
    pie: { p: '#A78BFA', c: '#6C8CF5', f: '#F0A6CA', a: '#F2C98A', l: '#3E3760', o: '#FF5C7A' } },
  slacking: { name: 'Ember', chip: 'Falling behind', bg: '#140C0B', card: '#1F1412', border: '#392420', nav: '#170E0D', input: '#170F0E', line2: '#432B26', accent: '#FF7A5C', accent2: '#FFC4AC', accentLine: '#6E3427', tint: '#2C1814', onAccent: '#1F0904', muted: '#B59F98', text2: '#D8C5BE',
    pie: { p: '#FF7A5C', c: '#FFB067', f: '#F5D88A', a: '#C98BB9', l: '#553630', o: '#E0245E' } }
};

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const REST_SECONDS = 105;

/* ---------- state ---------- */
let S = load();
const UI = { tab: 'today', openMeal: null, slice: null, wkDay: null, range: '1M', restEnd: 0, seed: Math.floor(Math.random() * 1000), showWhy: false, busy: false };
let restTimer = null;

function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { s = null; }
  s = s || {};
  s.cfg = Object.assign({}, DEFAULT_CFG, s.cfg || {});
  s.days = s.days || {};
  s.queue = s.queue || [];
  return s;
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { toast('Storage full — export your data'); } }

/* ---------- helpers ---------- */
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');
const r1 = (n) => Math.round((n || 0) * 10) / 10;
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const todayKey = () => keyOf(new Date());
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const dow = (k) => parseKey(k).getDay();
const weekStart = (k) => { const d = parseKey(k); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return keyOf(d); };
const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);
const e1rm = (w, r) => w * (1 + r / 30);
const pick = (arr, salt) => arr[(UI.seed + (salt || 0)) % arr.length];

function day(k) {
  k = k || todayKey();
  if (!S.days[k]) S.days[k] = { meals: {}, extras: [], drinks: [], water: 0, waterLog: [], steps: null, weight: null, sets: {}, wday: null };
  const d = S.days[k];
  d.extras = d.extras || []; d.drinks = d.drinks || []; d.sets = d.sets || {}; d.meals = d.meals || {}; d.waterLog = d.waterLog || [];
  return d;
}
function peekDay(k) { return S.days[k] || null; }

function totals(k) {
  const d = peekDay(k) || { meals: {}, extras: [], drinks: [] };
  const t = { cal: 0, p: 0, c: 0, f: 0, alc: 0, extCal: 0, extP: 0, extC: 0, extF: 0, mealsDone: 0, drinksN: 0, cheats: 0 };
  MEALS.forEach(m => { if (d.meals && d.meals[m.id]) { t.mealsDone++; t.cal += m.tot.cal; t.p += m.tot.p; t.c += m.tot.c; t.f += m.tot.f; } });
  (d.extras || []).forEach(x => { t.cal += x.cal; t.p += x.p; t.c += x.c; t.f += x.f; t.extCal += x.cal; t.extP += x.p; t.extC += x.c; t.extF += x.f; if (x.cheat) t.cheats++; });
  (d.drinks || []).forEach(x => { t.drinksN += x.n; const mc = 4 * (x.p || 0) + 4 * (x.c || 0) + 9 * (x.f || 0); t.alc += x.n * Math.max(0, x.each - mc); t.cal += x.n * x.each; t.p += x.n * (x.p || 0); t.c += x.n * (x.c || 0); t.f += x.n * (x.f || 0); });
  return t;
}

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- workout data ---------- */
function setKey(ex, n) { return ex + '#' + n; }
function sessionDateFor(num, wk) {
  // the date in week wk where Day num was logged
  for (let i = 0; i < 7; i++) {
    const k = addDays(wk, i), d = peekDay(k);
    if (d && d.wday === num && Object.values(d.sets || {}).some(s => s.done)) return k;
  }
  return null;
}
function lastEntry(ex, n, beforeKey) {
  const keys = Object.keys(S.days).filter(k => k < beforeKey).sort().reverse();
  for (const k of keys) {
    const sets = S.days[k].sets || {};
    const s = sets[setKey(ex, n)] || sets[setKey(ex, 1)];
    if (s && s.done) return s;
  }
  return null;
}
function bestBefore(ex, beforeKey, type) {
  let best = 0;
  Object.keys(S.days).forEach(k => {
    if (k >= beforeKey) return;
    Object.entries(S.days[k].sets || {}).forEach(([key, s]) => {
      if (!s.done || key.split('#')[0] !== ex) return;
      const v = type === 'w' ? e1rm(+s.w || 0, +s.r || 0) : (+s.r || 0);
      if (v > best) best = v;
    });
  });
  return best;
}
function setsPlanned(n) { return PLAN[n].ex.reduce((a, e) => a + e[1], 0); }
function weekWorkouts(wk) {
  // a workout counts as done once at least half its sets are checked off
  const done = [];
  [1, 2, 3].forEach(n => {
    const k = sessionDateFor(n, wk); if (!k) return;
    const c = Object.values(S.days[k].sets || {}).filter(s => s.done).length;
    if (c >= Math.ceil(setsPlanned(n) / 2)) done.push({ num: n, date: k });
  });
  return done;
}
function weekTrophies(wk) {
  const list = [];
  for (let i = 0; i < 7; i++) {
    const k = addDays(wk, i), d = peekDay(k); if (!d) continue;
    const seen = {};
    Object.entries(d.sets || {}).forEach(([key, s]) => { const ex = key.split('#')[0]; if (s.pr && !seen[ex]) { seen[ex] = 1; list.push(ex + ' (' + SHORT_DAYS[dow(k)] + ')'); } });
  }
  return list;
}
function sessionVolume(k) {
  const d = peekDay(k); if (!d) return 0;
  return Object.values(d.sets || {}).reduce((a, s) => a + (s.done && s.type === 'w' ? (+s.w || 0) * (+s.r || 0) : 0), 0);
}

/* ---------- mood ---------- */
function computeMood() {
  const tk = todayKey(), wk = weekStart(tk), cfg = S.cfg;
  const logged = Object.keys(S.days).filter(k => { const t = totals(k); const d = S.days[k]; return t.mealsDone || d.weight || Object.keys(d.sets || {}).length; });
  const done = weekWorkouts(wk);
  const todayDow = ((dow(tk) + 6) % 7) + 1; // Mon=1..Sun=7
  let expected = 0;
  [1, 2, 3].forEach(n => { const pd = PLAN[n].dow; const grace = n === 3 ? 1 : 0; if (pd + grace < todayDow) expected++; });
  const missed = [1, 2, 3].filter(n => PLAN[n].dow + (n === 3 ? 1 : 0) < todayDow && !done.some(x => x.num === n));
  // kitchen over last 7 days (yesterday back), plus today's cheats/drinks
  let overDays = 0, maxDrinks = 0, maxDrinkDay = '', cheats = 0;
  for (let i = 0; i < 7; i++) {
    const k = addDays(tk, -i), d = peekDay(k); if (!d) continue;
    const t = totals(k);
    if (i > 0 && t.cal > cfg.calGoal + 200) overDays++;
    if (t.drinksN > maxDrinks) { maxDrinks = t.drinksN; maxDrinkDay = DAY_NAMES[dow(k)]; }
    if (k >= wk) cheats += t.cheats;
  }
  const kitchenBad = overDays >= 2 || cheats > 1 || maxDrinks > cfg.drinkCap;
  let mood = 'crushing', why = '';
  if (logged.length < 2) { mood = 'fresh'; why = 'Not enough logs yet. Themes switch on once you have a couple of days in.'; }
  else if (done.length < expected) { mood = 'slacking'; why = 'Missed: ' + missed.map(n => 'Day ' + n + ' (' + PLAN[n].name + ')').join(', ') + '.'; }
  else if (kitchenBad) { mood = 'gymOnly'; why = [overDays >= 2 ? overDays + ' days over ' + fmt(cfg.calGoal) : '', cheats > 1 ? cheats + ' cheat meals this week' : '', maxDrinks > cfg.drinkCap ? maxDrinks + ' drinks on ' + maxDrinkDay : ''].filter(Boolean).join(' · ') + '.'; }
  else { why = done.length + ' of 3 workouts this week, meals on plan.'; }
  return { mood, why, done, missed, overDays, cheats, maxDrinks, maxDrinkDay, expected };
}

function applyTheme(th) {
  const r = document.documentElement.style;
  ['bg', 'card', 'border', 'nav', 'input', 'line2', 'accent', 'accent2', 'accentLine', 'tint', 'onAccent', 'muted', 'text2'].forEach(k => r.setProperty('--' + k, th[k]));
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', th.bg);
}

/* ---------- greetings ---------- */
const HOLIDAYS = (y) => {
  const thx = (() => { const d = new Date(y, 10, 1); const off = (4 - d.getDay() + 7) % 7; return keyOf(new Date(y, 10, 1 + off + 21)); })();
  return [
    [y + '-01-01', 'New Year’s Day', 'Happy New Year'], [y + '-02-14', 'Valentine’s Day', 'Happy Valentine’s Day'],
    [y + '-03-17', 'St. Patrick’s Day', 'Happy St. Patrick’s Day'], [y + '-07-04', 'the Fourth of July', 'Happy Fourth of July'],
    [y + '-10-31', 'Halloween', 'Happy Halloween'], [thx, 'Thanksgiving', 'Happy Thanksgiving'],
    [y + '-12-24', 'Christmas Eve', 'Merry Christmas Eve'], [y + '-12-25', 'Christmas', 'Merry Christmas'], [y + '-12-31', 'New Year’s Eve', 'Happy New Year’s Eve']
  ];
};
function holidayInfo() {
  const tk = todayKey(), y = parseKey(tk).getFullYear();
  const all = HOLIDAYS(y).concat(HOLIDAYS(y + 1));
  all.push([S.cfg.endDate, 'goal day (' + S.cfg.goalWeight + ' lb)', 'Goal day']);
  const today = all.find(h => h[0] === tk);
  const next = all.filter(h => h[0] > tk).sort((a, b) => a[0] < b[0] ? -1 : 1)[0];
  return { today, next, nextIn: next ? daysBetween(tk, next[0]) : null };
}
function greeting(M) {
  const cfg = S.cfg, tk = todayKey(), h = new Date().getHours();
  const tod = h < 11 ? 'morning' : h < 16 ? 'midday' : h < 21 ? 'evening' : 'night';
  const d = peekDay(tk), weighed = d && d.weight;
  const names = M.done.map(x => DAY_NAMES[dow(x.date)]);
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
  const nextNum = [1, 2, 3].find(n => !M.done.some(x => x.num === n));
  const nextName = nextNum ? PLAN[nextNum].name : null;
  let g;
  if (M.mood === 'fresh') g = pick([['Welcome to week one, ' + cfg.name, 'Clean slate. Log your weight, check off your meals, and BJack learns how you’re doing.'], ['Day one energy', 'Same plan every day. Weigh in, eat the plan, train Monday.'], ['Let’s build the streak', 'The first week sets the tone. Start with the scale.']]);
  else if (M.mood === 'crushing') {
    const opts = [];
    if (list && (tod === 'evening' || tod === 'night')) opts.push(['You crushed ' + list + ' at the gym', nextName ? 'Get a good night’s sleep and crush ' + nextName + '’s workout to end the week strong.' : 'All three done. Rest up, the week resets Monday.']);
    if (tod === 'morning') opts.push(['Morning, ' + cfg.name + '. You’re rolling.', (list ? list + ' done, ' : '') + 'meals on plan. Keep it moving.']);
    opts.push(['This is what consistency looks like', 'Lifts are climbing and the plan is holding. Same thing today.']);
    opts.push(['Locked in', (list ? 'Trained ' + list + '. ' : '') + 'Nothing off-plan. That’s how 180 happens.']);
    g = pick(opts);
  } else if (M.mood === 'gymOnly') {
    const reason = M.cheats > 1 ? M.cheats + ' cheat meals this week' : M.maxDrinks > cfg.drinkCap ? M.maxDrinks + ' drinks on ' + M.maxDrinkDay : M.overDays + ' days over ' + fmt(cfg.calGoal);
    g = pick([['Proud of the gym work', (list ? list + ' were strong. ' : 'Training is on point. ') + 'The kitchen isn’t: ' + reason + '. You can’t out-train your fork.'], ['Strong lifts, weak plate', 'Off-plan food ate into this week’s deficit (' + reason + '). Plan meals only today.'], ['Abs are made in the kitchen', 'You’re showing up at the gym. Now show up at the stove. Check off every meal today.']]);
  } else {
    const miss = M.missed.map(n => PLAN[n].name);
    g = pick([[(miss[0] || 'Training') + ' didn’t happen', (nextNum ? 'Day ' + nextNum + ' is next and it’s not optional. ' : '') + 'Pack your gym bag tonight.'], [M.done.length + (M.done.length === 1 ? ' workout' : ' workouts') + ' this week', 'You’re behind. Get in tomorrow morning, even if it’s a short session.'], ['The plan only works if you show up', M.missed.length + ' session' + (M.missed.length === 1 ? '' : 's') + ' missed. Next one, be there.']]);
  }
  const hol = holidayInfo();
  if (hol.today) g = [hol.today[2] + ', ' + cfg.name, g[1]];
  let sub = g[1];
  if (tod === 'morning' && !weighed) sub = 'Step on the scale first. ' + sub;
  return { title: g[0], sub, nextNum, nextName };
}

/* ---------- On this day (Wikipedia) ---------- */
async function loadFact() {
  const tk = todayKey(), cacheKey = 'bjack:fact:' + tk;
  let events = null;
  try { events = JSON.parse(localStorage.getItem(cacheKey)); } catch (e) { events = null; }
  if (!events) {
    try {
      const d = parseKey(tk);
      const res = await fetch('https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/selected/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()));
      const j = await res.json();
      events = (j.selected || []).map(e => ({ y: e.year, t: e.text })).filter(e => e.t && e.t.length < 190);
      Object.keys(localStorage).filter(k => k.startsWith('bjack:fact:')).forEach(k => localStorage.removeItem(k));
      localStorage.setItem(cacheKey, JSON.stringify(events));
    } catch (e) { events = []; }
  }
  if (events.length) { UI.fact = events[UI.seed % events.length]; if (UI.tab === 'today') render(); }
}

/* ---------- sync ---------- */
function snapshot(k) {
  const d = peekDay(k), t = totals(k);
  const sets = Object.entries(d.sets || {}).filter(([, s]) => s.done).map(([key, s]) => ({ ex: key.split('#')[0], set: +key.split('#')[1], w: s.w, r: s.r, type: s.type, pr: !!s.pr }));
  return {
    date: k, cal: Math.round(t.cal), p: Math.round(t.p), c: Math.round(t.c), f: Math.round(t.f), alc: Math.round(t.alc),
    water: d.water || 0, steps: d.steps, weight: d.weight, drinks: t.drinksN, cheats: t.cheats, mealsDone: t.mealsDone,
    workoutDay: d.wday && sets.length ? d.wday : null, sets, json: JSON.stringify(d)
  };
}
function touch(k, what) {
  k = k || todayKey();
  save();
  S.queue = S.queue.filter(e => e.date !== k);
  S.queue.push({ date: k, what: what || 'update', ts: new Date().toISOString() });
  save();
  clearTimeout(touch._t); touch._t = setTimeout(flush, 1500);
}
async function flush() {
  const cfg = S.cfg;
  if (!cfg.apiUrl || !cfg.token || !S.queue.length || !navigator.onLine) return;
  const batch = S.queue.slice();
  const events = batch.map(e => Object.assign({ what: e.what, ts: e.ts }, snapshot(e.date)));
  try {
    const res = await fetch(cfg.apiUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: cfg.token, action: 'sync', cfg: Object.fromEntries(Object.entries(cfg).filter(([k]) => k !== 'token' && k !== 'apiUrl')), events }) });
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || 'sync failed');
    S.queue = S.queue.filter(e => !batch.some(b => b.date === e.date && b.ts === e.ts));
    save();
  } catch (e) { /* stays queued; retried on next change or when back online */ }
}
async function api(params) {
  const cfg = S.cfg;
  if (!cfg.apiUrl || !cfg.token) throw new Error('Set up your Google sync in Settings first');
  const q = new URLSearchParams(Object.assign({ token: cfg.token }, params)).toString();
  const res = await fetch(cfg.apiUrl + (cfg.apiUrl.includes('?') ? '&' : '?') + q);
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || 'Request failed');
  return j;
}
async function restore() {
  try {
    const j = await api({ action: 'bootstrap' });
    let n = 0;
    Object.entries(j.days || {}).forEach(([k, json]) => { if (!S.days[k]) { try { S.days[k] = JSON.parse(json); n++; } catch (e) { } } });
    save(); render(); toast(n ? 'Restored ' + n + ' days from Google' : 'Already up to date');
  } catch (e) { toast(e.message); }
}
window.addEventListener('online', flush);

/* ---------- food matching ---------- */
const DRINK_SERVING = (n) => /wine|prosecco|champagne/.test(n) ? 148 : /shot|tequila|vodka|whiskey|whisky|rum|gin|bourbon|scotch/.test(n) && !/soda|tonic|coke|margarita|mule/.test(n) ? 44 : /margarita|cocktail|mule|mojito|pina|long island|martini/.test(n) ? 220 : 355;
const DRINK_FALLBACK = (n) => /margarita|pina|long island/.test(n) ? 280 : /wine|prosecco|champagne/.test(n) ? 125 : /light/.test(n) ? 105 : /ipa|stout/.test(n) ? 200 : /beer|lager|pilsner/.test(n) ? 150 : /tequila|vodka|whiskey|whisky|rum|gin|shot|soda/.test(n) ? 97 : 150;
async function matchFood(q, grams) {
  try {
    const j = await api({ action: 'food', q });
    if (!j.food) throw new Error('none');
    const k = grams / 100;
    return { label: j.food.desc, cal: j.food.kcal * k, p: j.food.p * k, c: j.food.c * k, f: j.food.f * k, source: 'USDA' };
  } catch (e) {
    return { label: q, cal: grams * 2.2, p: grams * 0.12, c: grams * 0.22, f: grams * 0.09, source: 'estimate' };
  }
}

/* ---------- 3D pie ---------- */
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return 'rgb(' + Math.round((n >> 16 & 255) * k) + ',' + Math.round((n >> 8 & 255) * k) + ',' + Math.round((n & 255) * k) + ')'; }
function pieSVG(t, th) {
  const GOAL = S.cfg.calGoal, over = Math.max(0, t.cal - GOAL), scale = t.cal > GOAL ? GOAL / t.cal : 1;
  const parts = [
    { k: 'p', label: 'Protein', v: (t.p * 4) * scale, amt: Math.round(t.p) + 'g' },
    { k: 'c', label: 'Carbs', v: (t.c * 4) * scale, amt: Math.round(t.c) + 'g' },
    { k: 'f', label: 'Fat', v: (t.f * 9) * scale, amt: Math.round(t.f) + 'g' },
    { k: 'a', label: 'Drinks', v: t.alc * scale, amt: String(t.drinksN) },
    { k: 'l', label: 'Left', v: Math.max(0, GOAL - t.cal), amt: fmt(Math.max(0, GOAL - t.cal)) },
    { k: 'o', label: 'Overboard', v: over, amt: '+' + fmt(over) }
  ];
  const sum = parts.reduce((a, b) => a + b.v, 0) || 1;
  const vis = parts.filter(p => p.v / sum > 0.0005);
  const cx = 160, cy = 78, rx = 136, ry = 72, D = 34;
  const P = (a, dy) => (cx + rx * Math.cos(a)).toFixed(1) + ' ' + (cy + ry * Math.sin(a) + (dy || 0)).toFixed(1);
  const multi = vis.length > 1; let ang = -Math.PI / 2; const list = [];
  vis.forEach(p => {
    const s = ang, e = ang + p.v / sum * 2 * Math.PI; ang = e;
    const mid = (s + e) / 2, on = UI.slice === p.k, off = on ? 16 : (multi ? 5 : 0), color = th.pie[p.k];
    const top = !multi ? `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy} Z`
      : `M ${cx} ${cy} L ${P(s)} A ${rx} ${ry} 0 ${e - s > Math.PI ? 1 : 0} 1 ${P(e)} Z`;
    const lo = multi ? Math.max(s, 0) : 0, hi = multi ? Math.min(e, Math.PI) : Math.PI;
    const side = hi > lo ? `M ${P(lo)} A ${rx} ${ry} 0 0 1 ${P(hi)} L ${P(hi, D)} A ${rx} ${ry} 0 0 0 ${P(lo, D)} Z` : '';
    const face = (a) => multi ? `M ${cx} ${cy} L ${P(a)} L ${P(a, D)} L ${cx} ${cy + D} Z` : '';
    list.push({ depth: Math.sin(mid), k: p.k, html: `<g data-slice="${p.k}" transform="translate(${(Math.cos(mid) * off).toFixed(1)} ${(Math.sin(mid) * off * 0.55).toFixed(1)})" opacity="${UI.slice && !on ? 0.35 : 1}" style="cursor:pointer">
      ${face(s) ? `<path d="${face(s)}" fill="${shade(color, .5)}"/><path d="${face(e)}" fill="${shade(color, .5)}"/>` : ''}
      ${side ? `<path d="${side}" fill="${shade(color, .72)}"/><path d="${side}" fill="url(#cyl)"/>` : ''}
      <path d="${top}" fill="${color}"/><path d="${top}" fill="url(#gls)"/></g>` });
  });
  list.sort((a, b) => a.depth - b.depth);
  const svg = `<svg viewBox="0 0 320 222" width="100%" role="img" aria-label="Calories by macro" style="display:block;max-width:360px;margin:0 auto">
    <defs><linearGradient id="cyl" gradientUnits="userSpaceOnUse" x1="24" y1="0" x2="296" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset=".62" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>
    <linearGradient id="gls" x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#FFF" stop-opacity=".34"/><stop offset=".6" stop-color="#FFF" stop-opacity="0"/></linearGradient>
    <filter id="blr" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs>
    <ellipse cx="168" cy="126" rx="140" ry="76" fill="#000" opacity=".55" filter="url(#blr)"/>${list.map(x => x.html).join('')}</svg>`;
  const legend = vis.map(p => `<button data-slice="${p.k}" class="${UI.slice === p.k ? 'on' : ''}" aria-pressed="${UI.slice === p.k}" style="${UI.slice === p.k ? 'border-color:' + th.pie[p.k] : ''}"><span class="dot" style="background:${th.pie[p.k]}"></span>${p.label} ${p.amt}</button>`).join('');
  return { svg, legend };
}
function sliceDetail(t, th) {
  const cfg = S.cfg, pc = (x) => t.cal ? Math.round(x / t.cal * 100) : 0, over = Math.max(0, t.cal - cfg.calGoal);
  const D = {
    p: ['Protein · ' + Math.round(t.p) + ' of ' + cfg.protein + ' g', fmt(t.p * 4) + ' cal · ' + pc(t.p * 4) + '% of what you ate. ' + (t.p >= cfg.protein - 10 ? 'Target hit. Muscle stays.' : Math.round(cfg.protein - t.p) + ' g to go.')],
    c: ['Carbs · ' + Math.round(t.c) + ' of ' + cfg.carbs + ' g', fmt(t.c * 4) + ' cal · ' + pc(t.c * 4) + '% of what you ate.'],
    f: ['Fat · ' + Math.round(t.f) + ' of ' + cfg.fat + ' g', fmt(t.f * 9) + ' cal · ' + pc(t.f * 9) + '% of what you ate.'],
    a: ['Drinks · ' + t.drinksN, fmt(t.alc) + ' cal from alcohol. Zero protein, worse sleep, slower recovery.'],
    l: [fmt(cfg.calGoal - t.cal) + ' cal left', 'Room left before you hit ' + fmt(cfg.calGoal) + ' today.'],
    o: ['Overboard · +' + fmt(over) + ' cal', 'Off-plan food: ' + fmt(t.extCal) + ' cal · P ' + Math.round(t.extP) + ' g · C ' + Math.round(t.extC) + ' g · F ' + Math.round(t.extF) + ' g' + (t.drinksN ? ' · drinks ' + fmt(t.alc) + ' cal' : '') + '. About ' + r1(over / 3500) + ' lb of progress handed back.']
  };
  if (!UI.slice || !D[UI.slice]) return `<div class="detail"><div style="font-size:15px;font-weight:700">Tap a slice</div><div style="font-size:13px;line-height:19px;color:var(--text2)">See grams, calories and share of today for each macro.</div></div>`;
  const [a, b] = D[UI.slice];
  return `<div class="detail"><div style="font-size:15px;font-weight:700;color:${th.pie[UI.slice]}">${esc(a)}</div><div style="font-size:13px;line-height:19px;color:var(--text2)">${esc(b)}</div></div>`;
}

/* ---------- water bottle ---------- */
function bottleSVG(oz) {
  const goal = S.cfg.waterGoal, wp = Math.min(1, oz / goal), wy = Math.round(186 - 152 * wp), hit = oz >= goal;
  const body = 'M34 24 C34 30 18 32 18 44 L18 82 C18 88 22 90 22 96 C22 102 18 104 18 110 L18 176 C18 182 24 186 30 186 L60 186 C66 186 72 182 72 176 L72 110 C72 104 68 102 68 96 C68 90 72 88 72 82 L72 44 C72 32 56 30 56 24 Z';
  const wave = `M 0 ${wy} Q 12 ${wy - 4} 22 ${wy} T 44 ${wy} T 66 ${wy} T 88 ${wy}`;
  return `<svg viewBox="0 0 90 192" width="76" height="162" role="img" aria-label="Water bottle ${Math.round(wp * 100)} percent full" style="flex-shrink:0">
  <defs><clipPath id="btl"><path d="${body}"/></clipPath>
  <linearGradient id="wtr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hit ? '#7BEBA8' : '#6CBBFF'}"/><stop offset="1" stop-color="${hit ? '#1FA864' : '#2A6FD6'}"/></linearGradient>
  <linearGradient id="capg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2A2E36"/><stop offset=".45" stop-color="#5A6170"/><stop offset="1" stop-color="#2A2E36"/></linearGradient></defs>
  <rect x="30" y="2" width="30" height="15" rx="3.5" fill="url(#capg)"/><path d="M35 4v11M40 4v11M45 4v11M50 4v11M55 4v11" stroke="#1E2127" stroke-width="1.2"/>
  <rect x="33" y="17" width="24" height="8" rx="1.5" fill="#3A3F49"/><path d="${body}" fill="#0F1115" fill-opacity=".75"/>
  <g clip-path="url(#btl)">${wp > 0 ? `<path d="${wave} L 90 192 L 0 192 Z" fill="url(#wtr)"/><path d="${wave}" fill="none" stroke="${hit ? '#B8F5D0' : '#A9D6FF'}" stroke-width="1.5" opacity=".8"/>` : ''}
  ${wy < 150 ? `<circle cx="32" cy="176" r="2.2" fill="#fff" opacity=".35"/><circle cx="50" cy="${Math.max(wy + 14, 160)}" r="1.6" fill="#fff" opacity=".35"/><circle cx="58" cy="${Math.max(wy + 30, 140)}" r="2.6" fill="#fff" opacity=".35"/>` : ''}
  <rect x="24" y="40" width="6" height="134" rx="3" fill="#fff" opacity=".13"/></g>
  <path d="M66 72h5M66 110h5M66 148h5" stroke="#6B717C" stroke-width="1.5"/><path d="${body}" fill="none" stroke="#5A6170" stroke-width="2"/></svg>`;
}

/* ---------- icons ---------- */
const ICON = {
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  chev: (open) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color:var(--muted);${open ? 'transform:rotate(180deg)' : ''}"><path d="M6 9l6 6 6-6"/></svg>`,
  trophy: (w) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="#2A1F00" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0z" fill="#2A1F00"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4"/></svg>`,
  gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  medal: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#F5C542" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/><path d="M12 6.5l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 8.6l2-.3z" fill="#F5C542"/></svg>'
};

/* ---------- views ---------- */
function viewToday(M, th) {
  const cfg = S.cfg, tk = todayKey(), d = day(tk), t = totals(tk), G = greeting(M), hol = holidayInfo();
  const wkNum = Math.max(1, Math.floor(daysBetween(cfg.startDate, tk) / 7) + 1), wkTot = Math.ceil(daysBetween(cfg.startDate, cfg.endDate) / 7);
  const dt = parseKey(tk), dateLine = SHORT_DAYS[dt.getDay()] + ', ' + dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' · Week ' + Math.min(wkNum, wkTot) + ' of ' + wkTot;
  const latestW = latestWeight(), cur = d.weight || latestW || cfg.startWeight;
  const goalPct = Math.max(0, Math.min(100, (cfg.startWeight - cur) / (cfg.startWeight - cfg.goalWeight) * 100));
  const left = cfg.calGoal - Math.round(t.cal);
  const pie = pieSVG(t, th);
  const countdown = hol.today ? hol.today[2] + '!' : hol.next ? hol.nextIn + (hol.nextIn === 1 ? ' day' : ' days') + ' to ' + hol.next[1] : '';
  const done = M.done.length;
  const trainingLine = G.nextNum ? (PLAN[G.nextNum].dow === ((dow(tk) + 6) % 7) + 1 ? 'Today: Day ' + G.nextNum : 'Next: Day ' + G.nextNum + ' · ' + PLAN[G.nextNum].name.slice(0, 3)) : 'All 3 done';
  return `
  <div class="top">
    <div class="between" style="align-items:center"><div class="eyebrow">${esc(dateLine)}</div>
      <div class="row" style="gap:4px"><button class="chip" data-act="why">${esc(th.chip)}</button><button class="gear" data-act="settings" aria-label="Settings">${ICON.gear}</button></div></div>
    <h1>${esc(G.title)}</h1><p class="sub">${esc(G.sub)}</p>
    ${UI.showWhy ? `<p class="muted" style="margin:0">${esc(th.name)} theme · ${esc(M.why)}</p>` : ''}
  </div>
  ${M.mood === 'slacking' && G.nextNum ? `<div class="card" style="border:1.5px solid #FF6B5E;background:#2A1416;flex-direction:row;align-items:center;gap:12px">
    <div style="flex:1"><div style="font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#FF8A7E">Workout reminder</div>
    <div style="font-size:14px;line-height:20px;margin-top:4px">${M.missed.length ? 'Missed ' + esc(M.missed.map(n => PLAN[n].name).join(' and ')) + '. ' : ''}Next up: Day ${G.nextNum}. Pack the bag tonight.</div></div>
    <button class="btn" style="background:#FF6B5E;color:#1A0A0A" data-tab="workout">Open</button></div>` : ''}
  <div class="card" style="padding:12px 14px;gap:6px;font-size:13px;line-height:19px;color:var(--text2)">
    ${countdown ? `<div style="font-weight:700;color:var(--accent2)">${esc(countdown)}</div>` : ''}
    <div>${UI.fact ? 'On this day in ' + esc(UI.fact.y) + ': ' + esc(UI.fact.t) : 'Loading today’s fact…'}</div>
  </div>
  <div class="card">
    <div class="between"><label for="wt" style="font-size:15px;font-weight:700">Morning weight</label><span class="muted">${d.weight ? r1(cfg.startWeight - d.weight) + ' lb down · goal ' + cfg.goalWeight : cfg.startWeight + ' → ' + cfg.goalWeight + ' by ' + parseKey(cfg.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span></div>
    <div class="row">
      <div class="row" style="flex:1;min-width:0;background:var(--input);border:1px solid var(--line2);border-radius:12px;padding:0 12px;height:48px">
        <input id="wt" inputmode="decimal" placeholder="${latestW ? 'Last: ' + latestW : 'e.g. 195.4'}" value="${d.weight || ''}" style="flex:1;min-width:0;background:transparent;border:0;outline:none;color:var(--text);font-size:20px;font-weight:700">
        <span class="muted" style="font-size:14px">lb</span></div>
      <button class="btn" style="width:104px;height:48px;padding:0" data-act="logWeight">${d.weight ? 'Update' : 'Log'}</button>
    </div>
    <div class="bar"><div style="width:${goalPct}%"></div></div>
  </div>
  <div class="card">
    <div class="between" style="align-items:flex-end"><div><div class="eyebrow">Fuel today</div>
      <div style="font-size:30px;font-weight:800;letter-spacing:-.02em;line-height:36px">${fmt(t.cal)} <span class="muted" style="font-size:15px;font-weight:600">/ ${fmt(cfg.calGoal)} cal</span></div></div>
      <div style="text-align:right"><div style="font-size:18px;font-weight:700;color:${left >= 0 ? 'var(--text)' : th.pie.o}">${fmt(Math.abs(left))}</div><div class="muted">${left >= 0 ? 'cal left' : 'cal overboard'}</div></div></div>
    ${pie.svg}<div class="legend">${pie.legend}</div>${sliceDetail(t, th)}
  </div>
  <div class="card" style="flex-direction:row;align-items:center;gap:16px">
    ${bottleSVG(d.water || 0)}
    <div style="flex:1;display:flex;flex-direction:column;gap:8px;min-width:0">
      <div class="eyebrow">Water</div>
      <div style="font-size:26px;font-weight:800;line-height:30px">${d.water || 0} <span class="muted" style="font-size:14px;font-weight:600">/ ${cfg.waterGoal} oz</span></div>
      <div class="muted">${(d.water || 0) >= cfg.waterGoal ? 'Goal hit. Hydrated.' : (cfg.waterGoal - (d.water || 0)) + ' oz to go'}</div>
      <div class="row" style="gap:6px"><button class="wbtn" data-water="8">+8</button><button class="wbtn" data-water="16">+16</button><button class="wbtn" data-water="24">+24</button>
      <button class="wbtn" style="flex:0 0 40px;background:transparent;border-color:var(--line2);color:var(--muted)" data-act="waterUndo" aria-label="Undo last water">↶</button></div>
    </div>
  </div>
  <div class="card">
    <div class="between"><label for="stp" style="font-size:15px;font-weight:700">Steps</label><span class="muted">${(d.steps || 0) >= cfg.stepsGoal ? 'Goal hit' : fmt(cfg.stepsGoal - (d.steps || 0)) + ' to go'}</span></div>
    <div class="row"><input id="stp" class="field" inputmode="numeric" placeholder="Today’s step count" value="${d.steps || ''}" style="flex:1;font-size:16px;font-weight:700"><button class="btn" style="width:104px;padding:0" data-act="logSteps">Save</button></div>
    <div class="bar"><div style="width:${Math.min(100, (d.steps || 0) / cfg.stepsGoal * 100)}%"></div></div>
  </div>
  <div class="grid2">
    <button class="tile" data-tab="meals"><span class="muted">Meals</span><span style="font-size:18px;font-weight:800">${t.mealsDone} of 4 done</span><span style="font-size:12px;color:var(--accent2)">${(MEALS.find(m => !d.meals[m.id]) || { name: '' }).name ? 'Next: ' + MEALS.find(m => !d.meals[m.id]).name : 'All meals done'}</span></button>
    <button class="tile" data-tab="workout"><span class="muted">Training · ${done}/3 this week</span><span style="font-size:18px;font-weight:800">${trainingLine}</span><span style="font-size:12px;color:var(--accent2)">Open workout</span></button>
  </div>`;
}

function viewMeals(M, th) {
  const cfg = S.cfg, tk = todayKey(), d = day(tk), t = totals(tk);
  const meals = MEALS.map(m => {
    const on = !!d.meals[m.id], open = UI.openMeal === m.id;
    return `<div class="card meal ${on ? 'on' : ''}" style="margin:0">
      <div class="row" style="gap:4px;padding:8px 8px 8px 6px">
        <button class="check ${on ? 'on' : ''}" data-meal="${m.id}" aria-pressed="${on}" aria-label="Mark ${m.name} as eaten"><span>${ICON.check}</span></button>
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">
          <div class="row" style="align-items:baseline"><span style="font-size:16px;font-weight:700">${m.name}</span><span class="muted">${m.when}</span></div>
          <div style="font-size:13px;color:var(--text2)"><b style="color:var(--text)">${fmt(m.tot.cal)} cal</b> · P ${Math.round(m.tot.p)} · C ${Math.round(m.tot.c)} · F ${Math.round(m.tot.f)}</div></div>
        <button class="check" data-open="${m.id}" aria-expanded="${open}" aria-label="Show ${m.name} ingredients">${ICON.chev(open)}</button>
      </div>
      ${open ? `<div style="border-top:1px solid var(--border);padding:4px 16px 10px">${m.items.map(i => `<div class="ing"><span>${i[0]}</span><span class="r" style="color:var(--text2)">${i[1]}</span><span class="r" style="font-weight:600">${i[2]}</span><span class="r" style="color:var(--text2)">${r1(i[3])} / ${r1(i[4])} / ${r1(i[5])}</span></div>`).join('')}
        <div class="muted r" style="padding-top:6px;font-size:11px">Amount · Cal · P / C / F (g)</div></div>` : ''}
    </div>`;
  }).join('');
  const extras = d.extras.map((x, i) => `<div class="card" style="margin:0;padding:12px 16px;flex-direction:row;align-items:center;gap:10px;${x.cheat ? 'border-color:var(--accentLine)' : ''}">
      <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:700">${esc(x.name)}</div><div class="muted">${x.cheat ? 'Cheat meal' : 'Something else'} · ${fmt(x.g)} g · ${esc(x.source === 'USDA' ? 'USDA: ' + x.label : 'estimate')} · P ${Math.round(x.p)} · C ${Math.round(x.c)} · F ${Math.round(x.f)}</div></div>
      <div style="font-size:15px;font-weight:800;white-space:nowrap;color:${x.cheat ? 'var(--accent2)' : 'var(--text)'}">${fmt(x.cal)} cal</div>
      <button class="x" data-delx="${i}" aria-label="Remove ${esc(x.name)}">×</button></div>`).join('');
  const drinks = d.drinks.map((x, i) => `<div class="row" style="justify-content:space-between;font-size:13px;padding:6px 0;border-bottom:1px solid var(--border)">
      <span style="flex:1;min-width:0">${x.n} × ${esc(x.name)} <span class="muted">· ${fmt(x.each)} cal each${x.source === 'USDA' ? '' : ' (estimate)'}</span></span>
      <span style="font-weight:800;color:var(--accent2)">${fmt(x.n * x.each)} cal</span><button class="x" style="width:32px;height:32px" data-deld="${i}" aria-label="Remove drink">×</button></div>`).join('');
  const wk = weekStart(tk); let cheatsWk = 0; for (let i = 0; i < 7; i++) cheatsWk += totals(addDays(wk, i)).cheats;
  const capNote = t.drinksN === 0 ? 'Only with the cheat dinner, ' + cfg.drinkCap + ' max' : t.drinksN <= cfg.drinkCap ? fmt(t.alc) + ' cal · within the cap' : fmt(t.alc) + ' cal · over the cap. Stop here.';
  return `
  <div class="top" style="flex-direction:row;justify-content:space-between;align-items:flex-end;padding-bottom:12px">
    <div><div class="eyebrow">Same plan every day</div><h1>Meals</h1></div>
    <div style="text-align:right"><div style="font-size:18px;font-weight:800">${fmt(t.cal)}</div><div class="muted">of ${fmt(cfg.calGoal)} cal</div></div></div>
  <div style="margin:0 20px;display:flex;flex-direction:column;gap:10px">
    ${meals}${extras}
    <div class="card dash" style="margin:0">
      <div><div style="font-size:16px;font-weight:700">Something else</div><div class="muted" style="font-size:13px">Type what it was and the grams. BJack finds the closest nutrition match.</div></div>
      <div class="entry"><label for="oth" class="sr">Food name</label><input id="oth" class="field" placeholder="e.g. protein bar">
        <label for="othg" class="sr">Grams</label><input id="othg" class="field num" inputmode="decimal" placeholder="g">
        <button class="btn ghost" style="padding:0" data-act="addOther">Match</button></div>
    </div>
    <div class="card dash cheat" style="margin:0">
      <div class="between"><div style="font-size:16px;font-weight:700">Cheat meal</div><span style="font-size:12px;color:var(--accent2)">${cheatsWk ? 'Used this week' : '1 left this week'}</span></div>
      <div class="entry"><label for="ch" class="sr">Cheat meal</label><input id="ch" class="field" placeholder="What did you have?">
        <label for="chg" class="sr">Grams</label><input id="chg" class="field num" inputmode="decimal" placeholder="g">
        <button class="btn" style="padding:0" data-act="addCheat">Match</button></div>
      <div style="display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--border);padding-top:10px">
        <div class="between"><div style="font-size:14px;font-weight:700">Drinks</div><div style="font-size:12px;color:${t.drinksN > cfg.drinkCap ? '#FF6B78' : 'var(--muted)'}">${capNote}</div></div>
        <div class="entry"><label for="dk" class="sr">Drink type</label><input id="dk" class="field" placeholder="e.g. tequila soda, IPA">
          <label for="dkn" class="sr">How many</label><input id="dkn" class="field num" inputmode="numeric" placeholder="#">
          <button class="btn ghost" style="padding:0" data-act="addDrink">Match</button></div>
        ${drinks}
      </div>
    </div>
  </div>`;
}

function viewWorkout(M, th) {
  const tk = todayKey(), wk = weekStart(tk), done = M.done;
  const inProg = [1, 2, 3].find(n => !done.some(x => x.num === n) && sessionDateFor(n, wk));
  const nextNum = inProg || [1, 2, 3].find(n => !done.some(x => x.num === n)) || 3;
  const sel = UI.wkDay || (done.find(x => x.date === tk) || {}).num || nextNum;
  UI.curSel = sel;
  const sessDate = sessionDateFor(sel, wk) || tk;
  const sess = day(sessDate);
  const trophies = weekTrophies(wk);
  let sDone = 0, sTot = 0;
  const chips = [1, 2, 3].map(n => {
    const dn = done.find(x => x.num === n), on = sel === n, started = sessionDateFor(n, wk);
    const lab = dn ? 'Done · ' + SHORT_DAYS[dow(dn.date)] : started ? 'In progress · ' + SHORT_DAYS[dow(started)] : PLAN[n].name.slice(0, 3);
    return `<button class="${on ? 'on' : ''} ${dn ? 'done' : ''}" data-wkday="${n}" aria-pressed="${on}"><span style="font-size:15px;font-weight:800">Day ${n}</span><span class="muted" style="font-size:11px">${lab}</span></button>`;
  }).join('');
  const cards = PLAN[sel].ex.map(([name, sets, target, type], ei) => {
    const best = bestBefore(name, sessDate, type);
    let anyPR = false;
    const rows = [];
    for (let n = 1; n <= sets; n++) {
      const key = setKey(name, n), cur = sess.sets[key] || {}, last = lastEntry(name, n, sessDate);
      sTot++; if (cur.done) sDone++;
      if (cur.pr) anyPR = true;
      const prevTxt = last ? (type === 'c' ? last.w + ' min · ' + last.r + ' cal' : type === 'r' ? last.r + (name === 'Abs circuit' ? ' rounds' : ' reps') : last.w + ' × ' + last.r) : '—';
      const v1 = cur.w != null ? cur.w : (last ? last.w : ''), v2 = cur.r != null ? cur.r : (last ? last.r : '');
      rows.push(`<div class="setrow ${cur.pr ? 'pr' : cur.done ? 'done' : ''}">
        <span style="font-size:14px;font-weight:700;padding-left:4px;color:${cur.pr ? 'var(--gold)' : 'var(--text)'}">${cur.pr ? `<span class="trophy" role="img" aria-label="Personal record">${ICON.trophy(13)}</span>` : n}</span>
        <span style="font-size:13px;color:var(--muted)">${esc(prevTxt)}</span>
        ${type === 'r' ? `<span class="muted" style="text-align:center">BW</span>` : `<input class="field num" inputmode="decimal" aria-label="${esc(name)} set ${n} ${type === 'c' ? 'minutes' : 'weight'}" data-setw="${esc(key)}" value="${esc(v1)}" placeholder="–">`}
        <input class="field num" inputmode="decimal" aria-label="${esc(name)} set ${n} ${type === 'c' ? 'calories' : name === 'Abs circuit' ? 'rounds' : 'reps'}" data-setr="${esc(key)}" value="${esc(v2)}" placeholder="–">
        <button class="check" data-setdone="${esc(key)}" data-type="${type}" data-best="${best}" aria-pressed="${!!cur.done}" aria-label="Complete set ${n}"><span class="sbox">${ICON.check}</span></button></div>`);
    }
    return `<div class="card ex ${anyPR ? 'pr' : ''}" style="margin:0;padding:12px 14px;gap:6px">
      <div class="between" style="align-items:center"><div class="row" style="min-width:0"><span style="font-size:16px;font-weight:700;color:${anyPR ? 'var(--gold)' : 'var(--accent2)'}">${esc(name)}</span>
        ${anyPR ? `<span role="img" aria-label="Personal record" style="width:28px;height:28px;border-radius:14px;background:var(--gold);box-shadow:0 0 0 3px #3A2F0C;display:flex;align-items:center;justify-content:center">${ICON.trophy(16)}</span>` : ''}</div>
        <span class="muted" style="white-space:nowrap">${type === 'c' ? 'mins + calories' : sets + ' × ' + target}</span></div>
      <div class="sethead"><span>Set</span><span>Last time</span><span style="text-align:center">${type === 'c' ? 'Mins' : type === 'r' ? '' : 'lbs'}</span><span style="text-align:center">${type === 'c' ? 'Cal' : name === 'Abs circuit' ? 'Rounds' : 'Reps'}</span><span></span></div>
      ${rows.join('')}</div>`;
  }).join('');
  const restLeft = Math.max(0, Math.ceil((UI.restEnd - Date.now()) / 1000));
  const wkLabel = parseKey(wk).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `
  <div class="top"><div class="eyebrow">Week of ${wkLabel} · resets Monday</div><h1>Workout</h1></div>
  <div class="days">${chips}</div>
  <div class="card" style="padding:12px 14px;background:#1E1A0D;border-color:#6B5618;flex-direction:row;align-items:center;gap:12px">${ICON.medal}
    <div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:800;color:var(--gold)">${trophies.length} ${trophies.length === 1 ? 'trophy' : 'trophies'} this week</div>
    <div style="font-size:12px;line-height:17px;color:#C9B98A">${trophies.length ? esc(trophies.join(' · ')) + '. ' : 'Beat a previous best to earn one. '}Gold resets Monday; your numbers stay.</div></div></div>
  <div class="row" style="margin:12px 20px 0">
    <div class="between" style="flex:1;height:44px;border-radius:12px;background:var(--card);border:1px solid var(--border);align-items:center;padding:0 14px"><span class="muted" style="font-size:13px">Sets done${sessDate !== tk ? ' · ' + SHORT_DAYS[dow(sessDate)] : ''}</span><b>${sDone} / ${sTot}</b></div>
    <button id="rest" data-act="rest" style="height:44px;border-radius:12px;background:${restLeft ? 'var(--tint)' : 'transparent'};border:1px solid var(--accentLine);padding:0 14px;font-size:14px;font-weight:700;color:var(--accent2)">${restLeft ? 'Rest ' + Math.floor(restLeft / 60) + ':' + pad(restLeft % 60) : 'Rest timer'}</button>
  </div>
  <div style="margin:12px 20px 0;display:flex;flex-direction:column;gap:10px">${cards}</div>`;
}

function latestWeight() {
  const ks = Object.keys(S.days).filter(k => S.days[k].weight).sort();
  return ks.length ? S.days[ks[ks.length - 1]].weight : null;
}
function viewProgress(M, th) {
  const cfg = S.cfg, tk = todayKey();
  const pts = Object.keys(S.days).filter(k => S.days[k].weight).sort().map(k => ({ k, w: +S.days[k].weight }));
  const span = UI.range === '1W' ? 7 : UI.range === '1M' ? 31 : 100000;
  const data = pts.filter(p => daysBetween(p.k, tk) < span);
  const tgt = (k) => cfg.startWeight - (cfg.startWeight - cfg.goalWeight) * Math.min(1, Math.max(0, daysBetween(cfg.startDate, k) / daysBetween(cfg.startDate, cfg.endDate)));
  let chart = `<div class="muted" style="padding:24px 0;text-align:center">Log your weight a couple of mornings and your chart shows up here.</div>`;
  let last = null, avg = null;
  if (data.length >= 2) {
    const k0 = data[0].k, k1 = data[data.length - 1].k, nd = Math.max(1, daysBetween(k0, k1));
    const vals = data.map(p => p.w).concat([tgt(k0), tgt(k1)]);
    const lo = Math.floor(Math.min(...vals) - 0.6), hi = Math.ceil(Math.max(...vals) + 0.4);
    const X = (k) => (daysBetween(k0, k) / nd * 300).toFixed(1), Y = (v) => (20 + (hi - v) / (hi - lo) * 120).toFixed(1);
    const avgAt = (k) => { const w = pts.filter(p => p.k <= k && daysBetween(p.k, k) < 7); return w.reduce((a, b) => a + b.w, 0) / w.length; };
    last = data[data.length - 1].w; avg = avgAt(k1);
    chart = `<svg viewBox="0 0 330 170" width="100%" role="img" aria-label="Daily weight chart" style="display:block">
      <line x1="0" y1="20" x2="330" y2="20" stroke="var(--border)"/><line x1="0" y1="80" x2="330" y2="80" stroke="var(--border)"/><line x1="0" y1="140" x2="330" y2="140" stroke="var(--border)"/>
      <text x="326" y="16" fill="#6B717C" font-size="10" text-anchor="end">${hi}</text><text x="326" y="136" fill="#6B717C" font-size="10" text-anchor="end">${lo}</text>
      <polyline points="${X(k0)},${Y(tgt(k0))} ${X(k1)},${Y(tgt(k1))}" fill="none" stroke="var(--text2)" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"/>
      <polyline points="${data.map(p => X(p.k) + ',' + Y(avgAt(p.k))).join(' ')}" fill="none" stroke="var(--muted)" stroke-width="2"/>
      <polyline points="${data.map(p => X(p.k) + ',' + Y(p.w)).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="${X(k1)}" cy="${Y(last)}" r="4.5" fill="var(--accent)" stroke="var(--card)" stroke-width="2"/>
      <text x="0" y="164" fill="#6B717C" font-size="10">${parseKey(k0).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text><text x="320" y="164" fill="#6B717C" font-size="10" text-anchor="end">${parseKey(k1).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text></svg>`;
  } else if (pts.length) { last = pts[pts.length - 1].w; }
  // stats over last 7 days
  const ks = []; for (let i = 0; i < 7; i++) ks.push(addDays(tk, -i));
  const logged = ks.filter(k => peekDay(k) && totals(k).mealsDone);
  const avgOf = (f, list) => list.length ? list.reduce((a, k) => a + f(k), 0) / list.length : 0;
  const avgCal = avgOf(k => totals(k).cal, logged), avgP = avgOf(k => totals(k).p, logged);
  const waterDays = ks.filter(k => peekDay(k) && peekDay(k).water), stepDays = ks.filter(k => peekDay(k) && peekDay(k).steps);
  const avgWater = avgOf(k => peekDay(k).water, waterDays), avgSteps = avgOf(k => peekDay(k).steps, stepDays);
  const wk = weekStart(tk), prevWk = addDays(wk, -7);
  const vol = (w) => { let v = 0; for (let i = 0; i < 7; i++) v += sessionVolume(addDays(w, i)); return v; };
  const vNow = vol(wk), vPrev = vol(prevWk);
  let drinksWk = 0; for (let i = 0; i < 7; i++) drinksWk += totals(addDays(wk, i)).drinksN;
  let streak = 0; for (let i = 0; ; i++) { const d = peekDay(addDays(tk, -i)); if (d && d.weight) streak++; else if (i === 0) continue; else break; if (i > 400) break; }
  const pHit = logged.filter(k => totals(k).p >= cfg.protein - 10).length;
  const good = '#3DD68C', bad = '#FF6B78', mid = '#FFB870';
  const stats = [
    ['Avg calories (7d)', logged.length ? fmt(avgCal) : '—', logged.length ? (avgCal > cfg.calGoal + 50 ? '+' + fmt(avgCal - cfg.calGoal) + ' over ' + fmt(cfg.calGoal) : 'On plan') : 'No meals logged', logged.length ? (avgCal > cfg.calGoal + 150 ? bad : avgCal > cfg.calGoal + 50 ? mid : good) : 'var(--muted)'],
    ['Avg protein (7d)', logged.length ? Math.round(avgP) + ' g' : '—', logged.length ? 'Hit ' + pHit + ' of ' + logged.length + ' days' : '', pHit >= logged.length - 1 ? good : mid],
    ['Workouts', M.done.length + ' / 3', M.done.length === 3 ? 'Perfect week' : M.done.length >= M.expected ? 'On schedule' : 'Behind', M.done.length >= M.expected ? good : bad],
    ['Volume lifted', vNow ? fmt(vNow) + ' lb' : '—', vPrev ? (vNow >= vPrev ? '+' : '') + Math.round((vNow - vPrev) / vPrev * 100) + '% vs last week' : 'This week', vNow >= vPrev ? good : mid],
    ['Water (avg)', waterDays.length ? Math.round(avgWater) + ' oz' : '—', waterDays.length ? (avgWater >= cfg.waterGoal ? 'On target' : Math.round(cfg.waterGoal - avgWater) + ' oz short daily') : '', avgWater >= cfg.waterGoal ? good : mid],
    ['Drinks this week', String(drinksWk), drinksWk > cfg.drinkCap ? 'Over the ' + cfg.drinkCap + ' cap' : 'Within the cap', drinksWk > cfg.drinkCap ? bad : good],
    ['Weigh-in streak', streak + (streak === 1 ? ' day' : ' days'), streak >= 7 ? 'Never missed' : 'Keep it going', streak >= 7 ? good : mid],
    ['Steps (avg)', stepDays.length ? fmt(avgSteps) : '—', stepDays.length ? (avgSteps >= cfg.stepsGoal ? 'On target' : fmt(cfg.stepsGoal - avgSteps) + ' under ' + fmt(cfg.stepsGoal)) : '', avgSteps >= cfg.stepsGoal ? good : mid]
  ];
  const coach = coachNotes(M, { avgCal, logged, drinksWk, avgWater, waterDays, vNow, vPrev, last, avgSteps, stepDays });
  return `
  <div class="top"><div class="eyebrow">${esc(th.name)} · ${esc(th.chip)}</div><h1>Progress</h1></div>
  <div class="card">
    <div class="between" style="align-items:flex-end"><div><div class="muted">Body weight</div>
      <div style="font-size:34px;font-weight:800;letter-spacing:-.02em;line-height:40px">${last ? r1(last) : '—'} <span class="muted" style="font-size:15px;font-weight:600">lb</span></div>
      ${last ? `<div style="font-size:14px;font-weight:700;color:var(--accent)">${last <= cfg.startWeight ? '▼ ' : '▲ '}${r1(Math.abs(cfg.startWeight - last))} lb (${r1(Math.abs(cfg.startWeight - last) / cfg.startWeight * 100)}%) since start</div>` : ''}</div>
      <div style="text-align:right;font-size:12px;color:var(--muted);line-height:18px"><div>7-day avg <b style="color:var(--text)">${avg ? r1(avg) : '—'}</b></div><div>Target now <b style="color:var(--text2)">${r1(tgt(tk))}</b></div></div></div>
    ${chart}
    <div class="row" style="gap:14px;font-size:12px;color:var(--muted)"><span><span style="color:var(--accent)">●</span> Daily</span><span><span style="color:var(--muted)">●</span> 7-day avg</span><span><span style="color:var(--text2)">●</span> Target to ${cfg.goalWeight}</span></div>
    <div class="ranges">${['1W', '1M', 'All'].map(r => `<button class="${UI.range === r ? 'on' : ''}" data-range="${r}" aria-pressed="${UI.range === r}">${r}</button>`).join('')}</div>
  </div>
  <div class="grid2">${stats.map(s => `<div class="stat"><span class="muted">${s[0]}</span><span style="font-size:20px;font-weight:800">${s[1]}</span><span style="font-size:12px;font-weight:600;color:${s[3]}">${esc(s[2])}</span></div>`).join('')}</div>
  <div class="card"><h2>Coach</h2>
    ${coach.map(c => `<div class="row" style="align-items:flex-start;gap:10px"><span class="tag" style="background:${c[0] === 'WIN' ? '#123222' : c[0] === 'FIX' ? '#3A1519' : '#3A2A12'};color:${c[0] === 'WIN' ? '#3DD68C' : c[0] === 'FIX' ? '#FF6B78' : '#FFB870'}">${c[0]}</span><span style="font-size:14px;line-height:20px;color:var(--text2)">${esc(c[1])}</span></div>`).join('')}
    <div class="muted">Full report lands in your inbox every Sunday.</div>
  </div>`;
}

function coachNotes(M, x) {
  const cfg = S.cfg, out = [];
  const trophies = weekTrophies(weekStart(todayKey()));
  if (trophies.length) out.push(['WIN', trophies.length + (trophies.length === 1 ? ' new personal record' : ' new personal records') + ' this week: ' + trophies.join(', ') + '. Getting stronger while eating under maintenance is the whole game.']);
  if (M.done.length === 3) out.push(['WIN', 'All three workouts done. That is a perfect week.']);
  else if (M.done.length >= M.expected && M.done.length) out.push(['WIN', M.done.length + ' of 3 workouts done and right on schedule.']);
  if (x.last && x.last < cfg.startWeight) out.push(['WIN', 'Down ' + r1(cfg.startWeight - x.last) + ' lb since you started. Keep doing exactly this.']);
  if (x.vPrev && x.vNow > x.vPrev) out.push(['WIN', 'Volume up ' + Math.round((x.vNow - x.vPrev) / x.vPrev * 100) + '% on last week. More work, same deficit.']);
  if (M.missed.length) out.push(['FIX', 'Missed ' + M.missed.map(n => PLAN[n].name).join(' and ') + '. Make it up before Sunday, the week resets Monday.']);
  if (M.maxDrinks > cfg.drinkCap) out.push(['FIX', M.maxDrinks + ' drinks on ' + M.maxDrinkDay + '. That is empty calories, a wrecked night of sleep and a weak next session. ' + cfg.drinkCap + ' is the limit. Act like it.']);
  else if (x.drinksWk > cfg.drinkCap) out.push(['FIX', x.drinksWk + ' drinks this week. Keep them inside the one cheat dinner.']);
  if (M.cheats > 1) out.push(['FIX', M.cheats + ' cheat meals this week. One is the deal.']);
  if (x.logged.length && x.avgCal > cfg.calGoal + 100) out.push(['FIX', 'Averaging ' + fmt(x.avgCal) + ' cal against ' + fmt(cfg.calGoal) + '. That slows the cut by about ' + r1((x.avgCal - cfg.calGoal) * 7 / 3500) + ' lb a week.']);
  if (x.waterDays.length && x.avgWater < cfg.waterGoal - 10) out.push(['TIP', 'Water is short. Fill the bottle to ' + cfg.waterGoal + ' oz before dinner.']);
  if (x.stepDays.length && x.avgSteps < cfg.stepsGoal) out.push(['TIP', 'Steps are under ' + fmt(cfg.stepsGoal) + '. A 15-minute walk after lunch closes the gap.']);
  if (!out.length) out.push(['TIP', 'Log for a few days and your coach notes start here.']);
  return out;
}

/* ---------- settings ---------- */
function openSettings() {
  const c = S.cfg;
  const f = (id, label, val, mode) => `<label>${label}<input class="field" id="cfg-${id}" ${mode ? 'inputmode="' + mode + '"' : ''} value="${esc(val)}"></label>`;
  $('#sheet').innerHTML = `<div class="between"><h2>Settings</h2><button class="x" data-act="closeSettings" aria-label="Close">×</button></div>
    ${f('name', 'Your name', c.name)}
    <div class="grid2" style="margin:0">${f('calGoal', 'Calorie goal', c.calGoal, 'numeric')}${f('waterGoal', 'Water goal (oz)', c.waterGoal, 'numeric')}
    ${f('startWeight', 'Start weight (lb)', c.startWeight, 'decimal')}${f('goalWeight', 'Goal weight (lb)', c.goalWeight, 'decimal')}
    ${f('startDate', 'Start date', c.startDate)}${f('endDate', 'Goal date', c.endDate)}
    ${f('stepsGoal', 'Steps goal', c.stepsGoal, 'numeric')}${f('drinkCap', 'Drink cap', c.drinkCap, 'numeric')}</div>
    <h2 style="font-size:15px;margin-top:6px">Google sync</h2>
    ${f('apiUrl', 'Apps Script web app URL', c.apiUrl)}${f('token', 'Secret token', c.token)}
    <div class="muted">${S.queue.length ? S.queue.length + ' day(s) waiting to sync' : 'Everything synced'}${navigator.onLine ? '' : ' · offline'}</div>
    <div class="grid2" style="margin:0"><button class="btn" data-act="saveSettings">Save</button><button class="btn ghost" data-act="syncNow">Sync now</button>
    <button class="btn ghost" data-act="restore">Restore from Google</button><button class="btn ghost" data-act="export">Export data</button></div>`;
  $('#modal').classList.add('open');
}

/* ---------- render ---------- */
function render() {
  const M = computeMood(), th = THEMES[M.mood];
  applyTheme(th);
  const sc = $('#scroll'), y = sc.scrollTop;
  const v = UI.tab === 'meals' ? viewMeals(M, th) : UI.tab === 'workout' ? viewWorkout(M, th) : UI.tab === 'progress' ? viewProgress(M, th) : viewToday(M, th);
  sc.innerHTML = v;
  if (render._lastTab === UI.tab) sc.scrollTop = y; else sc.scrollTop = 0;
  render._lastTab = UI.tab;
  document.querySelectorAll('nav button').forEach(b => { b.classList.toggle('on', b.dataset.tab === UI.tab); b.setAttribute('aria-current', b.dataset.tab === UI.tab ? 'page' : 'false'); });
}

/* ---------- actions ---------- */
async function addExtra(cheat) {
  const nId = cheat ? '#ch' : '#oth', gId = cheat ? '#chg' : '#othg';
  const name = $(nId).value.trim(), g = parseFloat($(gId).value);
  if (!name || !(g > 0)) { toast('Add what it was and the grams'); return; }
  if (S.cfg.apiUrl) toast('Matching…');
  const m = await matchFood(name, g);
  day().extras.push({ name, g, cal: m.cal, p: m.p, c: m.c, f: m.f, cheat, label: m.label, source: m.source });
  touch(todayKey(), cheat ? 'cheat meal' : 'other food'); render();
  toast(m.source === 'USDA' ? 'Matched: ' + m.label : 'Logged with an estimate');
}
async function addDrink() {
  const name = $('#dk').value.trim(), n = parseInt($('#dkn').value, 10) || 1;
  if (!name) { toast('What did you drink?'); return; }
  if (S.cfg.apiUrl) toast('Matching…');
  const l = name.toLowerCase(), serving = DRINK_SERVING(l);
  let each = DRINK_FALLBACK(l), p = 0, c = 0, f = 0, source = 'estimate';
  try {
    const j = await api({ action: 'food', q: name + (/(beer|wine|ipa|lager)/.test(l) ? '' : ' alcoholic beverage') });
    if (j.food && j.food.kcal) { const k = serving / 100; each = j.food.kcal * k; p = j.food.p * k; c = j.food.c * k; f = j.food.f * k; source = 'USDA'; }
  } catch (e) { }
  // each = total kcal per drink; alcohol share is worked out in totals() so the pie stays honest
  day().drinks.push({ name, n, each: Math.round(each), p, c, f, source });
  touch(todayKey(), 'drinks'); render();
  toast(source === 'USDA' ? 'Logged ' + n + ' × ' + name : 'Logged with an estimate');
}
function toggleSet(btn) {
  const key = btn.dataset.setdone, type = btn.dataset.type, best = parseFloat(btn.dataset.best) || 0;
  const tk = todayKey(), wk = weekStart(tk);
  const sel = UI.curSel || 1;
  const sessDate = sessionDateFor(sel, wk) || tk, d = day(sessDate);
  d.wday = sel;
  const cur = d.sets[key] = d.sets[key] || {};
  const row = btn.closest('.setrow');
  const wIn = row.querySelector('[data-setw]'), rIn = row.querySelector('[data-setr]');
  cur.w = wIn ? wIn.value : ''; cur.r = rIn ? rIn.value : ''; cur.type = type;
  cur.done = !cur.done;
  if (cur.done) {
    const score = type === 'w' ? e1rm(+cur.w || 0, +cur.r || 0) : (+cur.r || 0);
    cur.pr = type !== 'c' && best > 0 && score > best + 0.5;
    if (cur.pr) toast('New PR! ' + key.split('#')[0]);
    startRest();
  } else cur.pr = false;
  UI.wkDay = sel;
  touch(sessDate, 'workout'); render();
}
function startRest() {
  UI.restEnd = Date.now() + REST_SECONDS * 1000;
  clearInterval(restTimer);
  restTimer = setInterval(() => {
    const b = $('#rest'); const left = Math.max(0, Math.ceil((UI.restEnd - Date.now()) / 1000));
    if (b) { b.textContent = left ? 'Rest ' + Math.floor(left / 60) + ':' + pad(left % 60) : 'Rest timer'; b.style.background = left ? 'var(--tint)' : 'transparent'; }
    if (!left) { clearInterval(restTimer); if (navigator.vibrate) navigator.vibrate(300); }
  }, 500);
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button, [data-slice]');
  if (!t) return;
  const d = t.dataset, tk = todayKey();
  if (d.tab) { UI.tab = d.tab; UI.slice = null; render(); return; }
  if (d.slice) { UI.slice = UI.slice === d.slice ? null : d.slice; render(); return; }
  if (d.meal) { const day0 = day(); day0.meals[d.meal] = !day0.meals[d.meal]; touch(tk, 'meal ' + d.meal); render(); return; }
  if (d.open) { UI.openMeal = UI.openMeal === d.open ? null : d.open; render(); return; }
  if (d.water) { const dd = day(); const n = +d.water; dd.water = (dd.water || 0) + n; dd.waterLog.push(n); touch(tk, 'water'); render(); if (dd.water >= S.cfg.waterGoal && dd.water - n < S.cfg.waterGoal) toast('Water goal hit'); return; }
  if (d.delx) { day().extras.splice(+d.delx, 1); touch(tk, 'removed food'); render(); return; }
  if (d.deld) { day().drinks.splice(+d.deld, 1); touch(tk, 'removed drink'); render(); return; }
  if (d.wkday) { UI.wkDay = +d.wkday; render(); return; }
  if (d.setdone) { toggleSet(t); return; }
  if (d.range) { UI.range = d.range; render(); return; }
  switch (d.act) {
    case 'why': UI.showWhy = !UI.showWhy; render(); break;
    case 'logWeight': { const v = parseFloat($('#wt').value); if (!(v > 50 && v < 600)) { toast('Enter your weight in lb'); break; } day().weight = v; touch(tk, 'weight'); render(); toast('Weight logged'); break; }
    case 'logSteps': { const v = parseInt($('#stp').value.replace(/,/g, ''), 10); if (!(v >= 0)) { toast('Enter your step count'); break; } day().steps = v; touch(tk, 'steps'); render(); toast('Steps saved'); break; }
    case 'waterUndo': { const dd = day(); const n = dd.waterLog.pop() || 0; dd.water = Math.max(0, (dd.water || 0) - n); touch(tk, 'water'); render(); break; }
    case 'addOther': addExtra(false); break;
    case 'addCheat': addExtra(true); break;
    case 'addDrink': addDrink(); break;
    case 'rest': startRest(); break;
    case 'settings': openSettings(); break;
    case 'closeSettings': $('#modal').classList.remove('open'); break;
    case 'saveSettings': {
      const c = S.cfg;
      ['name', 'startDate', 'endDate', 'apiUrl', 'token'].forEach(k => { c[k] = $('#cfg-' + k).value.trim(); });
      ['calGoal', 'waterGoal', 'startWeight', 'goalWeight', 'stepsGoal', 'drinkCap'].forEach(k => { const v = parseFloat($('#cfg-' + k).value); if (v > 0) c[k] = v; });
      save(); $('#modal').classList.remove('open'); render(); toast('Saved'); flush(); break;
    }
    case 'syncNow': Object.keys(S.days).forEach(k => { if (!S.queue.some(q => q.date === k)) S.queue.push({ date: k, what: 'full sync', ts: new Date().toISOString() }); }); save(); flush().then(() => { toast(S.queue.length ? 'Sync failed — check URL and token' : 'Synced'); openSettings(); }); break;
    case 'restore': restore(); break;
    case 'export': { const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'bjack-backup-' + tk + '.json'; a.click(); break; }
  }
});
document.addEventListener('change', (e) => {
  const el = e.target, key = el.dataset && (el.dataset.setw || el.dataset.setr);
  if (!key) return;
  const tk = todayKey(), wk = weekStart(tk), sel = UI.curSel || 1;
  const sessDate = sessionDateFor(sel, wk) || tk, d = day(sessDate), cur = d.sets[key];
  if (!cur || !cur.done) return; // values are captured when the set is checked
  if (el.dataset.setw) cur.w = el.value; else cur.r = el.value;
  touch(sessDate, 'workout edit');
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.id) return;
  const map = { wt: 'logWeight', stp: 'logSteps', oth: 'addOther', othg: 'addOther', ch: 'addCheat', chg: 'addCheat', dk: 'addDrink', dkn: 'addDrink' };
  const act = map[e.target.id]; if (act) { e.preventDefault(); const b = document.querySelector('[data-act="' + act + '"]'); if (b) b.click(); }
});
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') $('#modal').classList.remove('open'); });

// re-render at midnight / when reopened so the day and greeting stay current
let lastDay = todayKey();
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (todayKey() !== lastDay) { lastDay = todayKey(); UI.wkDay = null; } UI.seed = Math.floor(Math.random() * 1000); loadFact(); render(); flush(); } });

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
render(); loadFact(); flush();
