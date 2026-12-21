// Save slots in IndexedDB (one database per sport), plus JSON export/import.
(function (F) {
  'use strict';
  var STORE = 'saves';
  function dbName() { return 'fo-' + F.S.id; }
  function open() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(dbName(), 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(STORE, mode), st = t.objectStore(STORE), out;
        var req = fn(st);
        if (req) req.onsuccess = function () { out = req.result; };
        t.oncomplete = function () { res(out); db.close(); };
        t.onerror = function () { rej(t.error); db.close(); };
      });
    });
  }
  var lastKey = function () { return 'fo:' + F.S.id + ':last'; };
  var Sv = F.Save = {};
  Sv.list = function () {
    return tx('readonly', function (st) { return st.getAll(); }).then(function (all) {
      return (all || []).map(function (r) { return { id: r.id, name: r.name, season: r.season, phase: r.phase, updated: r.updated, size: r.data.length }; })
        .sort(function (a, b) { return b.updated - a.updated; });
    });
  };
  Sv.write = function (id, name) {
    var L = F.L;
    L.slotId = L.slotId || id;
    var rec = { id: id, name: name || L.name, season: F.seasonLabel(L.season), phase: F.PHASES[L.phase], updated: Date.now(), data: JSON.stringify(L) };
    return tx('readwrite', function (st) { return st.put(rec); }).then(function () { try { localStorage.setItem(lastKey(), id); } catch (e) { /* ignore */ } return rec; });
  };
  Sv.load = function (id) {
    return tx('readonly', function (st) { return st.get(id); }).then(function (rec) {
      if (!rec) throw new Error('Save not found');
      F.L = JSON.parse(rec.data);
      F.afterLoad(F.L);
      F.L.slotId = id;
      try { localStorage.setItem(lastKey(), id); } catch (e) { /* ignore */ }
      return F.L;
    });
  };
  Sv.remove = function (id) { return tx('readwrite', function (st) { return st.delete(id); }); };
  Sv.newId = function () { return 'slot-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36); };
  Sv.lastId = function () { try { return localStorage.getItem(lastKey()); } catch (e) { return null; } };
  Sv.exportFile = function () {
    var L = F.L, blob = new Blob([JSON.stringify(L)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = F.S.id + '_' + (L.name || 'league').replace(/[^a-z0-9]+/gi, '_') + '_' + L.season + '_' + L.phase + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  };
  Sv.importFile = function (file) {
    return file.text().then(function (txt) {
      var L = JSON.parse(txt);
      if (!L.teams || !L.players) throw new Error('Not a league file');
      if (L.sport && L.sport !== F.S.id) throw new Error('That save is for ' + L.sport.toUpperCase() + ', not ' + F.S.short + '. Open it from that sport.');
      F.L = L; F.afterLoad(L); L.slotId = null;
      return L;
    });
  };
  F.afterLoad = function (L) {
    F._rv++; F._dayIdx = null;
    L.settings = Object.assign({ injuries: true, tradeFreq: 1, lottery: true }, L.settings || {});
    L.version = F.SAVE_VERSION;
  };
})(this.FO = this.FO || {});
