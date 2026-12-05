import React, { useState, useEffect, useRef } from 'react';
import {
  Skull, HeartPulse, Search, Users, Crosshair, Drama, Volume2, VolumeX, ScrollText, Moon, Sun, Eye, EyeOff, Play, Pause, SkipForward,
  Plus, Minus, X, RotateCcw, Shuffle, Timer, Gavel, Check, ChevronRight, UserPlus, Scale, Settings2, Vote, Crown,
} from 'lucide-react';

/* ---------- Static data ---------- */

const ROLES = {
  mafia: {
    name: 'Mafia', team: 'mafia', Icon: Skull,
    text: 'text-red-500', ring: 'border-red-500/60', soft: 'bg-red-500/15', solid: 'bg-red-600',
    blurb: 'Each night, pick someone to eliminate with your team. By day, blend in and steer the vote away from yourselves.',
  },
  doctor: {
    name: 'Doctor', team: 'town', Icon: HeartPulse,
    text: 'text-emerald-400', ring: 'border-emerald-400/60', soft: 'bg-emerald-400/15', solid: 'bg-emerald-600',
    blurb: 'Each night, protect one living player. If the Mafia targets them, they survive. You may protect yourself.',
  },
  detective: {
    name: 'Detective', team: 'town', Icon: Search,
    text: 'text-amber-400', ring: 'border-amber-400/60', soft: 'bg-amber-400/15', solid: 'bg-amber-500',
    blurb: 'Each night, investigate one player and learn whether they are Mafia. Share what you know carefully.',
  },
  villager: {
    name: 'Villager', team: 'town', Icon: Users,
    text: 'text-slate-200', ring: 'border-slate-400/50', soft: 'bg-slate-400/10', solid: 'bg-slate-600',
    blurb: 'You have no night power. Listen, question, and vote out the Mafia before they outnumber the town.',
  },
  hunter: {
    name: 'Hunter', team: 'town', Icon: Crosshair,
    text: 'text-sky-300', ring: 'border-sky-300/60', soft: 'bg-sky-300/15', solid: 'bg-sky-600',
    blurb: 'You sleep like a Villager. But if you die, by night or by vote, you take one player down with you. Choose well.',
  },
  joker: {
    name: 'Joker', team: 'joker', Icon: Drama,
    text: 'text-violet-400', ring: 'border-violet-400/60', soft: 'bg-violet-400/15', solid: 'bg-violet-600',
    blurb: 'You play for yourself. Get the town to vote you out during the day and you win alone. Being killed at night does not count.',
  },
};
const NOTE_ROLES = ['villager', 'hunter', 'joker'];
const article = (role) => (role === 'mafia' ? 'Mafia' : `${/^[aeiou]/i.test(ROLES[role].name) ? 'an' : 'a'} ${ROLES[role].name}`);

const SAMPLE_NAMES = ['Ava', 'Ben', 'Chloe', 'Diego', 'Elena', 'Felix', 'Grace', 'Hugo', 'Iris', 'Jonah', 'Kira', 'Leo', 'Maya', 'Nico', 'Olive'];
const DISCUSSION_OPTIONS = [60, 120, 180, 300, 480];
const MIN_PLAYERS = 4;
const MAX_PLAYERS = 15;

function balance(n) {
  const mafia = n <= 5 ? 1 : n <= 8 ? 2 : n <= 11 ? 3 : 4;
  return { mafia, doctor: n >= 4 ? 1 : 0, detective: n >= 5 ? 1 : 0, hunter: n >= 7 ? 1 : 0, joker: n >= 9 ? 1 : 0 };
}

function shuffle(arr) {
  const a = arr.slice();
  const rnd = (max) => {
    try { const u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] % max; } catch (e) { return Math.floor(Math.random() * max); }
  };
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function loadSaved() {
  try { return JSON.parse(localStorage.getItem('mafia-pnp-setup') || 'null'); } catch (e) { return null; }
}
function saveSetup(g) {
  try { localStorage.setItem('mafia-pnp-setup', JSON.stringify({ names: g.names, counts: g.counts, settings: g.settings })); } catch (e) { /* storage unavailable */ }
}

function freshGame() {
  const saved = loadSaved();
  const names = saved?.names?.length ? saved.names : SAMPLE_NAMES.slice(0, 8);
  return {
    phase: 'setup',
    names,
    usingSamples: !saved?.names?.length,
    counts: saved?.counts ? { hunter: 0, joker: 0, ...saved.counts } : balance(names.length),
    settings: { noRepeat: true, discussion: 180, voteMode: 'group', reveal: true, holdSec: 5, recap: true, vibrate: true, narrator: false, voice: '', ...(saved?.settings || {}) },
    players: [], pass: null, night: null, lastSaves: {}, findings: {},
    morning: null, timer: null, ballots: {}, verdict: null, winner: null, round: 0, log: [], shot: null,
  };
}

/* ---------- Game logic (mutates a draft copy) ---------- */

const byId = (d, id) => d.players.find((p) => p.id === id);
const living = (d) => d.players.filter((p) => p.alive);

function checkWin(d) {
  const m = living(d).filter((p) => p.role === 'mafia').length;
  const t = living(d).length - m;
  if (m === 0) return 'town';
  if (m >= t) return 'mafia';
  return null;
}

function dealRoles(d) {
  const { mafia, doctor, detective, hunter = 0, joker = 0 } = d.counts;
  const n = d.names.length;
  const bag = shuffle([
    ...Array(mafia).fill('mafia'), ...Array(doctor).fill('doctor'), ...Array(detective).fill('detective'),
    ...Array(hunter).fill('hunter'), ...Array(joker).fill('joker'),
    ...Array(Math.max(0, n - mafia - doctor - detective - hunter - joker)).fill('villager'),
  ]);
  d.players = d.names.map((name, i) => ({ id: i, name, role: bag[i], alive: true, fate: null }));
  d.lastSaves = {}; d.findings = {}; d.winner = null; d.morning = null; d.verdict = null; d.ballots = {}; d.log = []; d.shot = null;
  d.night = { n: 0 };
  d.round += 1;
  d.pass = { kind: 'reveal', order: d.players.map((p) => p.id), i: 0, shown: false };
  d.phase = 'reveal';
}

function startNight(d) {
  d.night = { n: (d.night?.n || 0) + 1, round: 1, votes: {}, runoff: {}, candidates: null, tally1: null, saves: {}, notes: {}, target: null, deadlock: false };
  d.pass = { kind: 'night', order: living(d).map((p) => p.id), i: 0, shown: false };
  d.phase = 'night';
}

function leadersOf(counts) {
  const top = Math.max(0, ...Object.values(counts));
  return top ? Object.keys(counts).filter((k) => counts[k] === top).map(Number) : [];
}

function endNightRound(d) {
  const nt = d.night;
  const counts = {};
  if (nt.round === 1) {
    Object.values(nt.votes).flat().forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
    nt.tally1 = counts;
    const lead = leadersOf(counts);
    if (lead.length > 1) {
      nt.round = 2; nt.candidates = lead; d.phase = 'nightTie';
      return;
    }
    nt.target = lead.length ? lead[0] : null;
  } else {
    Object.values(nt.runoff).forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
    const lead = leadersOf(counts);
    nt.target = lead.length === 1 ? lead[0] : null;
    nt.deadlock = lead.length !== 1;
  }
  resolveNight(d);
}

function startRunoff(d) {
  d.pass = { kind: 'night', order: living(d).map((p) => p.id), i: 0, shown: false };
  d.phase = 'night';
}

function resolveNight(d) {
  const nt = d.night;
  const t = nt.target;
  const saved = t != null && Object.values(nt.saves).includes(t);
  let victim = null;
  if (t != null && !saved) {
    const v = byId(d, t); v.alive = false; v.fate = `Killed on night ${nt.n}`; victim = t;
  }
  d.lastSaves = { ...nt.saves };
  const checks = [];
  Object.entries(d.findings).forEach(([det, list]) => list.filter((f) => f.n === nt.n).forEach((f) => checks.push({ det: Number(det), id: f.id, mafia: f.mafia })));
  // Anonymous recap. After a second round, a quiet night could be a save or a deadlock, so the line covers both.
  const recap = [];
  if (victim == null) {
    recap.push(nt.round === 2 ? 'No one was taken. Either the Doctor stepped in, or the Mafia never agreed.' : 'The Doctor saved a life tonight.');
  }
  if (checks.length) recap.push(checks.some((c) => c.mafia) ? 'The Detective found something tonight.' : "The Detective's search turned up nothing.");
  d.morning = { n: nt.n, victim, saved, recap };
  d.log.push({ t: 'night', n: nt.n, votes: nt.votes, runoff: nt.round === 2 ? nt.runoff : null, candidates: nt.candidates, saves: nt.saves, checks, target: t, victim, saved, deadlock: !!nt.deadlock });
  d.shot = victim != null && byId(d, victim).role === 'hunter' ? { hunter: victim, after: 'night', target: null } : null;
  d.winner = d.shot ? null : checkWin(d);
  d.phase = 'dawn';
}

function hunterShoots(d, id) {
  const p = byId(d, id);
  p.alive = false;
  p.fate = `Shot by the Hunter, ${d.shot.after === 'night' ? 'morning' : 'day'} ${d.night.n}`;
  d.shot.target = id;
  d.log.push({ t: 'shot', n: d.night.n, hunter: d.shot.hunter, target: id });
  d.winner = checkWin(d);
  d.phase = 'shot';
}

function afterDeaths(d, from) {
  if (d.winner) d.phase = 'over';
  else if (d.shot && d.shot.target == null) d.phase = 'hunter';
  else if (from === 'night') startDay(d);
  else startNight(d);
}

function startDay(d) {
  d.timer = { left: d.settings.discussion, running: true };
  d.phase = 'day';
}

function startVote(d) {
  d.ballots = {};
  d.voteSel = null;
  if (d.settings.voteMode === 'secret') {
    d.pass = { kind: 'ballot', order: living(d).map((p) => p.id), i: 0, shown: false };
    d.phase = 'ballot';
  } else {
    d.phase = 'vote';
  }
}

function eliminate(d, id) {
  const p = id != null ? byId(d, id) : null;
  if (p) { p.alive = false; p.fate = `Voted out on day ${d.night.n}`; }
  d.verdict = { out: id, n: d.night.n };
  d.voteSel = null;
  d.log.push({ t: 'day', n: d.night.n, out: id, tally: d.phase === 'tally' ? d.tally : null });
  d.shot = p && p.role === 'hunter' ? { hunter: id, after: 'day', target: null } : null;
  d.winner = p && p.role === 'joker' ? 'joker' : d.shot ? null : checkWin(d);
  d.phase = 'verdict';
}

function tally(d) {
  const counts = {};
  let abstain = 0;
  Object.values(d.ballots).forEach((v) => { if (v == null) abstain++; else counts[v] = (counts[v] || 0) + 1; });
  const rows = Object.entries(counts).map(([id, c]) => ({ id: Number(id), c })).sort((a, b) => b.c - a.c);
  const top = rows[0]?.c || 0;
  const leaders = rows.filter((r) => r.c === top).map((r) => r.id);
  d.tally = { rows, abstain, leaders: top ? leaders : [] };
  d.phase = 'tally';
}

function advancePass(d) {
  d.pass.i += 1;
  d.pass.shown = false;
  if (d.pass.i < d.pass.order.length) return;
  if (d.pass.kind === 'reveal') d.phase = 'revealDone';
  else if (d.pass.kind === 'night') endNightRound(d);
  else if (d.pass.kind === 'ballot') tally(d);
}

/* ---------- Narrator (Web Speech API, on-device voices only) ---------- */

const NOVELTY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Ralph|Junior|Kathy|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;
const MS_RANK = ['Christopher', 'Guy', 'Roger', 'Ryan', 'Thomas', 'Andrew', 'Brian', 'Eric', 'Steffan'];
const APPLE_RANK = ['Evan', 'Nathan', 'Daniel', 'Arthur', 'Tom', 'Oliver', 'Aaron', 'Gordon', 'Alex', 'Lee', 'Rishi'];
const ANDROID_RANK = ['en-us-x-iom', 'en-us-x-iol', 'en-us-x-tpd', 'en-gb-x-rjs', 'en-gb-x-gbb', 'en-gb-x-gbd'];

function voiceScore(v) {
  const n = v.name;
  if (NOVELTY.test(n) || /espeak/i.test(n)) return -100;
  const ms = MS_RANK.findIndex((k) => n.includes(`Microsoft ${k}`) && /Natural/.test(n));
  if (ms >= 0) return 100 - ms;
  const gn = n.match(/Google (US|UK) English (\d) \(Natural\)/);
  if (gn && ['US4', 'US3', 'US6', 'UK1', 'UK3', 'UK5'].includes(gn[1] + gn[2])) return 80 - ['US4', 'US3', 'US6', 'UK1', 'UK3', 'UK5'].indexOf(gn[1] + gn[2]);
  const an = ANDROID_RANK.findIndex((k) => n.toLowerCase().includes(k) || (v.voiceURI || '').toLowerCase().includes(k));
  if (an >= 0) return 80 - an;
  const ap = APPLE_RANK.findIndex((k) => new RegExp(`^${k}( |$|\\()`).test(n));
  if (ap >= 0) return 60 - ap + (/Premium/i.test(n) ? 20 : /Enhanced/i.test(n) ? 12 : 0);
  if (n === 'Google UK English Male') return 70;
  if (/\bmale\b/i.test(n) && !/female/i.test(n)) return 30;
  return 5;
}

const Narrator = {
  voices: [],
  queue: [],
  timer: null,
  init(onChange) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    const load = () => {
      const all = window.speechSynthesis.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang));
      this.voices = all.sort((a, b) => voiceScore(b) - voiceScore(a));
      onChange?.(this.voices.map((v) => v.name));
    };
    load();
    try { window.speechSynthesis.addEventListener('voiceschanged', load); } catch (e) { window.speechSynthesis.onvoiceschanged = load; }
    return true;
  },
  pick(name) { return this.voices.find((v) => v.name === name) || this.voices.find((v) => voiceScore(v) > 0) || this.voices[0] || null; },
  stop() {
    clearTimeout(this.timer);
    this.queue = [];
    try { window.speechSynthesis.cancel(); } catch (e) { /* unsupported */ }
  },
  // parts: strings are spoken, numbers are pauses in ms
  say(parts, voiceName) {
    if (!('speechSynthesis' in window)) return;
    this.stop();
    const voice = this.pick(voiceName);
    // Microsoft natural voices ignore pitch, so they get only a slower rate; other voices are lowered for weight.
    const natural = voice && /Natural|Premium|Enhanced/.test(voice.name);
    this.queue = parts.slice();
    const next = () => {
      if (!this.queue.length) return;
      const part = this.queue.shift();
      if (typeof part === 'number') { this.timer = setTimeout(next, part); return; }
      const u = new SpeechSynthesisUtterance(part);
      if (voice) { u.voice = voice; u.lang = voice.lang; }
      u.pitch = natural ? 0.9 : 0.75;
      u.rate = natural ? 0.9 : 0.85;
      u.volume = 1;
      u.onend = () => { this.timer = setTimeout(next, 180); };
      u.onerror = () => { this.timer = setTimeout(next, 0); };
      window.speechSynthesis.speak(u);
    };
    next();
  },
};

function script(g) {
  const nm = (id) => byId(g, id)?.name || '';
  const n = g.night?.n;
  const roleLine = (p) => (g.settings.reveal ? [700, `${p.name} was ${article(p.role)}.`] : []);
  switch (g.phase) {
    case 'reveal': return ['Welcome to the city.', 700, 'Every one of you is hiding something.', 600, 'Pass the phone.', 300, 'Learn who you are.', 300, 'And tell no one.'];
    case 'night': return g.night.round === 1 ? [`Night ${n}.`, 800, 'The city sleeps.', 700, 'But not everyone is sleeping.', 700, 'Pass the phone.', 300, 'Keep your voices down.'] : null;
    case 'nightTie': return ['The night is not over.', 700, 'The phone goes around once more.'];
    case 'dawn': return ['Morning breaks over the city.', 600, 'Put the phone where everyone can see it.'];
    case 'morning': {
      const v = g.morning.victim != null ? byId(g, g.morning.victim) : null;
      return v ? ['Last night,', 900, 'the Mafia came for', 700, `${v.name}.`, ...roleLine(v)] : ['Last night,', 900, 'nobody was taken.', 600, 'Someone got lucky.', 500, "Don't count on it twice."];
    }
    case 'hunter': return [`${nm(g.shot.hunter)} was the Hunter.`, 700, 'And the Hunter does not go quietly.', 600, 'Choose your target.'];
    case 'shot': { const v = byId(g, g.shot.target); return ['A shot rings out.', 900, `${v.name} is down.`, ...roleLine(v)]; }
    case 'day': return [`Day ${n}.`, 600, `You have ${Math.round(g.settings.discussion / 60)} minute${g.settings.discussion === 60 ? '' : 's'}.`, 600, 'One of you is lying.', 500, 'Find them.'];
    case 'vote': case 'ballot': return ['Talk is over.', 500, 'The town must decide.'];
    case 'tally': return ['The ballots are in.'];
    case 'verdict': {
      const v = g.verdict.out != null ? byId(g, g.verdict.out) : null;
      if (!v) return ['The town could not agree.', 600, 'Everyone lives.', 400, 'For now.'];
      if (v.role === 'joker') return ['The town has spoken.', 900, `${v.name}.`, 800, 'was the Joker.', 800, 'And the Joker laughs last.'];
      return ['The town has spoken.', 900, `${v.name},`, 600, 'you are out.', ...roleLine(v)];
    }
    case 'over':
      if (g.winner === 'town') return ["It's over.", 800, 'The last of the Mafia is gone.', 600, 'The city can sleep again.'];
      if (g.winner === 'mafia') return ["It's over.", 800, 'The town fought.', 500, 'And the town lost.', 700, 'This city belongs to the Mafia now.'];
      return ["It's over.", 800, 'Nobody saw it coming.', 600, 'The Joker wins.'];
    default: return null;
  }
}

function buzz(g, pattern = 60) {
  if (!g.settings.vibrate) return;
  try { navigator.vibrate?.(pattern); } catch (e) { /* unsupported */ }
}

/* ---------- Small UI pieces ---------- */

const btnBase = 'inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[.98] disabled:opacity-40 disabled:pointer-events-none focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300';

function Btn({ kind = 'primary', className = '', children, ...rest }) {
  const k = {
    primary: 'bg-red-600 hover:bg-red-500 text-white min-h-[60px] px-6 text-lg shadow-lg shadow-red-950/40',
    town: 'bg-emerald-600 hover:bg-emerald-500 text-white min-h-[60px] px-6 text-lg',
    gold: 'bg-amber-400 hover:bg-amber-300 text-stone-950 min-h-[60px] px-6 text-lg',
    ghost: 'bg-white/5 hover:bg-white/10 border border-white/10 text-slate-100 min-h-[48px] px-4',
    quiet: 'text-slate-300 hover:text-white min-h-[44px] px-3',
  }[kind];
  return <button type="button" className={`${btnBase} ${k} ${className}`} {...rest}>{children}</button>;
}

function Card({ title, icon: I, right, children, className = '' }) {
  return (
    <section className={`rounded-3xl border border-white/10 bg-[#15171d]/90 p-4 sm:p-5 ${className}`}>
      {title && (
        <div className="mb-3 flex items-center gap-2">
          {I && <I size={18} className="text-slate-400" />}
          <h2 className="text-[15px] font-semibold text-slate-200">{title}</h2>
          <div className="ml-auto">{right}</div>
        </div>
      )}
      {children}
    </section>
  );
}

function Toggle({ id, on, onChange, label, hint }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 py-2">
      <span className="flex-1">
        <span className="block text-[16px] text-slate-100">{label}</span>
        {hint && <span className="block text-[13px] text-slate-400">{hint}</span>}
      </span>
      <button id={id} type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)}
        className={`relative mt-1 h-8 w-14 flex-none rounded-full transition ${on ? 'bg-emerald-500' : 'bg-slate-600'} focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-7' : 'left-1'}`} />
      </button>
    </label>
  );
}

function Segment({ value, options, onChange, label }) {
  return (
    <div className="py-2">
      <div className="mb-2 text-[16px] text-slate-100">{label}</div>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.v} type="button" onClick={() => onChange(o.v)}
            className={`min-h-[44px] flex-1 rounded-xl border px-3 text-[15px] font-medium transition ${value === o.v ? 'border-amber-400 bg-amber-400/15 text-amber-200' : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Stepper({ role, value, onChange, min = 0, max }) {
  const r = ROLES[role];
  return (
    <div className="flex items-center gap-3 py-2">
      <span className={`grid h-11 w-11 flex-none place-items-center rounded-xl ${r.soft}`}><r.Icon size={22} className={r.text} /></span>
      <span className="flex-1 text-[16px] text-slate-100">{r.name}</span>
      <button type="button" aria-label={`Fewer ${r.name}`} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}
        className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-white/5 disabled:opacity-30"><Minus size={18} /></button>
      <span className="w-8 text-center text-xl font-bold tabular-nums">{value}</span>
      <button type="button" aria-label={`More ${r.name}`} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}
        className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-white/5 disabled:opacity-30"><Plus size={18} /></button>
    </div>
  );
}

function RoleBadge({ role, small }) {
  const r = ROLES[role];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border ${r.ring} ${r.soft} ${small ? 'px-2 py-0.5 text-[13px]' : 'px-3 py-1 text-sm'} font-semibold ${r.text}`}>
      <r.Icon size={small ? 13 : 15} />{r.name}
    </span>
  );
}

function PickGrid({ options, sel, onSel, accent, locked }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {options.map((o) => {
        const on = sel === o.id;
        return (
          <button key={o.id} type="button" disabled={o.disabled || locked} onClick={() => onSel(on ? null : o.id)}
            className={`min-h-[64px] rounded-2xl border-2 px-3 py-2 text-left transition ${on ? accent : 'border-white/10 bg-white/5 hover:bg-white/10'} disabled:opacity-35`}>
            <span className="block truncate text-[17px] font-semibold">{o.name}</span>
            {o.note && <span className="block truncate text-[13px] text-slate-300">{o.note}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Screens ---------- */

function PassScreen({ name, label, step, total, onReveal }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { const t = setTimeout(() => setArmed(true), 450); return () => clearTimeout(t); }, [name, step]);
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-between bg-[#07080a] px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(28px,env(safe-area-inset-top))] text-center">
      <div className="text-[14px] font-medium text-slate-400">{label} · {step} of {total}</div>
      <div className="flex flex-col items-center">
        <Moon size={44} className="mb-6 text-slate-500" />
        <div className="text-lg text-slate-400">Pass the phone to</div>
        <div className="font-display mt-2 max-w-full break-words text-[clamp(44px,14vw,80px)] font-black leading-[1.05] text-white">{name}</div>
        <p className="mt-5 max-w-xs text-[16px] text-slate-400">Everyone else, look away. Only {name} should see the next screen.</p>
      </div>
      <Btn kind="ghost" disabled={!armed} onClick={onReveal} className="mb-2 w-full max-w-sm !min-h-[72px] !text-xl !border-white/20">
        <Eye size={24} /> Tap to Reveal My Screen
      </Btn>
    </div>
  );
}

function DoneBar({ onDone, disabled, last, hint, wait = 0 }) {
  return (
    <div className="sticky bottom-0 -mx-4 mt-6 bg-gradient-to-t from-[#0c0d10] via-[#0c0d10] to-transparent px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-6">
      {hint && <p className="mb-2 text-center text-[14px] text-slate-400">{hint}</p>}
      <Btn kind="gold" className="w-full" disabled={disabled} onClick={onDone}>
        <EyeOff size={22} /> {last ? 'Done — Hide Screen' : 'Done — Hide Screen & Pass'}
      </Btn>
    </div>
  );
}

function RevealTurn({ g, p, onDone, last }) {
  const r = ROLES[p.role];
  const mates = g.players.filter((x) => x.role === 'mafia' && x.id !== p.id);
  return (
    <div className="flex min-h-full flex-col">
      <div className={`mt-4 rounded-3xl border-2 ${r.ring} bg-[#15171d] p-6 text-center`}>
        <div className={`mx-auto grid h-24 w-24 place-items-center rounded-full ${r.soft}`}><r.Icon size={52} className={r.text} /></div>
        <div className="mt-5 text-slate-400">{p.name}, you are</div>
        <div className={`font-display text-[clamp(44px,13vw,68px)] font-black leading-[1.05] ${r.text}`}>{r.name}</div>
        <div className={`mt-2 text-[14px] font-semibold ${r.team === 'mafia' ? 'text-red-400' : 'text-emerald-400'}`}>
          {r.team === 'mafia' ? 'Team Mafia' : 'Team Town'}
        </div>
        <p className="mx-auto mt-4 max-w-sm text-[16px] leading-relaxed text-slate-300">{r.blurb}</p>
      </div>
      {p.role === 'mafia' && (
        <Card title="Your fellow Mafia" icon={Skull} className="mt-4 !border-red-500/30">
          {mates.length ? (
            <div className="flex flex-wrap gap-2">{mates.map((m) => <span key={m.id} className="rounded-full bg-red-500/15 px-3 py-1.5 text-[16px] font-semibold text-red-300">{m.name}</span>)}</div>
          ) : <p className="text-slate-300">You work alone this game.</p>}
        </Card>
      )}
      <div className="flex-1" />
      <DoneBar onDone={onDone} last={last} hint="Memorise your role, then hide it." />
    </div>
  );
}

function useHold(seconds) {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!seconds) return undefined;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [seconds]);
  return Math.max(0, Math.ceil((start + seconds * 1000 - now) / 1000));
}

function SuspicionNote({ g, p, note, setNote, again }) {
  const opts = living(g).filter((x) => x.id !== p.id).map((x) => ({ id: x.id, name: x.name }));
  return (
    <>
      <h2 className="font-display text-[34px] font-black leading-[1.05] text-slate-100">{again ? 'The night goes on' : 'You are sleeping soundly'}</h2>
      <p className="mt-2 text-[16px] text-slate-300">
        {again ? 'The phone is going around once more. Keep your suspicion note or change it.' : 'Leave an anonymous suspicion note: who do you trust least right now?'}
      </p>
      <div className="mt-4 rounded-3xl border border-white/10 bg-gradient-to-b from-[#121a2b] to-[#101318] p-3">
        <div className="mb-2 flex items-center gap-2 text-[14px] text-slate-300"><Eye size={16} className="text-slate-400" /> Suspicion note</div>
        <PickGrid options={opts} sel={note} onSel={setNote} accent="border-slate-300 bg-white/15 text-white" />
        <p className="mt-3 text-[13px] text-slate-400">Notes are counted, never named. The morning shows the town mood.</p>
      </div>
    </>
  );
}

function NightTurn({ g, p, onDone, last }) {
  const nt = g.night;
  const round = nt.round;
  const [sel, setSel] = useState(null);
  const [votes, setVotes] = useState([]);
  const [result, setResult] = useState(null);
  const [note, setNote] = useState(nt.notes[p.id] ?? null);
  const wait = useHold(g.settings.holdSec);
  const alive = living(g);
  const role = p.role;

  let body = null;
  let ready = false;
  let action = null;

  if (role === 'mafia') {
    const mates = g.pass.order.map((id) => byId(g, id)).filter((x) => x.role === 'mafia' && x.alive && x.id !== p.id);
    if (round === 1 && mates.length === 0) {
      body = (
        <>
          <h2 className="font-display text-[34px] font-black leading-[1.05] text-red-500">Choose a target</h2>
          <p className="mt-2 text-[16px] text-slate-300">You are the last Mafia member standing. Your choice is final.</p>
          <div className="mt-4">
            <PickGrid options={alive.filter((x) => x.role !== 'mafia').map((x) => ({ id: x.id, name: x.name }))}
              sel={sel} onSel={setSel} accent="border-red-500 bg-red-500/20 text-white" />
          </div>
        </>
      );
      ready = sel != null;
      action = (d) => { d.night.votes[p.id] = [sel]; };
    } else if (round === 1) {
      const targets = alive.filter((x) => x.role !== 'mafia');
      const count = (id) => votes.filter((v) => v === id).length;
      body = (
        <>
          <h2 className="font-display text-[34px] font-black leading-[1.05] text-red-500">Cast your 2 votes</h2>
          <p className="mt-2 text-[16px] text-slate-300">
            Tap a player to give them a vote. Tap the same player twice to put both votes on them. The player with the most Mafia votes is eliminated. A tie sends the phone around again.
          </p>
          {mates.length > 0 && (
            <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-3">
              <div className="mb-1 text-[13px] font-semibold text-red-300">Your team's votes so far</div>
              {mates.map((m) => {
                const v = nt.votes[m.id];
                return <div key={m.id} className="flex justify-between gap-3 py-1 text-[16px]"><span>{m.name}</span><span className="text-right text-slate-300">{v ? v.map((t) => byId(g, t).name).join(' + ') : 'not voted yet'}</span></div>;
              })}
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {targets.map((x) => {
              const c = count(x.id);
              return (
                <button key={x.id} type="button" disabled={votes.length >= 2 && !c} onClick={() => votes.length < 2 && setVotes([...votes, x.id])}
                  className={`min-h-[64px] rounded-2xl border-2 px-3 py-2 text-left transition ${c ? 'border-red-500 bg-red-500/20 text-white' : 'border-white/10 bg-white/5 hover:bg-white/10'} disabled:opacity-35`}>
                  <span className="block truncate text-[17px] font-semibold">{x.name}</span>
                  <span className="block text-[13px] text-red-200">{c ? `${c} vote${c > 1 ? 's' : ''}` : ' '}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-[15px] text-slate-300">{2 - votes.length} vote{2 - votes.length === 1 ? '' : 's'} left</span>
            <Btn kind="ghost" className="!min-h-[44px]" disabled={!votes.length} onClick={() => setVotes([])}><RotateCcw size={16} /> Clear votes</Btn>
          </div>
        </>
      );
      ready = votes.length === 2;
      action = (d) => { d.night.votes[p.id] = votes; };
    } else {
      body = (
        <>
          <h2 className="font-display text-[34px] font-black leading-[1.05] text-red-500">Break the tie</h2>
          <p className="mt-2 text-[16px] text-slate-300">
            Round 1 ended in a tie between {nt.candidates.map((id) => byId(g, id).name).join(' and ')}. Give one vote to one of them. If your team ties again, no one is killed tonight.
          </p>
          {mates.length > 0 && (
            <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-3">
              <div className="mb-1 text-[13px] font-semibold text-red-300">Your team's round 2 votes so far</div>
              {mates.map((m) => {
                const v = nt.runoff[m.id];
                return <div key={m.id} className="flex justify-between gap-3 py-1 text-[16px]"><span>{m.name}</span><span className="text-slate-300">{v != null ? byId(g, v).name : 'not voted yet'}</span></div>;
              })}
            </div>
          )}
          <div className="mt-4">
            <PickGrid options={nt.candidates.map((id) => ({ id, name: byId(g, id).name, note: `${nt.tally1[id]} vote${nt.tally1[id] === 1 ? '' : 's'} in round 1` }))}
              sel={sel} onSel={setSel} accent="border-red-500 bg-red-500/20 text-white" />
          </div>
        </>
      );
      ready = sel != null;
      action = (d) => { d.night.runoff[p.id] = sel; };
    }
  } else if (round === 2 || NOTE_ROLES.includes(role)) {
    body = <SuspicionNote g={g} p={p} note={note} setNote={setNote} again={round === 2} />;
    ready = note != null;
    action = (d) => { d.night.notes[p.id] = note; };
  } else if (role === 'doctor') {
    const prev = g.lastSaves[p.id];
    body = (
      <>
        <h2 className="font-display text-[34px] font-black leading-[1.05] text-emerald-400">Choose who to protect</h2>
        <p className="mt-2 text-[16px] text-slate-300">If the Mafia targets this player tonight, they survive. You may protect yourself.
          {g.settings.noRepeat && prev != null ? ' You cannot protect the same person two nights in a row.' : ''}</p>
        <div className="mt-4">
          <PickGrid options={alive.map((x) => {
            const blocked = g.settings.noRepeat && prev === x.id;
            return { id: x.id, name: x.id === p.id ? `${x.name} (you)` : x.name, disabled: blocked, note: blocked ? 'Protected last night' : null };
          })} sel={sel} onSel={setSel} accent="border-emerald-400 bg-emerald-400/20 text-white" />
        </div>
      </>
    );
    ready = sel != null;
    action = (d) => { d.night.saves[p.id] = sel; };
  } else {
    const past = g.findings[p.id] || [];
    body = (
      <>
        <h2 className="font-display text-[34px] font-black leading-[1.05] text-amber-400">Choose who to investigate</h2>
        <p className="mt-2 text-[16px] text-slate-300">You will learn right away whether they are Mafia.</p>
        {result ? (
          <div className={`mt-5 rounded-3xl border-2 p-6 text-center ${result.mafia ? 'border-red-500 bg-red-500/15' : 'border-emerald-400 bg-emerald-400/10'}`}>
            <div className="text-lg text-slate-300">{byId(g, result.id).name} is</div>
            <div className={`font-display text-[clamp(44px,13vw,64px)] font-black leading-[1.05] ${result.mafia ? 'text-red-500' : 'text-emerald-400'}`}>{result.mafia ? 'MAFIA' : 'NOT MAFIA'}</div>
          </div>
        ) : (
          <div className="mt-4">
            <PickGrid options={alive.filter((x) => x.id !== p.id).map((x) => {
              const known = past.find((f) => f.id === x.id);
              return { id: x.id, name: x.name, note: known ? `Checked: ${known.mafia ? 'Mafia' : 'not Mafia'}` : null };
            })} sel={sel} onSel={setSel} accent="border-amber-400 bg-amber-400/20 text-white" />
            <Btn kind="ghost" className="mt-3 w-full !border-amber-400/40 !text-amber-200" disabled={sel == null}
              onClick={() => setResult({ id: sel, mafia: byId(g, sel).role === 'mafia' })}>
              <Search size={20} /> Investigate
            </Btn>
          </div>
        )}
        {past.length > 0 && (
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="mb-1 text-[13px] font-semibold text-amber-300">Your earlier findings</div>
            {past.map((f, i) => <div key={i} className="flex justify-between gap-3 py-0.5 text-[15px]"><span>Night {f.n}: {byId(g, f.id).name}</span><span className={f.mafia ? 'text-red-400' : 'text-emerald-400'}>{f.mafia ? 'Mafia' : 'Not Mafia'}</span></div>)}
          </div>
        )}
      </>
    );
    ready = result != null;
    action = (d) => { (d.findings[p.id] = d.findings[p.id] || []).push({ n: d.night.n, id: result.id, mafia: result.mafia }); };
  }

  const hint = !ready
    ? (role === 'mafia' ? (round === 1 ? (living(g).filter((x) => x.role === 'mafia').length === 1 ? 'Choose a target to continue.' : 'Cast both votes to continue.') : 'Vote to continue.')
      : role === 'detective' && round === 1 ? 'Pick a player and investigate to continue.'
        : round === 2 || NOTE_ROLES.includes(role) ? 'Leave a note to continue.' : 'Make your choice to continue.')
    : wait > 0 ? `Keep the phone a little longer. You can hide the screen in ${wait}s.` : null;

  return (
    <div className="flex min-h-full flex-col">
      <div className="mt-2 flex items-center gap-2 text-[14px] text-slate-400">
        <span>{p.name}</span><span className="text-slate-600">/</span><RoleBadge role={role} small />
        {round === 2 && <span className="ml-auto text-slate-400">Round 2</span>}
      </div>
      <div className="mt-3">{body}</div>
      <div className="flex-1" />
      <DoneBar disabled={!ready || wait > 0} last={last} onDone={() => onDone(action)} hint={hint} wait={wait} />
    </div>
  );
}

function BallotTurn({ g, p, onDone, last }) {
  const [sel, setSel] = useState(undefined);
  const opts = living(g).filter((x) => x.id !== p.id).map((x) => ({ id: x.id, name: x.name }));
  return (
    <div className="flex min-h-full flex-col">
      <h2 className="mt-3 font-display text-[34px] font-black leading-[1.05]">Your secret vote, {p.name}</h2>
      <p className="mt-2 text-[16px] text-slate-300">Choose who you want to eliminate. Only the totals are shown afterwards.</p>
      <div className="mt-4"><PickGrid options={opts} sel={sel ?? null} onSel={(v) => setSel(v ?? undefined)} accent="border-red-500 bg-red-500/20 text-white" /></div>
      <Btn kind="ghost" className={`mt-3 w-full ${sel === null ? '!border-amber-400 !bg-amber-400/15 !text-amber-200' : ''}`} onClick={() => setSel(sel === null ? undefined : null)}>
        <Scale size={18} /> Abstain
      </Btn>
      <div className="flex-1" />
      <DoneBar disabled={sel === undefined} last={last} onDone={() => onDone((d) => { d.ballots[p.id] = sel; })} hint={sel === undefined ? 'Vote or abstain to continue.' : null} />
    </div>
  );
}

function BigReveal({ kicker, name, sub, tone, children }) {
  const [shown, setShown] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShown(true), 1600); return () => clearTimeout(t); }, []);
  return (
    <div className="flex min-h-full flex-col" onClick={() => setShown(true)}>
      <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
        <div className="text-[clamp(20px,5.5vw,28px)] text-slate-300">{kicker}</div>
        <div className={`mt-4 transition-all duration-700 ${shown ? 'opacity-100 blur-0 scale-100' : 'opacity-0 blur-md scale-95'} motion-reduce:transition-none`}>
          <div className={`font-display break-words text-[clamp(48px,15vw,96px)] font-black leading-[1.05] ${tone}`}>{name}</div>
          {sub && <div className="mt-4">{sub}</div>}
        </div>
        {!shown && <div className="mt-8 animate-pulse text-slate-500">Tap to reveal now</div>}
      </div>
      <div className={`${shown ? 'opacity-100' : 'pointer-events-none opacity-0'} transition-opacity duration-500`}>{children}</div>
    </div>
  );
}

function Recap({ g }) {
  if (!g.settings.recap || !g.morning.recap?.length) return null;
  return (
    <section className="mb-3 rounded-3xl border border-amber-400/25 bg-amber-400/[.06] p-4 text-left">
      <div className="flex items-center gap-2"><ScrollText size={18} className="text-amber-300" /><h2 className="text-[15px] font-semibold text-amber-100">Night recap</h2></div>
      <ul className="mt-2 flex flex-col gap-1.5">{g.morning.recap.map((r, i) => <li key={i} className="text-[17px] leading-snug text-slate-100">{r}</li>)}</ul>
    </section>
  );
}

function GameLog({ g }) {
  const nm = (id) => byId(g, id)?.name || '?';
  const Row = ({ children }) => <li className="py-1 text-[15px] leading-snug text-slate-300">{children}</li>;
  return (
    <Card title="Game log" icon={ScrollText} className="mt-4">
      <ol className="flex flex-col gap-4">
        {g.log.map((e, i) => {
          if (e.t === 'night') {
            return (
              <li key={i}>
                <div className="mb-1 flex items-center gap-2 font-semibold text-slate-100"><Moon size={16} className="text-slate-400" /> Night {e.n}</div>
                <ul className="border-l border-white/10 pl-3">
                  {Object.entries(e.votes).map(([m, v]) => <Row key={`v${m}`}><span className="text-red-400">{nm(Number(m))}</span> voted for {v.map(nm).join(' and ')}</Row>)}
                  {e.runoff && <Row>Tie between {e.candidates.map(nm).join(' and ')}, so a second round: {Object.entries(e.runoff).map(([m, v]) => `${nm(Number(m))} chose ${nm(v)}`).join(', ')}</Row>}
                  {Object.entries(e.saves).map(([doc, t]) => <Row key={`s${doc}`}><span className="text-emerald-400">{nm(Number(doc))}</span> protected {nm(t)}</Row>)}
                  {e.checks.map((c, k) => <Row key={`c${k}`}><span className="text-amber-400">{nm(c.det)}</span> investigated {nm(c.id)}: {c.mafia ? 'Mafia' : 'not Mafia'}</Row>)}
                  <Row><span className="font-semibold text-slate-100">{e.victim != null ? `${nm(e.victim)} was killed.` : e.deadlock ? 'The Mafia could not agree. No kill.' : e.saved ? `${nm(e.target)} was saved by the Doctor.` : 'No kill.'}</span></Row>
                </ul>
              </li>
            );
          }
          if (e.t === 'day') {
            return (
              <li key={i}>
                <div className="mb-1 flex items-center gap-2 font-semibold text-slate-100"><Sun size={16} className="text-slate-400" /> Day {e.n}</div>
                <ul className="border-l border-white/10 pl-3">
                  {e.tally && <Row>Secret ballot: {e.tally.rows.map((r) => `${nm(r.id)} ${r.c}`).join(', ') || 'no votes'}{e.tally.abstain ? `, ${e.tally.abstain} abstained` : ''}</Row>}
                  <Row><span className="font-semibold text-slate-100">{e.out != null ? `${nm(e.out)} was voted out.` : 'No one was voted out.'}</span></Row>
                </ul>
              </li>
            );
          }
          return (
            <li key={i}>
              <div className="mb-1 flex items-center gap-2 font-semibold text-slate-100"><Crosshair size={16} className="text-sky-300" /> Hunter's shot</div>
              <ul className="border-l border-white/10 pl-3"><Row>{nm(e.hunter)} took down {nm(e.target)}.</Row></ul>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function TownMood({ g }) {
  const counts = {};
  Object.values(g.night.notes || {}).forEach((t) => { if (byId(g, t)?.alive) counts[t] = (counts[t] || 0) + 1; });
  const rows = Object.entries(counts).map(([id, c]) => ({ id: Number(id), c })).sort((a, b) => b.c - a.c).slice(0, 3);
  const max = rows[0]?.c || 1;
  return (
    <section className="mb-4 rounded-3xl border border-white/10 bg-[#15171d]/90 p-4 text-left">
      <div className="flex items-center gap-2"><Eye size={18} className="text-slate-400" /><h2 className="text-[15px] font-semibold text-slate-200">Town mood</h2></div>
      <p className="mt-1 text-[14px] text-slate-400">Most suspected in last night's anonymous notes</p>
      {rows.length ? (
        <div className="mt-3 flex flex-col gap-2">
          {rows.map((r) => (
            <div key={r.id} className="grid grid-cols-[minmax(0,7.5em)_minmax(0,1fr)_2.5em] items-center gap-3">
              <span className="truncate text-[18px] font-semibold">{byId(g, r.id).name}</span>
              <span className="h-6 overflow-hidden rounded-md bg-white/5"><span className="block h-full rounded-md bg-slate-400" style={{ width: `${(r.c / max) * 100}%` }} /></span>
              <span className="text-right text-lg font-bold tabular-nums">{r.c}</span>
            </div>
          ))}
        </div>
      ) : <p className="mt-2 text-slate-300">No notes point at a living player this morning.</p>}
    </section>
  );
}

function Roster({ g }) {
  const alive = living(g);
  const dead = g.players.filter((p) => !p.alive);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Card title={`Alive (${alive.length})`} icon={Users}>
        <div className="flex flex-wrap gap-2">{alive.map((p) => <span key={p.id} className="rounded-xl bg-emerald-400/10 px-3 py-2 text-[17px] font-semibold text-emerald-100">{p.name}</span>)}</div>
      </Card>
      <Card title={`Eliminated (${dead.length})`} icon={Skull}>
        {dead.length ? (
          <div className="flex flex-col gap-2">{dead.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[17px] text-slate-400 line-through decoration-red-500/70">{p.name}</span>
              {g.settings.reveal ? <RoleBadge role={p.role} small /> : <span className="text-[13px] text-slate-500">Role hidden</span>}
            </div>))}</div>
        ) : <p className="text-slate-400">No one yet.</p>}
      </Card>
    </div>
  );
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* ---------- App ---------- */

export default function App({ initial }) {
  const [g, setG] = useState(() => {
    if (initial && initial.phase) return { ...initial, timer: initial.timer ? { ...initial.timer, running: false } : initial.timer };
    return freshGame();
  });
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [voices, setVoices] = useState([]);
  const [speechOk, setSpeechOk] = useState(true);
  useEffect(() => { setSpeechOk(Narrator.init(setVoices)); }, []);
  useEffect(() => {
    if (!g.settings.narrator) { Narrator.stop(); return; }
    const lines = script(g);
    if (lines) Narrator.say(lines, g.settings.voice);
  }, [g.phase, g.night?.n, g.night?.round, g.settings.narrator]);
  useEffect(() => {
    if (g.phase === 'day' && g.timer?.left === 0) {
      buzz(g, [200, 100, 200]);
      if (g.settings.narrator) Narrator.say(['Time is up.'], g.settings.voice);
    }
  }, [g.phase, g.timer?.left === 0]);
  const toggleNarrator = (on) => {
    up((d) => { d.settings.narrator = on; });
    if (on) Narrator.say(['The narrator is here.'], g.settings.voice); else Narrator.stop();
  };
  const gRef = useRef(g);
  gRef.current = g;

  const up = (fn) => setG((prev) => { const d = typeof structuredClone === "function" ? structuredClone(prev) : JSON.parse(JSON.stringify(prev)); fn(d); return d; });

  useEffect(() => { window.claude?.hot?.snapshot?.(() => gRef.current); }, []);
  useEffect(() => { if (g.phase === 'setup') saveSetup(g); }, [g.phase, g.names, g.counts, g.settings]);
  useEffect(() => { window.scrollTo(0, 0); }, [g.phase, g.pass?.i, g.pass?.shown]);

  useEffect(() => {
    if (g.phase !== 'day' || !g.timer?.running) return undefined;
    const t = setInterval(() => up((d) => {
      if (d.phase !== 'day' || !d.timer.running) return;
      d.timer.left = Math.max(0, d.timer.left - 1);
      if (d.timer.left === 0) d.timer.running = false;
    }), 1000);
    return () => clearInterval(t);
  }, [g.phase, g.timer?.running]);

  const n = g.names.length;
  const { mafia, doctor, detective, hunter = 0, joker = 0 } = g.counts;
  const villagers = n - mafia - doctor - detective - hunter - joker;
  const problem = n < MIN_PLAYERS ? `Add at least ${MIN_PLAYERS} players.`
    : n > MAX_PLAYERS ? `The maximum is ${MAX_PLAYERS} players.`
      : mafia < 1 ? 'You need at least one Mafia member.'
        : villagers < 0 ? 'There are more roles than players.'
          : mafia >= n - mafia ? 'The Mafia must be outnumbered by the town at the start.' : null;

  const addName = () => {
    const v = nameInput.trim().slice(0, 18);
    if (!v || n >= MAX_PLAYERS) return;
    if (g.names.some((x) => x.toLowerCase() === v.toLowerCase())) return;
    up((d) => { d.names = d.usingSamples ? [v] : [...d.names, v]; d.usingSamples = false; });
    setNameInput('');
  };
  const dupe = nameInput.trim() && g.names.some((x) => x.toLowerCase() === nameInput.trim().toLowerCase());

  const phaseLabel = {
    reveal: 'Role reveal', revealDone: 'Role reveal', night: `Night ${g.night?.n}`, nightTie: `Night ${g.night?.n}`, dawn: `Night ${g.night?.n}`,
    morning: `Morning ${g.night?.n}`, day: `Day ${g.night?.n}`, vote: `Day ${g.night?.n} vote`, ballot: `Day ${g.night?.n} vote`,
    tally: `Day ${g.night?.n} vote`, verdict: `Day ${g.night?.n} vote`, hunter: "Hunter's shot", shot: "Hunter's shot", over: 'Game over',
  }[g.phase];

  /* Pass-and-play phases */
  if (g.pass && ['reveal', 'night', 'ballot'].includes(g.phase)) {
    const p = byId(g, g.pass.order[g.pass.i]);
    const last = g.pass.i === g.pass.order.length - 1;
    const label = g.phase === 'reveal' ? 'Role reveal' : g.phase === 'night' ? `Night ${g.night.n}${g.night.round === 2 ? ', round 2' : ''}` : 'Secret ballot';
    if (!g.pass.shown) {
      return <PassScreen name={p.name} label={label} step={g.pass.i + 1} total={g.pass.order.length} onReveal={() => up((d) => { d.pass.shown = true; })} />;
    }
    const done = (action) => { buzz(g); up((d) => { if (action) action(d); advancePass(d); }); };
    const key = `${g.round}-${g.phase}-${g.night?.n}-${g.night?.round}-${p.id}`;
    return (
      <Shell label={label}>
        {g.phase === 'reveal' && <RevealTurn key={key} g={g} p={p} last={last} onDone={() => done()} />}
        {g.phase === 'night' && <NightTurn key={key} g={g} p={p} last={last} onDone={done} />}
        {g.phase === 'ballot' && <BallotTurn key={key} g={g} p={p} last={last} onDone={done} />}
      </Shell>
    );
  }

  const quitBtn = (
    <button type="button" onClick={() => setConfirmQuit(true)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-[14px] text-slate-400 hover:bg-white/5 hover:text-white">
      <X size={16} /> End game
    </button>
  );
  const quitModal = confirmQuit && (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#15171d] p-6">
        <h2 className="font-display text-2xl font-bold">End this game?</h2>
        <p className="mt-2 text-slate-300">Roles and progress will be lost. Player names and settings are kept.</p>
        <div className="mt-5 grid gap-2">
          <Btn kind="primary" onClick={() => { setConfirmQuit(false); up((d) => { d.phase = 'setup'; d.pass = null; }); }}>End game</Btn>
          <Btn kind="ghost" onClick={() => setConfirmQuit(false)}>Keep playing</Btn>
        </div>
      </div>
    </div>
  );

  /* Setup */
  if (g.phase === 'setup') {
    return (
      <div className="mx-auto max-w-2xl px-4 pb-32 pt-[max(24px,env(safe-area-inset-top))]">
        <header className="mb-5 flex items-end gap-4">
          <div className="grid h-16 w-16 flex-none place-items-center rounded-2xl bg-red-600/15"><Skull size={36} className="text-red-500" /></div>
          <div>
            <h1 className="font-display text-[44px] font-black leading-[1.05] tracking-tight">Mafia</h1>
            <p className="text-[15px] text-slate-400">One phone, {MIN_PLAYERS} to {MAX_PLAYERS} players. The app is your moderator.</p>
          </div>
        </header>

        <Card title={`Players (${n})`} icon={Users}
          right={<button type="button" className="min-h-[36px] px-2 text-[14px] text-slate-400 hover:text-white" onClick={() => up((d) => { d.names = []; d.usingSamples = false; })}>Clear</button>}>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); addName(); }}>
            <input id="player-name" value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder="Add a player name" maxLength={18}
              autoComplete="off" className="min-h-[52px] w-0 min-w-0 flex-1 rounded-2xl border border-white/15 bg-black/30 px-4 text-[16px] text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none" />
            <Btn kind="ghost" className="!min-h-[52px] flex-none" disabled={!nameInput.trim() || n >= MAX_PLAYERS || dupe} onClick={addName}><UserPlus size={20} /> Add</Btn>
          </form>
          {dupe && <p className="mt-2 text-[14px] text-amber-300">That name is already on the list.</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[14px] text-slate-400">Quick fill:</span>
            {[5, 8, 10, 12].map((k) => (
              <button key={k} type="button" onClick={() => up((d) => { d.names = SAMPLE_NAMES.slice(0, k); d.usingSamples = true; d.counts = balance(k); })}
                className="min-h-[40px] rounded-xl border border-white/10 bg-white/5 px-3 text-[14px] text-slate-200 hover:bg-white/10">{k} players</button>
            ))}
          </div>
          <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {g.names.map((nm, i) => (
              <li key={nm} className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 pl-3">
                <span className="w-5 text-[13px] tabular-nums text-slate-500">{i + 1}</span>
                <span className="flex-1 truncate text-[16px]">{nm}</span>
                <button type="button" aria-label={`Remove ${nm}`} onClick={() => up((d) => { d.names.splice(i, 1); })} className="grid h-11 w-11 place-items-center text-slate-500 hover:text-red-400"><X size={18} /></button>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[13px] text-slate-500">{g.usingSamples ? 'Sample names for testing. Add your own to replace them. ' : ''}List order is the order the phone is passed around the circle.</p>
        </Card>

        <Card title="Roles" icon={Shuffle} className="mt-4"
          right={<Btn kind="ghost" className="!min-h-[40px] !px-3 text-[14px]" onClick={() => up((d) => { d.counts = balance(d.names.length); })}><Shuffle size={16} /> Auto-balance</Btn>}>
          <Stepper role="mafia" value={mafia} min={1} max={Math.max(1, Math.floor((n - 1) / 2))} onChange={(v) => up((d) => { d.counts.mafia = v; })} />
          <Stepper role="doctor" value={doctor} max={2} onChange={(v) => up((d) => { d.counts.doctor = v; })} />
          <Stepper role="detective" value={detective} max={2} onChange={(v) => up((d) => { d.counts.detective = v; })} />
          <Stepper role="hunter" value={hunter} max={1} onChange={(v) => up((d) => { d.counts.hunter = v; })} />
          <Stepper role="joker" value={joker} max={1} onChange={(v) => up((d) => { d.counts.joker = v; })} />
          <div className="flex items-center gap-3 border-t border-white/10 pt-3">
            <span className={`grid h-11 w-11 place-items-center rounded-xl ${ROLES.villager.soft}`}><Users size={22} className="text-slate-200" /></span>
            <span className="flex-1 text-[16px]">Villagers</span>
            <span className="w-[136px] text-center text-xl font-bold tabular-nums">{Math.max(0, villagers)}</span>
          </div>
        </Card>

        <Card title="House rules" icon={Settings2} className="mt-4">
          <Toggle id="opt-norepeat" on={g.settings.noRepeat} onChange={(v) => up((d) => { d.settings.noRepeat = v; })}
            label="Doctor cannot heal the same person two nights in a row" />
          <Toggle id="opt-reveal" on={g.settings.reveal} onChange={(v) => up((d) => { d.settings.reveal = v; })}
            label="Reveal roles when players are eliminated" hint="When off, roles stay hidden until the game ends." />
          <Segment label="Discussion timer" value={g.settings.discussion} onChange={(v) => up((d) => { d.settings.discussion = v; })}
            options={DISCUSSION_OPTIONS.map((s) => ({ v: s, label: `${s / 60} min` }))} />
          <Segment label="Day vote" value={g.settings.voteMode} onChange={(v) => up((d) => { d.settings.voteMode = v; })}
            options={[{ v: 'group', label: 'Group decision' }, { v: 'secret', label: 'Secret ballot' }]} />
          <Toggle id="opt-recap" on={g.settings.recap} onChange={(v) => up((d) => { d.settings.recap = v; })}
            label="Night recap each morning" hint="Anonymous hints such as whether the Doctor saved a life. No names." />
          <Toggle id="opt-vibrate" on={g.settings.vibrate} onChange={(v) => up((d) => { d.settings.vibrate = v; })}
            label="Vibrate when a turn ends" hint="Android phones only. iPhones do not allow web pages to vibrate." />
          <details className="group mt-2 border-t border-white/10 pt-2">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-[15px] text-slate-400 hover:text-slate-200">
              <ChevronRight size={16} className="transition group-open:rotate-90" /> Advanced
            </summary>
            <Segment label="Minimum time with the phone at night" value={g.settings.holdSec} onChange={(v) => up((d) => { d.settings.holdSec = v; })}
              options={[0, 5, 10, 15, 20].map((s) => ({ v: s, label: s ? `${s} sec` : 'Off' }))} />
            <p className="text-[13px] text-slate-500">The Done button stays locked this long on every night turn, so no one can tell roles apart by how quickly they pass the phone.</p>
          </details>
        </Card>

        <Card title="Narrator" icon={Volume2} className="mt-4">
          {speechOk ? (
            <>
              <Toggle id="opt-narrator" on={g.settings.narrator} onChange={toggleNarrator}
                label="Narrator voice" hint="A low, slow voice announces nightfall, deaths and verdicts. It never speaks during private turns." />
              {g.settings.narrator && (
                <div className="flex flex-wrap items-end gap-2 pb-1 pt-2">
                  <label htmlFor="opt-voice" className="w-full text-[15px] text-slate-300">Voice on this device</label>
                  <select id="opt-voice" value={g.settings.voice} onChange={(e) => up((d) => { d.settings.voice = e.target.value; })}
                    className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 text-[16px] text-white focus:border-amber-400 focus:outline-none">
                    <option value="">Best available ({Narrator.pick('')?.name || 'system default'})</option>
                    {voices.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                  <Btn kind="ghost" className="flex-none" onClick={() => Narrator.say(['Night falls on the city.', 700, 'Somebody here is lying.', 600, 'Find them.'], g.settings.voice)}><Play size={18} /> Test</Btn>
                </div>
              )}
            </>
          ) : <p className="text-slate-400">This browser has no speech voices, so the narrator is not available here.</p>}
        </Card>

        <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[#0c0d10] via-[#0c0d10]/95 to-transparent px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-6">
          <div className="mx-auto max-w-2xl">
            {problem && <p className="mb-2 text-center text-[14px] text-amber-300">{problem}</p>}
            <Btn kind="primary" className="w-full" disabled={!!problem} onClick={() => up((d) => { d.names = d.names.slice(); dealRoles(d); })}>
              <Play size={22} /> Deal roles and start
            </Btn>
          </div>
        </div>
      </div>
    );
  }

  /* Shared-screen phases */
  let content = null;

  if (g.phase === 'revealDone') {
    content = (
      <div className="flex min-h-full flex-col justify-center py-8 text-center">
        <Moon size={56} className="mx-auto text-amber-200" />
        <h1 className="font-display mt-5 text-[clamp(36px,10vw,52px)] font-black leading-[1.05]">Everyone knows their role</h1>
        <p className="mx-auto mt-4 max-w-md text-[17px] text-slate-300">Night {g.night.n + 1} is next. The phone goes to every living player in turn, so no one can tell who has a power. Each turn takes about the same time.</p>
        <Btn kind="primary" className="mx-auto mt-8 w-full max-w-sm" onClick={() => up(startNight)}><Moon size={22} /> Begin night {g.night.n + 1}</Btn>
      </div>
    );
  } else if (g.phase === 'nightTie') {
    content = (
      <div className="flex min-h-full flex-col justify-center py-8 text-center">
        <Moon size={56} className="mx-auto text-slate-300" />
        <h1 className="font-display mt-5 text-[clamp(36px,10vw,52px)] font-black leading-[1.05]">The night is not over</h1>
        <p className="mx-auto mt-4 max-w-md text-[17px] text-slate-300">The phone goes around once more. Everyone takes another turn, in the same order, before morning comes.</p>
        <Btn kind="primary" className="mx-auto mt-8 w-full max-w-sm" onClick={() => up(startRunoff)}><Moon size={22} /> Pass the phone again</Btn>
      </div>
    );
  } else if (g.phase === 'dawn') {
    content = (
      <div className="flex min-h-full flex-col justify-center py-8 text-center">
        <Sun size={56} className="mx-auto text-amber-300" />
        <h1 className="font-display mt-5 text-[clamp(36px,10vw,52px)] font-black leading-[1.05]">The night is over</h1>
        <p className="mx-auto mt-4 max-w-md text-[17px] text-slate-300">Put the phone in the middle of the circle where everyone can see it, then reveal the morning together.</p>
        <Btn kind="gold" className="mx-auto mt-8 w-full max-w-sm" onClick={() => up((d) => { d.phase = 'morning'; })}><Sun size={22} /> Reveal the morning</Btn>
      </div>
    );
  } else if (g.phase === 'morning') {
    const v = g.morning.victim != null ? byId(g, g.morning.victim) : null;
    content = (
      <BigReveal key={`m${g.night.n}`} kicker={v ? `Morning ${g.morning.n}. Last night the Mafia eliminated` : `Morning ${g.morning.n}. The town wakes up and counts heads.`}
        name={v ? v.name : 'No one died last night'} tone={v ? 'text-red-500' : 'text-emerald-400'}
        sub={v ? (g.settings.reveal ? <div className="flex flex-col items-center gap-2 text-slate-300"><span>They were</span><RoleBadge role={v.role} /></div> : <span className="text-slate-400">Their role stays secret.</span>)
          : <span className="text-[17px] text-slate-300">Everyone made it to sunrise.</span>}>
        <Recap g={g} />
        <TownMood g={g} />
        <Btn kind={g.winner ? 'gold' : 'primary'} className="w-full" onClick={() => up((d) => afterDeaths(d, 'night'))}>
          {g.winner ? <><Crown size={22} /> See the final result</> : g.shot ? <><Crosshair size={22} /> The Hunter takes a shot</> : <><Timer size={22} /> Start day discussion</>}
        </Btn>
      </BigReveal>
    );
  } else if (g.phase === 'day') {
    const { left, running } = g.timer;
    const pct = (left / g.settings.discussion) * 100;
    content = (
      <div className="pb-6">
        <section className="rounded-3xl border border-white/10 bg-[#15171d] p-5 text-center">
          <div className="text-[15px] text-slate-400">Day {g.night.n} discussion</div>
          <div className={`font-display mt-1 text-[clamp(72px,24vw,128px)] font-black leading-none tabular-nums ${left === 0 ? 'text-red-500' : left <= 15 ? 'text-amber-400' : 'text-white'}`}>{fmt(left)}</div>
          <div className="mx-auto mt-3 h-2 max-w-md overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full transition-all duration-1000 ${left <= 15 ? 'bg-amber-400' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} /></div>
          <div className="mt-2 h-6 text-[15px] text-slate-300">{left === 0 ? 'Time is up. Move to the vote.' : running ? 'Talk it out. Who is lying?' : 'Paused'}</div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Btn kind="ghost" disabled={left === 0} onClick={() => up((d) => { d.timer.running = !d.timer.running; })}>{running ? <><Pause size={18} /> Pause</> : <><Play size={18} /> Resume</>}</Btn>
            <Btn kind="ghost" onClick={() => up((d) => { d.timer.left += 30; d.timer.running = true; })}><Plus size={18} /> 30s</Btn>
            <Btn kind="ghost" onClick={() => up((d) => { d.timer.left = 0; d.timer.running = false; })}><SkipForward size={18} /> Skip</Btn>
          </div>
        </section>
        <div className="mt-4"><Roster g={g} /></div>
        <Btn kind="primary" className="mt-5 w-full" onClick={() => up(startVote)}><Gavel size={22} /> Go to the vote</Btn>
        <p className="mt-2 text-center text-[14px] text-slate-500">Vote mode: {g.settings.voteMode === 'secret' ? 'secret ballot, passed around' : 'group decision on this screen'}</p>
      </div>
    );
  } else if (g.phase === 'vote') {
    const sel = g.voteSel;
    content = (
      <div className="pb-6">
        <h1 className="font-display text-[clamp(34px,9vw,48px)] font-black leading-[1.05]">Who does the town vote out?</h1>
        <p className="mt-2 text-[16px] text-slate-300">Agree as a group, then tap the player and confirm. Prefer a private vote?{' '}
          <button type="button" className="font-semibold text-amber-300 underline underline-offset-4" onClick={() => up((d) => { d.settings.voteMode = 'secret'; startVote(d); })}>Use a secret ballot</button></p>
        <div className="mt-5"><PickGrid options={living(g).map((x) => ({ id: x.id, name: x.name }))} sel={sel ?? null} onSel={(v) => up((d) => { d.voteSel = v; })} accent="border-red-500 bg-red-500/20 text-white" /></div>
        <Btn kind="primary" className="mt-5 w-full" disabled={sel == null} onClick={() => up((d) => eliminate(d, d.voteSel))}>
          <Gavel size={22} /> {sel != null ? `Eliminate ${byId(g, sel).name}` : 'Select a player'}
        </Btn>
        <Btn kind="ghost" className="mt-2 w-full" onClick={() => up((d) => eliminate(d, null))}>No elimination today</Btn>
      </div>
    );
  } else if (g.phase === 'tally') {
    const { rows, abstain, leaders } = g.tally;
    const max = rows[0]?.c || 1;
    content = (
      <div className="pb-6">
        <h1 className="font-display text-[clamp(34px,9vw,48px)] font-black leading-[1.05]">The ballots are in</h1>
        <div className="mt-5 flex flex-col gap-3">
          {rows.length === 0 && <p className="text-slate-300">Everyone abstained.</p>}
          {rows.map((r) => (
            <div key={r.id} className="grid grid-cols-[minmax(0,7.5em)_minmax(0,1fr)_2.5em] items-center gap-3">
              <span className="truncate text-[18px] font-semibold">{byId(g, r.id).name}</span>
              <span className="h-8 overflow-hidden rounded-lg bg-white/5"><span className={`block h-full rounded-lg ${leaders.includes(r.id) ? 'bg-red-600' : 'bg-slate-500'}`} style={{ width: `${(r.c / max) * 100}%` }} /></span>
              <span className="text-right text-xl font-bold tabular-nums">{r.c}</span>
            </div>
          ))}
          {abstain > 0 && <p className="text-[15px] text-slate-400">{abstain} abstained.</p>}
        </div>
        {leaders.length === 1 ? (
          <Btn kind="primary" className="mt-6 w-full" onClick={() => up((d) => eliminate(d, leaders[0]))}><Gavel size={22} /> Reveal the verdict</Btn>
        ) : (
          <div className="mt-6">
            <p className="mb-3 text-[16px] text-amber-200">{leaders.length ? 'It is a tie. Decide together: eliminate one of the tied players, or no one.' : 'No votes were cast.'}</p>
            <div className="grid gap-2">
              {leaders.map((id) => <Btn key={id} kind="primary" onClick={() => up((d) => eliminate(d, id))}><Gavel size={20} /> Eliminate {byId(g, id).name}</Btn>)}
              <Btn kind="ghost" onClick={() => up((d) => eliminate(d, null))}>No elimination today</Btn>
            </div>
          </div>
        )}
      </div>
    );
  } else if (g.phase === 'verdict') {
    const v = g.verdict.out != null ? byId(g, g.verdict.out) : null;
    content = (
      <BigReveal key={`v${g.night.n}`} kicker={v ? 'The town has voted out' : 'The town could not agree.'}
        name={v ? v.name : 'No one was eliminated'} tone={v ? 'text-white' : 'text-slate-200'}
        sub={v ? (g.settings.reveal
          ? <div className="flex flex-col items-center gap-2 text-slate-300"><span>They were</span><RoleBadge role={v.role} /></div>
          : <span className="text-slate-400">Their role stays secret.</span>) : null}>
        <Btn kind={g.winner ? 'gold' : 'primary'} className="w-full" onClick={() => up((d) => afterDeaths(d, 'day'))}>
          {g.winner ? <><Crown size={22} /> See the final result</> : g.shot ? <><Crosshair size={22} /> The Hunter takes a shot</> : <><Moon size={22} /> Night {g.night.n + 1} falls</>}
        </Btn>
      </BigReveal>
    );
  } else if (g.phase === 'hunter') {
    const h = byId(g, g.shot.hunter);
    content = (
      <div className="pb-6">
        <div className="mt-2 flex items-center gap-3">
          <span className="grid h-14 w-14 flex-none place-items-center rounded-2xl bg-sky-300/15"><Crosshair size={30} className="text-sky-300" /></span>
          <h1 className="font-display text-[clamp(32px,9vw,48px)] font-black leading-[1.05]">{h.name} was the Hunter</h1>
        </div>
        <p className="mt-3 text-[17px] text-slate-300">The Hunter does not go quietly. {h.name}, choose one player to take down with you. Everyone can watch.</p>
        <div className="mt-5"><PickGrid options={living(g).map((x) => ({ id: x.id, name: x.name }))} sel={g.voteSel ?? null} onSel={(v) => up((d) => { d.voteSel = v; })} accent="border-sky-300 bg-sky-300/20 text-white" /></div>
        <Btn kind="primary" className="mt-5 w-full" disabled={g.voteSel == null} onClick={() => up((d) => { const t = d.voteSel; d.voteSel = null; hunterShoots(d, t); })}>
          <Crosshair size={22} /> {g.voteSel != null ? `Take down ${byId(g, g.voteSel).name}` : 'Choose a target'}
        </Btn>
      </div>
    );
  } else if (g.phase === 'shot') {
    const v = byId(g, g.shot.target);
    content = (
      <BigReveal key={`s${g.night.n}${g.shot.after}`} kicker="The Hunter took down" name={v.name} tone="text-sky-300"
        sub={g.settings.reveal ? <div className="flex flex-col items-center gap-2 text-slate-300"><span>They were</span><RoleBadge role={v.role} /></div> : <span className="text-slate-400">Their role stays secret.</span>}>
        <Btn kind={g.winner ? 'gold' : 'primary'} className="w-full" onClick={() => up((d) => afterDeaths(d, d.shot.after))}>
          {g.winner ? <><Crown size={22} /> See the final result</> : g.shot.after === 'night' ? <><Timer size={22} /> Start day discussion</> : <><Moon size={22} /> Night {g.night.n + 1} falls</>}
        </Btn>
      </BigReveal>
    );
  } else if (g.phase === 'over') {
    const town = g.winner === 'town';
    const jokerWin = g.winner === 'joker';
    const rank = (r) => ['mafia', 'joker'].indexOf(r) + 1 || 3;
    const order = [...g.players].sort((a, b) => rank(a.role) - rank(b.role));
    const tone = jokerWin ? 'text-violet-400' : town ? 'text-emerald-400' : 'text-red-500';
    content = (
      <div className="pb-6">
        <section className={`rounded-3xl border-2 p-6 text-center ${jokerWin ? 'border-violet-400/60 bg-violet-500/10' : town ? 'border-emerald-400/60 bg-emerald-500/10' : 'border-red-500/60 bg-red-600/10'}`}>
          <Crown size={48} className={`mx-auto ${tone}`} />
          <h1 className={`font-display mt-3 text-[clamp(44px,13vw,72px)] font-black leading-[1.05] ${tone}`}>{jokerWin ? 'Joker wins' : town ? 'Town wins' : 'Mafia wins'}</h1>
          <p className="mt-2 text-[17px] text-slate-200">{jokerWin ? 'The town voted out the Joker, which is exactly what the Joker wanted.' : town ? 'Every Mafia member has been eliminated.' : 'The Mafia now matches or outnumbers the town.'}</p>
          <p className="mt-1 text-[15px] text-slate-400">The game lasted {g.night.n} night{g.night.n === 1 ? '' : 's'}.</p>
        </section>
        <Card title="Full role summary" icon={Eye} className="mt-4">
          <ul className="divide-y divide-white/10">
            {order.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className={`text-[17px] font-semibold ${p.alive ? 'text-white' : 'text-slate-400'}`}>{p.name}</span>
                <span className="flex items-center gap-3">
                  <span className="text-[13px] text-slate-400">{p.alive ? 'Survived' : p.fate}</span>
                  <RoleBadge role={p.role} small />
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <GameLog g={g} />
        <div className="mt-5 grid gap-2">
          <Btn kind="primary" onClick={() => up(dealRoles)}><RotateCcw size={22} /> Play Again with Same Players</Btn>
          <Btn kind="ghost" onClick={() => up((d) => { d.phase = 'setup'; d.pass = null; })}><Settings2 size={18} /> Change players or roles</Btn>
        </div>
      </div>
    );
  }

  return (
    <Shell label={phaseLabel} right={<span className="flex items-center">
      {speechOk && <button type="button" aria-label={g.settings.narrator ? 'Mute narrator' : 'Turn on narrator'} onClick={() => toggleNarrator(!g.settings.narrator)}
        className="grid h-11 w-11 place-items-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white">{g.settings.narrator ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>}
      {g.phase !== 'over' && quitBtn}
    </span>}>
      {content}
      {quitModal}
    </Shell>
  );
}

function Shell({ label, right, children }) {
  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-col px-4 pt-[max(12px,env(safe-area-inset-top))]">
      <div className="flex min-h-[48px] items-center gap-2">
        <Skull size={18} className="text-red-500" />
        <span className="font-display text-lg font-bold">Mafia</span>
        <span className="text-slate-600">/</span>
        <span className="text-[15px] text-slate-300">{label}</span>
        <span className="ml-auto">{right}</span>
      </div>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
