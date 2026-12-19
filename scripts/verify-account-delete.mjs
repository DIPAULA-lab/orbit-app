// Exclusão de conta: confirmação, revogação que não interrompe, limpeza do aparelho
// e o banco SQLite local num diretório temporário. Não fala com o Supabase.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {confirmationAccepted, deleteAccount} from '../supabase/functions/compasso-cloud/account-delete.mjs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const root = fileURLToPath(new URL('..', import.meta.url));
const USER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const TOKEN = 'ya29.google-access-token';
const STRAVA = 'strava-access-token-value';

const cases = [
  ['EXCLUIR', '', true],
  ['  EXCLUIR  ', 'a@b.c', true],
  ['excluir', 'a@b.c', false],
  ['EXCLUIR ', 'a@b.c', true],
  ['A@B.C', 'a@b.c', true],
  [' a@b.c ', 'A@B.C', true],
  ['', 'a@b.c', false],
  ['a@b.c', '', false],
  ['outro@b.c', 'a@b.c', false],
  ['EXCLUIR@b.c', 'a@b.c', false],
];
for (const [typed, email, expected] of cases) {
  assert.equal(confirmationAccepted(typed, email), expected, `${typed} / ${email}`);
}

function client(handler) {
  function builder(table) {
    const op = {table, action: 'select', filters: [], cols: ''};
    const api = {
      select(cols) { op.cols = cols; if (op.action !== 'delete') op.action = 'select'; return api; },
      delete() { op.action = 'delete'; return api; },
      eq(column, value) { op.filters.push([column, value]); return api; },
      limit(n) { op.limit = n; return api; },
      maybeSingle() { return Promise.resolve(handler({...op, action: 'select', single: true})); },
      then(resolve, reject) { return Promise.resolve(handler({...op})).then(resolve, reject); },
    };
    return api;
  }
  return {
    from: builder,
    rpc(name, args) { return Promise.resolve(handler({rpc: name, args})); },
    auth: {admin: {deleteUser(id) { return Promise.resolve(handler({deleteUser: id})); }}},
  };
}

async function runDelete(options) {
  const steps = [];
  const logs = [];
  const fetches = [];
  const db = client(op => {
    steps.push(op.rpc ? 'rpc' : op.deleteUser ? 'auth' : `${op.action}:${op.table}`);
    if (op.rpc) return options.rpc(op);
    if (op.deleteUser) {
      assert.equal(op.deleteUser, USER);
      assert.notEqual(op.deleteUser, OTHER);
      return options.auth(op);
    }
    if (op.action === 'select' && op.table === 'compasso_connections') return {data: options.connection, error: null};
    if (op.action === 'select' && op.table === 'compasso_push_devices') {
      assert.deepEqual(op.filters, [['user_id', USER]]);
      return {data: [{id: 'device-1'}], error: null};
    }
    if (op.action === 'delete') {
      const owner = op.filters.find(pair => pair[0] === 'user_id');
      if (owner) assert.equal(owner[1], USER);
      if (op.table === 'compasso_push_deliveries') assert.deepEqual(op.filters, [['device_id', 'device-1']]);
      return {data: [], error: null};
    }
    return {data: null, error: null};
  });
  const result = await deleteAccount({
    db,
    user: {id: USER, email: 'a@b.c', userId: OTHER},
    confirm: options.confirm,
    googleAccessToken: options.google,
    fetchImpl: async (url, init) => {
      fetches.push({url: String(url), body: init && init.body});
      return options.fetch(String(url), init && init.body);
    },
    refreshStrava: options.refresh,
    log: code => logs.push(code),
  });
  return {result, steps, logs, fetches};
}

const ok = await runDelete({
  confirm: 'EXCLUIR',
  google: TOKEN,
  connection: {data: {access_token: STRAVA, refresh_token: 'refresh-token-value'}},
  rpc: () => ({data: null, error: null}),
  auth: () => ({error: null}),
  fetch: url => ({ok: true, status: 200, url}),
  refresh: () => { throw new Error('não deveria renovar'); },
});
assert.equal(ok.result.deleted, true);
assert.deepEqual(ok.logs, []);
assert.equal(ok.fetches[0].url, 'https://www.strava.com/oauth/deauthorize');
assert.equal(ok.fetches[0].body.includes(STRAVA), true);
assert.equal(ok.fetches[1].url, 'https://oauth2.googleapis.com/revoke');
assert.equal(ok.fetches[1].body.includes(TOKEN), true);
assert.equal(ok.logs.join(' ').includes(TOKEN), false);
assert.equal(ok.logs.join(' ').includes(STRAVA), false);
assert.equal(ok.steps[0], 'select:compasso_connections');
assert.ok(ok.steps.indexOf('rpc') > 0);
assert.equal(ok.steps.at(-1), 'auth');
assert.equal(ok.steps.filter(step => step.startsWith('delete:')).length, 0);

const byEmail = await runDelete({
  confirm: ' A@B.C ',
  connection: null,
  rpc: () => ({data: null, error: null}),
  auth: () => ({error: null}),
  fetch: () => { throw new Error('sem integração'); },
});
assert.equal(byEmail.result.deleted, true);
assert.deepEqual(byEmail.fetches, []);

await assert.rejects(runDelete({
  confirm: 'excluir',
  connection: {data: {access_token: STRAVA, refresh_token: 'refresh-token-value'}},
  rpc: () => { throw new Error('não apaga'); },
  auth: () => { throw new Error('não apaga'); },
  fetch: () => { throw new Error('não revoga'); },
}), error => error.code === 'confirm_required');

let refreshed = 0;
const retried = await runDelete({
  confirm: 'EXCLUIR',
  connection: {data: {access_token: STRAVA, refresh_token: 'refresh-token-value'}},
  rpc: () => ({data: null, error: null}),
  auth: () => ({error: null}),
  refresh: async () => { refreshed += 1; return 'fresh-strava-token'; },
  fetch: (_url, body) => ({ok: body.includes('fresh-strava-token'), status: body.includes('fresh-strava-token') ? 200 : 401}),
});
assert.equal(refreshed, 1);
assert.deepEqual(retried.logs, []);
assert.equal(retried.fetches.length, 2);

const failedRevoke = await runDelete({
  confirm: 'EXCLUIR',
  google: TOKEN,
  connection: {data: {access_token: STRAVA, refresh_token: 'refresh-token-value'}},
  rpc: () => ({data: null, error: null}),
  auth: () => ({error: null}),
  fetch: url => { if (url.includes('revoke')) throw new Error('offline'); return {ok: false, status: 500}; },
});
assert.equal(failedRevoke.result.deleted, true);
assert.deepEqual(failedRevoke.logs, ['strava_deauthorize_failed', 'google_revoke_failed']);
assert.equal(failedRevoke.logs.join(' ').includes(TOKEN), false);

const explicit = await runDelete({
  confirm: 'EXCLUIR',
  connection: null,
  rpc: () => ({data: null, error: {code: 'PGRST202', message: 'Could not find the function delete_own_account_data'}}),
  auth: () => ({error: null}),
  fetch: () => ({ok: true, status: 200}),
});
assert.equal(explicit.result.deleted, true);
for (const table of ['docs', 'compasso_push_devices', 'compasso_connections', 'compasso_oauth_states', 'compasso_install_tickets', 'app_members']) {
  assert.equal(explicit.steps.includes(`delete:${table}`), true, table);
}
assert.equal(explicit.steps.includes('delete:compasso_push_deliveries'), true);
assert.equal(explicit.steps.at(-1), 'auth');

await assert.rejects(runDelete({
  confirm: 'EXCLUIR',
  connection: null,
  rpc: () => ({data: null, error: {code: '42501', message: 'forbidden'}}),
  auth: () => { throw new Error('auth não pode rodar'); },
  fetch: () => ({ok: true, status: 200}),
}), error => error.code === 'server_unavailable');

let authTries = 0;
let rpcTries = 0;
const retriedAuth = await runDelete({
  confirm: 'EXCLUIR',
  connection: null,
  rpc: () => { rpcTries += 1; return {data: null, error: null}; },
  auth: () => ({error: ++authTries === 1 ? {message: 'fk'} : null}),
  fetch: () => ({ok: true, status: 200}),
});
assert.equal(retriedAuth.result.deleted, true);
assert.equal(authTries, 2);
assert.equal(rpcTries, 2);

await assert.rejects(deleteAccount({
  db: client(() => ({error: null})),
  user: {id: 'não-é-uuid', email: 'a@b.c'},
  confirm: 'EXCLUIR',
  fetchImpl: async () => ({ok: true, status: 200}),
  log: () => {},
}), error => error.code === 'not_authenticated');

const browser = read('../public/account-delete.js');
const sandbox = {
  console, URLSearchParams, AbortSignal, JSON, Object, Promise, Array, String, Number, Error, RegExp, fetch,
  document: {addEventListener() {}, querySelector() { return null; }, getElementById() { return null; }, createElement() { return {innerHTML: ''}; }},
  navigator: {},
  location: {reload() {}},
  localStorage: {getItem() { return null; }, clear() {}},
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(browser, sandbox, {filename: 'account-delete.js'});
const ui = sandbox.COMPASSO_ACCOUNT_DELETE;
assert.equal(Object.prototype.hasOwnProperty.call(ui, 'PROVISIONAL'), false);
assert.equal(/PROVIS[OÓ]RIO|data-provisional|Provisório, pendente do Designer|Não pode ser desfeita/i.test(browser), false);
for (const [typed, email, expected] of cases) assert.equal(ui.confirmationAccepted(typed, email), expected);
const warnings = {
  server: 'Esta ação é irreversível. Apaga o banco e os backups deste computador, e também os dados deste navegador.',
  local: 'Esta ação é irreversível. Apaga os hábitos, as tarefas, as metas, os treinos e a agenda salvos neste navegador.',
  supabase: 'Esta ação é irreversível. Apaga os hábitos, as tarefas, as metas, os treinos, a agenda e a sessão desta conta, na nuvem e neste aparelho.',
};
for (const mode of ['supabase', 'server', 'local']) {
  const markup = ui.settingsMarkup({mode, email: ''});
  assert.match(markup, /class="lbl">Conta</);
  assert.match(markup, /class="recbox" data-account-delete/);
  assert.equal(markup.includes('data-provisional'), false);
  assert.equal(markup.includes('Provisório'), false);
  assert.equal(markup.includes('Não pode ser desfeita'), false);
  assert.match(markup, /font-size:14px;font-weight:600;color:var\(--ink\);margin:0">Excluir conta</);
  assert.match(markup, /class="muted small" style="margin:0">/);
  assert.equal((markup.match(/irreversível/g) || []).length, 1);
  assert.equal(markup.includes(warnings[mode]), true);
  assert.match(markup, /class="btn small danger" data-act="account-delete-open" style="min-height:44px;min-width:44px">Excluir conta</);
  assert.equal(markup.includes('<style'), false);
}
const cloudSheet = ui.confirmMarkup({mode: 'supabase', email: 'a<b@c.com'});
assert.match(cloudSheet, /<h2>Excluir conta\?<\/h2>/);
assert.match(cloudSheet, /id="account-delete-warn" style="margin:0;font-size:15px;line-height:1.4;color:var\(--ink\)"/);
assert.match(cloudSheet, /Conta: <b>a&lt;b@c\.com<\/b>/);
assert.match(cloudSheet, /Digite EXCLUIR ou o e-mail da conta para confirmar/);
assert.match(cloudSheet, /id="f-account-delete"[^>]*placeholder="EXCLUIR"[^>]*aria-describedby="account-delete-warn" style="font-size:17px"/);
assert.ok(Number((cloudSheet.match(/id="f-account-delete"[^>]*font-size:(\d+)px/) || [])[1]) >= 16);
assert.match(cloudSheet, /class="sheet-foot stack"/);
assert.match(cloudSheet, /id="account-delete-go"[^>]*style="width:100%;min-height:52px;justify-content:center;border-radius:26px">Excluir conta permanentemente/);
assert.match(cloudSheet, /class="btn ghost" data-act="settings" style="width:100%;min-height:52px;justify-content:center;font-weight:700">Cancelar/);
const foot = cloudSheet.slice(cloudSheet.indexOf('sheet-foot'));
assert.ok(foot.indexOf('account-delete-go') < foot.indexOf('Cancelar'));
assert.equal(cloudSheet.includes('Provisório'), false);
assert.equal(cloudSheet.includes('Não pode ser desfeita'), false);
const cloudEmpty = ui.confirmMarkup({mode: 'supabase', email: ''});
assert.match(cloudEmpty, /e-mail/);
assert.equal(cloudEmpty.includes('Conta:'), false);
assert.equal(ui.confirmMarkup({mode: 'server', email: 'a@b.c'}).includes('e-mail'), false);
assert.match(ui.confirmMarkup({mode: 'local', email: 'a@b.c'}), /Digite EXCLUIR para confirmar/);
assert.equal(ui.confirmMarkup({mode: 'local', email: 'a@b.c'}).includes('e-mail'), false);
assert.equal(ui.confirmMarkup({mode: 'local', email: 'a@b.c'}).includes('Conta:'), false);
const doneCloud = ui.doneMarkup({mode: 'supabase'});
assert.match(doneCloud, /<h2>Conta excluída<\/h2>/);
assert.match(doneCloud, /Sua conta e os dados deste aparelho foram apagados\./);
assert.match(doneCloud, /background:var\(--bg\);color:var\(--ink\);padding:24px/);
assert.match(doneCloud, /color:var\(--ink-3\)/);
assert.match(doneCloud, /id="account-deleted-close"[^>]*style="width:100%;min-height:52px;border-radius:26px;justify-content:center">Fechar/);
for (const mode of ['local', 'server']) {
  const done = ui.doneMarkup({mode});
  assert.match(done, /Os dados deste aparelho foram apagados\./);
  assert.equal(done.includes('Sua conta e os dados'), false);
}
assert.match(browser, /classList\.toggle\('armed'/);
assert.match(browser, /showDone\(current\)/);

const cleared = [];
const storage = {cleared: false, clear() { this.cleared = true; cleared.push('localStorage'); }};
const deletedDb = [];
const errors = await ui.clearDevice({
  log: code => cleared.push(code),
  cancelPush: async () => { cleared.push('push'); throw new Error('push'); },
  releaseSession: async () => { cleared.push('session'); },
  localStorage: storage,
  indexedDB: {
    databases: async () => [{name: 'compasso-db'}, {name: ''}],
    deleteDatabase(name) { deletedDb.push(name); return {set onsuccess(fn) { fn(); }, set onerror(fn) {}, set onblocked(fn) {}}; },
  },
  caches: {keys: async () => { throw new Error('cache'); }, delete() { throw new Error('não chega'); }},
  clearCookie: () => { cleared.push('cookie'); },
});
assert.equal(storage.cleared, true);
assert.deepEqual(deletedDb, ['compasso-db']);
assert.deepEqual([...errors], ['push_unsubscribe_failed', 'caches_failed']);
assert.equal(cleared.includes('session'), true);
assert.equal(cleared.includes('cookie'), true);
assert.match(browser, /__Host-orbit-install=\; Path=\/; Max-Age=0; Secure; SameSite=Strict/);
assert.match(browser, /__Host-compasso-install=\; Path=\/; Max-Age=0; Secure; SameSite=Strict/);
const shimDelete = read('../public/compasso-shim.js');
assert.match(shimDelete, /function clearHealthLedgerCache/);
assert.match(shimDelete, /orbit:health-ledger/);
assert.match(shimDelete, /compasso:health-ledger/);
assert.match(shimDelete, /__Host-orbit-install/);
assert.match(shimDelete, /__Host-compasso-install/);
const releaseAt = shimDelete.indexOf('async releaseSession()');
const releaseBody = shimDelete.slice(releaseAt, shimDelete.indexOf('window.CompassoLocal', releaseAt));
assert.ok(releaseBody.includes('clearHealthLedgerCache()'), 'a exclusão de conta limpa o ledger');
assert.ok(releaseBody.includes('Installation.clear()'), 'a exclusão de conta limpa o cookie de instalação');

const googleLog = [];
let googleCalls = 0;
assert.equal(await ui.revokeGoogleToken('', async () => { googleCalls += 1; }, code => googleLog.push(code)), null);
assert.equal(googleCalls, 0);
assert.equal(await ui.revokeGoogleToken(TOKEN, async () => { throw new Error('offline'); }, code => googleLog.push(code)), 'google_revoke_failed');
assert.deepEqual(googleLog, ['google_revoke_failed']);
assert.equal(googleLog.join(' ').includes(TOKEN), false);

const html = read('../public/index.html');
const hits = html.split('\n').map((line, index) => ({line: index + 1, text: line})).filter(item => item.text.includes('account-delete'));
assert.equal(hits.length, 1);
assert.match(hits[0].text, /<script src="account-delete.js"><\/script>/);
assert.equal(html.includes('account-delete-open'), false);
assert.equal(html.includes('data-account-delete'), false);
assert.equal(html.includes('data-provisional'), false);

const migration = read('../supabase/migrations/20261208223000_account_delete_cascade.sql');
assert.match(migration, /_user_id_fkey/);
assert.match(migration, /array\['docs', 'app_members'\]/);
assert.match(migration, /on delete cascade/);
assert.match(migration, /delete_own_account_data/);
assert.match(migration, /revoke all on function public.delete_own_account_data\(uuid\) from public, anon, authenticated/);
assert.match(migration, /grant execute on function public.delete_own_account_data\(uuid\) to service_role/);
assert.equal(migration.includes('givneltvddpmlnakatgp'), false);
assert.equal(/sb_secret_|service_role_key/i.test(migration), false);

const cloud = read('../supabase/functions/compasso-cloud/index.ts');
assert.match(cloud, /path==='\/account\/delete'/);
assert.match(cloud, /sessionUser\(req,db\)/);
assert.match(cloud, /user:\{id:session\.id,email:session\.email\|\|''\}/);
assert.equal(/input\.user_?id/i.test(cloud), false);
assert.match(read('../supabase/functions/compasso-cloud/account-delete.mjs'), /confirmationAccepted/);

const python = spawnSync('python3', ['-'], {
  cwd: root,
  input: String.raw`
import importlib.util, os, tempfile
from pathlib import Path
root = os.getcwd()
forbidden = os.path.realpath(os.path.expanduser('~/Compasso'))
spec = importlib.util.spec_from_file_location('compasso_server', os.path.join(root, 'server', 'compasso.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
logs, calls = [], []
mod.log = lambda *args: logs.append(args)
def http(url, method='GET', form=None, headers=None, timeout=20):
    calls.append((url, form))
    if url.endswith('/token'):
        return 200, {'access_token': 'fresh-strava-token', 'refresh_token': 'rotated', 'expires_at': 9999999999}
    if url.endswith('/deauthorize'):
        if form and form.get('access_token') == 'fresh-strava-token':
            return 200, None
        return 500, None
    if 'revoke' in url:
        if form and form.get('token') == 'falha':
            raise mod.ApiError(502, 'server_unavailable', 'offline')
        return 200, None
    raise AssertionError(url)
mod.http_json = http

def make(rows=True):
    folder = tempfile.mkdtemp(prefix='compasso-delete-test-')
    assert not os.path.realpath(folder).startswith(forbidden)
    app = mod.App(folder, 9)
    if rows:
        app.store.write([('tasks', 't1', {'title': 'Uma'})])
        app.store.set('strava', {'client_id': '1', 'client_secret': 'abcdefghijklmnopqrstuvwxyz', 'access_token': 'old-token', 'refresh_token': 'refresh-token', 'expires_at': 0, 'athlete': 'Ana', 'scope': 'read'})
        app.store.set('google', {'clientId': 'x.apps.googleusercontent.com', 'calendars': ['primary']})
        app.store.set('strava_calories', {'9': 10})
        app.backups.folder.mkdir(parents=True, exist_ok=True)
        (app.backups.folder / 'compasso-backup-2026-12-08.json').write_text('{"collections":{}}', encoding='utf-8')
        (app.backups.folder / 'compasso-backup-2026-12-08.json.tmp').write_text('tmp', encoding='utf-8')
        (app.backups.folder / 'notas.txt').write_text('fica', encoding='utf-8')
    return app

app = make()
try:
    app.delete_account({'confirm': 'excluir'})
    raise SystemExit('confirmacao fraca apagou')
except mod.ApiError as error:
    assert error.code == 'confirm_required', error.code
assert app.store.count() == 1
assert calls == []
try:
    app.delete_account({'confirm': 'ana@example.com'})
    raise SystemExit('e-mail apagou o banco local')
except mod.ApiError as error:
    assert error.code == 'confirm_required'
assert app.store.count() == 1

result = app.delete_account({'confirm': ' EXCLUIR ', 'googleAccessToken': 'ya29.google-access-token'})
assert result == {'deleted': True}
assert app.store.count() == 0
assert app.store.get('strava') is None
assert app.store.get('google') is None
assert app.store.get('strava_calories') is None
assert app.store.path.exists()
assert not (app.backups.folder / 'compasso-backup-2026-12-08.json').exists()
assert not (app.backups.folder / 'compasso-backup-2026-12-08.json.tmp').exists()
assert (app.backups.folder / 'notas.txt').read_text(encoding='utf-8') == 'fica'
joined = ' '.join(' '.join(map(str, row)) for row in logs)
assert 'ya29.google-access-token' not in joined
assert 'fresh-strava-token' not in joined
assert 'abcdefghijklmnopqrstuvwxyz' not in joined
assert any(url.endswith('/token') for url, _form in calls)
assert any(url.endswith('/deauthorize') and form.get('access_token') == 'fresh-strava-token' for url, form in calls)
assert any('revoke' in url and form.get('token') == 'ya29.google-access-token' for url, form in calls)

logs.clear(); calls.clear()
broken = make()
broken.store.set('strava', {'client_id': '1', 'client_secret': 'abcdefghijklmnopqrstuvwxyz', 'access_token': 'still-valid-token', 'refresh_token': 'refresh-token', 'expires_at': 9999999999})
broken.delete_account({'confirm': 'EXCLUIR', 'googleAccessToken': 'falha'})
assert broken.store.count() == 0
assert any(row[0] == 'strava_deauthorize_failed' for row in logs)
assert any(row[0] == 'google_revoke_failed' for row in logs)
assert 'still-valid-token' not in ' '.join(' '.join(map(str, row)) for row in logs)

logs.clear(); calls.clear()
empty = make()
empty.store.set('strava', {'client_id': '1', 'client_secret': 'abcdefghijklmnopqrstuvwxyz'})
empty.delete_account({'confirm': 'EXCLUIR', 'googleAccessToken': ''})
assert empty.store.count() == 0
assert calls == []
print('python-ok')
`,
  encoding: 'utf8',
});
if (python.status !== 0) {
  throw new Error(python.stderr || python.stdout || 'python falhou');
}
assert.match(python.stdout, /python-ok/);
console.log(`OK: exclusão de conta. index.html:${hits[0].line} só o script.`);
