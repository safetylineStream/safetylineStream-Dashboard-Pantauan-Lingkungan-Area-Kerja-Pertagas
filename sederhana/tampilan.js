/*
 * sederhana/tampilan.js — Mode sederhana PERTAGAS WASPADA: tampilan "Ruang kendali" dan "Gen Z".
 * Data dan status: sederhana/data.js + klasifikasi.js. Perender: Preact + htm (vendor/htm-preact.min.js).
 * Alamat: sederhana.html#ruang-kendali atau sederhana.html#gen-z
 */
(function () {
  'use strict';
  const { html, render, Component } = window.htmPreact, S = window.WaspadaSederhana, K = window.KlasifikasiWaspada;
  const { NAMA, BATAS, daftar } = S;
  const TAB = [['', 'Semua', 'Semua'], ['api', 'Api dan udara', 'Api'], ['air', 'Hujan dan banjir', 'Banjir'], ['tanah', 'Longsor', 'Longsor'], ['gempa', 'Gempa', 'Gempa']];
  const pr = (v, m) => (v / m * 100).toFixed(2) + '%';
  const baca = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const simpan = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* penyimpanan browser dimatikan */ } };
  const lengkap = a => 'index.html' + (a ? '#' + a : '');

  // label area di peta: [bujur, lintang titik pangkal, geser x, geser y] dalam derajat; area baru diberi letak otomatis
  const PETA_RK = { lon0: 93.6, lat0: 6.6, k: 43, w: 1440, h: 650, cx: .372, cy: .5, fw: .4, fh: .74, maks: 13, label: {
    ONSA: [98, 4.2, 2.2, 1.1], ORA: [101.05, 1.05, -2.6, .6], ODA: [101.4, 1.5, 1.9, .9], OCSA: [104.35, -2.2, 2.1, -.7], OSSA: [104.2, -3.25, 2.8, .35], OWJA: [107.5, -6.35, 1.8, -.95], OEJA: [112.3, -6.95, .6, -1.35], OKA: [117.2, -.6, -3.1, .7] } };
  const PETA_GZ = { lon0: 94.6, lat0: 6.7, k: 40, w: 984, h: 632, cx: .5, cy: .57, fw: .5, fh: .56, maks: 14, label: {} };

  // sumber yang gagal dimuat bisa membuat status tampak lebih ringan, jadi harus terlihat jelas
  const gagalTeks = g => `Belum termuat: ${daftar(g)}.` + (g.some(x => x !== 'peta dasar' && x !== 'riwayat status') ? ' Status area bisa lebih tinggi dari yang tampil.' : '');

  const Logo = ({ b }) => html`<svg viewBox="14 14 302 168" role="img" aria-label="Logo Pertagas Waspada"><polygon points="20,40 50,40 90,150 60,150" fill="#fff"/><polygon points="96,150 128,62 158,62 126,150" fill="#3FA0E6"/><polygon points="164,62 194,62 226,150 196,150" fill="#ADC32B"/><polygon points="232,150 279,20 309,20 262,150" fill="#ED3237"/><rect x="20" y="166" width="290" height="12" rx="6" fill=${b}/></svg>`;
  const Simbol = ({ st }) => html`<i class=${'sm s' + st} aria-hidden="true"></i>`;

  /* ---------- rambu bahaya: bentuk + warna = status, gambar = jenis bahaya (dipakai kedua tampilan) ---------- */
  const AWAN = 'M6.2 14a4.6 4.6 0 0 1 .5-9.1A6 6 0 0 1 18 6.4 3.9 3.9 0 0 1 18 14z';
  const IK = {
    api: ['F', 'M12.4 1.5c.8 4.2 6.100 6.200 6.100 12.300a6.500 6.500 0 0 1-13 0c0-2.600 1.300-4.600 2.700-5.800.2 1.900 1 2.900 2 3.200-.4-3.700.3-7.200 2.200-9.700z'],
    banjir: ['F', 'M12 2 3.500 9.200H6V13h4.600V9.800h2.800V13H18V9.200h2.500z', 'S', 'M1.500 17.200q2.600-2.600 5.200 0t5.200 0 5.200 0 5.200 0M1.500 21.800q2.600-2.600 5.200 0t5.200 0 5.200 0 5.200 0'],
    longsor: ['F', 'M2 22V5l20 17zM12.500 3.200h4.300v4.300h-4.300zM18 9.800h4v4h-4zM9.600 8.300h0z'],
    gempa: ['S', 'M1 13h4l3-8.500L12 20l3.600-11 2 4H23'],
    petir: ['F', AWAN, 'F', 'M12.800 11.500 8.300 18h3.300l-1.200 5.200 5.600-7.200h-3.400l2.200-4.500z'],
    hujan: ['F', AWAN, 'S', 'M8 17.500l-1.500 4.500M13 17.500 11.500 22M18 17.500 16.500 22'],
    udara: ['F', AWAN, 'S', 'M4 18h16M7 22h10'],
    angin: ['S', 'M2 8.500h11.500a3 3 0 1 0-3-3M2 13h17a2.800 2.800 0 1 1-2.800 2.800M2 17.500h8.500a2.400 2.400 0 1 1-2.400 2.400'],
    siklon: ['F', 'M12 8.300a3.700 3.700 0 1 0 0 7.400 3.700 3.700 0 0 0 0-7.400z', 'S', 'M22 4.500C16 2.500 5 4.500 5 12M2 19.500c6 2 17 0 17-7.500'],
    gunung: ['F', 'M1.500 22 9 9.500h6L22.500 22z', 'S', 'M12 6V1.800M7.500 6.500 5.500 3M16.500 6.500l2-3.500'],
    cek: ['S', 'M4.500 12.800l5 5L19.500 6.500'], umum: ['S', 'M12 3.500v11M12 19.800v.4'] };
  const JENIS = { api: 'Titik panas', banjir: 'Banjir', longsor: 'Longsor', gempa: 'Gempa', petir: 'Petir', hujan: 'Hujan', udara: 'Kualitas udara', angin: 'Angin kencang', siklon: 'Siklon', gunung: 'Gunung api', cek: 'Normal', umum: 'Bahaya' };
  const Rambu = ({ st, ik, w, tinta, tepi }) => {
    const B = st === 'k' ? { d: 'M32 6 60 56H4z', t: 'translate(19.500 26) scale(1.040)' } : st === 'w' ? { d: 'M32 3.500 60.500 32 32 60.500 3.500 32z', t: 'translate(18.200 18) scale(1.160)' } : { d: 'M32 5a27 27 0 1 0 0 54 27 27 0 0 0 0-54z', t: 'translate(16.400 16.400) scale(1.300)' };
    const g = IK[ik] || IK.umum, isi = []; for (let i = 0; i < g.length; i += 2) isi.push(g[i] === 'F' ? html`<path d=${g[i + 1]} fill=${tinta} stroke=${i ? w : 'none'} stroke-width=${i ? 1.4 : 0} stroke-linejoin="round"/>` : html`<path d=${g[i + 1]} fill="none" stroke=${tinta} stroke-width="2.700" stroke-linecap="round" stroke-linejoin="round"/>`);
    return html`<svg class="rmb" viewBox="0 0 64 64" aria-hidden="true">${tepi && html`<path d=${B.d} fill="none" stroke=${tepi} stroke-width="11" stroke-linejoin="round"/>`}<path d=${B.d} fill=${w} stroke=${tinta} stroke-width="4.500" stroke-linejoin="round"/><g transform=${B.t}>${isi}</g></svg>`;
  };

  /* ---------- daftar koordinat satu temuan: salin, buka di Google Maps, buka di mode lengkap ---------- */
  class Lokasi extends Component {
    salin(t) { const ok = () => { this.setState({ ok: t }); clearTimeout(this.w); this.w = setTimeout(() => this.setState({ ok: '' }), 1800); }; try { navigator.clipboard.writeText(t).then(ok, () => window.prompt('Salin koordinat:', t)); } catch (e) { window.prompt('Salin koordinat:', t); } }
    componentWillUnmount() { clearTimeout(this.w); }
    baris(q, i) { const t = S.koord(q); return html`<li key=${i + t}><div>${q.nama && html`<span>${q.nama}</span>`}<b>${t}</b></div><button type="button" onClick=${() => this.salin(t)} aria-label=${`Salin koordinat ${t}`}>${this.state.ok === t ? 'Tersalin' : 'Salin'}</button><a href=${`https://www.google.com/maps?q=${t.replace(' ', '')}`} target="_blank" rel="noopener" aria-label=${`Buka ${t} di Google Maps`}>Maps</a></li>`; }
    render({ x }) {
      if (!x.lok.length) return html`<p class="lks0">Bahaya ini berlaku untuk seluruh area, tidak ada satu titik koordinat.</p>`;
      const [a, ...b] = x.lok; return html`<div class="lks"><ul>${this.baris(a, 0)}</ul>${b.length > 0 && html`<details key=${x.id}><summary>${b.length} lokasi lain</summary><ul>${b.map((q, i) => this.baris(q, i + 1))}</ul></details>`}</div>`;
    }
  }
  // satu bahaya dipilih: titiknya digeser ke tengah bagian peta yang tidak tertutup panel; satu titik saja diperbesar sedikit
  const pusatkan = (v, T, M, cx, cy) => { if (!T) return v; const z = v[0] * (T.length === 1 ? 1.35 : 1); return [z, M.w * cx - T[0][0] * z, M.h * cy - T[0][1] * z]; };
  const keLengkap = x => 'index.html#' + x.a + (x.lok[0] ? `@${x.lok[0].lat.toFixed(5)},${x.lok[0].lon.toFixed(5)},12` : '');
  const gulir = sel => setTimeout(() => { const c = document.querySelector(sel); if (c) c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }, 60);

  /* ================================================================ Ruang kendali */
  const WR = { k: '#FF8087', w: '#FF9A57', p: '#7CC4FF', n: '#86DDA8' };
  class RuangKendali extends Component {
    constructor() { super(); this.state = { area: '', kl: '', fokus: '', tv: false }; this.layar = () => { if (!document.fullscreenElement && this.state.tv) this.henti(true); }; }
    componentDidMount() { document.addEventListener('fullscreenchange', this.layar); }
    componentWillUnmount() { this.henti(); document.removeEventListener('fullscreenchange', this.layar); }
    henti(semua) {
      clearInterval(this.t); this.t = null;
      if (this.kunci) { this.kunci.release().catch(() => {}); this.kunci = null; }
      if (this.state.tv) { this.setState(semua ? { tv: false, area: '' } : { tv: false }); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    }
    mulai() {
      const maju = () => this.setState(s => { const A = this.props.V.area, i = A.findIndex(x => x.id === s.area); return { area: i + 1 < A.length ? A[i + 1].id : '', fokus: '', kl: '' }; });
      this.setState({ tv: true }); maju(); this.t = setInterval(maju, 6000);
      const e = document.documentElement; if (e.requestFullscreen) e.requestFullscreen().catch(() => {});
      if (navigator.wakeLock) navigator.wakeLock.request('screen').then(k => { if (this.t) this.kunci = k; else k.release(); }).catch(() => {});
    }
    pilih(o) { this.henti(); this.setState({ area: '', kl: '', fokus: '', ...o }); }
    render({ V, P }, s) {
      const M = PETA_RK, A = V.area.find(x => x.id === s.area), v = pusatkan((A && P.lihat[A.id]) || [1, 0, 0], A && s.fokus && P.titik[s.fokus], M, innerWidth <= 1100 ? .347 : .518, .46), semua = !A && !s.kl, J = S.judul(V), T = TAB.find(t => t[0] === s.kl);
      let F = V.f.filter(x => (!A || x.a === A.id) && (!s.kl || x.kl === s.kl)); if (semua) F = F.filter(x => x.st === 'w' || x.st === 'k');
      let judul = J.utama, sub = J.sub;
      if (A) { judul = A.n ? `${A.id} ${NAMA[A.st]}, skor ${A.R}` : `${A.id} Normal`; sub = `${A.nm}. ` + (A.st === 'n' ? 'Tidak ada temuan.' : A.st === 'p' ? 'Cukup dicek saat patroli rutin.' : `Hari ke-${A.hari} ${NAMA[A.st]}. Wajib dicek ${BATAS[A.st]}.`) + (A.eskalasi ? ' Status dinaikkan karena beberapa bahaya berdekatan.' : ''); }
      else if (s.kl === 'gempa' && !F.length) { judul = V.gempa.baru ? 'Ada gempa baru dari BMKG' : 'Tidak ada gempa yang membahayakan pipa'; sub = V.gempa.terakhir ? `Gempa terakhir ${V.gempa.terakhir}.` : ''; }
      else if (s.kl) { const q = S.judul(V, s.kl); judul = q.kena ? T[1] : `${T[1]}: tidak ada temuan`; sub = [['Kritis', q.K], ['Waspada', q.W], ['Pantau', q.P]].filter(x => x[1].length).map(x => `${x[0]} di ${daftar(x[1])}.`).join(' '); }
      const X = s.fokus && F.find(x => x.id === s.fokus), kl0 = s.kl && !A, lihatTitik = x => { this.pilih({ area: x.a, fokus: x.id }); if (innerWidth <= 1100) gulir('.kb'); };
      const tb = z => z / v[0], sp = A ? [13, 9, 2.4] : [8, 5, 1.4];
      // saat satu bahaya dipilih: hanya area yang kena, garis label menuju titik bahayanya
      const label = V.area.filter(a => P.label[a.id]).map(a => { const x = kl0 ? F.find(y => y.a === a.id) : null, l = P.label[a.id]; return { a, x, l, dari: x && P.titik[x.id] ? P.titik[x.id][0] : l }; }).filter(q => !kl0 || q.x);
      return html`<div class="rk">
        <header class="at">
          <div class="mk"><${Logo} b="#FFC61A"/><div><h1>Pertagas Waspada</h1><p>Dashboard by Fungsi HSSE Pertamina Gas</p></div></div>
          <nav class="sg" aria-label="Jenis bahaya">${TAB.map(t => html`<button type="button" key=${t[0]} class=${s.kl === t[0] && !A ? 'on' : ''} aria-pressed=${s.kl === t[0] && !A} onClick=${() => this.pilih({ kl: t[0] })}>${t[1]}</button>`)}</nav>
          <div class="nv"><a class="tb" href=${lengkap(A && A.id)}>Mode lengkap</a><a class="tb" href="#gen-z">Gen Z</a>
            <button type="button" class="tv" aria-pressed=${s.tv} onClick=${() => (s.tv ? this.henti(true) : this.mulai())}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d=${s.tv ? 'M3 2h4v12H3zM9 2h4v12H9z' : 'M3 1l11 7-11 7z'} fill="currentColor"/></svg>${s.tv ? 'Hentikan' : 'Mode TV'}</button></div>
        </header>
        <div class="pg">
          ${(V.gempa.baru || V.gagal.length > 0) && html`<div class="nt">${V.gempa.baru && html`<p class="br_">Gempa baru ${V.gempa.baru}. Ikuti arahan BMKG.</p>`}${V.gagal.length > 0 && html`<p class="br_">${gagalTeks(V.gagal)}</p>`}</div>`}
          <section class=${'kb' + (X ? ' fx' : '')} aria-live=${s.tv ? 'off' : 'polite'}>
            ${X ? html`<div class="fh"><${Rambu} st=${X.st} ik=${X.ik} w=${WR[X.st]} tinta="#0A2B29"/><div><p class=${'w' + X.st}>${JENIS[X.ik]} di ${X.a}, ${NAMA[X.st]}</p><h2>${X.j}</h2></div></div>
              <p>${X.p} ${X.s}</p><${Lokasi} key=${X.id} x=${X}/>
              <div class="fb"><button type="button" onClick=${() => this.pilih({ area: X.a })}>Semua temuan ${X.a}</button><a href=${keLengkap(X)}>Buka di mode lengkap</a></div>`
            : html`<h2>${judul}</h2>${sub && html`<p>${sub}</p>`}
            ${semua && html`<div class="ht">${['k', 'w', 'p', 'n'].filter(x => x !== 'n' || V.rekap.n.length).map(x => html`<span key=${x} class=${'w' + x}><${Simbol} st=${x}/>${V.rekap[x].length} ${NAMA[x]}</span>`)}</div>`}
            ${A ? html`<a class="dl" href=${lengkap(A.id)}>Buka detail ${A.id}</a>` : html`<p class="dt">Data utama ${V.data}</p>`}`}
          </section>
          <div class="pt"><div class="lp">
            <svg viewBox=${`0 0 ${M.w} ${M.h}`} aria-hidden="true">
              <g class="gr" style=${`transform:translate(${v[1]}px,${v[2]}px) scale(${v[0]})`}>
                <path d=${P.darat} fill="#174742" stroke="#2F6B63" stroke-width=${tb(1)}/>
                <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d=${P.pipa} stroke="#4A3300" stroke-width=${tb(sp[0])}/><path d=${P.pipa} stroke="#FFC61A" stroke-width=${tb(sp[1])}/><path d=${P.pipa} stroke="#FFF1BE" stroke-width=${tb(sp[2])}/></g>
              </g>
              ${!A && html`<g stroke="#EEF6F4" stroke-width="1.5">${label.map(({ a, l, dari }) => html`<line key=${a.id} x1=${dari[0]} y1=${dari[1]} x2=${l[2]} y2=${l[3]}/>`)}</g>`}
              ${X && P.titik[X.id] && html`<g fill=${WR[X.st]} stroke="#0A2B29" stroke-width=${2.5 / v[0]} style=${`transform:translate(${v[1]}px,${v[2]}px) scale(${v[0]})`}>${P.titik[X.id].slice(1).map((q, i) => html`<circle key=${i} cx=${q[0]} cy=${q[1]} r=${8 / v[0]}/>`)}</g>`}
            </svg>
            ${!semua && F.filter(x => P.titik[x.id]).sort((x, y) => (x.id === s.fokus) - (y.id === s.fokus) || x.R - y.R).map(x => { const q = P.titik[x.id][0]; return html`<button type="button" key=${x.id} class=${'tt' + (s.fokus === x.id ? ' on' : '')} style=${`left:${pr(q[0] * v[0] + v[1], M.w)};top:${pr(q[1] * v[0] + v[2], M.h)}`} aria-label=${`${JENIS[x.ik]} di ${x.a}, ${S.koord(x.lok[0])}`} onClick=${() => lihatTitik(x)}><${Rambu} st=${x.st} ik=${x.ik} w=${WR[x.st]} tinta="#0A2B29" tepi=${s.fokus === x.id ? '#fff' : ''}/>${s.fokus === x.id && html`<span class="kt_">${S.koord(x.lok[0])}</span>`}</button>`; })}
            ${!A && label.map(({ a, l, x }) => html`<button type="button" key=${a.id} class=${'lb w' + (x ? x.st : a.st)} style=${`left:${pr(l[2], M.w)};top:${pr(l[3], M.h)}`} aria-label=${x ? `${a.id}, ${x.j}` : `${a.id}, ${NAMA[a.st]}`} onClick=${() => (x ? lihatTitik(x) : this.pilih({ area: a.id }))}><${Simbol} st=${x ? x.st : a.st}/><span>${a.id}${x && x.lok[0] && html`<small>${x.lok[0].lat.toFixed(3)}, ${x.lok[0].lon.toFixed(3)}</small>`}</span></button>`)}
          </div></div>
          <section class="tg">
            <h3>${semua ? (V.rekap.k.length ? 'Wajib dicek' : 'Cek dalam 24 jam') : A ? `Temuan di ${A.id}` : 'Semua temuan'}</h3>
            <div class="is">${F.length ? html`<ul>${F.map(x => html`<li key=${x.id}><button type="button" class=${s.fokus === x.id ? 'on' : ''} onClick=${() => lihatTitik(x)}><span class="ks_"><${Rambu} st=${x.st} ik=${x.ik} w=${WR[x.st]} tinta="#0A2B29"/><span class=${'kd w' + x.st}>${x.a}</span></span><span class="jd">${x.j}</span><span class="ak">${x.s}</span>${x.lok[0] && html`<span class="kr_">${S.koord(x.lok[0])}${x.lok.length > 1 ? ` dan ${x.lok.length - 1} lokasi lain` : ''}</span>`}</button></li>`)}</ul>` : html`<p class="ks">${semua ? 'Tidak ada yang wajib dicek. Lanjutkan patroli rutin.' : 'Tidak ada temuan.'}</p>`}</div>
            ${semua && V.bmkg && html`<div class="bm"><b>Peringatan BMKG masih berlaku</b><p>${V.bmkg}. Tunda kerja luar ruang dan ketinggian.</p></div>`}
          </section>
        </div>
        <nav class="gp" aria-label="Area dari barat ke timur"><div class="ln" aria-hidden="true"><div class="al"></div></div>
          <div class="st" style=${`grid-template-columns:repeat(${V.area.length},minmax(0,1fr))`}>${V.area.map(a => { const on = A && A.id === a.id, w = WR[a.st]; return html`<button type="button" key=${a.id} class="in" aria-pressed=${!!on} aria-label=${`${a.id}, ${NAMA[a.st]}, skor ${a.R} dari 25`} onClick=${() => this.pilih({ area: on ? '' : a.id })}>
            <svg class="bb" viewBox="0 0 78 78" aria-hidden="true"><circle cx="39" cy="39" r="36" fill=${on ? w : '#0F3633'} style=${on ? `fill:${w}` : ''} stroke=${w} stroke-width="4"/><line x1="4" y1="39" x2="74" y2="39" stroke=${on ? '#0A2B29' : w} stroke-width="2"/><text x="39" y="32" text-anchor="middle" font-weight="800" font-size="22" fill=${on ? '#0A2B29' : '#fff'}>${a.id}</text><text x="39" y="62" text-anchor="middle" font-weight="700" font-size="22" fill=${on ? '#0A2B29' : '#fff'}>${a.R}</text></svg>
            <span class="tk" aria-hidden="true"></span><svg class="vl" viewBox="0 0 62 40" aria-hidden="true"><path d="M5 5 57 35V5L5 35Z" fill=${w} stroke="#0A2B29" stroke-width="3.5" stroke-linejoin="round"/></svg>
            <span class=${'kt w' + a.st}>${NAMA[a.st]}${a.st === 'k' || a.st === 'w' ? ` hari ke-${a.hari}` : ''}</span></button>`; })}</div>
        </nav>
      </div>`;
    }
  }

  /* ================================================================ Gen Z */
  const WG = { k: '#FF5C5C', w: '#FF9440', p: '#6DB8FF', n: '#5FD49B' }, TG = '#12343B';

  // jalur pipa berkelok untuk n area: gelombang mendatar (layar lebar) dan zigzag menurun (ponsel)
  function jalur(n) {
    const lk = 1224 / Math.max(n - 1, 1), X = Array.from({ length: n }, (_, i) => 108 + i * lk), Y = [96, 232], r = Math.min(46, lk * .26), Ym = X.map((_, i) => 78 + i * 138), Xm = [92, 298], t = n * 138 - 8;
    let d = `M-60 ${Y[0]}`, m = `M${Xm[0]} -40`; const fd = [], fm = [];
    for (let i = 0; i < n - 1; i++) {
      const a = Y[i % 2], b = Y[(i + 1) % 2], c = (X[i] + X[i + 1]) / 2, s = b > a ? 1 : -1; d += `H${c - r}Q${c} ${a} ${c} ${a + s * r}V${b - s * r}Q${c} ${b} ${c + r} ${b}`; fd.push([c - 31, 157, 62, 14, 4]);
      const p = Xm[i % 2], q = Xm[(i + 1) % 2], y = Ym[i] + 69, z = q > p ? 1 : -1; m += `V${y - 38}Q${p} ${y} ${p + z * 38} ${y}H${q - z * 38}Q${q} ${y} ${q} ${y + 38}`; fm.push([188, y - 29, 13, 58, 4]);
    }
    return { d: d + 'H1500', m: m + `V${t + 60}`, fd, fm, t, X, Y, Xm, Ym };
  }
  const Pipa = ({ d, f, tebal, geser, garis }) => html`<g fill="none" stroke-linejoin="round"><path d=${d} stroke=${TG} stroke-width=${tebal}/><path d=${d} stroke="#FFD21F" stroke-width=${tebal * .76}/><path d=${d} stroke="#E8A800" stroke-width="7" transform=${`translate(${geser[0]})`} opacity=".75"/><path d=${d} stroke="#FFF4BF" stroke-width="7" transform=${`translate(${geser[1]})`} stroke-linecap="round" stroke-dasharray=${garis}/></g><g fill="#FFD21F" stroke=${TG} stroke-width="5.5">${f.map((q, i) => html`<rect key=${i} x=${q[0]} y=${q[1]} width=${q[2]} height=${q[3]} rx=${q[4]}/>`)}</g>`;

  class GenZ extends Component {
    constructor(p) {
      super(p); let ok = {}; try { const m = JSON.parse(baca('pg-misi') || '{}'); if (m.tgl === p.V.today) ok = m.ok || {}; } catch (e) { /* abaikan */ }
      const berat = p.V.area.slice().sort((a, b) => b.R - a.R)[0];
      this.state = { area: berat ? berat.id : '', kl: '', dekat: true, fokus: '', ok };
    }
    centang(id) { this.setState(s => { const ok = { ...s.ok, [id]: !s.ok[id] }; simpan('pg-misi', JSON.stringify({ tgl: this.props.V.today, ok })); return { ok }; }); }
    componentDidUpdate(p) { if (p.V.today !== this.props.V.today) this.setState({ ok: {} }); } // ganti hari: misi mulai dari nol
    lihat(x, turun) { this.setState({ area: x.a, kl: '', fokus: x.id, dekat: true }); if (turun && innerWidth <= 1240) gulir('.ptk'); }
    render({ V, P, gelap, tema }, s) {
      const M = PETA_GZ, A = V.area.find(x => x.id === s.area) || V.area[0], v = P.lihat[A.id] || [1, 0, 0], FA = V.f.filter(x => x.a === A.id);
      const misi = V.f.filter(x => x.st === 'w' || x.st === 'k'), beres = misi.filter(x => s.ok[x.id]).length, kena = id => V.f.find(x => x.a === id && (!s.kl || x.kl === s.kl));
      const { k, w } = V.rekap, T = TAB.find(t => t[0] === s.kl);
      let judul = k.length ? `Ada ${k.length} area Kritis. Cek dalam 6 jam, ya.` : w.length ? `Nggak ada yang Kritis. Tapi ${w.length} area minta dicek dalam 24 jam.` : 'Hari ini nggak ada yang wajib dicek.';
      let sub = 'Ketuk rambunya buat lihat lokasi dan tindakannya. ' + (k.length ? 'Merah dicek dalam 6 jam, oranye dalam 24 jam' : 'Oranye wajib dicek dalam 24 jam') + ', biru cukup pas patroli rutin.';
      if (misi.length && beres === misi.length && !s.kl) { judul = 'Semua misi kamu beres. Mantap.'; sub = 'Status area tetap ikut data, jadi rambunya baru berubah setelah kondisinya turun.'; }
      if (s.kl === 'gempa' && !V.f.some(x => x.kl === 'gempa')) { judul = V.gempa.baru ? 'Ada gempa baru dari BMKG.' : 'Gempa? Jauh semua dari pipa.'; sub = (V.gempa.terakhir ? `Yang terakhir ${V.gempa.terakhir}. ` : '') + (V.gempa.tsunami ? 'Berpotensi tsunami, ikuti arahan BMKG.' : 'Tidak ada potensi tsunami.'); }
      else if (s.kl) { const n = V.area.filter(a => kena(a.id)).length; judul = n ? `${T[1]}: ${n} area kena` : `${T[1]}: nggak ada yang kena`; sub = 'Rambu di jalur dan peta sekarang menunjukkan bahaya ini saja.'; }
      const J = jalur(V.area.length), simpul = V.area.map((a, i) => { const x = kena(a.id); return { a, i, st: s.kl ? (x ? x.st : 'n') : a.st, ik: x ? x.ik : 'cek', x, pd: x ? x.pd : 'Normal', on: !s.kl && a.id === A.id, klik: () => { this.setState({ area: a.id, kl: '', dekat: true, fokus: s.kl && x ? x.id : '' }); if (innerWidth <= 1240) gulir('.bic'); } }; });
      const lain = FA[1] && (FA[1].st === 'w' || FA[1].st === 'k') ? ` Terus ada ${FA[1].pd[0].toLowerCase() + FA[1].pd.slice(1)}, dicek juga ${BATAS[FA[1].st]}.` : '';
      const Simpul = (q, x, y) => html`<button type="button" class=${'nd' + (q.on ? ' on' : '')} style=${`left:${x};top:${y}`} aria-label=${`${q.a.id}, ${NAMA[q.st]}, ${q.pd}`} aria-pressed=${q.on} onClick=${q.klik}><${Rambu} st=${q.st} ik=${q.ik} w=${WG[q.st]} tinta=${TG} tepi=${q.on ? '#fff' : ''}/></button>`;
      const Ket = q => html`<b>${q.a.id}</b><i>${q.pd}</i>${(q.st === 'w' || q.st === 'k') && q.x && q.x.lok[0] && html`<em>${q.x.lok[0].lat.toFixed(3)}, ${q.x.lok[0].lon.toFixed(3)}</em>`}`;
      const D = s.kl ? V.f.filter(x => x.kl === s.kl) : FA, X = D.find(x => x.id === s.fokus) || D[0] || null, jauh = !!s.kl || !s.dekat, z = jauh ? [.81, M.w * .095, M.h * .095] : v;
      const ttk = (s.kl ? D : s.dekat ? FA : misi).filter(x => P.titik[x.id]).sort((x, y) => (X && x.id === X.id) - (X && y.id === X.id) || x.R - y.R);
      return html`<div class=${'gz' + (gelap ? ' mlm' : '')}>
        <header class="at">
          <div class="mk"><span><${Logo} b="#FFD21F"/></span><div><h1>Waspada</h1><p>Dashboard by Fungsi HSSE Pertamina Gas</p></div></div>
          <nav class="pil" aria-label="Jenis bahaya">${TAB.map(t => html`<button type="button" key=${t[0]} class=${s.kl === t[0] ? 'on' : ''} aria-pressed=${s.kl === t[0]} onClick=${() => { this.setState({ kl: t[0], fokus: '' }); if (t[0] && innerWidth <= 1240) gulir('.bic'); }}>${t[2]}</button>`)}</nav>
          <div class="nv"><a class="tb" href=${lengkap()}>Mode lengkap</a><a class="tb" href="#ruang-kendali">Ruang kendali</a></div>
          <button type="button" class="bl" aria-label=${gelap ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'} onClick=${tema}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.8 8.8 0 1 0 11.1 11.1z"/></svg></button>
        </header>
        <section class="hero"><div><div aria-live="polite"><h2>${judul}</h2><p>${sub}</p></div>${V.gempa.baru && html`<p class="br_">Gempa baru ${V.gempa.baru}. Ikuti arahan BMKG.</p>`}${V.gagal.length > 0 && html`<p class="br_">${gagalTeks(V.gagal)}</p>`}<p class="dt">Data utama ${V.data}</p></div></section>
        <section class="jl jd2" aria-label="Jalur area dari barat ke timur"><svg viewBox="0 0 1440 352" preserveAspectRatio="none" aria-hidden="true"><${Pipa} d=${J.d} f=${J.fd} tebal=${50} geser=${['0 13', '-3 -9']} garis="120 26 14 60"/></svg>
          ${simpul.map(q => html`<div key=${q.a.id}>${Simpul(q, pr(J.X[q.i], 1440), pr(J.Y[q.i % 2], 352))}<div class="nl" style=${`left:${pr(J.X[q.i], 1440)};top:${pr(J.Y[q.i % 2] + 61, 352)}`}>${Ket(q)}</div></div>`)}</section>
        <section class="jl jm" style=${`aspect-ratio:390/${J.t}`} aria-label="Jalur area dari barat ke timur"><svg viewBox=${`0 0 390 ${J.t}`} preserveAspectRatio="none" aria-hidden="true"><${Pipa} d=${J.m} f=${J.fm} tebal=${44} geser=${['9 9', '-7 -7']} garis="70 20 12 40"/></svg>
          ${simpul.map(q => { const kiri = q.i % 2 === 0, x = J.Xm[q.i % 2], y = pr(J.Ym[q.i], J.t); return html`<div key=${q.a.id}>${Simpul(q, pr(x, 390), y)}<div class=${kiri ? 'nl r' : 'nl l'} style=${`left:${pr(x + (kiri ? 56 : -56), 390)};top:${y}`}>${Ket(q)}</div></div>`; })}</section>
        <main class="ks">
          <section class="kt bic" aria-live="polite">
            ${s.kl ? html`<div class="kp"><${Rambu} st=${D.length ? D[0].st : 'n'} ik=${D.length ? D[0].ik : 'cek'} w=${WG[D.length ? D[0].st : 'n']} tinta=${TG}/><div><h3>${T[1]}</h3><div class="fk"><span>${D.length ? `${D.length} temuan di ${new Set(D.map(x => x.a)).size} area` : 'Tidak ada temuan'}</span></div></div></div>`
            : html`<div class="kp"><${Rambu} st=${A.st} ik=${FA[0] ? FA[0].ik : 'cek'} w=${WG[A.st]} tinta=${TG}/><div><h3>${A.id}</h3><div class="fk"><i class=${'cip s' + A.st}>${NAMA[A.st]}</i><span>Skor ${A.R} dari 25</span><span>${A.hari > 1 ? `${A.hari} hari beruntun` : 'Baru hari ini'}</span>${A.fas > 0 && html`<span>${A.fas} fasilitas</span>`}</div></div></div>
              <p class="crt">${FA.length ? FA[0].c + lain : 'Belum ada temuan hari ini. Tetap patroli rutin, ya.'}</p>`}
            ${D.length > 0 && html`<h4>Lokasi bahaya</h4><ul class="dft">${D.map(x => html`<li key=${x.id}><button type="button" class=${X && X.id === x.id ? 'on' : ''} aria-pressed=${!!(X && X.id === x.id)} onClick=${() => { if (s.kl) { this.setState({ fokus: x.id }); if (innerWidth <= 1240) gulir('.ptk'); } else this.lihat(x, true); }}><${Rambu} st=${x.st} ik=${x.ik} w=${WG[x.st]} tinta=${TG}/><span><b>${s.kl ? x.a + ': ' : ''}${x.j}</b><em>${x.lok[0] ? S.koord(x.lok[0]) + (x.lok.length > 1 ? ` dan ${x.lok.length - 1} lokasi lain` : '') : 'Berlaku untuk seluruh area'}</em></span></button></li>`)}</ul>`}
            ${!s.kl && html`<div class="cw">${A.wx.map((mm, i) => html`<div key=${i}><svg viewBox="0 0 44 44" aria-hidden="true"><path d="M12 27a8 8 0 0 1 .8-16A10.5 10.5 0 0 1 33 13.4 7 7 0 0 1 32 27z" fill="#fff" stroke=${TG} stroke-width="2.5"/><g stroke=${TG} stroke-width="3.4" stroke-linecap="round">${mm > 0 && html`<path d="M15 32l-2 6"/>`}${mm >= 10 && html`<path d="M23 32l-2 6"/>`}${mm >= 30 && html`<path d="M31 32l-2 6"/>`}</g></svg><b>${mm == null ? '–' : `${mm} mm`}</b>${['hari ini', 'besok', 'lusa'][i]}</div>`)}</div>`}
            ${!s.kl && html`<a class="dl" href=${lengkap(A.id)}>Buka detail ${A.id} di mode lengkap</a>`}
          </section>
          <section class="kt ptk" aria-label="Peta lokasi bahaya"><div class="pwd"><div class="lp">
            <svg viewBox=${`0 0 ${M.w} ${M.h}`} aria-hidden="true"><g class="gk" style=${`transform:translate(${z[1]}px,${z[2]}px) scale(${z[0]})`}><path d=${P.darat} fill="#FFF9E3" stroke=${TG} stroke-width=${2 / z[0]}/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d=${P.pipa} stroke=${TG} stroke-width=${(jauh ? 13 : 22) / z[0]}/><path d=${P.pipa} stroke="#FFCB1F" stroke-width=${(jauh ? 6 : 12) / z[0]}/></g>
              ${X && P.titik[X.id] && html`<g fill=${WG[X.st]} stroke=${TG} stroke-width=${4 / z[0]}>${P.titik[X.id].slice(1).map((q, i) => html`<circle key=${i} cx=${q[0]} cy=${q[1]} r=${12 / z[0]}/>`)}</g>`}</g></svg>
            ${ttk.map(x => { const q = P.titik[x.id][0], on = X && X.id === x.id; return html`<button type="button" key=${x.id} class=${'tt' + (on ? ' on' : '')} aria-label=${`${JENIS[x.ik]} di ${x.a}, ${S.koord(x.lok[0])}`} onClick=${() => (s.kl ? this.setState({ fokus: x.id }) : this.lihat(x))} style=${`left:${pr(q[0] * z[0] + z[1], M.w)};top:${pr(q[1] * z[0] + z[2], M.h)}`}><${Rambu} st=${x.st} ik=${x.ik} w=${WG[x.st]} tinta=${TG} tepi=${on ? '#fff' : ''}/></button>`; })}
            </div>${!s.kl && html`<button type="button" class="pk" onClick=${() => this.setState({ dekat: !s.dekat })}>${s.dekat ? 'Lihat se-Indonesia' : `Zoom ke ${A.id}`}</button>`}</div>
            <div class="fx">${X ? html`<div class="fh"><${Rambu} st=${X.st} ik=${X.ik} w=${WG[X.st]} tinta=${TG}/><div><b>${JENIS[X.ik]} di ${X.a}</b><span>${X.j}</span></div></div><${Lokasi} key=${X.id} x=${X}/><p>${X.s}</p><a href=${keLengkap(X)}>Buka titik ini di mode lengkap</a>` : html`<p>${D.length ? '' : 'Tidak ada titik bahaya untuk ditampilkan.'}</p>`}</div></section>
          ${V.bmkg && html`<div class="bmk"><svg viewBox="0 0 58 58" aria-hidden="true"><path d="M16 34a11 11 0 0 1 1-22 14 14 0 0 1 27 3 9.5 9.5 0 0 1-1 19z" fill="#12343B"/><path d="M31 26 21 41h8l-3 13 13-18h-8l4-10z" fill="#fff" stroke="#12343B" stroke-width="2.5" stroke-linejoin="round"/></svg><div><b>Peringatan BMKG masih berlaku</b><p>${V.bmkg}. Kerja luar ruang dan di ketinggian ditunda dulu, ya.</p></div></div>`}
          <section class="kt ms"><div class="mh"><h3>${k.length ? 'Misi hari ini' : 'Misi 24 jam'}</h3>${misi.length > 0 && html`<span>${beres} dari ${misi.length} beres</span>`}</div>
            ${misi.length ? html`<div class="bar" aria-hidden="true"><div style=${`width:${Math.max(4, beres / misi.length * 100)}%`}></div></div>
            <ul>${misi.map(x => html`<li key=${x.id} class=${s.ok[x.id] ? 'ok' : ''}><button type="button" class="lh" aria-label=${`Lihat lokasi ${x.j} di ${x.a}`} onClick=${() => { this.lihat(x); gulir('.ptk'); }}><${Rambu} st=${x.st} ik=${x.ik} w=${WG[x.st]} tinta=${TG}/><span><b>${x.a}: ${x.j}</b><span class="sb">${x.s}</span>${x.lok[0] && html`<em>${S.koord(x.lok[0])}${x.lok.length > 1 ? ` dan ${x.lok.length - 1} lokasi lain` : ''}</em>`}</span></button><button type="button" class="ck" aria-pressed=${!!s.ok[x.id]} onClick=${() => this.centang(x.id)}>${s.ok[x.id] ? 'Beres' : 'Udah dicek'}</button></li>`)}</ul>
            <p class="ct">Centang ini catatan pribadimu di perangkat ini. Mulai dari nol tiap hari dan tidak mengubah status area.</p>` : html`<p class="ct">Nggak ada misi wajib hari ini. Lanjut patroli rutin.</p>`}
          </section>
          <section class="kt rkp"><h3>Rekap 30 hari</h3><p>Satu kotak satu hari, hari ini paling kanan.</p>
            <div class="rr">${V.area.map(a => html`<b key=${'b' + a.id}>${a.id}</b><div key=${a.id} role="img" aria-label=${`${a.id}: ${a.hist.filter(x => x === 'k').length} hari Kritis, ${a.hist.filter(x => x === 'w').length} hari Waspada dalam 30 hari`}>${a.hist.map((c, i) => html`<i key=${i} class=${'s' + c}></i>`)}</div>`)}</div>
            <div class="kr">${['k', 'w', 'p', 'n'].map(x => html`<span key=${x}><i class=${'s' + x}></i>${NAMA[x]}</span>`)}${V.area.some(a => a.hist.includes('x')) && html`<span><i class="sx"></i>Tidak terekam</span>`}</div></section>
        </main>
      </div>`;
    }
  }

  /* ================================================================ aplikasi */
  const daftarTampilan = { 'ruang-kendali': RuangKendali, 'gen-z': GenZ };
  class App extends Component {
    constructor() { super(); this.state = { tampilan: this.rute(), V: null, galat: '', gelap: baca('pg-sederhana-gelap') === '1' }; this.raw = {}; }
    rute() { const h = location.hash.slice(1).toLowerCase(), t = daftarTampilan[h] ? h : baca('pg-sederhana'); return daftarTampilan[t] ? t : 'ruang-kendali'; }
    componentDidMount() {
      addEventListener('hashchange', () => { const t = this.rute(); if (t !== this.state.tampilan) { this.setState({ tampilan: t }); scrollTo(0, 0); } });
      document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - this.terakhir > 15 * 60e3) this.muat(); });
      this.muat(); setInterval(() => this.muat(), 15 * 60e3); setInterval(() => this.hitung(), 60e3); setInterval(() => this.gempa(), 10 * 60e3);
    }
    async muat() {
      this.terakhir = Date.now(); const gagal = [], raw = {};
      await Promise.all(Object.entries(S.BERKAS).map(async ([k, [u, , nama]]) => {
        try { const r = await fetch(u + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); raw[k] = await r.json(); }
        catch (e) { gagal.push(nama); raw[k] = this.raw[k] || null; } // muat ulang yang gagal tidak menghapus data yang sudah tampil
      }));
      raw.gempaLive = this.raw.gempaLive || null; this.raw = raw; this.gagal = gagal; this.hitung(); this.gempa();
    }
    async gempa() {
      if (!this.raw.aset) return; const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
      try { const r = await fetch('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json', { signal: c.signal, cache: 'no-store' }); if (r.ok) { this.raw.gempaLive = S.gempaDariBMKG(await r.json(), this.raw.aset); this.hitung(); } }
      catch (e) { /* data gempa terjadwal tetap dipakai */ } finally { clearTimeout(t); }
    }
    hitung() {
      if (!this.gagal) return;
      try { const V = S.siapkan(this.raw, K, new Date()); V.gagal = this.gagal; this.P = { 'ruang-kendali': S.peta(this.raw, V, PETA_RK), 'gen-z': S.peta(this.raw, V, PETA_GZ) }; this.setState({ V, galat: '' }); }
      catch (e) { console.error(e); this.setState({ galat: this.state.V ? '' : this.gagal.length ? 'Belum termuat: ' + daftar(this.gagal) + '.' : 'Data tidak bisa dihitung.' }); }
    }
    render(_, s) {
      const genz = s.tampilan === 'gen-z'; document.body.className = genz ? 'genz' + (s.gelap ? ' gelap' : '') : ''; simpan('pg-sederhana', s.tampilan);
      const warna = document.querySelector('meta[name=theme-color]'); if (warna) warna.content = genz ? (s.gelap ? '#0B262C' : '#C4F0E2') : '#0F3633';
      if (!s.V) return html`<div class="muat" role="status"><div class="pp" aria-hidden="true"></div>${s.galat ? html`<b>Data belum bisa dimuat</b><p>${s.galat} Status area belum diketahui.</p><button type="button" onClick=${() => { this.setState({ galat: '' }); this.muat(); }}>Coba lagi</button><a href="index.html">Mode lengkap</a>` : html`<b>Memuat data…</b>`}</div>`;
      const T = daftarTampilan[s.tampilan];
      return html`<${T} key=${s.tampilan} V=${s.V} P=${this.P[s.tampilan]} gelap=${s.gelap} tema=${() => { simpan('pg-sederhana-gelap', s.gelap ? '0' : '1'); this.setState({ gelap: !s.gelap }); }}/>`;
    }
  }
  render(html`<${App}/>`, document.getElementById('app'));
})();
