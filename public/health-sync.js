/* Integração de treinos do app Saúde (HealthKit) e da Conexão Saúde (Health Connect).
   Fora do Capacitor (web/PWA) nada disto corre: não há pedido de permissão nem erro.
   Os treinos entram na coleção workouts com source:'health', no mesmo formato dos
   treinos já gravados, para o autoW() marcar o hábito e contar na meta e na área.
   Só vão para a nuvem tipo, data local, hora e duração. Distância, calorias,
   frequência cardíaca, rota e o id nativo ficam de fora.
   O nome do Android é uma constante só (ANDROID_HEALTH_NAME): a documentação do
   Google diz "Conexão Saúde"; a Play Store em pt-BR mostra "Saúde Connect".
   O ícone do app Saúde não está no repositório (licença da Apple). No iOS o
   <img> aponta para apple-health-icon.png, copiado no empacotamento do app.
   O hash de um treino apagado fica em meta/health_ledger (public.docs) e no
   cache local, para o outro aparelho não importar de novo. */
(function () {
  'use strict';

  const TYPE_NAME = {strength: 'Musculação', run: 'Corrida', swim: 'Natação', ride: 'Pedal', walk: 'Caminhada', other: 'Outro'};
  /* O mesmo dicionário de public/index.html (sportPT), para o título de "other". */
  const SPORT_PT = {Yoga: 'Yoga', Pilates: 'Pilates', Soccer: 'Futebol', Tennis: 'Tênis', Crossfit: 'Crossfit', HighIntensityIntervalTraining: 'HIIT', Workout: 'Treino', Elliptical: 'Elíptico', Rowing: 'Remo', VirtualRow: 'Remo', StairStepper: 'Escada', Basketball: 'Basquete', Volleyball: 'Vôlei', Golf: 'Golfe', Surfing: 'Surfe', Skateboard: 'Skate', InlineSkate: 'Patins', RockClimbing: 'Escalada', StandUpPaddling: 'Stand up paddle', Kayaking: 'Caiaque', Canoeing: 'Canoagem', TableTennis: 'Tênis de mesa', Badminton: 'Badminton', Padel: 'Padel', Pickleball: 'Pickleball', Squash: 'Squash', Dance: 'Dança'};
  /* running/cycling/… são os nomes do @capgo/capacitor-health. Esteira e handcycle
     caem no mesmo tipo de hábito (corrida e pedal), como o Strava faz com Handcycle. */
  const TYPE_MAP = {
    running: 'run', runningTreadmill: 'run',
    cycling: 'ride', bikingStationary: 'ride', handCycling: 'ride',
    swimming: 'swim', swimmingPool: 'swim', swimmingOpenWater: 'swim',
    walking: 'walk', hiking: 'walk',
    traditionalStrengthTraining: 'strength', functionalStrengthTraining: 'strength', strengthTraining: 'strength', weightlifting: 'strength'
  };
  const IOS_HEALTH_NAME = 'app Saúde';
  /* As telas leem esta constante. Trocar aqui se o Matheus preferir "Saúde Connect". */
  const ANDROID_HEALTH_NAME = 'Conexão Saúde';
  const PRIVACY_POLICY_URL = 'privacidade.html';
  const HEALTH_CONNECT_URL = 'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata';
  const APPLE_ICON_SRC = 'apple-health-icon.png';
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const FACTS = [
    ['activity', 'O Orbit só lê o tipo, a data, a hora e a duração dos treinos.'],
    ['cloud', 'Os treinos são sincronizados com a sua conta do Orbit.'],
    ['megaphone-off', 'Nada é usado para publicidade.'],
    ['toggle-right', 'Você pode desligar quando quiser, em Ajustes.']
  ];
  const FACT_ICON = {
    activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    'megaphone-off': '<path d="M11.636 6A13 13 0 0 0 19.4 3.2 1 1 0 0 1 21 4v11.344"/><path d="M14.378 14.357A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h1"/><path d="m2 2 20 20"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 8v6"/>',
    'toggle-right': '<circle cx="15" cy="12" r="3"/><rect width="20" height="14" x="2" y="5" rx="7"/>'
  };
  const LEDGER_KEY = 'orbit:health-ledger';
  const LEGACY_LEDGER_KEY = 'compasso:health-ledger';
  const LEDGER_DOC = 'meta/health_ledger';
  const LINK_KEY = 'orbit:health-link';
  const FIVE_MIN = 5 * 60 * 1000;
  const WINDOW_HISTORY = 90;
  const WINDOW_CAP = 30;
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
      }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return out;
  }
  function rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
  function sha256Hex(message) {
    const bytes = utf8(String(message));
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    let n = bitLen;
    const len = new Array(8);
    for (let i = 7; i >= 0; i--) { len[i] = n & 0xff; n = Math.floor(n / 256); }
    const data = bytes.concat(len);
    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    for (let i = 0; i < data.length; i += 64) {
      const w = new Array(64);
      for (let t = 0; t < 16; t++) w[t] = ((data[i + t * 4] << 24) | (data[i + t * 4 + 1] << 16) | (data[i + t * 4 + 2] << 8) | data[i + t * 4 + 3]) >>> 0;
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (let t = 0; t < 64; t++) {
        const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + s1 + ch + K[t] + w[t]) >>> 0;
        const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (s0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    return h.map(v => v.toString(16).padStart(8, '0')).join('');
  }
  function healthHash(platformId) { return sha256Hex(String(platformId)).slice(0, 32); }
  function healthDocId(platform, platformId) {
    if (platform !== 'ios' && platform !== 'android') return '';
    if (!platformId) return '';
    return 'health-' + platform + '-' + healthHash(platformId);
  }
  function hashFromId(id) {
    const m = /^health-(?:ios|android)-([0-9a-f]{32})$/.exec(id || '');
    return m ? m[1] : '';
  }
  function mapHealthType(workoutType) { return TYPE_MAP[workoutType] || 'other'; }
  function pascal(s) { s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
  function sportLabel(workoutType) {
    const key = pascal(workoutType);
    if (!key) return TYPE_NAME.other;
    return SPORT_PT[key] || key.replace(/([a-z])([A-Z])/g, '$1 $2');
  }
  function healthTitle(type, workoutType) {
    if (type && type !== 'other' && TYPE_NAME[type]) return TYPE_NAME[type];
    return sportLabel(workoutType);
  }

  function zonedParts(utcMs, timeZone) {
    const fmt = new Intl.DateTimeFormat('en-US', {timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
    const bag = {};
    for (const p of fmt.formatToParts(new Date(utcMs))) if (p.type !== 'literal') bag[p.type] = p.value;
    return {year: bag.year, month: bag.month, day: bag.day, hour: bag.hour === '24' ? '00' : bag.hour, minute: bag.minute, second: bag.second};
  }
  function localParts(iso, timeZone) {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return null;
    const p = zonedParts(ms, timeZone);
    return {date: p.year + '-' + p.month + '-' + p.day, startTime: p.hour + ':' + p.minute};
  }
  function civilToUtcMs(date, time, timeZone) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
    if (!m) return NaN;
    const tm = /^(\d{2}):(\d{2})$/.exec(time || '00:00') || ['', '00', '00'];
    const want = Date.UTC(+m[1], +m[2] - 1, +m[3], +tm[1], +tm[2], 0);
    let utc = want;
    for (let i = 0; i < 3; i++) {
      const p = zonedParts(utc, timeZone);
      const got = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
      if (got === want) break;
      utc += want - got;
    }
    return utc;
  }
  function addDays(date, n) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
    if (!m) return '';
    const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    t.setUTCDate(t.getUTCDate() + n);
    const p = x => String(x).padStart(2, '0');
    return t.getUTCFullYear() + '-' + p(t.getUTCMonth() + 1) + '-' + p(t.getUTCDate());
  }
  function windowDaysFor(platform, historyAccess) {
    if (platform === 'ios') return WINDOW_HISTORY;
    return historyAccess ? WINDOW_HISTORY : WINDOW_CAP;
  }

  function sessionOf(doc, timeZone) {
    if (!doc) return null;
    const sec = +doc.timeSec > 0 ? +doc.timeSec : Math.round((+doc.durMin || 0) * 60);
    const start = civilToUtcMs(doc.date, doc.startTime || '00:00', timeZone);
    if (!Number.isFinite(start)) return null;
    return {type: doc.type, sport: doc.sport || '', start, end: start + Math.max(0, sec) * 1000};
  }
  function typesCompatible(a, b) {
    if (!a || !b || !a.type || a.type !== b.type) return false;
    if (a.type !== 'other') return true;
    return String(a.sport || '').toLowerCase() === String(b.sport || '').toLowerCase();
  }
  function sameSession(a, b) {
    if (!typesCompatible(a, b)) return false;
    const overlap = Math.min(a.end, b.end) - Math.max(a.start, b.start);
    const shorter = Math.min(a.end - a.start, b.end - b.start);
    if (shorter > 0 && overlap * 10 >= shorter * 7) return true;
    return Math.abs(a.start - b.start) <= FIVE_MIN;
  }
  function isStravaSource(sourceId, sourceName) {
    return /strava/i.test(String(sourceId || '')) || /strava/i.test(String(sourceName || ''));
  }
  function exercisesEmpty(doc) {
    return !(doc.exercises || []).some(e => e && String(e.name || '').trim());
  }
  function userEdited(doc) {
    if (!doc || doc.source !== 'health') return false;
    if (doc.healthEdited) return true;
    if (String(doc.notes || '').trim()) return true;
    return !exercisesEmpty(doc);
  }
  function samePayload(a, b) {
    return a.type === b.type && a.title === b.title && a.date === b.date && (a.startTime || '') === (b.startTime || '')
      && (+a.durMin || 0) === (+b.durMin || 0) && (+a.timeSec || 0) === (+b.timeSec || 0)
      && (a.sport || '') === (b.sport || '') && a.healthPlatform === b.healthPlatform
      && !String(a.notes || '').trim() && !String(b.notes || '').trim() && exercisesEmpty(a) && exercisesEmpty(b);
  }
  function durationSec(raw) {
    const given = Number(raw && raw.duration);
    if (Number.isFinite(given) && given > 0) return Math.round(given);
    const start = Date.parse(raw && raw.startDate || '');
    const end = Date.parse(raw && raw.endDate || '');
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) return Math.round((end - start) / 1000);
    return 0;
  }
  function mapIncoming(raw, platform, timeZone) {
    if (!raw || platform !== 'ios' && platform !== 'android') return null;
    const platformId = String(raw.platformId || '');
    if (!platformId) return null;
    const local = localParts(raw.startDate, timeZone);
    const sec = durationSec(raw);
    if (!local || sec <= 0) return null;
    const workoutType = String(raw.workoutType || 'other');
    const type = mapHealthType(workoutType);
    const data = {
      type, title: healthTitle(type, workoutType), date: local.date, startTime: local.startTime,
      durMin: Math.round(sec / 60), timeSec: sec, sport: pascal(workoutType), source: 'health',
      healthPlatform: platform, exercises: [], notes: ''
    };
    return {id: healthDocId(platform, platformId), hash: healthHash(platformId), data, sourceId: raw.sourceId || '', sourceName: raw.sourceName || ''};
  }

  /* Plano puro: o que gravar, o que apagar e quais hashes a exclusão manual suprime.
     O cliente não sincroniza mais o Strava. Treinos já gravados com source 'strava'
     não entram em deleteIds. Se a mesma sessão chega pela saúde, o registro de saúde
     não é criado (e a cópia de saúde some) para o hábito não contar duas vezes.
     stravaConnected é ignorado: a conexão antiga no servidor não pode esconder um treino.
     readOk false (sem releitura) não apaga por ausência. */
  function planImport(input) {
    const platform = input.platform;
    const timeZone = input.timeZone || 'UTC';
    const today = input.today;
    const windowDays = input.windowDays || WINDOW_CAP;
    const windowStart = addDays(today, -(windowDays - 1));
    const readOk = !!input.readOk;
    const ledger = {suppressed: Object.assign({}, input.ledger && input.ledger.suppressed)};
    const existing = Array.isArray(input.existing) ? input.existing : [];
    const stravaSessions = existing.filter(w => w && w.source === 'strava').map(w => sessionOf(w, timeZone)).filter(Boolean);
    const overlapsStrava = doc => {
      const s = sessionOf(doc, timeZone);
      return !!(s && stravaSessions.some(st => sameSession(s, st)));
    };
    const present = new Set();
    const upserts = [];
    for (const raw of (Array.isArray(input.incoming) ? input.incoming : [])) {
      const row = mapIncoming(raw, platform, timeZone);
      if (!row) continue;
      if (ledger.suppressed[row.hash]) continue;
      if (overlapsStrava(row.data)) { ledger.suppressed[row.hash] = today; continue; }
      present.add(row.id);
      const prev = existing.find(w => w && w.id === row.id);
      if (prev && userEdited(prev)) continue;
      if (prev && prev.source === 'health' && samePayload(prev, row.data)) continue;
      upserts.push({id: row.id, data: row.data});
    }
    const deleteIds = [];
    for (const w of existing) {
      if (!w || w.source !== 'health') continue;
      const hash = hashFromId(w.id);
      // O livro-razão é da conta. Na leitura nativa, o hash suprimido não volta
      // e a cópia obsoleta sai. Sem leitura, não apagamos por hash: o documento
      // já sai pela coleção workouts, e apagar aqui brigaria com o Desfazer.
      if (readOk && hash && ledger.suppressed[hash]) { deleteIds.push(w.id); continue; }
      if (overlapsStrava(w)) { if (hash) ledger.suppressed[hash] = today; deleteIds.push(w.id); continue; }
      if (!readOk) continue;
      if (w.healthPlatform && w.healthPlatform !== platform) continue;
      if (userEdited(w)) continue;
      if (!w.date || w.date < windowStart || w.date > today) continue;
      if (!present.has(w.id)) deleteIds.push(w.id);
    }
    return {upserts, deleteIds: [...new Set(deleteIds)], ledger, windowStart};
  }

  const state = {busy: false, booted: false, hooked: false, checking: false, availability: null, msg: '', lastAuto: 0, undo: {}, watching: false, seenRemote: false, clock: 0, client: '', remoteKey: ''};
  let chain = Promise.resolve();
  function enqueue(fn) {
    const run = chain.then(fn, fn);
    chain = run.then(function () {}, function () {});
    return run;
  }
  function nativePlatform() {
    try {
      const cap = globalThis.Capacitor;
      if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return '';
      const p = typeof cap.getPlatform === 'function' ? cap.getPlatform() : '';
      return p === 'ios' || p === 'android' ? p : '';
    } catch (e) { return ''; }
  }
  function plugin() {
    const cap = globalThis.Capacitor;
    if (!nativePlatform() || !cap || typeof cap.registerPlugin !== 'function') return null;
    if (!plugin.cached) plugin.cached = cap.registerPlugin('Health');
    return plugin.cached;
  }
  function deviceZone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; }
    catch (e) { return 'UTC'; }
  }
  function deviceToday() {
    if (typeof today === 'function') return today();
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function storage() {
    try { if (typeof localStorage !== 'undefined' && localStorage) return localStorage; }
    catch (e) {}
    return null;
  }
  function defaultLink() {
    return {connected: false, platform: '', consentedAt: '', lastSync: '', lastAttempt: '', historyAccess: null, lastError: '', permission: '', lastReadCount: null, everRead: false, readConfirmed: false};
  }
  function loadJson(key, fallback) {
    const s = storage();
    if (!s) return fallback();
    try {
      const v = JSON.parse(s.getItem(key) || 'null');
      return v && typeof v === 'object' ? v : fallback();
    } catch (e) { return fallback(); }
  }
  function saveJson(key, value) {
    const s = storage();
    if (!s) return;
    try { s.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function readSuppressed(v) {
    const suppressed = {};
    const src = v && v.suppressed && typeof v.suppressed === 'object' && !Array.isArray(v.suppressed) ? v.suppressed : {};
    for (const hash of Object.keys(src)) {
      const when = src[hash];
      if (!/^[0-9a-f]{32}$/.test(hash) || typeof when !== 'string' || !when) continue;
      suppressed[hash] = when;
    }
    return suppressed;
  }
  function validOp(op) {
    if (!op || typeof op !== 'object') return false;
    if (!Number.isInteger(op.n) || op.n < 0 || op.n > 1e15) return false;
    if (typeof op.c !== 'string' || !op.c || op.c.length > 32) return false;
    if (op.k !== 's' && op.k !== 'u' && op.k !== 'p') return false;
    if (op.k === 'p') return true;
    if (!/^[0-9a-f]{32}$/.test(op.h || '')) return false;
    return op.k === 'u' || (typeof op.d === 'string' && !!op.d);
  }
  function canonicalize(op) {
    const out = {n: op.n, c: op.c, k: op.k};
    if (op.k !== 'p') out.h = op.h;
    if (op.k === 's') out.d = op.d;
    return out;
  }
  function opId(op) { return op.c + '\u0000' + op.n + '\u0000' + op.k + '\u0000' + (op.h || ''); }
  function dedupe(ops) {
    const map = new Map();
    for (const op of ops || []) if (validOp(op) && !map.has(opId(op))) map.set(opId(op), canonicalize(op));
    return [...map.values()];
  }
  function after(a, b) { return a.n > b.n || (a.n === b.n && a.c > b.c); }
  function compact(ops) {
    const list = dedupe(ops);
    let purge = null;
    for (const op of list) if (op.k === 'p' && (!purge || after(op, purge))) purge = op;
    if (!purge) return list;
    return list.filter(op => op === purge || after(op, purge));
  }
  function fold(ops) {
    const sorted = compact(ops).slice().sort((a, b) => a.n - b.n || (a.c < b.c ? -1 : a.c > b.c ? 1 : 0) || (a.k === 'p') - (b.k === 'p'));
    const suppressed = {};
    for (const op of sorted) {
      if (op.k === 'p') { for (const hash of Object.keys(suppressed)) delete suppressed[hash]; }
      else if (op.k === 'u') delete suppressed[op.h];
      else suppressed[op.h] = op.d;
    }
    return suppressed;
  }
  function opsKey(ops) {
    return compact(ops).map(op => op.n + '\u0000' + op.c + '\u0000' + op.k + '\u0000' + (op.h || '') + '\u0000' + (op.d || '')).sort().join('\n');
  }
  function sameMap(a, b) {
    const as = a || {}, bs = b || {};
    const keys = Object.keys(as);
    if (keys.length !== Object.keys(bs).length) return false;
    return keys.every(key => as[key] === bs[key]);
  }
  function legacyOps(suppressed) {
    return Object.keys(suppressed).sort().map(hash => ({n: 0, c: 'legacy', k: 's', h: hash, d: suppressed[hash]}));
  }
  function opsFromStored(v) {
    if (v && Array.isArray(v.ops)) {
      const ops = compact(dedupe(v.ops));
      if (ops.length || !Object.keys(readSuppressed(v)).length) return ops;
    }
    return legacyOps(readSuppressed(v));
  }
  function clientId() {
    if (!state.client) state.client = Math.floor(Math.random() * 0x100000000).toString(16).padStart(8, '0');
    return state.client;
  }
  function touchClock(ops) {
    for (const op of ops) if (op.n > state.clock) state.clock = op.n;
  }
  function makeOp(kind, hash, day) {
    state.clock += 1;
    const op = {n: state.clock, c: clientId(), k: kind};
    if (kind !== 'p') op.h = hash;
    if (kind === 's') op.d = day;
    return op;
  }
  function ledgerRef() {
    try {
      if (typeof db === 'undefined' || !db || typeof db.doc !== 'function') return null;
      return db.doc(LEDGER_DOC);
    } catch (e) { return null; }
  }
  function currentUserId() {
    try {
      const L = globalThis.CompassoLocal || (typeof window !== 'undefined' ? window.CompassoLocal : null);
      const id = L && typeof L.userId === 'function' ? L.userId() : '';
      if (typeof id !== 'string') return '';
      const clean = id.trim();
      if (!clean || clean.length > 128) return '';
      return clean;
    } catch (e) { return ''; }
  }
  function ledgerStorageKey(userId) {
    const id = userId == null ? currentUserId() : userId;
    return id ? LEDGER_KEY + ':' + id : LEDGER_KEY;
  }
  function isLedgerStorageKey(key) {
    return key === LEDGER_KEY || key === LEGACY_LEDGER_KEY
      || (typeof key === 'string' && (key.indexOf(LEDGER_KEY + ':') === 0 || key.indexOf(LEGACY_LEDGER_KEY + ':') === 0));
  }
  function migrateOwnLedger(userId) {
    const s = storage();
    if (!s || !userId) return;
    const next = LEDGER_KEY + ':' + userId;
    const prev = LEGACY_LEDGER_KEY + ':' + userId;
    try {
      if (s.getItem(next) != null) return;
      const value = s.getItem(prev);
      if (value == null) return;
      s.setItem(next, value);
    } catch (e) {}
  }
  function eachStorageKey(s, fn) {
    if (!s || typeof s.length !== 'number' || typeof s.key !== 'function') return;
    const keys = [];
    for (let i = 0; i < s.length; i++) {
      const key = s.key(i);
      if (key) keys.push(key);
    }
    for (let i = 0; i < keys.length; i++) fn(keys[i]);
  }
  function forgetForeignLedger(userId) {
    const s = storage();
    if (!s || !userId) return;
    const keep = ledgerStorageKey(userId);
    const keepLegacy = LEGACY_LEDGER_KEY + ':' + userId;
    eachStorageKey(s, function (key) {
      if (isLedgerStorageKey(key) && key !== keep && key !== keepLegacy) {
        try { s.removeItem(key); } catch (e) {}
      }
    });
  }
  function clearLedgerCache() {
    const s = storage();
    if (!s) return;
    eachStorageKey(s, function (key) {
      if (isLedgerStorageKey(key)) {
        try { s.removeItem(key); } catch (e) {}
      }
    });
  }
  function loadLedger() {
    const id = currentUserId();
    if (id) migrateOwnLedger(id);
    if (id) forgetForeignLedger(id);
    const key = ledgerStorageKey(id);
    let v = loadJson(key, function () { return {suppressed: {}}; });
    if (id && v && typeof v.owner === 'string' && v.owner && v.owner !== id) {
      const s = storage();
      if (s) try { s.removeItem(key); } catch (e) {}
      v = {suppressed: {}};
    }
    const ops = opsFromStored(v);
    touchClock(ops);
    return {suppressed: fold(ops), ops: ops};
  }
  function saveLedger(ledger) {
    const id = currentUserId();
    const body = {suppressed: ledger && ledger.suppressed || {}, ops: ledger && ledger.ops || []};
    if (id) body.owner = id;
    saveJson(ledgerStorageKey(id), body);
  }
  function publishLedger(ledger) {
    const ops = ledger && ledger.ops || [];
    const key = opsKey(ops);
    if (key === state.remoteKey) return;
    const ref = ledgerRef();
    if (!ref || typeof ref.set !== 'function') return;
    state.remoteKey = key;
    try {
      const pending = ref.set({suppressed: ledger.suppressed || {}, ops: ops});
      if (pending && typeof pending.then === 'function') pending.then(function () {}, function () { if (state.remoteKey === key) state.remoteKey = ''; });
    } catch (e) { if (state.remoteKey === key) state.remoteKey = ''; }
  }
  function commitLedger(ops) {
    const packed = compact(dedupe(ops));
    touchClock(packed);
    const ledger = {suppressed: fold(packed), ops: packed};
    saveLedger(ledger);
    publishLedger(ledger);
    return ledger;
  }
  function snapshotBody(snap) {
    if (!snap || snap.exists === false || typeof snap.data !== 'function') return null;
    try {
      const data = snap.data();
      return data && typeof data === 'object' ? data : null;
    } catch (e) { return null; }
  }
  function ingestRemote(snap, first) {
    state.seenRemote = true;
    const remoteOps = opsFromStored(snapshotBody(snap));
    const local = loadLedger();
    const ops = compact(dedupe(local.ops.concat(remoteOps)));
    const merged = {suppressed: fold(ops), ops: ops};
    const changed = !sameMap(local.suppressed, merged.suppressed);
    if (changed || opsKey(local.ops) !== opsKey(ops)) saveLedger(merged);
    const remoteKey = opsKey(remoteOps);
    const mergedKey = opsKey(ops);
    if (remoteKey !== mergedKey) { state.remoteKey = remoteKey; publishLedger(merged); }
    else state.remoteKey = mergedKey;
    if (changed) reconcileStored();
    if (first && nativePlatform()) sync('open');
  }
  function watchLedger() {
    if (state.watching) return true;
    const ref = ledgerRef();
    if (!ref || typeof ref.onSnapshot !== 'function') return false;
    state.watching = true;
    let opened = false;
    try {
      ref.onSnapshot(function (snap) {
        const first = !opened;
        opened = true;
        try { ingestRemote(snap, first); } catch (e) {}
      });
    } catch (e) { state.watching = false; return false; }
    return true;
  }
  function loadLink() {
    const s = storage();
    if (s) {
      try {
        if (s.getItem(LINK_KEY) == null) {
          const legacy = s.getItem('compasso:health-link');
          if (legacy != null) s.setItem(LINK_KEY, legacy);
        }
      } catch (e) {}
    }
    return Object.assign(defaultLink(), loadJson(LINK_KEY, defaultLink));
  }
  function saveLink(link) { saveJson(LINK_KEY, link); }
  function currentWorkouts() {
    return typeof S !== 'undefined' && S && Array.isArray(S.workouts) ? S.workouts : [];
  }
  function he(s) {
    if (typeof esc === 'function') return esc(s);
    return String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  }
  function say(m, act) { if (typeof toast === 'function') toast(m, act); }
  function refreshSettings() {
    if (typeof document === 'undefined' || !document.getElementById || !document.getElementById('health-settings')) return;
    if (typeof rerenderSettings !== 'function') return;
    try { rerenderSettings(); } catch (e) {}
  }
  function mergeLedger(planLedger, liveLedger) {
    const liveOps = liveLedger && liveLedger.ops || [];
    touchClock(liveOps);
    const suppressed = fold(liveOps);
    const now = Date.now();
    for (const hash of Object.keys(state.undo)) if (state.undo[hash] < now) delete state.undo[hash];
    const extra = [];
    for (const [hash, when] of Object.entries(planLedger && planLedger.suppressed || {})) {
      if (state.undo[hash]) continue;
      if (!/^[0-9a-f]{32}$/.test(hash) || typeof when !== 'string' || !when) continue;
      if (!suppressed[hash]) extra.push(makeOp('s', hash, when));
    }
    const ops = compact(dedupe(liveOps.concat(extra)));
    return {suppressed: fold(ops), ops: ops};
  }
  function applyPlan(plan) {
    const ledger = mergeLedger(plan.ledger, loadLedger());
    saveLedger(ledger);
    // Antes do primeiro snapshot o cache pode estar vazio: publicar aqui
    // apagaria o livro-razão que ainda vai chegar da nuvem.
    if (state.seenRemote) publishLedger(ledger);
    const skip = new Set(Object.keys(state.undo).filter(h => state.undo[h] >= Date.now()));
    const deletes = plan.deleteIds.filter(id => !skip.has(hashFromId(id)));
    const drop = new Set(deletes);
    if (typeof del === 'function') for (const id of deletes) del('workouts', id);
    if (typeof put === 'function') for (const row of plan.upserts) if (!drop.has(row.id)) put('workouts', row.id, row.data);
  }
  function reconcileStored() {
    return enqueue(function () {
      const plan = planImport({
        platform: nativePlatform() || 'ios', timeZone: deviceZone(), today: deviceToday(),
        windowDays: WINDOW_HISTORY, readOk: false,
        ledger: loadLedger(), existing: currentWorkouts(), incoming: []
      });
      applyPlan(plan);
    });
  }
  function authOptions() { return {read: ['workouts'], write: [], requestHistoryAccess: true}; }
  function readAccess(status) {
    const denied = status && Array.isArray(status.readDenied) && status.readDenied.indexOf('workouts') >= 0;
    const granted = status && Array.isArray(status.readAuthorized) && status.readAuthorized.indexOf('workouts') >= 0;
    if (granted) return 'granted';
    if (denied) return 'denied';
    return 'unknown';
  }
  async function readWorkouts(Health, days) {
    const end = new Date();
    const start = new Date(end.getTime() - days * 86400000);
    const incoming = [];
    let anchor, prev = '';
    for (let page = 0; page < 50; page++) {
      const result = await Health.queryWorkouts({startDate: start.toISOString(), endDate: end.toISOString(), limit: 100, ascending: true, anchor});
      const batch = result && result.workouts || [];
      incoming.push.apply(incoming, batch);
      anchor = result && result.anchor || '';
      if (!anchor || anchor === prev || !batch.length) break;
      prev = anchor;
    }
    return incoming;
  }
  async function syncBody(reason) {
    const manual = reason === 'manual';
    if (state.busy) return;
    const link = loadLink();
    if (!link.connected) return;
    if (!manual && Date.now() - state.lastAuto < 30000) return;
    if (!manual) state.lastAuto = Date.now();
    state.busy = true;
    state.msg = 'Sincronizando treinos…';
    refreshSettings();
    try {
      const Health = plugin();
      if (!Health || typeof Health.queryWorkouts !== 'function') throw new Error('plugin');
      const platform = nativePlatform();
      let history = platform === 'ios' || !!link.historyAccess;
      let access = 'unknown';
      if (typeof Health.checkAuthorization === 'function') {
        const status = await Health.checkAuthorization(authOptions());
        access = readAccess(status);
        if (platform === 'android' && access === 'denied') {
          const next = loadLink();
          next.permission = 'denied';
          next.readConfirmed = false;
          next.lastError = '';
          next.platform = platform;
          saveLink(next);
          state.msg = '';
          return;
        }
        if (status && typeof status.historyAccessAuthorized === 'boolean') history = platform === 'ios' || status.historyAccessAuthorized;
      }
      const days = windowDaysFor(platform, history);
      const incoming = await readWorkouts(Health, days);
      const plan = planImport({
        platform, timeZone: deviceZone(), today: deviceToday(), windowDays: days,
        readOk: true, ledger: loadLedger(), existing: currentWorkouts(), incoming
      });
      applyPlan(plan);
      const now = new Date().toISOString();
      const next = loadLink();
      next.lastSync = now;
      next.lastAttempt = now;
      next.historyAccess = platform === 'android' ? !!history : null;
      next.lastError = '';
      next.permission = '';
      next.platform = platform;
      next.lastReadCount = incoming.length;
      next.readConfirmed = access === 'granted';
      if (incoming.length > 0) next.everRead = true;
      saveLink(next);
      const n = plan.upserts.length;
      state.msg = n ? n + (n > 1 ? ' treinos importados' : ' treino importado') : 'Treinos em dia';
      if (manual) say(state.msg);
    } catch (e) {
      state.msg = '';
      const next = loadLink();
      next.lastError = 'sync';
      next.lastAttempt = new Date().toISOString();
      saveLink(next);
      if (manual) say('Falha ao sincronizar', {label: 'Tentar de novo', fn: function () { sync('manual'); }});
    } finally {
      state.busy = false;
      refreshSettings();
    }
  }
  function sync(reason) {
    if (!nativePlatform()) {
      if (reason === 'manual') say('A integração com o ' + IOS_HEALTH_NAME + ' e a ' + ANDROID_HEALTH_NAME + ' só funciona no aplicativo do iPhone ou do Android.');
      return Promise.resolve();
    }
    if (reason !== 'manual' && !loadLink().connected) return Promise.resolve();
    if (reason !== 'manual' && Date.now() - state.lastAuto < 30000) return Promise.resolve();
    return enqueue(function () { return syncBody(reason); });
  }
  function ensureAvailability() {
    if (!nativePlatform() || state.checking) return;
    const Health = plugin();
    if (!Health || typeof Health.isAvailable !== 'function') {
      state.availability = {available: false, platform: nativePlatform(), reason: 'plugin'};
      return;
    }
    state.checking = true;
    Promise.resolve().then(function () { return Health.isAvailable(); }).then(function (a) {
      const next = a && typeof a === 'object' ? a : {available: false};
      const changed = JSON.stringify(next) !== JSON.stringify(state.availability);
      state.availability = next;
      state.checking = false;
      if (changed) refreshSettings();
    }, function () {
      state.availability = {available: false, platform: nativePlatform()};
      state.checking = false;
      refreshSettings();
    });
  }
  async function connect() {
    if (!nativePlatform() || state.busy) return;
    state.busy = true;
    refreshSettings();
    let linked = false;
    try {
      const Health = plugin();
      if (!Health || typeof Health.requestAuthorization !== 'function') throw new Error('plugin');
      const platform = nativePlatform();
      const availability = typeof Health.isAvailable === 'function' ? await Health.isAvailable() : {available: false};
      state.availability = availability || {available: false};
      if (!availability || availability.available === false) { state.msg = ''; return; }
      const status = await Health.requestAuthorization(authOptions());
      const access = readAccess(status);
      const link = loadLink();
      link.platform = platform;
      link.consentedAt = link.consentedAt || new Date().toISOString();
      link.historyAccess = status && typeof status.historyAccessAuthorized === 'boolean' ? status.historyAccessAuthorized : null;
      link.lastError = '';
      link.readConfirmed = access === 'granted';
      if (platform === 'android' && access === 'denied') {
        link.connected = true;
        link.permission = 'denied';
        saveLink(link);
        state.msg = '';
        return;
      }
      if (platform === 'ios' && access !== 'granted') {
        state.msg = '';
        return;
      }
      link.connected = true;
      link.permission = '';
      saveLink(link);
      state.msg = '';
      linked = true;
    } catch (e) {
      state.msg = '';
      say('Não foi possível conectar.');
    } finally {
      state.busy = false;
    }
    if (linked) await sync('manual');
    if (typeof settingsModal === 'function') { try { settingsModal(); } catch (e) {} }
    else refreshSettings();
  }
  function disconnect(purge) {
    if (purge) {
      if (typeof del === 'function') {
        for (const w of currentWorkouts().filter(x => x && x.source === 'health')) del('workouts', w.id);
      }
      state.undo = {};
      commitLedger(loadLedger().ops.concat([makeOp('p')]));
    }
    const link = loadLink();
    link.connected = false;
    link.permission = '';
    link.lastError = '';
    saveLink(link);
    state.msg = '';
    say(purge ? 'Integração desconectada e treinos importados apagados.' : 'Integração desconectada. Os treinos importados foram mantidos.');
    if (typeof settingsModal === 'function') { try { settingsModal(); } catch (e) {} }
  }
  function suppressHash(hash) {
    delete state.undo[hash];
    commitLedger(loadLedger().ops.concat([makeOp('s', hash, deviceToday())]));
  }
  function unsuppressHash(hash) {
    state.undo[hash] = Date.now() + 15000;
    commitLedger(loadLedger().ops.concat([makeOp('u', hash)]));
  }
  function stripCopy(o) {
    if (typeof strip === 'function') return strip(o);
    const copy = Object.assign({}, o);
    delete copy.id;
    return copy;
  }

  function healthName(platform) { return platform === 'android' ? ANDROID_HEALTH_NAME : IOS_HEALTH_NAME; }
  function syncWhen(iso, today, timeZone) {
    const parts = localParts(iso, timeZone || 'UTC');
    if (!parts) return '';
    let day;
    if (parts.date === today) day = 'hoje';
    else if (parts.date === addDays(today, -1)) day = 'ontem';
    else {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(parts.date);
      day = m ? String(+m[3]) + ' ' + MESES[+m[2] - 1] : parts.date;
    }
    return day + ', ' + parts.startTime;
  }
  /* Heurística conservadora. O HealthKit não diz se a leitura foi negada: no plugin,
     readAuthorized significa só que o pedido já foi apresentado (.unnecessary), e
     readDenied no iOS significa que o pedido ainda não foi feito. O estado "sem treinos
     lidos" só aparece depois de uma leitura concluída e vazia, sem treino já importado
     neste iPhone e sem nenhum treino de saúde desta plataforma na conta. */
  function showEmptyRead(platform, link, workouts) {
    if (platform !== 'ios' || !link || !link.connected) return false;
    if (link.permission === 'denied' || link.lastError) return false;
    if (!link.lastSync || link.lastReadCount !== 0) return false;
    if (link.everRead || !link.readConfirmed) return false;
    const list = Array.isArray(workouts) ? workouts : [];
    return !list.some(w => w && w.source === 'health' && (w.healthPlatform || 'ios') === 'ios');
  }
  function uiState(model) {
    if (!model || (model.native !== 'ios' && model.native !== 'android')) return 'hidden';
    if (!model.availability) return 'checking';
    if (model.availability.available === false) return model.native === 'android' ? 'missing' : 'unavailable';
    const link = model.link || {};
    if (!link.connected) return 'disconnected';
    if (model.native === 'android' && link.permission === 'denied') return 'denied';
    if (link.lastError) return 'error';
    if (showEmptyRead(model.native, link, model.workouts)) return 'empty';
    return 'connected';
  }
  function factIcon(name) {
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (FACT_ICON[name] || '') + '</svg>';
  }
  function appleMark() {
    return '<img class="hc-mark hc-mark-apple" src="' + APPLE_ICON_SRC + '" alt="" width="44" height="44" aria-hidden="true" onerror="this.remove()">';
  }
  function connectMark() {
    return '<span class="hc-mark hc-mark-connect" aria-hidden="true">'
      + '<img class="hc-logo hc-logo-color" src="health_connect_logo.png" alt="" width="44" height="44">'
      + '<img class="hc-logo hc-logo-white" src="health_connect_logo_white.png" alt="" width="44" height="44">'
      + '</span>';
  }
  function providerMark(platform) { return platform === 'android' ? connectMark() : appleMark(); }
  function smallButton(act, label, opts) {
    const danger = opts && opts.danger ? ' danger' : '';
    const dis = opts && opts.disabled ? ' disabled' : '';
    return '<button type="button" class="btn small' + danger + '" data-act="' + act + '"' + dis + '>' + label + '</button>';
  }
  function consentMarkup(platform) {
    const name = healthName(platform);
    const of = platform === 'android' ? 'da' : 'do';
    const note = platform === 'android' ? 'Em seguida, o Android pede a sua permissão.' : 'Em seguida, o iPhone pede a sua permissão.';
    const items = FACTS.map(function (row) {
      return '<li>' + factIcon(row[0]) + '<span>' + he(row[1]) + '</span></li>';
    }).join('');
    return '<h2 class="hc-title">' + providerMark(platform) + he(name) + '</h2><div class="form">'
      + '<p class="hc-lead">Os treinos ' + of + ' ' + he(name) + ' marcam seus hábitos de treino e contam para as metas.</p>'
      + '<ul class="hc-facts recbox">' + items + '</ul>'
      + '<p class="hc-note">' + note + '</p>'
      + '<a class="hc-policy" href="' + PRIVACY_POLICY_URL + '" target="_blank" rel="noopener noreferrer">Política de privacidade</a>'
      + '<div class="sheet-foot hc-consent-foot"><div class="r"><button type="button" class="btn" data-act="health-dismiss">Agora não</button>'
      + '<button type="button" class="btn primary" data-act="health-consent">Continuar</button></div></div></div>';
  }
  function disconnectMarkup(platform) {
    const name = healthName(platform === 'android' ? 'android' : 'ios');
    const title = platform === 'android'
      ? 'Desconectar a<br>' + he(name) + '?'
      : 'Desconectar<br>o ' + he(name) + '?';
    const note = platform === 'android'
      ? 'A permissão no sistema não muda. Para retirá-la, use as configurações da ' + name + '.'
      : 'A permissão no sistema não muda. Para retirá-la, use os ajustes do iPhone.';
    return '<h2>' + title + '</h2><div class="form">'
      + '<p class="hc-lead">O Orbit para de ler seus treinos. Os treinos já importados continuam na sua conta, a menos que você os apague.</p>'
      + '<p class="hc-note">' + he(note) + '</p>'
      + '<div class="sheet-foot stack"><button type="button" class="btn primary" data-act="health-keep">Desconectar e manter treinos</button>'
      + '<button type="button" class="btn danger" data-act="health-purge">Desconectar e apagar treinos</button>'
      + '<button type="button" class="btn ghost" data-act="health-back">Voltar</button></div></div>';
  }
  function settingsMarkup(model) {
    const view = uiState(model);
    if (view === 'hidden') return '';
    const native = model.native;
    const name = healthName(native);
    const link = model.link || defaultLink();
    const zone = model.timeZone || deviceZone();
    const day = model.today || deviceToday();
    let line = '<b>' + he(name) + '</b>';
    let support = '';
    let actions = '';
    const busy = !!model.busy;
    const syncLabel = busy ? 'Sincronizando…' : 'Sincronizar';
    if (view === 'missing') {
      line += ' · não instalada';
      support = 'Instale no Google Play para sincronizar seus treinos.';
      actions = '<a class="btn small" href="' + HEALTH_CONNECT_URL + '" target="_blank" rel="noopener noreferrer">Instalar</a>';
    } else if (view === 'checking') {
      support = 'Verificando…';
    } else if (view === 'unavailable') {
      support = 'O ' + name + ' não está disponível neste aparelho.';
    } else if (view === 'disconnected') {
      line += ' · desconectado';
      support = 'Marca hábitos e metas sozinho.';
      actions = smallButton('health-open', 'Conectar', {disabled: busy});
    } else if (view === 'denied') {
      support = 'Sem permissão. Libere nos ajustes.';
      actions = smallButton('health-settings', 'Abrir ajustes') + smallButton('health-disconnect', 'Desconectar', {danger: true});
    } else if (view === 'empty') {
      line += ' · sem treinos lidos';
      support = 'Confira o acesso nos ajustes.';
      actions = smallButton('health-settings', 'Abrir ajustes') + smallButton('health-disconnect', 'Desconectar', {danger: true});
    } else if (view === 'error') {
      line += ' · erro';
      const when = syncWhen(link.lastAttempt || link.lastSync, day, zone);
      support = when ? 'Última tentativa: ' + when : '';
      actions = smallButton('health-sync', busy ? 'Sincronizando…' : 'Tentar de novo', {disabled: busy})
        + smallButton('health-disconnect', 'Desconectar', {danger: true});
    } else {
      line += ' · conectado';
      const when = syncWhen(link.lastSync, day, zone);
      support = when ? 'Última sincronização: ' + when : '';
      actions = smallButton('health-sync', syncLabel, {disabled: busy}) + smallButton('health-disconnect', 'Desconectar', {danger: true});
    }
    return '<div class="lbl">Treinos</div><div class="recbox" id="health-settings"><div class="hc-row">' + providerMark(native)
      + '<div class="hc-main"><div class="hc-line">' + line + '</div>'
      + (support ? '<div class="muted small">' + he(support) + '</div>' : '')
      + (actions ? '<div class="actions">' + actions + '</div>' : '')
      + '</div></div></div>';
  }
  function settingsSection() {
    if (!nativePlatform()) return '';
    ensureAvailability();
    return settingsMarkup({native: nativePlatform(), availability: state.availability, link: loadLink(), busy: state.busy, workouts: currentWorkouts()});
  }
  function openConsent() {
    if (typeof openModal !== 'function') return;
    openModal(consentMarkup(nativePlatform()));
  }
  function openDisconnect() {
    if (typeof openModal !== 'function') return;
    openModal(disconnectMarkup(nativePlatform()));
  }
  function openUrl(url) {
    try {
      const cap = globalThis.Capacitor;
      if (cap && typeof cap.registerPlugin === 'function') {
        const App = cap.registerPlugin('App');
        if (App && typeof App.openUrl === 'function') return Promise.resolve(App.openUrl({url: url}));
      }
    } catch (e) {}
    return Promise.resolve();
  }
  /* Android: Health.openHealthConnectSettings abre a tela da Conexão Saúde
     (o plugin não faz nada no iOS). iOS: app-settings: abre a página do app
     nos Ajustes. O HealthKit não tem URL pública para a lista de permissão. */
  function openSystemSettings() {
    const platform = nativePlatform();
    if (!platform) return Promise.resolve();
    if (platform === 'android') {
      const Health = plugin();
      if (Health && typeof Health.openHealthConnectSettings === 'function') {
        return Promise.resolve(Health.openHealthConnectSettings()).catch(function () { return openUrl(HEALTH_CONNECT_URL); });
      }
      return openUrl(HEALTH_CONNECT_URL);
    }
    return openUrl('app-settings:');
  }
  function markEdited(doc) {
    if (!doc || doc.source !== 'health') return doc;
    const prev = currentWorkouts().find(x => x.id === doc.id);
    if (!prev) return doc;
    const keys = ['title', 'notes', 'date', 'startTime', 'durMin', 'type', 'sport'];
    const changed = keys.some(k => String(prev[k] ?? '') !== String(doc[k] ?? ''));
    const ex = JSON.stringify(prev.exercises || []) !== JSON.stringify(doc.exercises || []);
    if (prev.healthEdited || changed || ex) doc.healthEdited = true;
    return doc;
  }
  function installHooks() {
    if (state.hooked || typeof A === 'undefined') return;
    state.hooked = true;
    const origDel = A['w-del'];
    A['w-del'] = function (d) {
      const w = currentWorkouts().find(x => x.id === d.id);
      if (!w || w.source !== 'health') return origDel(d);
      const hash = hashFromId(w.id);
      if (hash) suppressHash(hash);
      if (typeof del === 'function') del('workouts', w.id);
      if (typeof toast === 'function') toast('Treino excluído', {label: 'Desfazer', fn: function () {
        if (hash) unsuppressHash(hash);
        if (typeof put === 'function' && !currentWorkouts().some(x => x.id === w.id)) put('workouts', w.id, stripCopy(w));
      }});
    };
    A['health-open'] = openConsent;
    A['health-consent'] = function () { connect(); };
    A['health-sync'] = function () { sync('manual'); };
    A['health-disconnect'] = openDisconnect;
    A['health-keep'] = function () { disconnect(false); };
    A['health-purge'] = function () { disconnect(true); };
    A['health-settings'] = function () { openSystemSettings(); };
    A['health-dismiss'] = function () { if (typeof closeModal === 'function') closeModal(); };
    A['health-back'] = function () { if (typeof settingsModal === 'function') settingsModal(); else if (typeof closeModal === 'function') closeModal(); };
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') sync('foreground');
      });
    }
    try {
      const cap = globalThis.Capacitor;
      if (nativePlatform() && cap && typeof cap.registerPlugin === 'function') {
        const App = cap.registerPlugin('App');
        if (App && typeof App.addListener === 'function') App.addListener('appStateChange', function (s) { if (s && s.isActive) sync('foreground'); });
      }
    } catch (e) {}
  }

  const api = {
    sha256Hex, healthHash, healthDocId, hashFromId, mapHealthType, healthTitle, localParts, civilToUtcMs,
    addDays, windowDaysFor, sessionOf, sameSession, isStravaSource, userEdited, planImport,
    IOS_HEALTH_NAME, ANDROID_HEALTH_NAME, PRIVACY_POLICY_URL, syncWhen, showEmptyRead, uiState,
    settingsMarkup, consentMarkup, disconnectMarkup, settingsSection,
    markEdited, onWorkouts: function () { try { reconcileStored(); } catch (e) {} },
    onDataReady: function () {
      try {
        if (state.booted) return;
        if (typeof db === 'undefined' || !db) return;
        state.booted = true;
        if (!watchLedger() && nativePlatform()) sync('open');
      } catch (e) {}
    },
    afterStrava: function () { return reconcileStored(); },
    clearLedgerCache: clearLedgerCache,
    install: installHooks
  };
  globalThis.COMPASSO_HEALTH = api;
  try { installHooks(); } catch (e) {}
})();
