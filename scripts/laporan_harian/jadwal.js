/* Memutuskan apa yang dilakukan sebuah run: tunggu, kirim sekarang, atau berhenti.
 * Jadwal GitHub sering telat berjam-jam, jadi workflow dipicu lebih awal lalu MENUNGGU sampai 07:00 WIB. */
'use strict';
const WIB = 7 * 3600e3, MENIT = 60e3;
const JAM_KIRIM = 7 * 60;        // 07:00 WIB (menit sejak tengah malam)
const MULAI_SEGARKAN = 6 * 60 + 20; // 06:20 WIB: mulai memperbarui data
const TUNGGU_MAKS = 5 * 60;      // batas satu job GitHub 6 jam
const BATAS_TELAT = 12 * 60;     // lewat 12:00 WIB, laporan pagi tidak dikirim lagi

function putuskan(now, mode) {
  const w = new Date(now.getTime() + WIB), tanggal = w.toISOString().slice(0, 10);
  const menit = w.getUTCHours() * 60 + w.getUTCMinutes();
  const awalHari = Date.parse(tanggal + 'T00:00:00Z') - WIB;
  const pada = m => new Date(awalHari + m * MENIT).toISOString();
  if (mode !== 'terjadwal') return { aksi: 'langsung', tanggal, segarkan: null, kirim: null, telat: false };
  if (menit >= BATAS_TELAT) return { aksi: 'berhenti', tanggal, alasan: 'di luar jendela pagi (00:00-12:00 WIB)' };
  if (MULAI_SEGARKAN - menit > TUNGGU_MAKS) return { aksi: 'berhenti', tanggal, alasan: 'terlalu awal; pemicu berikutnya yang menangani' };
  return { aksi: 'jalan', tanggal, segarkan: pada(MULAI_SEGARKAN), kirim: pada(JAM_KIRIM), telat: menit > JAM_KIRIM + 10 };
}
module.exports = { putuskan };

if (require.main === module) {
  const h = putuskan(new Date(), process.env.MODE || 'terjadwal');
  console.log(h);
  if (process.env.GITHUB_OUTPUT) require('fs').appendFileSync(process.env.GITHUB_OUTPUT,
    Object.entries(h).map(([k, v]) => `${k}=${v ?? ''}\n`).join(''));
}
