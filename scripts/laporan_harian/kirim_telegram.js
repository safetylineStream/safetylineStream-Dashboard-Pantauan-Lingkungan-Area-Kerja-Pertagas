/* Mengirim ringkasan + seluruh PDF ke grup Telegram (Bot API resmi).
 * TELEGRAM_CHAT_ID boleh berisi beberapa grup dipisah koma; topik forum: idgrup:idtopik.
 * Log GitHub di repo publik bisa dibaca siapa saja: jangan mencetak ID grup, token, atau isi laporan. */
'use strict';
const fs = require('fs'), path = require('path');
const API = process.env.TELEGRAM_API || 'https://api.telegram.org';
const JEDA = +(process.env.JEDA_MS || 3000), PER_ALBUM = 10;
const tidur = ms => new Promise(r => setTimeout(r, ms));
const html = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/^\*(.+?)\*/gm, '<b>$1</b>');

// pesan Telegram maksimal 4096 karakter; potong di batas baris
function potong(teks, maks = 3500) {
  const out = []; let kini = '';
  for (const baris of teks.split('\n')) {
    if (kini && kini.length + baris.length + 1 > maks) { out.push(kini); kini = ''; }
    kini += (kini ? '\n' : '') + baris.slice(0, maks);
  }
  if (kini.trim()) out.push(kini);
  return out;
}

async function panggil(token, metode, tujuan, buatForm) {
  let akhir;
  for (let i = 0; i < 4; i++) {
    let r, j;
    try {
      r = await fetch(`${API}/bot${token}/${metode}`, { method: 'POST', body: buatForm(tujuan), signal: AbortSignal.timeout(120000) });
      j = await r.json();
    } catch (e) {
      // koneksi putus: album mungkin SUDAH terkirim, jadi tidak diulang agar grup tidak menerima dobel
      throw new Error(`${metode}: koneksi ke Telegram terputus (${e.name})`);
    }
    if (j.ok) return j.result;
    akhir = `${metode}: ${j.error_code} ${j.description}`;
    if (j.parameters && j.parameters.migrate_to_chat_id) { tujuan.chat = String(j.parameters.migrate_to_chat_id); console.log('Grup telah menjadi supergrup: perbarui secret TELEGRAM_CHAT_ID (awalan -100).'); continue; }
    if (j.error_code === 429) { await tidur(((j.parameters && j.parameters.retry_after) || 5) * 1000 + 500); continue; }
    if (j.error_code >= 500) { await tidur(JEDA * (i + 1)); continue; }
    break;
  }
  throw new Error(akhir);
}

async function kirim({ token, tujuan, teks, berkas, folder, telat }) {
  const dasar = t => { const f = new FormData(); f.set('chat_id', t.chat); if (t.topik) f.set('message_thread_id', t.topik); return f; };
  const lengkap = (telat ? 'Laporan pagi ini terkirim lebih lambat dari jadwal 07.00 WIB.\n\n' : '') + teks;
  for (const bagian of potong(lengkap)) {
    await panggil(token, 'sendMessage', tujuan, t => { const f = dasar(t); f.set('text', html(bagian)); f.set('parse_mode', 'HTML'); f.set('link_preview_options', '{"is_disabled":true}'); return f; });
  }
  for (let i = 0; i < berkas.length; i += PER_ALBUM) {
    const grup = berkas.slice(i, i + PER_ALBUM);
    const blob = b => new Blob([fs.readFileSync(path.join(folder, b.nama))], { type: 'application/pdf' });
    if (grup.length === 1) await panggil(token, 'sendDocument', tujuan, t => { const f = dasar(t); f.set('document', blob(grup[0]), grup[0].nama); f.set('caption', grup[0].area); return f; });
    else await panggil(token, 'sendMediaGroup', tujuan, t => {
      const f = dasar(t); f.set('media', JSON.stringify(grup.map((b, n) => ({ type: 'document', media: `attach://f${n}`, caption: b.area }))));
      grup.forEach((b, n) => f.set(`f${n}`, blob(b), b.nama)); return f;
    });
  }
}

async function utama() {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const semua = (process.env.TELEGRAM_CHAT_ID || '').split(',').map(x => x.trim()).filter(Boolean)
    .map(x => { const [chat, topik] = x.split(':'); return { chat, topik }; });
  if (!token || !semua.length) throw new Error('Secret TELEGRAM_BOT_TOKEN dan TELEGRAM_CHAT_ID belum diisi.');
  const folder = path.resolve(process.env.OUT || 'laporan_keluar');
  const { teks, berkas } = JSON.parse(fs.readFileSync(path.join(folder, 'kiriman.json'), 'utf8'));
  let sukses = 0, gagal = 0;
  for (const [i, tujuan] of semua.entries()) {
    try { await kirim({ token, tujuan, teks, berkas, folder, telat: process.env.TELAT === 'true' }); sukses++; console.log(`Grup ke-${i + 1}: terkirim (${berkas.length} PDF).`); }
    catch (e) { gagal++; console.error(`Grup ke-${i + 1}: GAGAL - ${e.message}`); }
  }
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `terkirim=${sukses > 0}\n`);
  if (gagal) process.exitCode = 1;
}
module.exports = { kirim, potong, html };
if (require.main === module) utama().catch(e => { console.error(e.message); process.exit(1); });
