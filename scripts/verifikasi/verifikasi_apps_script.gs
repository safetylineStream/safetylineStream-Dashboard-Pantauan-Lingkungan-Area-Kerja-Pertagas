/* PERTAGAS WASPADA — penerima laporan verifikasi lapangan hotspot (Google Apps Script Web App).
 *
 * Dashboard (GitHub Pages) bersifat statis, jadi tombol "Terverifikasi titik api" / "Bukan titik api"
 * mengirim laporan ke skrip ini. Skrip:
 *   1. memeriksa PIN petugas (disimpan di Script Properties, BUKAN di kode / repositori),
 *   2. mencatat laporan ke Google Sheet "Verifikasi WASPADA" (jejak audit; HSSE bisa membatalkan),
 *   3. memicu workflow "Sinkron Verifikasi Lapangan" agar data/verifikasi/verifikasi.json di repositori ikut
 *      diperbarui (dipakai laporan PDF, laporan Telegram dan riwayat status).
 * Dashboard juga membaca daftar laporan langsung dari skrip ini (doGet), jadi status berubah seketika.
 *
 * Pemasangan (sekali, ±10 menit) — lihat README bagian B8e:
 *   - Tempel berkas ini di proyek Apps Script yang sama dengan pemicu laporan Telegram (GITHUB_TOKEN sudah ada).
 *   - Script Properties: PIN_LAPANGAN (PIN petugas semua area), opsional PIN_<AREA> (mis. PIN_ORA) untuk PIN
 *     per area, dan PIN_HSSE (PIN HSSE kantor pusat; satu-satunya yang boleh membatalkan laporan).
 *   - Jalankan siapkanVerifikasi() sekali dari editor, lalu Deploy > New deployment > Web app:
 *     Execute as: Me · Who has access: Anyone. Salin URL /exec ke config/verifikasi.json → endpoint.
 */
const VF_SHEET = 'Verifikasi';
const VF_KOLOM = ['id', 'waktu', 'area', 'lat', 'lon', 'hotspot_id', 'hotspot_waktu', 'aset', 'jarak_km', 'hasil', 'kategori',
  'pelapor', 'catatan', 'status', 'dibatalkan_oleh', 'dibatalkan_waktu', 'alasan_batal'];
const VF_KATEGORI = {
  bukan_api: ['flare', 'industri', 'pembakaran_terkendali', 'tidak_ditemukan', 'lainnya'],
  api: ['api_aktif', 'padam', 'bekas_terbakar'],
};
const VF_HARI_DAFTAR = 200;          // laporan yang dikirim ke dashboard (lebih lama tetap di Sheet)
const VF_WORKFLOW = 'https://api.github.com/repos/safetylineStream/safetylineStream-Dashboard-Pantauan-Lingkungan-Area-Kerja-Pertagas/actions/workflows/sinkron-verifikasi.yml/dispatches';

/* Jalankan SEKALI dari editor: membuat Google Sheet penampung (bila belum ada) dan menuliskan judul kolom. */
function siapkanVerifikasi() {
  const P = PropertiesService.getScriptProperties();
  let ss = P.getProperty('VERIFIKASI_SHEET_ID') ? SpreadsheetApp.openById(P.getProperty('VERIFIKASI_SHEET_ID')) : null;
  if (!ss) { ss = SpreadsheetApp.create('Verifikasi WASPADA (jangan ubah judul kolom)'); P.setProperty('VERIFIKASI_SHEET_ID', ss.getId()); }
  let sh = ss.getSheetByName(VF_SHEET);
  if (!sh) { sh = ss.getSheets()[0]; sh.setName(VF_SHEET); }
  sh.getRange(1, 1, 1, VF_KOLOM.length).setValues([VF_KOLOM]).setFontWeight('bold');
  sh.setFrozenRows(1);
  // teks murni: cegah Sheets mengubah waktu ISO menjadi tanggal lokal atau ID seperti "12e45678" menjadi angka
  ['id', 'waktu', 'hotspot_id', 'hotspot_waktu', 'dibatalkan_waktu'].forEach(k =>
    sh.getRange(1, VF_KOLOM.indexOf(k) + 1, sh.getMaxRows(), 1).setNumberFormat('@'));
  const st = sh.getRange(2, VF_KOLOM.indexOf('status') + 1, sh.getMaxRows() - 1, 1);
  st.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['aktif', 'dibatalkan'], true).build());
  if (!P.getProperty('PIN_LAPANGAN')) Logger.log('PERHATIAN: Script Property PIN_LAPANGAN belum diisi.');
  if (!P.getProperty('PIN_HSSE')) Logger.log('PERHATIAN: Script Property PIN_HSSE belum diisi.');
  Logger.log('Sheet siap: ' + ss.getUrl());
}

function vfSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('VERIFIKASI_SHEET_ID');
  if (!id) throw new Error('Jalankan siapkanVerifikasi() dulu.');
  return SpreadsheetApp.openById(id).getSheetByName(VF_SHEET);
}
function vfJson_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function vfBaris_(sh) {
  const n = sh.getLastRow(); if (n < 2) return [];
  const head = sh.getRange(1, 1, 1, VF_KOLOM.length).getValues()[0];
  return sh.getRange(2, 1, n - 1, VF_KOLOM.length).getValues().map((r, i) => {
    const o = { _baris: i + 2 }; head.forEach((k, j) => { o[k] = r[j] instanceof Date ? r[j].toISOString() : r[j]; }); return o;
  });
}
function vfPublik_(o) {   // yang dikirim ke dashboard publik
  return { id: String(o.id), waktu: o.waktu, area: o.area, lat: +o.lat, lon: +o.lon, hotspot_id: o.hotspot_id || null,
    hotspot_waktu: o.hotspot_waktu || null, aset: o.aset || null, jarak_km: o.jarak_km === '' ? null : +o.jarak_km,
    hasil: o.hasil, kategori: o.kategori, pelapor: o.pelapor, catatan: o.catatan || '', status: o.status || 'aktif',
    dibatalkan_oleh: o.dibatalkan_oleh || null, dibatalkan_waktu: o.dibatalkan_waktu || null, alasan_batal: o.alasan_batal || null };
}

/* GET ?aksi=daftar → laporan VF_HARI_DAFTAR hari terakhir (termasuk yang dibatalkan, agar terlihat di riwayat). */
function doGet(e) {
  try {
    const batas = Date.now() - VF_HARI_DAFTAR * 864e5;
    const v = vfBaris_(vfSheet_()).filter(o => o.id && Date.parse(o.waktu) >= batas).map(vfPublik_);
    return vfJson_({ ok: true, diperbarui: new Date().toISOString(), verifikasi: v });
  } catch (err) { return vfJson_({ ok: false, pesan: String(err.message || err) }); }
}

function vfCekPin_(pin, area, perluHsse) {
  const P = PropertiesService.getScriptProperties(), C = CacheService.getScriptCache();
  const salah = +(C.get('pin_salah') || 0);
  if (salah >= 10) throw new Error('Terlalu banyak PIN salah. Coba lagi 15 menit lagi.');
  const hsse = P.getProperty('PIN_HSSE');
  const ok = perluHsse ? (hsse && pin === hsse)
    : [P.getProperty('PIN_' + area), P.getProperty('PIN_LAPANGAN'), hsse].filter(Boolean).includes(pin);
  if (!ok) { C.put('pin_salah', String(salah + 1), 900); throw new Error(perluHsse ? 'PIN HSSE salah.' : 'PIN salah.'); }
}
const vfTeks_ = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/^[=+\-@]/, "'").trim().slice(0, n);

/* POST (body JSON, Content-Type text/plain agar tanpa preflight CORS):
 *   {aksi:'simpan', pin, area, lat, lon, hotspot_id, hotspot_waktu, aset, jarak_km, hasil, kategori, pelapor, catatan}
 *   {aksi:'batalkan', pin, id, oleh, alasan} */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const sh = vfSheet_();
    if (b.aksi === 'batalkan') {
      vfCekPin_(String(b.pin || ''), '', true);
      lock.waitLock(20000);
      const row = vfBaris_(sh).find(o => String(o.id) === String(b.id));
      if (!row) throw new Error('Laporan tidak ditemukan.');
      const col = k => VF_KOLOM.indexOf(k) + 1;
      sh.getRange(row._baris, col('status')).setValue('dibatalkan');
      sh.getRange(row._baris, col('dibatalkan_oleh')).setValue(vfTeks_(b.oleh, 60) || 'HSSE');
      sh.getRange(row._baris, col('dibatalkan_waktu')).setValue(new Date().toISOString());
      sh.getRange(row._baris, col('alasan_batal')).setValue(vfTeks_(b.alasan, 200));
      lock.releaseLock(); vfPicuSinkron_();
      return vfJson_({ ok: true, id: row.id, status: 'dibatalkan' });
    }
    if (b.aksi !== 'simpan') throw new Error('Aksi tidak dikenal.');
    const area = vfTeks_(b.area, 8).toUpperCase(), lat = +b.lat, lon = +b.lon;
    if (!/^[A-Z]{2,8}$/.test(area)) throw new Error('Area tidak valid.');
    if (!(lat >= -12 && lat <= 7 && lon >= 94 && lon <= 142)) throw new Error('Koordinat di luar Indonesia.');
    if (!VF_KATEGORI[b.hasil] || !VF_KATEGORI[b.hasil].includes(b.kategori)) throw new Error('Hasil/kategori tidak valid.');
    const pelapor = vfTeks_(b.pelapor, 60);
    if (pelapor.length < 3) throw new Error('Isi nama/jabatan pelapor.');
    vfCekPin_(String(b.pin || ''), area, false);
    lock.waitLock(20000);
    const id = Utilities.getUuid().slice(0, 8);
    const o = { id, waktu: new Date().toISOString(), area, lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5,
      hotspot_id: vfTeks_(b.hotspot_id, 120), hotspot_waktu: vfTeks_(b.hotspot_waktu, 40), aset: vfTeks_(b.aset, 80),
      jarak_km: Number.isFinite(+b.jarak_km) ? +b.jarak_km : '', hasil: b.hasil, kategori: b.kategori, pelapor,
      catatan: vfTeks_(b.catatan, 300), status: 'aktif', dibatalkan_oleh: '', dibatalkan_waktu: '', alasan_batal: '' };
    sh.appendRow(VF_KOLOM.map(k => o[k]));
    lock.releaseLock(); vfPicuSinkron_();
    return vfJson_({ ok: true, item: vfPublik_(o) });
  } catch (err) {
    try { lock.releaseLock(); } catch (_) {}
    return vfJson_({ ok: false, pesan: String(err.message || err) });
  }
}

/* Memicu workflow sinkron di GitHub (token yang sama dengan pemicu laporan Telegram). Gagal = tidak apa-apa:
 * workflow juga berjalan terjadwal, dan dashboard sudah membaca laporan langsung dari skrip ini. */
function vfPicuSinkron_() {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) return;
  try {
    UrlFetchApp.fetch(VF_WORKFLOW, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      payload: JSON.stringify({ ref: 'main' }) });
  } catch (_) {}
}
