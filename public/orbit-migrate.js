/* Migração suave Compasso → Orbit (Fase F1).
   Copia chaves fixas compasso:<sufixo> para orbit:<sufixo> sem apagar a antiga
   e sem sobrescrever um valor orbit:* já existente. O ledger de saúde só migra
   com o user.id da sessão, preservando o sufixo; nunca copia a chave sem dono
   nem a de outro usuário. Idempotente: pode correr várias vezes no boot. */
(function () {
  'use strict';

  var FIXED = [
    'data:v1', 'google-token', 'google-consented', 'strava-key', 'health-link',
    'theme', 'rhythm-hide', 'tarefas:recolhidas', 'taskgroup', 'celebrated',
    'inicio:escolhas', 'inicio:feito', 'inicio:codigo'
  ];

  function store() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
    } catch (e) {}
    return null;
  }

  function copyIfMissing(s, from, to) {
    if (!s || !from || !to || from === to) return;
    try {
      if (s.getItem(to) != null) return;
      var value = s.getItem(from);
      if (value == null) return;
      s.setItem(to, value);
    } catch (e) {}
  }

  function migrateFixed() {
    var s = store();
    if (!s) return;
    for (var i = 0; i < FIXED.length; i++) {
      copyIfMissing(s, 'compasso:' + FIXED[i], 'orbit:' + FIXED[i]);
    }
  }

  function cleanUserId(userId) {
    if (typeof userId !== 'string') return '';
    var clean = userId.trim();
    if (!clean || clean.length > 128) return '';
    return clean;
  }

  function migrateLedger(userId) {
    var id = cleanUserId(userId);
    if (!id) return;
    copyIfMissing(store(), 'compasso:health-ledger:' + id, 'orbit:health-ledger:' + id);
  }

  function isLedgerKey(key) {
    return key === 'compasso:health-ledger' || key === 'orbit:health-ledger'
      || (typeof key === 'string' && (key.indexOf('compasso:health-ledger:') === 0 || key.indexOf('orbit:health-ledger:') === 0));
  }

  function removeBoth(suffix) {
    var s = store();
    if (!s || !suffix) return;
    try { s.removeItem('orbit:' + suffix); } catch (e) {}
    try { s.removeItem('compasso:' + suffix); } catch (e) {}
  }

  migrateFixed();

  var api = {
    migrateFixed: migrateFixed,
    migrateLedger: migrateLedger,
    isLedgerKey: isLedgerKey,
    removeBoth: removeBoth
  };
  if (typeof window !== 'undefined') window.ORBIT_STORAGE = api;
  if (typeof globalThis !== 'undefined') globalThis.ORBIT_STORAGE = api;
})();
