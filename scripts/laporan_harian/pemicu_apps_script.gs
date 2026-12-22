/* Pemicu tepat waktu (Google Apps Script) untuk workflow "Laporan Harian ke Telegram".
 * Pasang di script.google.com dengan akun Google Anda. Token GitHub disimpan di
 * Project Settings > Script Properties dengan nama GITHUB_TOKEN, BUKAN ditulis di kode ini. */
const URL_WORKFLOW = 'https://api.github.com/repos/safetylineStream/safetylineStream-Dashboard-Pantauan-Lingkungan-Area-Kerja-Pertagas/actions/workflows/laporan-harian.yml/dispatches';

function picuLaporan() {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('Script Property GITHUB_TOKEN belum diisi.');
  const r = UrlFetchApp.fetch(URL_WORKFLOW, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
    payload: JSON.stringify({ ref: 'main', inputs: { mode: 'terjadwal' } }),
  });
  // galat membuat Google mengirim email pemberitahuan ke pemilik skrip
  if (r.getResponseCode() >= 300) throw new Error('GitHub menolak: HTTP ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
}

/* Jalankan SEKALI dari editor: memasang pemicu harian antara 06:00 dan 06:30 WIB.
 * Workflow kemudian memperbarui data dan menunggu sampai tepat 07:00 WIB untuk mengirim. */
function pasangPemicu() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'picuLaporan').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('picuLaporan').timeBased().everyDays(1).atHour(6).nearMinute(15).inTimezone('Asia/Jakarta').create();
}
