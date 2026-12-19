// Backup orbit-backup, importação compass/orbit e migração do banco local.
// Usa diretório temporário. Não sobe o servidor e não fala com o Supabase.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const root = fileURLToPath(new URL('..', import.meta.url));
const shim = read('../public/compasso-shim.js');
const html = read('../public/index.html');
const ignore = read('../.gitignore');

assert.match(shim, /a\.download = `orbit-backup-\$\{new Date\(\)\.toISOString\(\)\.slice\(0, 10\)\}\.json`/);
assert.equal(shim.includes('compasso-backup-'), false);
assert.match(shim, /function exportData\(\) \{ return \{ app: 'orbit'/);
assert.match(shim, /app !== 'compasso' && app !== 'orbit'/);
assert.match(shim, /compasso:data:v1/);
assert.match(html, /s\.dataDir\|\|'~\/Orbit\/dados'\)\}\/orbit\.db/);
assert.equal(html.includes('~/Compasso/dados'), false);
assert.equal(html.includes('/compasso.db'), false);
assert.match(ignore, /^compasso-backup\*\.json$/m);
assert.match(ignore, /^orbit-backup\*\.json$/m);

const python = spawnSync('python3', ['-'], {
  cwd: root,
  input: String.raw`
import importlib.util, json, os, sqlite3, tempfile
from pathlib import Path

root = os.getcwd()
home = Path(tempfile.mkdtemp(prefix='orbit-home-'))
os.environ['HOME'] = str(home)
os.environ.pop('ORBIT_DATA', None)
os.environ.pop('COMPASSO_DATA', None)

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

orbit = load('orbit_server', os.path.join(root, 'server', 'orbit.py'))
wrapper = load('compasso_server', os.path.join(root, 'server', 'compasso.py'))
assert wrapper.DB_NAME == 'orbit.db'
assert orbit.default_data_dir() == home / 'Orbit' / 'dados'
assert orbit.legacy_data_dir() == home / 'Compasso' / 'dados'

legacy_backup = {'app': 'compasso', 'version': 1, 'collections': {'tasks': {'t1': {'title': 'Antigo'}}}}
fresh_backup = {'app': 'orbit', 'version': 1, 'collections': {'tasks': {'t2': {'title': 'Novo'}}}}
assert orbit.parse_backup(legacy_backup)[0][1] == 't1'
assert orbit.parse_backup(fresh_backup)[0][1] == 't2'
assert wrapper.parse_backup(legacy_backup)[0][1] == 't1'
try:
    orbit.parse_backup({'app': 'outro', 'collections': {}})
    raise SystemExit('aceitou app desconhecido')
except orbit.ApiError as error:
    assert error.code == 'invalid_argument'

def write_legacy_db(path, title):
    path.parent.mkdir(parents=True, exist_ok=True)
    cx = sqlite3.connect(str(path))
    cx.executescript(orbit.SCHEMA)
    cx.execute(
        'INSERT INTO docs (collection, id, data, updated_at) VALUES (?, ?, ?, ?)',
        ('tasks', 't1', json.dumps({'title': title}, ensure_ascii=False), '2026-12-19T00:00:00Z'),
    )
    cx.commit()
    cx.close()
    os.chmod(path, 0o600)

# Pasta antiga no mesmo diretório: copia para orbit.db e preserva o original.
same = Path(tempfile.mkdtemp(prefix='orbit-same-'))
write_legacy_db(same / 'compasso.db', 'mesmo-lugar')
orbit.prepare_data_dir(same)
assert (same / 'orbit.db').exists()
assert (same / 'compasso.db').exists()
store = orbit.Store(same / 'orbit.db')
assert store.all()['tasks']['t1']['title'] == 'mesmo-lugar'
store.close()
legacy = sqlite3.connect(str(same / 'compasso.db'))
assert json.loads(legacy.execute('SELECT data FROM docs WHERE id=?', ('t1',)).fetchone()[0])['title'] == 'mesmo-lugar'
legacy.close()

# Padrão ~/Orbit/dados ainda vazio: copia de ~/Compasso/dados/compasso.db.
old = home / 'Compasso' / 'dados'
write_legacy_db(old / 'compasso.db', 'pasta-antiga')
(old / 'backups').mkdir()
(old / 'backups' / 'compasso-backup-2026-12-01.json').write_text('{"app":"compasso","collections":{}}', encoding='utf-8')
new = home / 'Orbit' / 'dados'
orbit.prepare_data_dir(new, legacy_dir=old)
assert (new / 'orbit.db').exists()
assert (old / 'compasso.db').exists()
assert (new / 'backups' / 'compasso-backup-2026-12-01.json').exists()
store = orbit.Store(new / 'orbit.db')
assert store.all()['tasks']['t1']['title'] == 'pasta-antiga'
exported = orbit.export_doc(store)
assert exported['app'] == 'orbit'
made = orbit.Backups(store, new / 'backups').make(force=True)
assert made.name.startswith('orbit-backup-') and made.name.endswith('.json')
assert orbit.Backups(store, new / 'backups').last() == made.name[13:23]
store.close()

# orbit.db já existe: não sobrescreve com o banco antigo.
keep = Path(tempfile.mkdtemp(prefix='orbit-keep-'))
write_legacy_db(keep / 'compasso.db', 'nao-usar')
store = orbit.Store(keep / 'orbit.db')
store.write([('tasks', 'atual', {'title': 'ja-migrado'})])
store.close()
orbit.prepare_data_dir(keep, legacy_dir=old)
store = orbit.Store(keep / 'orbit.db')
assert 'atual' in store.all()['tasks']
assert store.all()['tasks']['atual']['title'] == 'ja-migrado'
store.close()
print('python-ok')
`,
  encoding: 'utf8',
});
if (python.status !== 0) {
  throw new Error(python.stderr || python.stdout || 'python falhou');
}
assert.match(python.stdout, /python-ok/);
console.log('OK: backup orbit, importação compass/orbit e migração do banco local.');
