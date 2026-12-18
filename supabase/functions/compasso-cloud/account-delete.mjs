// Exclusão da própria conta. O id vem do JWT já validado em index.ts.
// O corpo não escolhe o usuário. Revogar uma integração que falha não interrompe a exclusão.
const CONFIRM_WORD = 'EXCLUIR';

export function confirmationAccepted(typed, email) {
  const value = String(typed ?? '').trim();
  if (value === CONFIRM_WORD) return true;
  const mail = String(email ?? '').trim().toLowerCase();
  return mail.length > 3 && mail.includes('@') && value.toLowerCase() === mail;
}

function fail(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function tokenOk(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 4096 && !/[\s\u0000-\u001f]/.test(value);
}

async function rowsOf(result) {
  if (!result || result.error) throw fail(503, 'server_unavailable', 'Não foi possível excluir a conta. Tente novamente.');
  return result.data || [];
}

async function deleteColumn(db, table, column, value) {
  for (let guard = 0; guard < 10000; guard++) {
    const result = await db.from(table).delete().eq(column, value).select(column).limit(500);
    const rows = await rowsOf(result);
    if (rows.length < 500) return;
  }
  throw fail(503, 'server_unavailable', 'Não foi possível excluir a conta. Tente novamente.');
}

function missingFunction(error) {
  const code = error && error.code;
  const message = (error && error.message) || '';
  return code === 'PGRST202' || /delete_own_account_data|PGRST202|Could not find the function/i.test(message);
}

// Uma transação quando a migração já criou a função; senão, os deletes explícitos.
// Os dois apagam só as linhas do uid recebido.
export async function deleteOwnedRows(db, uid) {
  const rpc = await db.rpc('delete_own_account_data', {target: uid});
  if (!rpc.error) return 'rpc';
  if (!missingFunction(rpc.error)) throw fail(503, 'server_unavailable', 'Não foi possível excluir a conta. Tente novamente.');
  const devices = await rowsOf(await db.from('compasso_push_devices').select('id').eq('user_id', uid));
  for (const device of devices) {
    if (device && device.id) await deleteColumn(db, 'compasso_push_deliveries', 'device_id', device.id);
  }
  for (const table of ['docs', 'compasso_push_devices', 'compasso_connections', 'compasso_oauth_states', 'compasso_install_tickets', 'app_members']) {
    await deleteColumn(db, table, 'user_id', uid);
  }
  return 'explicit';
}

async function postForm(fetchImpl, url, fields) {
  return fetchImpl(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams(fields).toString(),
    signal: AbortSignal.timeout(10000),
  });
}

export async function revokeStrava(connection, {fetchImpl, refreshStrava, log}) {
  const data = connection && connection.data || {};
  if (!data.access_token && !data.refresh_token) return;
  let token = tokenOk(data.access_token) ? data.access_token : '';
  if (!token && refreshStrava) {
    try { token = await refreshStrava(connection) || ''; }
    catch { log('strava_refresh_failed'); token = ''; }
  }
  if (!tokenOk(token)) { log('strava_deauthorize_failed'); return; }
  try {
    let response = await postForm(fetchImpl, 'https://www.strava.com/oauth/deauthorize', {access_token: token});
    if (response && (response.status === 401 || response.status === 403) && refreshStrava) {
      try { token = await refreshStrava(connection) || ''; }
      catch { log('strava_refresh_failed'); token = ''; }
      if (tokenOk(token)) response = await postForm(fetchImpl, 'https://www.strava.com/oauth/deauthorize', {access_token: token});
    }
    if (!response || !response.ok) log('strava_deauthorize_failed');
  } catch {
    log('strava_deauthorize_failed');
  }
}

export async function revokeGoogle(token, {fetchImpl, log}) {
  if (token == null || token === '') return;
  if (!tokenOk(token)) { log('google_revoke_failed'); return; }
  try {
    const response = await postForm(fetchImpl, 'https://oauth2.googleapis.com/revoke', {token});
    if (!response || !response.ok) log('google_revoke_failed');
  } catch {
    log('google_revoke_failed');
  }
}

async function deleteAuthUser(db, uid) {
  const first = await db.auth.admin.deleteUser(uid);
  if (!first.error) return;
  await deleteOwnedRows(db, uid);
  const second = await db.auth.admin.deleteUser(uid);
  if (second.error) throw fail(503, 'server_unavailable', 'Não foi possível excluir a conta. Tente novamente.');
}

export async function deleteAccount({db, user, confirm, googleAccessToken, fetchImpl, refreshStrava, log}) {
  const uid = user && user.id;
  if (typeof uid !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid)) {
    throw fail(401, 'not_authenticated', 'Entre no Orbit.');
  }
  if (!confirmationAccepted(confirm, user.email || '')) {
    throw fail(400, 'confirm_required', 'Digite EXCLUIR ou o e-mail da conta para confirmar.');
  }
  const report = typeof log === 'function' ? log : () => {};
  const connectionResult = await db.from('compasso_connections').select('data').eq('user_id', uid).maybeSingle();
  if (connectionResult.error) throw fail(503, 'server_unavailable', 'Não foi possível excluir a conta. Tente novamente.');
  await revokeStrava(connectionResult.data, {fetchImpl, refreshStrava, log: report});
  await revokeGoogle(googleAccessToken, {fetchImpl, log: report});
  await deleteOwnedRows(db, uid);
  await deleteAuthUser(db, uid);
  return {deleted: true};
}
