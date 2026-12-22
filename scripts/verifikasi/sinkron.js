#!/usr/bin/env node
/* Menyalin laporan verifikasi lapangan dari Apps Script (config/verifikasi.json → endpoint) ke
 * data/verifikasi/verifikasi.json. Berkas hanya ditulis bila isinya berubah, supaya tidak ada commit kosong.
 * Dipakai oleh .github/workflows/sinkron-verifikasi.yml. */
'use strict';
const fs = require('fs'), path = require('path');
const AKAR = path.resolve(__dirname, '..', '..');
const KELUAR = path.join(AKAR, 'data', 'verifikasi', 'verifikasi.json');
const HASIL = { bukan_api: ['flare', 'industri', 'pembakaran_terkendali', 'tidak_ditemukan', 'lainnya'], api: ['api_aktif', 'padam', 'bekas_terbakar'] };

function bersihkan(v) {
  const s = (x, n) => (x == null ? '' : String(x)).slice(0, n);
  if (!v || !v.id || !HASIL[v.hasil] || !HASIL[v.hasil].includes(v.kategori)) return null;
  const lat = +v.lat, lon = +v.lon;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(Date.parse(v.waktu))) return null;
  return { id: s(v.id, 40), waktu: new Date(Date.parse(v.waktu)).toISOString(), area: s(v.area, 8), lat, lon,
    hotspot_id: v.hotspot_id ? s(v.hotspot_id, 120) : null, hotspot_waktu: v.hotspot_waktu ? s(v.hotspot_waktu, 40) : null,
    aset: v.aset ? s(v.aset, 80) : null, jarak_km: Number.isFinite(+v.jarak_km) && v.jarak_km !== null && v.jarak_km !== '' ? +v.jarak_km : null,
    hasil: v.hasil, kategori: v.kategori, pelapor: s(v.pelapor, 60), catatan: s(v.catatan, 300),
    status: v.status === 'dibatalkan' ? 'dibatalkan' : 'aktif',
    dibatalkan_oleh: v.dibatalkan_oleh ? s(v.dibatalkan_oleh, 60) : null, dibatalkan_waktu: v.dibatalkan_waktu || null,
    alasan_batal: v.alasan_batal ? s(v.alasan_batal, 200) : null };
}

async function main() {
  const cfg = JSON.parse(fs.readFileSync(path.join(AKAR, 'config', 'verifikasi.json'), 'utf8'));
  const url = String(cfg.endpoint || '').trim();
  if (!url) { console.log('endpoint belum diisi di config/verifikasi.json — dilewati.'); return; }
  let js = null, err = null;
  for (let i = 0; i < 3 && !js; i++) {
    try {
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'aksi=daftar', { redirect: 'follow', signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      js = await r.json();
      if (!js.ok) throw new Error(js.pesan || 'respons ok=false');
    } catch (e) { err = e; js = null; await new Promise(res => setTimeout(res, 5000 * (i + 1))); }
  }
  if (!js) throw new Error('Gagal mengambil laporan verifikasi: ' + (err && err.message));
  const daftar = (js.verifikasi || []).map(bersihkan).filter(Boolean).sort((a, b) => a.waktu.localeCompare(b.waktu) || a.id.localeCompare(b.id));
  let lama = null; try { lama = JSON.parse(fs.readFileSync(KELUAR, 'utf8')); } catch (_) {}
  if (lama && JSON.stringify(lama.verifikasi || []) === JSON.stringify(daftar)) { console.log(`Tidak ada perubahan (${daftar.length} laporan).`); return; }
  const out = { catatan: (lama && lama.catatan) || 'Salinan laporan verifikasi lapangan hotspot dari Google Sheet (Apps Script).',
    diperbarui: new Date().toISOString(), verifikasi: daftar };
  fs.mkdirSync(path.dirname(KELUAR), { recursive: true });
  fs.writeFileSync(KELUAR, JSON.stringify(out, null, 1) + '\n');
  console.log(`Ditulis ${daftar.length} laporan (${daftar.filter(v => v.status === 'aktif').length} aktif).`);
}
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
module.exports = { bersihkan };
