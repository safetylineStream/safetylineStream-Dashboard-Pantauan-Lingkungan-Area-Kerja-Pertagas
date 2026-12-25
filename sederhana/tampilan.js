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
      const M = PETA_RK, A = V.area.find(x => x.id === s.area), v = (A && P.lihat[A.id]) || [1, 0, 0], semua = !A && !s.kl, J = S.judul(V), T = TAB.find(t => t[0] === s.kl);
      let F = V.f.filter(x => (!A || x.a === A.id) && (!s.kl || x.kl === s.kl)); if (semua) F = F.filter(x => x.st === 'w' || x.st === 'k');
      let judul = J.utama, sub = J.sub;
      if (A) { judul = A.n ? `${A.id} ${NAMA[A.st]}, skor ${A.R}` : `${A.id} Normal`; sub = `${A.nm}. ` + (A.st === 'n' ? 'Tidak ada temuan.' : A.st === 'p' ? 'Cukup dicek saat patroli rutin.' : `Hari ke-${A.hari} ${NAMA[A.st]}. Wajib dicek ${BATAS[A.st]}.`) + (A.eskalasi ? ' Status dinaikkan karena beberapa bahaya berdekatan.' : ''); }
      else if (s.kl === 'gempa' && !F.length) { judul = V.gempa.baru ? 'Ada gempa baru dari BMKG' : 'Tidak ada gempa yang membahayakan pipa'; sub = V.gempa.terakhir ? `Gempa terakhir ${V.gempa.terakhir}.` : ''; }
      else if (s.kl) { const q = S.judul(V, s.kl); judul = q.kena ? T[1] : `${T[1]}: tidak ada temuan`; sub = [['Kritis', q.K], ['Waspada', q.W], ['Pantau', q.P]].filter(x => x[1].length).map(x => `${x[0]} di ${daftar(x[1])}.`).join(' '); }
      const tb = z => z / v[0], sp = A ? [13, 9, 2.4] : [8, 5, 1.4];
      return html`<div class="rk">
        <header class="at">
          <div class="mk"><${Logo} b="#FFC61A"/><div><h1>Pertagas Waspada</h1><p>Dashboard by Fungsi HSSE Pertamina Gas</p></div></div>
          <nav class="sg" aria-label="Jenis bahaya">${TAB.map(t => html`<button type="button" key=${t[0]} class=${s.kl === t[0] && !A ? 'on' : ''} aria-pressed=${s.kl === t[0] && !A} onClick=${() => this.pilih({ kl: t[0] })}>${t[1]}</button>`)}</nav>
          <div class="nv"><a class="tb" href=${lengkap(A && A.id)}>Mode lengkap</a><a class="tb" href="#gen-z">Gen Z</a>
            <button type="button" class="tv" aria-pressed=${s.tv} onClick=${() => (s.tv ? this.henti(true) : this.mulai())}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d=${s.tv ? 'M3 2h4v12H3zM9 2h4v12H9z' : 'M3 1l11 7-11 7z'} fill="currentColor"/></svg>${s.tv ? 'Hentikan' : 'Mode TV'}</button></div>
        </header>
        <div class="pg">
          ${(V.gempa.baru || V.gagal.length > 0) && html`<div class="nt">${V.gempa.baru && html`<p class="br_">Gempa baru ${V.gempa.baru}. Ikuti arahan BMKG.</p>`}${V.gagal.length > 0 && html`<p class="br_">${gagalTeks(V.gagal)}</p>`}</div>`}
          <section class="kb" aria-live=${s.tv ? 'off' : 'polite'}>
            <h2>${judul}</h2>${sub && html`<p>${sub}</p>`}
            ${semua && html`<div class="ht">${['k', 'w', 'p', 'n'].filter(x => x !== 'n' || V.rekap.n.length).map(x => html`<span key=${x} class=${'w' + x}><${Simbol} st=${x}/>${V.rekap[x].length} ${NAMA[x]}</span>`)}</div>`}
            ${A ? html`<a class="dl" href=${lengkap(A.id)}>Buka detail ${A.id}</a>` : html`<p class="dt">Data utama ${V.data}</p>`}
          </section>
          <div class="pt"><div class="lp">
            <svg viewBox=${`0 0 ${M.w} ${M.h}`} aria-hidden="true">
              <g class="gr" style=${`transform:translate(${v[1]}px,${v[2]}px) scale(${v[0]})`}>
                <path d=${P.darat} fill="#174742" stroke="#2F6B63" stroke-width=${tb(1)}/>
                <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d=${P.pipa} stroke="#4A3300" stroke-width=${tb(sp[0])}/><path d=${P.pipa} stroke="#FFC61A" stroke-width=${tb(sp[1])}/><path d=${P.pipa} stroke="#FFF1BE" stroke-width=${tb(sp[2])}/></g>
              </g>
              ${!A && html`<g stroke="#EEF6F4" stroke-width="1.5">${V.area.filter(a => P.label[a.id]).map(a => { const l = P.label[a.id]; return html`<line key=${a.id} x1=${l[0]} y1=${l[1]} x2=${l[2]} y2=${l[3]}/>`; })}</g>`}
            </svg>
            ${!A && V.area.filter(a => P.label[a.id]).map(a => html`<button type="button" key=${a.id} class=${'lb w' + a.st} style=${`left:${pr(P.label[a.id][2], M.w)};top:${pr(P.label[a.id][3], M.h)}`} aria-label=${`${a.id}, ${NAMA[a.st]}`} onClick=${() => this.pilih({ area: a.id })}><${Simbol} st=${a.st}/><span>${a.id}</span></button>`)}
            ${!semua && F.filter(x => P.titik[x.id]).map(x => { const q = P.titik[x.id]; return html`<button type="button" key=${x.id} class=${'tt w' + x.st + (s.fokus === x.id ? ' on' : '')} style=${`left:${pr(q[0] * v[0] + v[1], M.w)};top:${pr(q[1] * v[0] + v[2], M.h)}`} aria-label=${`${x.a}: ${x.j}`} onClick=${() => this.pilih({ area: x.a, fokus: x.id })}><i></i></button>`; })}
          </div></div>
          <section class="tg">
            <h3>${semua ? (V.rekap.k.length ? 'Wajib dicek' : 'Cek dalam 24 jam') : A ? `Temuan di ${A.id}` : 'Semua temuan'}</h3>
            <div class="is">${F.length ? html`<ul>${F.map(x => html`<li key=${x.id}><button type="button" class=${s.fokus === x.id ? 'on' : ''} onClick=${() => this.pilih({ area: x.a, fokus: x.id })}><span class=${'kd w' + x.st}>${x.a}</span><span class="jd">${x.j}</span><span class="ak">${x.s}</span></button></li>`)}</ul>` : html`<p class="ks">${semua ? 'Tidak ada yang wajib dicek. Lanjutkan patroli rutin.' : 'Tidak ada temuan.'}</p>`}</div>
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
  const HELM = { k: '#FF6480', w: '#FF8A3D', p: '#7DB5FF', n: '#6FE0A6' };
  const MUKA = { // mulut, arah lirikan, besar pupil, keringat
    k: ['M37 81q5 -8 9 0t9 0t9 0', 0, 0, 3.4, 1], w: ['M45 81a5.5 6 0 1 0 11 0a5.5 6 0 1 0 -11 0', 0, -1, 4, 1],
    p: ['M41 81q9 4 18 -1', 3.5, 0, 4.5, 0], n: ['M38 78q12 12 24 0', 0, 1, 5, 0] };
  const Maskot = ({ st }) => { const [mulut, dx, dy, r, o] = MUKA[st], g = '#22123F', h = HELM[st]; return html`<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="12" y="84" width="76" height="13" rx="5" fill="#E8A800" stroke=${g} stroke-width="4"/><path d="M16 88V54a34 34 0 0 1 68 0v34z" fill="#FFD21F" stroke=${g} stroke-width="4.5"/><path d="M23 82V58" stroke="#FFF4BF" stroke-width="5" stroke-linecap="round"/><path d="M12 45a38 36 0 0 1 76 0z" fill=${h} stroke=${g} stroke-width="4.5" stroke-linejoin="round"/><path d="M44 10h12v24a6 6 0 0 1-12 0z" fill="#fff" stroke=${g} stroke-width="4"/><rect x="5" y="40" width="90" height="10" rx="5" fill=${h} stroke=${g} stroke-width="4.5"/><circle cx="38" cy="65" r="9.5" fill="#fff" stroke=${g} stroke-width="3"/><circle cx="62" cy="65" r="9.5" fill="#fff" stroke=${g} stroke-width="3"/><circle cx=${38 + dx} cy=${65 + dy} r=${r} fill=${g}/><circle cx=${62 + dx} cy=${65 + dy} r=${r} fill=${g}/><path d=${mulut} fill="none" stroke=${g} stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${o ? html`<path d="M81 57c5 7 7 10 7 13a6.5 6.5 0 0 1-13 0c0-3 2-6 6-13z" fill="#6CC8FF" stroke=${g} stroke-width="3"/>` : null}</svg>`; };

  // jalur pipa berkelok untuk n area: gelombang mendatar (layar lebar) dan zigzag menurun (ponsel)
  function jalur(n) {
    const lk = 1224 / Math.max(n - 1, 1), X = Array.from({ length: n }, (_, i) => 108 + i * lk), Y = [96, 232], r = Math.min(46, lk * .26), Ym = X.map((_, i) => 78 + i * 122), Xm = [92, 298], t = n * 122 + 4;
    let d = `M-60 ${Y[0]}`, m = `M${Xm[0]} -40`; const fd = [], fm = [];
    for (let i = 0; i < n - 1; i++) {
      const a = Y[i % 2], b = Y[(i + 1) % 2], c = (X[i] + X[i + 1]) / 2, s = b > a ? 1 : -1; d += `H${c - r}Q${c} ${a} ${c} ${a + s * r}V${b - s * r}Q${c} ${b} ${c + r} ${b}`; fd.push([c - 31, 157, 62, 14, 4]);
      const p = Xm[i % 2], q = Xm[(i + 1) % 2], y = Ym[i] + 61, z = q > p ? 1 : -1; m += `V${y - 38}Q${p} ${y} ${p + z * 38} ${y}H${q - z * 38}Q${q} ${y} ${q} ${y + 38}`; fm.push([188, y - 29, 13, 58, 4]);
    }
    return { d: d + 'H1500', m: m + `V${t + 60}`, fd, fm, t, X, Y, Xm, Ym };
  }
  const Pipa = ({ d, f, tebal, geser, garis }) => html`<g fill="none" stroke-linejoin="round"><path d=${d} stroke="#22123F" stroke-width=${tebal}/><path d=${d} stroke="#FFD21F" stroke-width=${tebal * .76}/><path d=${d} stroke="#E8A800" stroke-width="7" transform=${`translate(${geser[0]})`} opacity=".75"/><path d=${d} stroke="#FFF4BF" stroke-width="7" transform=${`translate(${geser[1]})`} stroke-linecap="round" stroke-dasharray=${garis}/></g><g fill="#FFD21F" stroke="#22123F" stroke-width="5.5">${f.map((q, i) => html`<rect key=${i} x=${q[0]} y=${q[1]} width=${q[2]} height=${q[3]} rx=${q[4]}/>`)}</g>`;

  class GenZ extends Component {
    constructor(p) {
      super(p); let ok = {}; try { const m = JSON.parse(baca('pg-misi') || '{}'); if (m.tgl === p.V.today) ok = m.ok || {}; } catch (e) { /* abaikan */ }
      const berat = p.V.area.slice().sort((a, b) => b.R - a.R)[0];
      this.state = { area: berat ? berat.id : '', kl: '', dekat: true, ok };
    }
    centang(id) { this.setState(s => { const ok = { ...s.ok, [id]: !s.ok[id] }; simpan('pg-misi', JSON.stringify({ tgl: this.props.V.today, ok })); return { ok }; }); }
    componentDidUpdate(p) { if (p.V.today !== this.props.V.today) this.setState({ ok: {} }); } // ganti hari: misi mulai dari nol
    render({ V, P, gelap, tema }, s) {
      const M = PETA_GZ, A = V.area.find(x => x.id === s.area) || V.area[0], v = s.dekat && P.lihat[A.id] ? P.lihat[A.id] : [1, 0, 0], FA = V.f.filter(x => x.a === A.id);
      const misi = V.f.filter(x => x.st === 'w' || x.st === 'k'), beres = misi.filter(x => s.ok[x.id]).length, kena = id => V.f.find(x => x.a === id && (!s.kl || x.kl === s.kl));
      const { k, w } = V.rekap, T = TAB.find(t => t[0] === s.kl);
      let judul = k.length ? `Ada ${k.length} area Kritis. Cek dalam 6 jam, ya.` : w.length ? `Nggak ada yang Kritis. Tapi ${w.length} area minta dicek dalam 24 jam.` : 'Hari ini nggak ada yang wajib dicek.';
      let sub = 'Ketuk maskotnya buat tahu ceritanya. ' + (k.length ? 'Helm merah dicek dalam 6 jam, oranye dalam 24 jam' : 'Helm oranye artinya wajib dicek dalam 24 jam') + ', biru cukup pas patroli rutin.';
      if (misi.length && beres === misi.length && !s.kl) { judul = 'Semua misi kamu beres. Gercep banget!'; sub = 'Status area tetap ikut data, jadi helmnya baru berubah setelah kondisinya turun.'; }
      if (s.kl === 'gempa' && !V.f.some(x => x.kl === 'gempa')) { judul = V.gempa.baru ? 'Ada gempa baru dari BMKG.' : 'Gempa? Jauh semua dari pipa.'; sub = (V.gempa.terakhir ? `Yang terakhir ${V.gempa.terakhir}. ` : '') + (V.gempa.tsunami ? 'Berpotensi tsunami, ikuti arahan BMKG.' : 'Tidak ada potensi tsunami.'); }
      else if (s.kl) { const n = V.area.filter(a => kena(a.id)).length; judul = n ? `${T[1]}: ${n} area kena` : `${T[1]}: nggak ada yang kena`; sub = 'Maskot di jalur sekarang menunjukkan kondisi untuk bahaya ini saja.'; }
      const J = jalur(V.area.length), simpul = V.area.map((a, i) => { const x = kena(a.id); return { a, i, st: s.kl ? (x ? x.st : 'n') : a.st, pd: x ? x.pd : 'Normal', on: a.id === A.id, klik: () => { this.setState({ area: a.id, dekat: true }); if (innerWidth <= 1000) setTimeout(() => { const c = document.querySelector('.bic'); if (c) c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }, 60); } }; });
      const lain = FA[1] && (FA[1].st === 'w' || FA[1].st === 'k') ? ` Terus ada ${FA[1].pd[0].toLowerCase() + FA[1].pd.slice(1)}, dicek juga ${BATAS[FA[1].st]}.` : '';
      const Simpul = (q, x, y) => html`<button type="button" class=${'nd' + (q.on ? ' on' : '')} style=${`left:${x};top:${y}`} aria-label=${`${q.a.id}, ${NAMA[q.st]}, ${q.pd}`} aria-pressed=${q.on} onClick=${q.klik}><${Maskot} st=${q.st}/></button>`;
      const ttk = (s.dekat ? FA : misi).filter(x => P.titik[x.id]);
      return html`<div class=${'gz' + (gelap ? ' mlm' : '')}>
        <header class="at">
          <div class="mk"><span><${Logo} b="#FFD21F"/></span><div><h1>Waspada</h1><p>Dashboard by Fungsi HSSE Pertamina Gas</p></div></div>
          <nav class="pil" aria-label="Jenis bahaya">${TAB.map(t => html`<button type="button" key=${t[0]} class=${s.kl === t[0] ? 'on' : ''} aria-pressed=${s.kl === t[0]} onClick=${() => this.setState({ kl: t[0] })}>${t[2]}</button>`)}</nav>
          <div class="nv"><a class="tb" href=${lengkap()}>Mode lengkap</a><a class="tb" href="#ruang-kendali">Ruang kendali</a></div>
          <button type="button" class="bl" aria-label=${gelap ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'} onClick=${tema}><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.8 8.8 0 1 0 11.1 11.1z"/></svg></button>
        </header>
        <section class="hero"><div><div aria-live="polite"><h2>${judul}</h2><p>${sub}</p></div>${V.gempa.baru && html`<p class="br_">Gempa baru ${V.gempa.baru}. Ikuti arahan BMKG.</p>`}${V.gagal.length > 0 && html`<p class="br_">${gagalTeks(V.gagal)}</p>`}<p class="dt">Data utama ${V.data}</p></div></section>
        <section class="jl jd2" aria-label="Jalur area dari barat ke timur"><svg viewBox="0 0 1440 352" preserveAspectRatio="none" aria-hidden="true"><${Pipa} d=${J.d} f=${J.fd} tebal=${50} geser=${['0 13', '-3 -9']} garis="120 26 14 60"/></svg>
          ${simpul.map(q => html`<div key=${q.a.id}>${Simpul(q, pr(J.X[q.i], 1440), pr(J.Y[q.i % 2], 352))}<div class="nl" style=${`left:${pr(J.X[q.i], 1440)};top:${pr(J.Y[q.i % 2] + 57, 352)}`}><b>${q.a.id}</b><i>${q.pd}</i></div></div>`)}</section>
        <section class="jl jm" style=${`aspect-ratio:390/${J.t}`} aria-label="Jalur area dari barat ke timur"><svg viewBox=${`0 0 390 ${J.t}`} preserveAspectRatio="none" aria-hidden="true"><${Pipa} d=${J.m} f=${J.fm} tebal=${44} geser=${['9 9', '-7 -7']} garis="70 20 12 40"/></svg>
          ${simpul.map(q => { const kiri = q.i % 2 === 0, x = J.Xm[q.i % 2], y = pr(J.Ym[q.i], J.t); return html`<div key=${q.a.id}>${Simpul(q, pr(x, 390), y)}<div class=${kiri ? 'nl r' : 'nl l'} style=${`left:${pr(x + (kiri ? 56 : -56), 390)};top:${y}`}><b>${q.a.id}</b><i>${q.pd}</i></div></div>`; })}</section>
        <main class="ks">
          <section class="kt bic" aria-live="polite"><${Maskot} st=${A.st}/>
            <div class="is"><div><h3>${A.id}</h3><div class="fk" style="margin-top:8px"><i class=${'cip s' + A.st} style="font-style:normal">${NAMA[A.st]}</i><span>Skor ${A.R} dari 25</span></div></div>
              <div class="blm">${FA.length ? FA[0].c + lain : 'Belum ada temuan hari ini. Tetap patroli rutin, ya.'}</div>
              <div class="fk"><span>${A.hari > 1 ? `${A.hari} hari beruntun ${NAMA[A.st]}` : `Baru ${NAMA[A.st]} hari ini`}</span>${A.fas > 0 && html`<span>${A.fas} fasilitas</span>`}<span>${A.n} temuan</span></div></div>
            <div class="cw">${A.wx.map((mm, i) => html`<div key=${i}><svg viewBox="0 0 44 44" aria-hidden="true"><path d="M12 27a8 8 0 0 1 .8-16A10.5 10.5 0 0 1 33 13.4 7 7 0 0 1 32 27z" fill="#fff"/><g stroke="#7DD3FF" stroke-width="3.4" stroke-linecap="round">${mm > 0 && html`<path d="M15 32l-2 6"/>`}${mm >= 10 && html`<path d="M23 32l-2 6"/>`}${mm >= 30 && html`<path d="M31 32l-2 6"/>`}</g></svg><b>${mm == null ? '–' : `${mm} mm`}</b>${['hari ini', 'besok', 'lusa'][i]}</div>`)}</div>
            <a class="dl" href=${lengkap(A.id)}>Buka detail ${A.id} di mode lengkap</a>
          </section>
          <section class="kt ptk" aria-label="Peta jalur pipa"><div class="lp">
            <svg viewBox=${`0 0 ${M.w} ${M.h}`} aria-hidden="true"><g class="gk" style=${`transform:translate(${v[1]}px,${v[2]}px) scale(${v[0]})`}><path d=${P.darat} fill="#7D5BEB" stroke="#A78CFF" stroke-width=${2 / v[0]}/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d=${P.pipa} stroke="#22123F" stroke-width=${(s.dekat ? 24 : 15) / v[0]}/><path d=${P.pipa} stroke="#FFD21F" stroke-width=${(s.dekat ? 13 : 7) / v[0]}/></g></g></svg>
            ${ttk.map(x => html`<div key=${x.id} class=${'tt s' + x.st} title=${x.j} style=${`left:${pr(P.titik[x.id][0] * v[0] + v[1], M.w)};top:${pr(P.titik[x.id][1] * v[0] + v[2], M.h)}`}></div>`)}
            </div><button type="button" class="pk" onClick=${() => this.setState({ dekat: !s.dekat })}>${s.dekat ? 'Lihat se-Indonesia' : `Zoom ke ${A.id}`}</button></section>
          ${V.bmkg && html`<div class="bmk"><svg viewBox="0 0 58 58" aria-hidden="true"><path d="M16 34a11 11 0 0 1 1-22 14 14 0 0 1 27 3 9.5 9.5 0 0 1-1 19z" fill="#22123F"/><path d="M31 26 21 41h8l-3 13 13-18h-8l4-10z" fill="#fff" stroke="#22123F" stroke-width="2.5" stroke-linejoin="round"/></svg><div><b>Peringatan BMKG masih berlaku</b><p>${V.bmkg}. Kerja luar ruang dan di ketinggian ditunda dulu, ya.</p></div></div>`}
          <section class="kt ms"><div class="mh"><h3>${k.length ? 'Misi hari ini' : 'Misi 24 jam'}</h3>${misi.length > 0 && html`<span>${beres} dari ${misi.length} beres</span>`}</div>
            ${misi.length ? html`<div class="bar" aria-hidden="true"><div style=${`width:${Math.max(4, beres / misi.length * 100)}%`}></div></div>
            <ul>${misi.map(x => html`<li key=${x.id} class=${s.ok[x.id] ? 'ok' : ''}><span class=${'ka s' + x.st}>${x.a}</span><div><div class="jd">${x.j}</div><div class="sb">${x.s}</div></div><button type="button" aria-pressed=${!!s.ok[x.id]} onClick=${() => this.centang(x.id)}>${s.ok[x.id] ? 'Beres' : 'Udah dicek'}</button></li>`)}</ul>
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
      const warna = document.querySelector('meta[name=theme-color]'); if (warna) warna.content = genz ? (s.gelap ? '#170B30' : '#D9CCFF') : '#0F3633';
      if (!s.V) return html`<div class="muat" role="status"><div class="pp" aria-hidden="true"></div>${s.galat ? html`<b>Data belum bisa dimuat</b><p>${s.galat} Status area belum diketahui.</p><button type="button" onClick=${() => { this.setState({ galat: '' }); this.muat(); }}>Coba lagi</button><a href="index.html">Mode lengkap</a>` : html`<b>Memuat data…</b>`}</div>`;
      const T = daftarTampilan[s.tampilan];
      return html`<${T} key=${s.tampilan} V=${s.V} P=${this.P[s.tampilan]} gelap=${s.gelap} tema=${() => { simpan('pg-sederhana-gelap', s.gelap ? '0' : '1'); this.setState({ gelap: !s.gelap }); }}/>`;
    }
  }
  render(html`<${App}/>`, document.getElementById('app'));
})();
