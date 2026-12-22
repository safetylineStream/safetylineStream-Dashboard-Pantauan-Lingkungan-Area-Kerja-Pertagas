/* Membuka dashboard di Chrome tanpa layar lalu memakai laporan.js yang SAMA dengan tombol unduh,
 * untuk membuat Rangkuman Direksi + laporan setiap area. Hasil: folder OUT (PDF + kiriman.json). */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const AKAR = path.resolve(__dirname, '../..'), OUT = path.resolve(process.env.OUT || 'laporan_keluar');
const TAUTAN = process.env.DASHBOARD_URL || 'https://ptm.id/pertagaswaspada';
const TIPE = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.geojson': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.css': 'text/css' };

function server() {
  return new Promise(ok => {
    const s = http.createServer((q, r) => {
      let f; try { f = path.join(AKAR, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))); } catch (e) { r.writeHead(400).end(); return; }
      if (f === AKAR || f === AKAR + path.sep) f = path.join(AKAR, 'index.html');
      if (!f.startsWith(AKAR + path.sep)) { r.writeHead(403).end(); return; }
      fs.readFile(f, (e, b) => { if (e) { r.writeHead(404).end(); return; } r.writeHead(200, { 'Content-Type': TIPE[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
    }).listen(0, '127.0.0.1', () => ok(s));
  });
}

async function buat({ siapkanHalaman } = {}) {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const s = await server(), b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  try {
    const p = await (await b.newContext({ acceptDownloads: true, timezoneId: 'Asia/Jakarta', locale: 'id-ID', viewport: { width: 1400, height: 900 } })).newPage();
    let galat = null; p.on('dialog', d => { galat = d.message(); d.dismiss().catch(() => {}); });
    if (siapkanHalaman) await siapkanHalaman(p);
    await p.goto(`http://127.0.0.1:${s.address().port}/index.html`, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction('typeof AREAS!=="undefined" && AREAS.length>0 && !!window.LaporanWaspada && !!document.querySelector("#btnWA")', null, { timeout: 90000 });
    const info = await p.evaluate('({areas:AREAS, klas:!!KLAS, galat:LOADERR, data:DATA.generated_at, umur:umurJam(DATA.generated_at)})');
    if (!info.klas) throw new Error('klasifikasi status tidak tersedia: ' + JSON.stringify(info.galat));

    const berkas = [];
    for (const area of [null, ...info.areas]) {
      galat = null;
      const [d] = await Promise.all([
        p.waitForEvent('download', { timeout: 90000 }).catch(() => null),
        p.evaluate(a => window.LaporanWaspada.unduh(a), area),
      ]);
      if (!d || galat) throw new Error(`laporan ${area || 'rangkuman direksi'} gagal: ${galat || 'tidak ada berkas'}`);
      const nama = path.basename(d.suggestedFilename()), tujuan = path.join(OUT, nama);
      await d.saveAs(tujuan);
      const isi = fs.readFileSync(tujuan);
      if (isi.subarray(0, 5).toString() !== '%PDF-' || isi.length < 10000) throw new Error(`${nama} bukan PDF yang utuh`);
      if (area && !nama.includes(area)) throw new Error(`${nama} tidak cocok dengan area ${area}`);
      berkas.push({ nama, area: area || 'Rangkuman direksi', ukuran: isi.length });
      console.log(`${nama}  ${(isi.length / 1024).toFixed(0)} KB`);
    }
    let teks = await p.evaluate('teksWA()');
    teks = teks.replace(/Detail: http\S*/, `Detail: ${TAUTAN}`);
    if (!(info.umur <= 6)) teks += `\n\nCatatan: pembaruan data pagi ini belum masuk. Laporan memakai data yang diproses ${new Date(info.data).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' })} WIB.`;
    fs.writeFileSync(path.join(OUT, 'kiriman.json'), JSON.stringify({ teks, berkas }, null, 1));
    console.log(`Selesai: ${berkas.length} laporan.`);
    return { teks, berkas };
  } finally { await b.close(); s.close(); }
}
module.exports = { buat };
if (require.main === module) buat().catch(e => { console.error(e.message); process.exit(1); });
