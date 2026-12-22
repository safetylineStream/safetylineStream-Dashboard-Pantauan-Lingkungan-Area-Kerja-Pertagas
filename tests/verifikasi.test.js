// Uji penerima laporan verifikasi (Apps Script) dengan tiruan layanan Google, dan pembersih salinan repositori.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function lingkungan(props) {
  const rows = [];   // baris Sheet (tanpa judul)
  let head = null;
  const sheet = {
    getLastRow: () => rows.length + (head ? 1 : 0),
    getMaxRows: () => 1000,
    getRange: (r, c, nr, nc) => ({
      getValues: () => (r === 1 ? [head] : rows.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc))),
      setValues: v => { if (r === 1) head = v[0].slice(); return { setFontWeight() {} }; },
      setValue: v => { rows[r - 2][c - 1] = v; },
      setNumberFormat() {}, setDataValidation() {},
    }),
    appendRow: r => rows.push(r.slice()),
    setFrozenRows() {}, setName() {},
  };
  const cache = {};
  const fetches = [];
  const ctx = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    SpreadsheetApp: {
      openById: () => ({ getSheetByName: () => sheet, getSheets: () => [sheet], getUrl: () => 'u', getId: () => 'id' }),
      create: () => ({ getSheetByName: () => null, getSheets: () => [sheet], getUrl: () => 'u', getId: () => 'SHEET1' }),
      newDataValidation: () => ({ requireValueInList() { return { build() {} }; } }),
    },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => JSON.parse(t) }) },
    Utilities: { getUuid: () => 'abcd1234-0000' + Math.random() },
    UrlFetchApp: { fetch: (u, o) => fetches.push([u, o]) },
    Logger: { log() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'scripts', 'verifikasi', 'verifikasi_apps_script.gs'), 'utf8'), ctx);
  ctx.siapkanVerifikasi();
  const post = b => ctx.doPost({ postData: { contents: JSON.stringify(b) } });
  return { ctx, rows, post, get: () => ctx.doGet({}), fetches, cache };
}

const E = lingkungan({ PIN_LAPANGAN: '1111', PIN_ORA: '2222', PIN_HSSE: '9999', GITHUB_TOKEN: 't' });
const dasar = { aksi: 'simpan', area: 'ORA', lat: 1.25, lon: 101.2, hotspot_id: 'NASA|t|1.25,101.2', hotspot_waktu: '2026-12-22T00:00:00Z',
  aset: 'Pipa X', jarak_km: 0.4, hasil: 'bukan_api', kategori: 'flare', pelapor: 'Spv HSSE ORA', catatan: '=HYPERLINK("x")' };
// PIN area & PIN umum diterima, PIN salah ditolak
let r = E.post({ ...dasar, pin: '2222' }); assert.strictEqual(r.ok, true, JSON.stringify(r));
assert.strictEqual(r.item.status, 'aktif'); assert.strictEqual(r.item.catatan[0], "'", 'cegah formula di Sheet');
assert.strictEqual(E.fetches.length, 1, 'workflow sinkron dipicu');
r = E.post({ ...dasar, pin: '1111', hasil: 'api', kategori: 'api_aktif' }); assert.strictEqual(r.ok, true);
r = E.post({ ...dasar, pin: '0000' }); assert.strictEqual(r.ok, false); assert.ok(/PIN/.test(r.pesan));
// validasi isian
assert.strictEqual(E.post({ ...dasar, pin: '1111', kategori: 'api_aktif' }).ok, false, 'kategori harus cocok dengan hasil');
assert.strictEqual(E.post({ ...dasar, pin: '1111', lat: 40 }).ok, false, 'koordinat di luar Indonesia');
assert.strictEqual(E.post({ ...dasar, pin: '1111', pelapor: 'x' }).ok, false, 'pelapor wajib');
assert.strictEqual(E.post({ ...dasar, pin: '1111', aksi: 'hapus' }).ok, false);
// daftar publik
let g = E.get(); assert.strictEqual(g.ok, true); assert.strictEqual(g.verifikasi.length, 2);
const id = g.verifikasi[0].id;
// pembatalan hanya dengan PIN HSSE
assert.strictEqual(E.post({ aksi: 'batalkan', pin: '2222', id, oleh: 'X', alasan: 'y' }).ok, false);
r = E.post({ aksi: 'batalkan', pin: '9999', id, oleh: 'HSSE Pusat', alasan: 'salah titik' }); assert.strictEqual(r.ok, true, JSON.stringify(r));
g = E.get(); const v0 = g.verifikasi.find(v => v.id === id);
assert.strictEqual(v0.status, 'dibatalkan'); assert.strictEqual(v0.dibatalkan_oleh, 'HSSE Pusat');
// kunci setelah 10 PIN salah
for (let i = 0; i < 12; i++) E.post({ ...dasar, pin: 'salah' });
r = E.post({ ...dasar, pin: '1111' }); assert.strictEqual(r.ok, false); assert.ok(/Terlalu banyak/.test(r.pesan));

// pembersih salinan repositori
const { bersihkan } = require('../scripts/verifikasi/sinkron.js');
assert.strictEqual(bersihkan({ id: 'a', hasil: 'bukan_api', kategori: 'api_aktif', lat: 1, lon: 1, waktu: '2026-12-22T00:00:00Z' }), null);
const b = bersihkan({ id: 'a', hasil: 'api', kategori: 'padam', lat: '1.5', lon: '101', waktu: '2026-12-22T00:00:00Z', pelapor: 'P', jarak_km: '', status: 'x', rahasia: 'z' });
assert.strictEqual(b.lat, 1.5); assert.strictEqual(b.jarak_km, null); assert.strictEqual(b.status, 'aktif'); assert.strictEqual(b.rahasia, undefined);

console.log('verifikasi.test.js: semua uji lulus');
