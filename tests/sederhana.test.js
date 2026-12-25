// Uji sederhana/data.js: status Mode sederhana harus sama dengan klasifikasi.js, dan kalimatnya mengikuti data.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const AKAR = path.resolve(__dirname, '..'), S = require('../sederhana/data.js'), K = require('../klasifikasi.js');
let n = 0; const uji = (nama, f) => { f(); n++; console.log('✓', nama); };
const NOW = new Date('2026-12-25T16:30:00Z'); // 25 Des 23.30 WIB
const pipa = (area, name, c) => ({ type: 'Feature', properties: { area, name }, geometry: { type: 'LineString', coordinates: c } });
const dasar = () => ({
  utama: { generated_at: '2026-12-25T09:51+07:00', areas: { OKA: { nama: 'Operation Kalimantan Area' }, ORA: { nama: 'Operation Rokan Area' } }, hotspot: { dekat_aset: [] }, gempa: {},
    cuaca: [{ area: 'ORA', nama: 'X', lat: 1, lon: 101, prakiraan: [{ tanggal: '2026-12-24', hujan_mm: 9 }, { tanggal: '2026-12-25', hujan_mm: 4 }, { tanggal: '2026-12-26', hujan_mm: 12 }] }] },
  aset: { features: [pipa('ORA', 'Pipa A', [[101, 1], [101.5, 1.5]]), pipa('OKA', 'Pipa B', [[117, 0], [117.5, -1]]), { type: 'Feature', properties: { area: 'ORA', name: 'S' }, geometry: { type: 'Point', coordinates: [101, 1] } }] },
  darat: { ring: [{ c: [100, 0, 102, 0, 102, 2] }] },
});
const banjir = lv => ({ per_area: { ORA: { terburuk: lv, sel: { [lv]: 2 }, pipa_km: { [lv]: 7.5 }, rasio_maks: 1.2, sel_puncak: '1.2,101.2' } } });

uji('tanpa temuan: semua Normal, urut barat ke timur', () => {
  const V = S.siapkan(dasar(), K, NOW);
  assert.deepStrictEqual(V.area.map(a => [a.id, a.st, a.n]), [['ORA', 'n', 0], ['OKA', 'n', 0]]);
  assert.strictEqual(S.judul(V).utama, 'Semua area Normal'); assert.strictEqual(V.area[0].fas, 1);
});
uji('hujan dicocokkan dengan tanggalnya, bukan urutannya', () => {
  assert.deepStrictEqual(S.siapkan(dasar(), K, NOW).area[0].wx, [4, 12, null]);
});
uji('banjir tinggi = Waspada dengan batas 24 jam; sedang = Pantau saat patroli rutin', () => {
  let V = S.siapkan({ ...dasar(), banjir: banjir('tinggi') }, K, NOW);
  assert.strictEqual(V.f[0].st, 'w'); assert.match(V.f[0].s, /24 jam/); assert.strictEqual(V.f[0].j, 'Sungai berpotensi meluap, 7,5 km pipa');
  assert.strictEqual(S.judul(V).utama, '1 area wajib dicek dalam 24 jam');
  V = S.siapkan({ ...dasar(), banjir: banjir('sedang') }, K, NOW);
  assert.strictEqual(V.f[0].st, 'p'); assert.match(V.f[0].s, /patroli rutin/); assert.strictEqual(S.judul(V).utama, 'Semua area cukup dicek saat patroli rutin');
});
uji('Kritis disebut lebih dulu dengan batas 6 jam', () => {
  const r = dasar(); r.utama.gempa.terkini = [{ datetime: '2026-12-25T10:00:00+00:00', mag: 6.7, lat: 1, lon: 101, jarak_km: 10, area: 'ORA', tsunami: false, per_area: { ORA: { jarak_km: 10 } } }];
  const V = S.siapkan(r, K, NOW); assert.strictEqual(V.area[0].st, 'k'); assert.strictEqual(S.judul(V).utama, '1 area Kritis, cek dalam 6 jam'); assert.match(V.f[0].j, /M6,7/);
});
uji('peringatan BMKG yang sudah berakhir tidak ditampilkan', () => {
  const w = t => ({ aktif: [{ kode: 'A', event: 'Hujan Lebat', berakhir: t, per_area: { ORA: { pipa_km: 3 } } }] });
  assert.strictEqual(S.siapkan({ ...dasar(), peringatan: w('2026-12-26T02:00+07:00') }, K, NOW).bmkg, 'ORA sampai 02.00');
  assert.strictEqual(S.siapkan({ ...dasar(), peringatan: w('2026-12-25T23:00+07:00') }, K, NOW).bmkg, '');
});
uji('gempa baru dari BMKG ditampilkan bila dekat pipa, tidak bila jauh', () => {
  const r = dasar(), g = c => S.gempaDariBMKG({ Infogempa: { gempa: { DateTime: '2026-12-25T16:00:00+00:00', Coordinates: c, Magnitude: '6.7', Kedalaman: '10 km', Potensi: 'Tidak berpotensi tsunami' } } }, r.aset);
  assert.match(S.siapkan({ ...r, gempaLive: g('1.2,101.3') }, K, NOW).gempa.baru, /^M6,7, \d+ km dari pipa ORA$/);
  assert.strictEqual(S.siapkan({ ...r, gempaLive: g('-9,125') }, K, NOW).gempa.baru, '');
});
uji('riwayat 30 hari: hari tanpa rekaman tidak dianggap Normal', () => {
  const V = S.siapkan({ ...dasar(), banjir: banjir('tinggi'), riwayat: { hari: { '2026-12-24': { area: { ORA: { status: 'waspada' } } }, '2026-12-22': { area: { ORA: { status: 'waspada' } } } } } }, K, NOW), a = V.area[0];
  assert.strictEqual(a.hist.length, 30); assert.strictEqual(a.hist.slice(-4).join(''), 'wxww'); assert.strictEqual(a.hari, 2);
});
uji('lokasi: titik puncak paling depan, semua titik setingkat ikut, area lain tidak', () => {
  const b = banjir('tinggi'), sel = (lat, lon, level, area, rasio) => ({ lat, lon, level, area: [area], rasio, aset: [{ area, aset: 'Pipa A' }] });
  b.sel = [sel(1.1, 101.1, 'tinggi', 'ORA', 1.1), sel(1.2, 101.2, 'tinggi', 'ORA', 1.2), sel(1.3, 101.3, 'sedang', 'ORA', .8), sel(0, 117, 'tinggi', 'OKA', 2)];
  const x = S.siapkan({ ...dasar(), banjir: b }, K, NOW).f[0];
  assert.deepStrictEqual(x.lok.map(S.koord), ['1.20000, 101.20000', '1.10000, 101.10000']); assert.strictEqual(x.ik, 'banjir');
});
uji('lokasi peringatan BMKG: titik pipa yang memang berada di dalam wilayah peringatan', () => {
  const r = { ...dasar(), peringatan: { aktif: [{ kode: 'A', event: 'Hujan Lebat dan Petir', berakhir: '2026-12-26T02:00+07:00', per_area: { ORA: { pipa_km: 3 } } }] } }, kotak = (a, b) => ({ features: [{ properties: { kode: 'A' }, geometry: { type: 'Polygon', coordinates: [[[a, b], [a + .3, b], [a + .3, b + .3], [a, b + .3], [a, b]]] } }] });
  const x = S.siapkan({ ...r, poligon: kotak(101.4, 1.4) }, K, NOW).f[0]; assert.strictEqual(S.koord(x.lok[0]), '1.50000, 101.50000'); assert.strictEqual(x.ik, 'petir');
  assert.deepStrictEqual(S.siapkan({ ...r, poligon: kotak(110, -5) }, K, NOW).f[0].lok, []);
});
uji('data utama tidak ada → galat, bukan "Normal"', () => assert.throws(() => S.siapkan({ ...dasar(), utama: null }, K, NOW)));
uji('data asli repositori: status & skor sama dengan klasifikasi.js, semua kalimat utuh, titik ada di peta', () => {
  const raw = {}; for (const [k, [b]] of Object.entries(S.BERKAS)) { try { raw[k] = JSON.parse(fs.readFileSync(path.join(AKAR, b), 'utf8')); } catch (e) { raw[k] = null; } }
  const now = new Date(raw.utama.generated_at), V = S.siapkan(raw, K, now), t = new Date(+now + 7 * 3.6e6).toISOString().slice(0, 10);
  const H = K.hitung({ data: raw.utama, lhasa: S.geserHari(raw.lhasa, t), terpadu: S.geserHari(raw.terpadu, t), dikenal: (raw.dikenal || {}).lokasi, now, tambahan: { peringatan: raw.peringatan, banjir: raw.banjir, petir: S.geserHari(raw.petir, t), gdacs: raw.gdacs } });
  for (const a of V.area) assert.deepStrictEqual([a.st, a.R], [H.area[a.id].status[0], H.area[a.id].R], a.id);
  for (const x of V.f) for (const k of ['j', 'pd', 's', 'c']) assert.ok(x[k] && !/undefined|NaN|null/.test(x[k]), `${x.id}.${k}: ${x[k]}`);
  const P = S.peta(raw, V, { lon0: 93.6, lat0: 6.6, k: 43, w: 1440, h: 650, cx: .5, cy: .5, fw: .4, fh: .7, maks: 13, label: {} });
  for (const x of V.f) for (const q of x.lok) assert.ok(Math.abs(q.lat) <= 90 && Math.abs(q.lon) <= 180 && /^-?\d+\.\d{5}, \d+\.\d{5}$/.test(S.koord(q)), x.id);
  assert.ok(P.pipa.length > 1000 && !/NaN/.test(P.pipa + P.darat)); assert.strictEqual(Object.keys(P.lihat).length, V.area.length);
});
console.log(`${n} uji lulus`);
