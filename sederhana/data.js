/*
 * sederhana/data.js — Data untuk Mode sederhana (sederhana.html).
 *
 * Memakai berkas data dan rumus status yang SAMA dengan web app lengkap (klasifikasi.js), jadi status, skor,
 * dan temuan di kedua mode selalu sama. Berkas ini hanya meringkas kalimat dan menyiapkan peta.
 * Tidak menyentuh DOM, sehingga bisa diuji dengan Node (tests/sederhana.test.js).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WaspadaSederhana = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // [berkas, wajib, nama yang dibaca pengguna bila gagal dimuat]
  const BERKAS = {
    utama: ['data/latest.json', true, 'data utama'],
    aset: ['data/assets.geojson', true, 'jalur pipa'],
    lhasa: ['data/lhasa/lhasa.json', false, 'model longsor'],
    ruasLhasa: ['data/lhasa/ruas.geojson', false, 'ruas longsor'],
    terpadu: ['data/lhasa/terpadu.json', false, 'gerakan tanah'],
    dikenal: ['config/sumber_panas_dikenal.json', false, 'sumber panas dikenal'],
    peringatan: ['data/peringatan_cuaca/peringatan.json', false, 'peringatan BMKG'],
    poligon: ['data/peringatan_cuaca/poligon.geojson', false, 'wilayah peringatan BMKG'],
    banjir: ['data/banjir/banjir.json', false, 'banjir sungai'],
    petir: ['data/petir_model/petir.json', false, 'potensi petir'],
    gdacs: ['data/gdacs/gdacs.json', false, 'GDACS'],
    riwayat: ['data/history/status_area.json', false, 'riwayat status'],
    darat: ['data/peta_dasar/daratan_ringan.json', false, 'peta dasar'],
  };
  const KODE = { kritis: 'k', waspada: 'w', pantau: 'p', normal: 'n' };
  const NAMA = { k: 'Kritis', w: 'Waspada', p: 'Pantau', n: 'Normal' };
  const BATAS = { k: 'dalam 6 jam', w: 'dalam 24 jam', p: 'saat patroli rutin', n: 'saat patroli rutin' };
  const BARAT_KE_TIMUR = ['ONSA', 'ORA', 'ODA', 'OCSA', 'OSSA', 'OWJA', 'OEJA', 'OKA'];

  const posisi = a => { const i = BARAT_KE_TIMUR.indexOf(a); return i < 0 ? 99 : i; };
  const num = v => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : +v);
  const f = (v, d = 1) => Number(v).toLocaleString('id-ID', { maximumFractionDigits: d });
  const kapital = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
  const kecil = s => (s ? s[0].toLowerCase() + s.slice(1) : s);
  const tglWIB = t => new Date(+t + 7 * 3.6e6).toISOString().slice(0, 10);
  const jamWIB = iso => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t + 7 * 3.6e6).toISOString().slice(11, 16).replace(':', '.') : ''; };
  const hariWIB = iso => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long' }) : ''; };
  const daftar = a => (a.length < 2 ? a.join('') : a.length === 2 ? a.join(' dan ') : a.slice(0, -1).join(', ') + ', dan ' + a[a.length - 1]);
  const aset = s => String(s || 'aset').replace(/^Jalur Pipa\s+/i, 'pipa ').replace(/^Pipa\s+/, 'pipa ');

  /* Lewat tengah malam sebelum pembaruan berikutnya: prakiraan "besok" sudah menjadi hari ini (sama dengan index.html). */
  function geserHari(X, today) {
    const P = X && X.produk, h = P && P.hari_ini, b = P && P.besok;
    if (!h || !b || !h.tanggal || h.tanggal >= today || b.tanggal !== today) return X;
    const Y = { ...X, produk: { ...P, hari_ini: b, besok: { tanggal: null, stale: true, per_area: {}, belum: true } }, _geser: true };
    if (X.fasilitas) Y.fasilitas = X.fasilitas.map(x => ({ ...x, hari_ini: x.besok || null, besok: null }));
    return Y;
  }

  const hav = (a1, o1, a2, o2) => {
    const R = Math.PI / 180, dp = (a2 - a1) * R, dl = (o2 - o1) * R;
    return 12742.0176 * Math.asin(Math.min(1, Math.sqrt(Math.sin(dp / 2) ** 2 + Math.cos(a1 * R) * Math.cos(a2 * R) * Math.sin(dl / 2) ** 2)));
  };
  const garis = g => (!g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []);
  function asetTerdekat(G, lat, lon) {
    let d = Infinity, p = null; const kx = Math.cos(lat * Math.PI / 180);
    for (const ft of (G && G.features) || []) {
      const g = ft.geometry; if (!g) continue;
      const cek = (x, y) => { const j = hav(lat, lon, y, x); if (j < d) { d = j; p = ft.properties; } };
      if (g.type === 'Point') { cek(g.coordinates[0], g.coordinates[1]); continue; }
      for (const c of garis(g)) for (let i = 1; i < c.length; i++) {
        const ax = (c[i - 1][0] - lon) * kx, ay = c[i - 1][1] - lat, dx = (c[i][0] - c[i - 1][0]) * kx, dy = c[i][1] - c[i - 1][1], L = dx * dx + dy * dy;
        const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
        cek(c[i - 1][0] + (c[i][0] - c[i - 1][0]) * t, c[i - 1][1] + dy * t);
      }
    }
    return p ? { km: d, area: p.area, nama: p.name } : null;
  }

  /* ---------- satu temuan → judul (j), versi pendek (pd), penjelasan (p), tindakan (s) ---------- */
  const LONGSOR = { sangat_tinggi: 'sangat tinggi', tinggi: 'tinggi', sedang: 'sedang', rendah: 'rendah' };
  function ringkas(t, a, R) {
    const st = KODE[t.status], batas = BATAS[st], rutin = st === 'p' || st === 'n';
    const umum = { j: t.teks, pd: 'Ada temuan', p: '', s: kapital(`cek lokasi ${batas}.`), c: '' };
    switch (t.jenis) {
      case 'hotspot': {
        const h = t.ref || {}, km = f(h.jarak_km, 2), lahan = h.tutupan && String(h.tutupan.label || '').split(' (')[0].toLowerCase();
        const tetap = (h.risiko && (h.risiko.nonVegetasi || h.risiko.dikenal)) || h.persisten;
        return { j: `Hotspot ${km} km dari ${aset(h.aset)}`, pd: `Hotspot ${km} km`,
          p: (lahan ? `Terdeteksi satelit di ${lahan}.` : 'Terdeteksi satelit, jenis lahannya belum diketahui.') + (h.persisten ? ` Berulang ${h.berulang_hari} hari di lokasi yang sama.` : ''),
          s: tetap ? `Pastikan ${batas}. Bila sumber panas tetap seperti flare, catat di daftar sumber panas.` : `Cek lokasi ${batas}. Bila api nyata, hubungi Manggala Agni atau BPBD.`,
          c: `Ada hotspot ${km} km dari ${aset(h.aset)}. Cek ${rutin ? 'sekalian pas patroli rutin' : 'ke lokasi ' + batas + ', ya'}.` };
      }
      case 'gerakan_tanah': {
        const v = R.terpadu && R.terpadu.produk && R.terpadu.produk[t.produk] && R.terpadu.produk[t.produk].per_area && R.terpadu.produk[t.produk].per_area[a];
        if (!v || !t.tingkat) return { ...umum, pd: 'Longsor', s: rutin ? 'Saat patroli rutin, cari retakan, amblesan, dan patok miring.' : `Patroli lereng ${batas}: cari retakan, amblesan, dan patok miring.` };
        const sama = x => x.level === t.tingkat && t.fokus && +x.lat === t.fokus.lat && +x.lon === t.fokus.lon;
        const fas = (v.fasilitas || []).filter(x => x.level === t.tingkat), it = fas.find(sama) || (v.ruas || []).find(sama) || {};
        const diFas = !!fas.find(sama), km = num((v.pipa_km || {})[t.tingkat]) || 0, pct = num(it.rasio) != null ? Math.round(it.rasio * 100) : null;
        const luas = [fas.length ? `${fas.length} fasilitas` : '', km ? `${f(km)} km pipa` : ''].filter(Boolean).join(' dan ');
        const besok = t.produk === 'besok' ? 'Prakiraan besok. ' : '';
        if (t.tingkat === 'zona') return { j: `Zona rawan longsor, ${luas || 'dekat pipa'}`, pd: 'Zona rawan longsor',
          p: `${besok}${it.aset ? kapital(aset(it.aset)) + '. ' : ''}${pct != null ? `Hujan baru ${pct}% dari ambang, belum memicu.` : 'Hujan belum memicu.'}`,
          s: 'Pantau curah hujan, siapkan patroli bila hujan lebat.',
          c: `Zonanya rawan longsor, tapi hujannya ${pct != null ? `baru ${pct}% dari ambang` : 'belum memicu'}. Pantau hujannya dulu.` };
        const lv = LONGSOR[t.tingkat] || t.tingkat, hujan = pct == null ? '' : pct >= 100 ? `Hujan sudah ${pct}% dari ambang pemicu.` : `Hujan ${pct}% dari ambang pemicu.`;
        return { j: `Potensi longsor ${lv}` + (diFas ? ` di ${it.aset}` : `, ${f(km)} km pipa`), pd: t.tingkat === 'rendah' ? 'Longsor rendah' : km ? `Longsor ${f(km)} km` : `Longsor ${lv}`,
          p: `${besok}${diFas ? kapital(luas) : kapital(aset(it.aset))}. ${hujan}`.trim(),
          s: rutin ? 'Saat patroli rutin, cari retakan, amblesan, dan patok miring.' : `Patroli lereng ${batas}: cari retakan, amblesan, dan patok miring.`,
          c: rutin ? 'Potensi longsornya masih rendah. Cek lerengnya sekalian pas patroli rutin.'
            : `Tanah di sekitar ${aset(it.aset)} lagi rawan gerak${pct != null ? `, hujannya ${pct >= 100 ? 'udah ' : ''}${pct}% dari ambang` : ''}. Cek lerengnya ${batas}, ya.` };
      }
      case 'banjir': {
        const v = (R.banjir && R.banjir.per_area && R.banjir.per_area[a]) || {}, lv = v.terburuk, km = num((v.pipa_km || {})[lv]) || 0, n = (v.sel || {})[lv] || 0;
        const puncak = num(v.rasio_maks) != null ? `Puncak debit diprakirakan ${f(v.rasio_maks, 2)} kali tertinggi 5 tahun.` : '';
        const jd = lv === 'tinggi' ? 'Sungai berpotensi meluap' : lv === 'sedang' ? 'Debit sungai naik' : 'Debit sungai sedikit naik';
        return { j: `${jd}, ${f(km)} km pipa`, pd: lv === 'tinggi' ? `Banjir ${f(km)} km` : 'Debit sungai naik', p: `${n} ruas sungai. ${puncak}`.trim(),
          s: rutin ? 'Cek crossing dan tebing sungai saat patroli rutin.' : `Cek crossing dan tebing sungai ${batas}, patroli saat puncak debit.`,
          c: rutin ? 'Debit sungainya naik, tapi belum tinggi. Cek crossing sekalian pas patroli rutin.' : `${f(km)} km pipa ada di dekat sungai yang berpotensi meluap. Mulai dari titik crossing ${batas}, ya.` };
      }
      case 'cuaca_ekstrem': {
        const w = ((R.peringatan && R.peringatan.aktif) || []).find(x => x.kode === (t.fokus && t.fokus.pd)) || {}, v = (w.per_area || {})[a] || {};
        const nf = v.n_fasilitas || (v.fasilitas || []).length, ev = kapital(String(w.event || w.judul || 'Cuaca ekstrem').toLowerCase()), s = jamWIB(w.berakhir);
        return { j: ev + (s ? ` sampai ${s}` : ''), pd: ev, p: `${f(num(v.pipa_km) || 0)} km pipa${nf ? ` dan ${nf} fasilitas` : ''} masuk wilayah peringatan BMKG.`,
          s: 'Tunda kerja luar ruang dan ketinggian sampai peringatan berakhir.', c: `BMKG kasih peringatan ${kecil(ev)}${s ? ` sampai ${s}` : ''}. Kerja luar ruang ditunda dulu, ya.` };
      }
      case 'cuaca': {
        const di = (/ di (.+)$/.exec(t.teks) || [])[1] || a; let m;
        if ((m = /US AQI ([\d.,]+)/.exec(t.teks))) { const u = /kurang sehat/.test(t.teks) ? 'Udara kurang sehat' : 'Udara tidak sehat';
          return { j: `${u} di ${di}`, pd: u, p: `Indeks kualitas udara (US AQI) ${m[1]}.`, s: 'Batasi kerja fisik berat di luar ruang, sediakan masker.', c: `${u} di ${di}. Pakai masker dan kurangi kerja berat di luar, ya.` }; }
        if ((m = /Angin ([\d.,]+) km\/jam/.exec(t.teks))) return { j: `Angin ${m[1]} km/jam di ${di}`, pd: 'Angin kencang', p: 'Prakiraan hari ini.', s: 'Tunda pengangkatan dan kerja di ketinggian.', c: `Anginnya sampai ${m[1]} km/jam di ${di}. Kerja di ketinggian ditunda dulu, ya.` };
        if ((m = /hujan\s*(ekstrem|sangat lebat|lebat)?\s*([\d.,]+) mm/.exec(t.teks))) { const di2 = di.replace(/^hari ini di /, '');
          return { j: `Hujan ${m[1] ? m[1] + ' ' : ''}${m[2]} mm di ${di2}`, pd: `Hujan ${m[2]} mm`, p: 'Prakiraan hari ini.', s: 'Sesuaikan izin kerja galian, ketinggian, dan pengangkatan.', c: `Hujannya sampai ${m[2]} mm di ${di2}. Cek lagi izin galian dan kerja di ketinggian, ya.` }; }
        return umum;
      }
      case 'petir': {
        const di = (/ di (.+?)( · |$)/.exec(t.teks) || [])[1] || a, r = (/jam rawan ([^·]+)$/.exec(t.teks) || [])[1];
        return { j: `Potensi petir tinggi di ${di}`, pd: 'Potensi petir', p: `Prakiraan model${r ? `, jam rawan ${r.trim()}` : ''}.`, s: 'Jadwalkan kerja luar ruang di luar jam rawan.', c: `Potensi petirnya tinggi di ${di}. Kerja luar ruang digeser dulu dari jam rawan, ya.` };
      }
      case 'gempa': return { j: t.teks.replace(/ M (?=\d)/, ' M').replace('dari aset', 'dari pipa'), pd: /tsunami/.test(t.teks) ? 'Potensi tsunami' : 'Gempa', p: 'Sumber: BMKG.',
        s: /tsunami/.test(t.teks) ? 'Ikuti arahan BMKG dan BPBD, jauhi pantai, siapkan tanggap darurat.' : `Periksa fasilitas terdekat ${batas} sesuai prosedur pasca-gempa.`, c: `${t.teks.replace(/ M (?=\d)/, ' M')}. Ikuti arahan BMKG dan periksa fasilitas terdekat, ya.` };
      case 'gdacs': { const i = t.teks.indexOf(': '); return { j: i > 0 ? t.teks.slice(0, i) : t.teks, pd: t.gdJenis === 'VO' ? 'Gunung api' : 'Siklon tropis', p: i > 0 ? kapital(t.teks.slice(i + 2)) : '', s: 'Ikuti informasi resmi BMKG dan BNPB, siapkan tanggap darurat area.', c: `${i > 0 ? t.teks.slice(0, i) : t.teks}. Ikuti info resmi BMKG dan BNPB, ya.` }; }
      default: return umum;
    }
  }

  /* ---------- simbol dan lokasi bahaya ---------- */
  function simbol(t) {
    const s = String(t.teks || '');
    switch (t.jenis) {
      case 'hotspot': return 'api';
      case 'gerakan_tanah': return 'longsor';
      case 'banjir': return 'banjir';
      case 'petir': return 'petir';
      case 'cuaca_ekstrem': return /petir/i.test(s) ? 'petir' : /angin/i.test(s) && !/hujan/i.test(s) ? 'angin' : 'hujan';
      case 'cuaca': return /AQI/.test(s) ? 'udara' : /^Angin/.test(s) ? 'angin' : 'hujan';
      case 'gempa': return 'gempa';
      case 'gdacs': return t.gdJenis === 'VO' ? 'gunung' : 'siklon';
      default: return 'umum';
    }
  }
  const dalam = (ring, x, y) => { let d = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > y) !== (ring[j][1] > y) && x < (ring[j][0] - ring[i][0]) * (y - ring[i][1]) / (ring[j][1] - ring[i][1]) + ring[i][0]) d = !d; return d; };
  const diPoligon = (g, x, y) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []).some(p => dalam(p[0], x, y) && !p.slice(1).some(l => dalam(l, x, y)));

  // semua titik satu temuan, titik utama paling depan: [{ nama, lat, lon }]
  function lokasi(t, a, R) {
    const F = t.fokus || {}, utama = num(F.lat) != null && num(F.lon) != null ? { lat: +F.lat, lon: +F.lon } : null;
    const depan = L => { const i = utama ? L.findIndex(q => q.lat === utama.lat && q.lon === utama.lon) : -1; return i > 0 ? [L[i], ...L.slice(0, i), ...L.slice(i + 1)] : i < 0 && utama ? [{ nama: '', ...utama }, ...L] : L; };
    const rapi = L => L.filter(q => num(q.lat) != null && num(q.lon) != null).map(q => ({ nama: q.nama ? kapital(aset(q.nama)) : '', lat: +q.lat, lon: +q.lon }));
    if (t.jenis === 'banjir' && R.banjir) { const lv = ((R.banjir.per_area || {})[a] || {}).terburuk;
      return depan(rapi((R.banjir.sel || []).filter(s => s.level === lv && (s.area || []).includes(a)).sort((x, y) => (y.rasio || 0) - (x.rasio || 0)).map(s => ({ nama: ((s.aset || []).find(q => q.area === a) || {}).aset, lat: s.lat, lon: s.lon })))); }
    if (t.jenis === 'gerakan_tanah') { const v = (((R.terpadu || {}).produk || {})[t.produk] || {}).per_area, w = (v && v[a]) || {};
      return depan(rapi([...(w.fasilitas || []), ...(w.ruas || [])].filter(q => q.level === t.tingkat).map(q => ({ nama: q.aset, lat: q.lat, lon: q.lon })))); }
    if (t.jenis === 'cuaca_ekstrem') { // peringatan berupa wilayah: pakai titik pipa di tengah bagian yang masuk wilayah peringatan
      const g = ((R.poligon && R.poligon.features) || []).filter(x => x.properties && x.properties.kode === F.pd && x.geometry).map(x => x.geometry), T = [];
      if (g.length) for (const ft of R.aset.features) { if (ft.properties.area !== a || !ft.geometry) continue; const c = ft.geometry.type === 'Point' ? [ft.geometry.coordinates] : garis(ft.geometry).flat(); for (const q of c) if (g.some(p => diPoligon(p, q[0], q[1]))) T.push([q[0], q[1], ft.properties.name]); }
      if (!T.length) return [];
      const mx = T.reduce((s, q) => s + q[0], 0) / T.length, my = T.reduce((s, q) => s + q[1], 0) / T.length, q = T.reduce((b, x) => ((x[0] - mx) ** 2 + (x[1] - my) ** 2 < (b[0] - mx) ** 2 + (b[1] - my) ** 2 ? x : b));
      return [{ nama: `Tengah wilayah peringatan, ${aset(q[2])}`, lat: q[1], lon: q[0] }]; }
    if (!utama) return [];
    const nama = t.jenis === 'hotspot' ? 'Titik panas satelit' : t.jenis === 'gempa' ? 'Pusat gempa' : t.jenis === 'gdacs' ? 'Pusat kejadian' : t.jenis === 'cuaca' ? 'Titik pantau cuaca' : (F.judul || '').split(' — ')[0];
    return [{ nama, ...utama }];
  }
  const koord = q => `${q.lat.toFixed(5)}, ${q.lon.toFixed(5)}`;

  /* ---------- gempa terakhir (data terjadwal + cek langsung BMKG) ---------- */
  function gempaDariBMKG(js, G) {
    const g = js && js.Infogempa && js.Infogempa.gempa; if (!g) return null;
    const [lat, lon] = String(g.Coordinates || '').split(',').map(Number), pot = String(g.Potensi || '').replace(/\s+/g, ' ');
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const n = asetTerdekat(G, lat, lon) || {};
    return { datetime: g.DateTime, lat, lon, mag: num(String(g.Magnitude).replace(',', '.')), kedalaman: g.Kedalaman, wilayah: g.Wilayah, jarak_km: n.km, area: n.area,
      tsunami: /(^|[^a-z])berpotensi tsunami/i.test(pot) && !/tidak\s+berpotensi\s+tsunami/i.test(pot), live: true };
  }

  /* ---------- semua data mentah → bahan tampilan ---------- */
  function siapkan(raw, K, now) {
    now = now instanceof Date ? now.getTime() : now || Date.now();
    const today = tglWIB(now), D = raw.utama;
    if (!D || !raw.aset) throw new Error('data utama tidak tersedia');
    const areas = D.areas || raw.aset.areas || {};
    const R = { ...raw, lhasa: geserHari(raw.lhasa, today), terpadu: geserHari(raw.terpadu, today), petir: geserHari(raw.petir, today) };
    let ruas = raw.ruasLhasa;
    if (R.lhasa && R.lhasa._geser && ruas && ruas.features) ruas = { ...ruas, features: ruas.features.filter(x => x.properties && x.properties.produk === 'besok').map(x => ({ ...x, properties: { ...x.properties, produk: 'hari_ini' } })) };
    const H = K.hitung({ data: { ...D, areas }, lhasa: R.lhasa, ruasLhasa: ruas, terpadu: R.terpadu, dikenal: (raw.dikenal && raw.dikenal.lokasi) || [], now: new Date(now),
      tambahan: { peringatan: R.peringatan, banjir: R.banjir, petir: R.petir, gdacs: R.gdacs } });

    const urut = Object.keys(areas).sort((a, b) => posisi(a) - posisi(b));
    const hari = (raw.riwayat && raw.riwayat.hari) || {}, tgl = Array.from({ length: 30 }, (_, i) => tglWIB(now - (29 - i) * 864e5));
    const f_ = [];
    const area = urut.map(id => {
      const A = H.area[id], st = KODE[A.status], hist = tgl.map((d, i) => (i === 29 ? st : KODE[hari[d] && hari[d].area && hari[d].area[id] && hari[d].area[id].status] || 'x'));
      let ke = 0; while (ke < 30 && hist[29 - ke] === st) ke++;
      const t = A.temuan.filter(x => x.status !== 'normal');
      t.forEach((x, i) => {
        f_.push({ id: [id, x.jenis, x.tingkat || '', t.slice(0, i).filter(y => y.jenis === x.jenis).length].join('-'), a: id, kl: x.klaster, st: KODE[x.status], R: x.R, jenis: x.jenis, ik: simbol(x), lok: lokasi(x, id, R), ...ringkas(x, id, R) }); });
      // hujan 3 hari dicocokkan dengan tanggalnya; null bila prakiraan untuk hari itu belum ada
      const wx = [0, 1, 2].map(i => { const d = tglWIB(now + i * 864e5), v = (D.cuaca || []).filter(w => w.area === id).map(w => num(((w.prakiraan || []).find(p => p.tanggal === d) || {}).hujan_mm)).filter(x => x != null); return v.length ? Math.round(Math.max(...v)) : null; });
      return { id, nm: String((areas[id] && areas[id].nama) || id), st, R: A.R, eskalasi: !!A.eskalasi, hari: ke, hist, wx, n: t.length,
        fas: raw.aset.features.filter(x => x.geometry && x.geometry.type === 'Point' && x.properties.area === id).length };
    });
    f_.sort((x, y) => y.R - x.R || (x.jenis === 'cuaca') - (y.jenis === 'cuaca') || urut.indexOf(x.a) - urut.indexOf(y.a));

    // peringatan BMKG yang masih berlaku, dikelompokkan menurut jam berakhirnya
    const akhir = {};
    for (const w of (R.peringatan && R.peringatan.aktif) || []) { const t = Date.parse(w.berakhir); if (!(t > now)) continue; for (const a of Object.keys(w.per_area || {})) if (H.area[a]) akhir[a] = Math.max(akhir[a] || 0, t); }
    const kel = {}; for (const a of urut) if (akhir[a]) (kel[akhir[a]] = kel[akhir[a]] || []).push(a);
    const bmkg = Object.keys(kel).sort().map(t => `${daftar(kel[t])} sampai ${jamWIB(new Date(+t).toISOString())}`).join(', ');

    // gempa: status area mengikuti klasifikasi; gempa yang baru tercatat BMKG ditampilkan terpisah
    const G = D.gempa || {}, semua = [raw.gempaLive, G.terbaru, ...(G.terkini || []), ...(G.dirasakan || [])].filter(q => q && Number.isFinite(Date.parse(q.datetime)));
    semua.sort((x, y) => Date.parse(y.datetime) - Date.parse(x.datetime));
    const q0 = semua[0] || null, lv = raw.gempaLive;
    const baru = lv && !semua.some(q => !q.live && q.datetime === lv.datetime) && now - Date.parse(lv.datetime) < 72 * 3.6e6 && num(lv.jarak_km) != null && lv.mag >= 5 &&
      K.pGempa(lv.mag, lv.jarak_km, lv.tsunami && lv.jarak_km <= 300, lv.kedalaman) * 3 >= 3;
    const teksGempa = q => `M${f(q.mag)}, ${f(q.jarak_km, 0)} km dari pipa${q.area ? ' ' + q.area : ''}`;
    return { area, f: f_, rekap: { k: H.rekap.kritis, w: H.rekap.waspada, p: H.rekap.pantau, n: H.rekap.normal }, bmkg, bmkgDicek: jamWIB(R.peringatan && R.peringatan.diambil),
      gempa: { terakhir: q0 && num(q0.jarak_km) != null ? teksGempa(q0) : '', tsunami: f_.some(x => x.jenis === 'gempa' && /tsunami/i.test(x.j)) || !!(baru && lv.tsunami), baru: baru ? teksGempa(lv) + (lv.tsunami ? ', berpotensi tsunami' : '') : '' },
      data: D.generated_at ? `${hariWIB(D.generated_at)}, ${jamWIB(D.generated_at)} WIB` : '', today };
  }

  /* ---------- kalimat utama ---------- */
  function judul(V, kl) {
    const { k, w, p } = V.rekap, F = V.f.filter(x => !kl || x.kl === kl), di = s => V.area.filter(a => F.some(x => x.a === a.id) && F.filter(x => x.a === a.id)[0].st === s).map(a => a.id);
    if (kl) { const K = di('k'), W = di('w'), P = di('p'); return { kena: K.length + W.length + P.length, K, W, P }; }
    return { utama: k.length ? `${k.length} area Kritis, cek dalam 6 jam` : w.length ? `${w.length} area wajib dicek dalam 24 jam` : p.length ? 'Semua area cukup dicek saat patroli rutin' : 'Semua area Normal',
      sub: (k.length ? (w.length ? `${w.length} area lain wajib dicek dalam 24 jam.` : '') : 'Tidak ada area Kritis.') + (V.gempa.tsunami ? ' Ada gempa berpotensi tsunami.' : ' Tidak ada potensi tsunami.') };
  }

  /* ---------- peta: lintang/bujur → bidang gambar ---------- */
  function peta(raw, V, o) {
    const px = (lon, lat) => [(lon - o.lon0) * o.k, (o.lat0 - lat) * o.k], r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
    let darat = '';
    for (const r of (raw.darat && raw.darat.ring) || []) { let s = ''; for (let i = 0; i < r.c.length; i += 2) { const q = px(r.c[i], r.c[i + 1]); s += (i ? 'L' : 'M') + r1(q[0]) + ' ' + r1(q[1]); } darat += s + 'Z'; }
    let pipa = ''; const kotak = {}, batas = {};
    const masuk = (B, a, lon, lat) => { const b = (B[a] = B[a] || [Infinity, Infinity, -Infinity, -Infinity]); b[0] = Math.min(b[0], lon); b[1] = Math.min(b[1], lat); b[2] = Math.max(b[2], lon); b[3] = Math.max(b[3], lat); };
    for (const ft of raw.aset.features) {
      const a = ft.properties.area; if (ft.geometry && ft.geometry.type === 'Point') masuk(batas, a, ft.geometry.coordinates[0], ft.geometry.coordinates[1]);
      for (const c of garis(ft.geometry)) { if (c.length < 2) continue; c.forEach((q, i) => { const z = px(q[0], q[1]); pipa += (i ? 'L' : 'M') + r2(z[0]) + ' ' + r2(z[1]); masuk(kotak, a, q[0], q[1]); masuk(batas, a, q[0], q[1]); }); }
    }
    const titik = {};
    for (const x of V.f) { // titik di luar sekitar area (misalnya pusat gempa jauh) tetap tertulis koordinatnya, tetapi tidak digambar
      const b = batas[x.a], T = b ? x.lok.filter(q => q.lon > b[0] - 1 && q.lon < b[2] + 1 && q.lat > b[1] - 1 && q.lat < b[3] + 1) : [];
      if (T.length) { titik[x.id] = T.map(q => px(q.lon, q.lat)); if (kotak[x.a]) masuk(kotak, x.a, T[0].lon, T[0].lat); }
    }
    const lihat = {}, label = {};
    for (const s of V.area) {
      const b = kotak[s.id] || batas[s.id]; if (!b) continue;
      const [x0, y0] = px(b[0], b[3]), [x1, y1] = px(b[2], b[1]), z = Math.min(o.w * o.fw / Math.max(x1 - x0, 1), o.h * o.fh / Math.max(y1 - y0, 1), o.maks);
      lihat[s.id] = [z, o.w * o.cx - (x0 + x1) / 2 * z, o.h * o.cy - (y0 + y1) / 2 * z];
      const L = o.label[s.id] || [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 1.6, -1.2], p = px(L[0], L[1]);
      label[s.id] = [...p, p[0] + L[2] * o.k, p[1] + L[3] * o.k];
    }
    return { darat, pipa, titik, lihat, label };
  }

  return { BERKAS, NAMA, BATAS, geserHari, asetTerdekat, gempaDariBMKG, ringkas, lokasi, koord, siapkan, judul, peta, daftar, f };
});
