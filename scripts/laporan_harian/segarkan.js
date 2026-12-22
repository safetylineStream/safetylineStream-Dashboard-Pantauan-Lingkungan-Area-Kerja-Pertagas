/* Menjalankan workflow pembaruan data satu per satu dan menunggu selesai, supaya laporan memakai data pagi ini.
 * Kegagalan/kehabisan waktu tidak menghentikan laporan: laporan dibuat dari data terakhir yang ada. */
'use strict';
const API = process.env.GITHUB_API_URL || 'https://api.github.com';
const REPO = process.env.GITHUB_REPOSITORY, TOKEN = process.env.GH_TOKEN, REF = process.env.GITHUB_REF_NAME || 'main';
const JEDA = +(process.env.JEDA_MS || 10000);
const URUTAN = ['update-gerakan-tanah.yml', 'update-lhasa.yml', 'update-bahaya-tambahan.yml', 'update-peringatan-cuaca.yml', 'update-data.yml'];
const tidur = ms => new Promise(r => setTimeout(r, ms));
async function api(path, opt = {}) {
  const r = await fetch(`${API}/repos/${REPO}${path}`, { ...opt, signal: AbortSignal.timeout(30000), headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}
async function jalankan(wf, batas) {
  const daftar = async () => (await api(`/actions/workflows/${wf}/runs?event=workflow_dispatch&per_page=10`)).workflow_runs || [];
  const lama = new Set((await daftar()).map(r => r.id));
  await api(`/actions/workflows/${wf}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: REF }) });
  while (Date.now() < batas) {
    await tidur(JEDA);
    const run = await daftar().then(d => d.find(r => !lama.has(r.id))).catch(() => null);
    if (run && run.status === 'completed') return run.conclusion;
  }
  return 'belum selesai (batas waktu)';
}
(async () => {
  // semua pembaruan harus selesai sebelum 06:52 WIB; bila sudah lewat (run telat / manual), beri paling lama 15 menit
  const kirim = process.env.KIRIM ? Date.parse(process.env.KIRIM) : 0;
  const batas = Math.max(kirim - 8 * 60e3, Date.now() + (+(process.env.BATAS_MENIT || 15)) * 60e3);
  for (const wf of URUTAN) {
    if (Date.now() >= batas) { console.log(`${wf}: dilewati, waktu habis`); continue; }
    // satu workflow lambat tidak boleh menghabiskan seluruh waktu
    const jatah = Math.min(batas, Date.now() + 9 * 60e3);
    console.log(`${wf}: ${await jalankan(wf, jatah).catch(e => 'gagal (' + e.message + ')')}`);
  }
})();
