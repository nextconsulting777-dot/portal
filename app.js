(function () {
'use strict';
/* ---------- util ---------- */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function rp(n) { n = Math.round(Number(n) || 0); return 'Rp' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function rps(n) { n = Number(n) || 0; if (n >= 1e6) return 'Rp' + (Math.round(n / 1e5) / 10).toString().replace('.', ',') + ' jt'; if (n >= 1e3) return 'Rp' + Math.round(n / 1e3) + 'rb'; return 'Rp' + n; }
function gb(n) { return (Math.round((Number(n) || 0) * 10) / 10).toString().replace('.', ','); }
function nz(v) { return Math.max(0, Math.round(Number(v) || 0)); }
function today() { try { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
function addDays(iso, n) { var p = iso.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10); }
function diff(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5); }
function ago(s) {
  if (!s) return 'belum pernah';
  var t = Date.parse(String(s).replace(' ', 'T') + '+07:00'); if (isNaN(t)) return s;
  var m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return 'baru saja'; if (m < 60) return m + ' mnt lalu'; if (m < 1440) return Math.round(m / 60) + ' jam lalu'; return Math.round(m / 1440) + ' hari lalu';
}
var SHIELD = '<img alt="Next One" src="icons/logo.png">';   // logo bawaan Next One (dipakai bila Profil Perusahaan belum punya logo)
var B = {}, TOKEN = '', LASTPUSH = null, VIEW = 'lisensi', DF = 'semua', LOGROWS = [], LOGO;
var ST = { items: [], paket: [], dokumen: [], profil: {}, fitur: [], menu: {}, url: '' };
var F = { q: '', st: 'aktif', ty: 'semua', per: 25, pg: 1 };
var CFG = window.CONFIG || {};
function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
function lsSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { } }
function apiUrl() { return CFG.API_URL || lsGet('lic_api'); }
TOKEN = lsGet('lic_t');
try { B = JSON.parse(lsGet('lic_brand') || '{}') || {}; } catch (e) { B = {}; }
function find(k) { return ST.items.filter(function (x) { return x.kode === k; })[0]; }
function findDoc(n) { return ST.dokumen.filter(function (x) { return x.no === n; })[0]; }
function pm() { var p = LASTPUSH; if (!p) return ''; if (p.kirim) return ' Sudah dikirim ke ' + p.kirim + ' aplikasi klien' + (p.gagal ? ' (' + p.gagal + ' gagal, menyusul otomatis)' : '') + '.'; if (p.gagal) return ' Gagal dikirim langsung; klien memperbarui sendiri dalam ±1 menit.'; return ''; }
function waNum(t) { return String(t || '').replace(/[^0-9]/g, '').replace(/^0/, '62'); }

/* ---------- api, toast, tema ---------- */
function api(name, payload) {
  var url = apiUrl();
  if (!url) return Promise.reject(new Error('URL server belum diisi.'));
  return fetch(url, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ rpc: name, payload: payload || {}, token: TOKEN }) })
    .then(function (r) { return r.json(); }, function () { throw new Error(navigator.onLine === false ? 'Anda sedang offline.' : 'Tidak bisa terhubung ke server. Periksa URL server dan koneksi.'); })
    .catch(function (e) { throw e.message && /offline|terhubung/.test(e.message) ? e : new Error('Respons server tidak valid. Pastikan deployment Apps Script: Web app, akses “Anyone”, dan URL berakhiran /exec.'); })
    .then(function (r) {
      if (r && r.success) { LASTPUSH = r.push || null; return r.data; }
      if (r && r.code === 'LOGIN') endSession();
      throw new Error((r && r.error) || 'Gagal');
    });
}
function toast(m, err) { var t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = m; $('#troot').appendChild(t); setTimeout(function () { t.remove(); }, 3600); }
function run(btn, fn) { if (btn) btn.disabled = true; return Promise.resolve().then(fn).catch(function (e) { toast(e.message, true); }).then(function (r) { if (btn) btn.disabled = false; return r; }); }
function setTheme(d) { document.documentElement.classList.toggle('dark', d); $$('.js-theme .mi').forEach(function (i) { i.textContent = d ? 'light_mode' : 'dark_mode'; }); try { localStorage.setItem('lic_dark', d ? '1' : '0'); } catch (e) { } }
(function () { var d; try { d = localStorage.getItem('lic_dark'); } catch (e) { } setTheme(d != null ? d === '1' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches)); })();
function copy(t) {
  function fb() { var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); toast('Disalin.'); } catch (e) { toast('Salin manual: ' + t, true); } a.remove(); }
  try { navigator.clipboard.writeText(t).then(function () { toast('Disalin.'); }, fb); } catch (e) { fb(); }
}
function csv(name, head, rows) {
  var q = function (v) { v = String(v == null ? '' : v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var txt = '\ufeff' + [head].concat(rows).map(function (r) { return r.map(q).join(','); }).join('\r\n');
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = name + '-' + today() + '.csv'; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- brand ---------- */
function applyBrand() {
  var n = B.nama || 'Next One';
  document.title = n + ' · Next One License Server';
  var at = document.querySelector('meta[name=apple-mobile-web-app-title]'); if (at) at.content = B.singkatan || n;
  $$('.js-pt').forEach(function (e) { e.textContent = n; });
  $$('.js-logo').forEach(function (e) { e.innerHTML = B.logo ? '<img alt="" src="' + esc(B.logo) + '">' : SHIELD; });
  $$('.js-foot').forEach(function (e) { e.textContent = '© ' + (B.tahun || new Date().getFullYear()) + ' ' + n + (B.email ? ' · ' + B.email : ''); });
  $$('.js-ver').forEach(function (e) { e.textContent = 'v' + (B.ver || ''); });
  var nb = $('#nobrand'); if (nb) nb.hidden = !!B.nama;
}

/* ---------- sesi ---------- */
function showLogin() { srvUi(); $('#app').hidden = true; $('#login').hidden = false; $('#pw').value = ''; setTimeout(function () { $('#pw').focus(); }, 50); }
function showApp() { $('#login').hidden = true; $('#app').hidden = false; }
function endSession() { TOKEN = ''; lsSet('lic_t', ''); showLogin(); }
function srvOk(u) { return /^https:\/\/script\.google\.com\/(a\/[^\/]+\/)?macros\/s\/[A-Za-z0-9_\-]+\/exec$/.test(u); }
function fetchBrand() {
  var u = apiUrl(); if (!u) return;
  fetch(u + '?action=brand').then(function (r) { return r.json(); }).then(function (r) {
    if (r && r.ok && r.brand) { B = r.brand; lsSet('lic_brand', JSON.stringify(B)); applyBrand(); $('#srv-st').textContent = 'Terhubung'; }
  }).catch(function () { $('#srv-st').textContent = 'Server tidak terjangkau'; });
}
function srvUi() { var has = !!apiUrl(), w = $('#srv-wrap'); w.hidden = has && !w.dataset.open; $('#srv-ch').hidden = !!CFG.API_URL; if (has) $('#srv').value = apiUrl(); }
function doLogin() {
  var err = $('#lg-err'); err.hidden = true;
  if (!CFG.API_URL && !$('#srv-wrap').hidden) { var u = $('#srv').value.trim(); if (!srvOk(u)) { $('#lg-errt').textContent = 'URL server tidak valid. Salin URL Web app berakhiran /exec.'; err.hidden = false; return; } lsSet('lic_api', u); fetchBrand(); }
  if (!apiUrl()) { $('#lg-errt').textContent = 'Isi URL server dulu.'; err.hidden = false; return; }
  run($('#lg-go'), function () {
    return api('login', { password: $('#pw').value }).then(function (r) { TOKEN = r.token; lsSet('lic_t', TOKEN); return load(); })
      .catch(function (e) { $('#lg-errt').textContent = e.message; err.hidden = false; });
  });
}
function load() {
  return api('list').then(function (d) {
    ST = d; var p = d.profil || {};
    B = { nama: p.pt_nama || '', singkatan: p.pt_singkatan || '', email: p.pt_email_support || '', logo: p.pt_logo || '', ver: d.ver, tahun: d.tahun };
    lsSet('lic_brand', JSON.stringify({ nama: B.nama, singkatan: B.singkatan, email: B.email, logo: B.logo, ver: B.ver, tahun: B.tahun }));
    applyBrand(); showApp(); draw();
  });
}

/* ---------- navigasi ---------- */
var SUBV = { storage: 1, log: 1, aktivitas: 1, profil: 1 };
function show(v) {
  VIEW = v;
  $$('.panel').forEach(function (p) { p.hidden = p.id !== 'p-' + v; });
  $$('.tab').forEach(function (t) { var on = t.dataset.v === v; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); });
  $$('.bnav button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v || (b.dataset.v === 'more' && SUBV[v])); });
  if (v === 'log') loadLog(); if (v === 'aktivitas') loadAkt(); if (v === 'profil') renderProfil(); if (v === 'more') renderMore(); if (v === 'storage') renderStorage(); if (v === 'billing') renderBilling(); if (v === 'paket') renderPaket();
  window.scrollTo(0, 0);
}
function draw() {
  renderStats(); renderLic(); renderBadges();
  if (VIEW === 'billing') renderBilling(); if (VIEW === 'paket') renderPaket(); if (VIEW === 'storage') renderStorage(); if (VIEW === 'profil') renderProfil(); if (VIEW === 'more') renderMore();
  show(VIEW);
}
function renderBadges() {
  $('#n-lic').textContent = ST.items.length;
  var rem = ST.dokumen.filter(function (d) { return dv(d).k === 'reminder'; }).length, nb = $('#n-bill'); nb.textContent = rem; nb.hidden = !rem;
  var nc = notifItems().length, d = $('#b-nc'); d.textContent = nc; d.hidden = !nc;
}
function notifItems() { return ST.items.filter(function (x) { return x.kondisi === 'Segera Berakhir' || x.kondisi === 'Kedaluwarsa' || (x.kondisi === 'Trial' && x.sisa !== null && x.sisa <= 3); }); }

/* ---------- lisensi ---------- */
function renderStats() {
  var I = ST.items, c = function (k) { return I.filter(function (x) { return x.kondisi === k; }).length; };
  $('#s-tot').textContent = I.length; $('#s-akt').textContent = c('Aktif') + c('Trial'); $('#s-seg').textContent = c('Segera Berakhir'); $('#s-exp').textContent = c('Kedaluwarsa');
  var mrr = 0; I.forEach(function (x) { if (x.kondisi !== 'Aktif' && x.kondisi !== 'Segera Berakhir') return; if (x.tipe === 'Langganan') mrr += x.harga_deal || x.harga_awal || 0; else if (x.tipe === 'Beli License') mrr += (x.harga_lanjut || 0) / 12; });
  $('#s-mrr').textContent = window.matchMedia && matchMedia('(max-width:768px)').matches ? rps(mrr) : rp(mrr);
}
function kondChip(x) {
  if (x.kondisi === 'Aktif') return '<span class="bd ok"><i></i>Aktif</span>';
  if (x.kondisi === 'Segera Berakhir') return '<span class="bd wn">' + x.sisa + ' hari</span>';
  if (x.kondisi === 'Trial') return '<span class="bd wn">Trial · ' + x.sisa + ' hari</span>';
  if (x.kondisi === 'Kedaluwarsa') return '<span class="bd er">Kedaluwarsa</span>';
  return '<span class="bd er">Dicabut</span>';
}
function tipeChip(x) { return '<span class="tp ' + (x.tipe === 'Beli License' ? 'beli' : x.tipe === 'Trial' ? 'trial' : '') + '">' + esc(x.tipe) + '</span>'; }
function hargaCell(x) {
  if (x.tipe === 'Trial') return '<b>Gratis · 14 Hari</b><div class="sub">Penawaran ' + rp(x.harga_lanjut || x.harga_awal) + '/bln</div>';
  var deal = x.harga_deal || x.harga_awal; if (!deal) return '<span class="sub">Harga belum diisi</span>';
  var sub = x.tipe === 'Beli License' ? (x.harga_lanjut > 0 ? 'Maint. ' + rp(x.harga_lanjut) + '/thn' : 'Beli License') : (x.kondisi === 'Aktif' ? 'Perpanjang ' : 'Lanjut ') + rp(x.harga_lanjut || deal) + '/bln';
  return '<b>' + rp(deal) + '</b>' + (x.harga_awal > deal ? ' <s>' + rp(x.harga_awal) + '</s>' : '') + '<div class="sub">' + sub + '</div>';
}
function acts(x) {
  var k = esc(x.kode), b = function (a, ic, t) { return '<button class="ib sm" data-a="' + a + '" data-k="' + k + '" title="' + t + '" aria-label="' + t + '"><span class="mi">' + ic + '</span></button>'; };
  var h = b('dt', 'visibility', 'Detail klien');
  if (x.kondisi === 'Dicabut') return h + b('react', 'check_circle', 'Aktifkan kembali');
  if (x.tipe === 'Trial') return h + b('quo', 'request_quote', 'Buat penawaran') + b('cv', 'upgrade', 'Konversi trial');
  if (x.tipe === 'Beli License' && !x.berlaku_sampai) return h + b('inv', 'receipt_long', 'Buat invoice');
  return h + (x.kondisi === 'Aktif' ? b('inv', 'receipt_long', 'Buat invoice') : b('rem', 'notifications_active', 'Kirim reminder')) + b('ren', 'autorenew', 'Renewal');
}
function filt() {
  var q = F.q.toLowerCase().trim();
  return ST.items.filter(function (x) {
    var st = F.st === 'semua' || (F.st === 'aktif' && (x.kondisi === 'Aktif' || x.kondisi === 'Segera Berakhir')) || (F.st === 'trial' && x.kondisi === 'Trial') ||
      (F.st === '30' && x.status === 'Aktif' && x.sisa !== null && x.sisa >= 0 && x.sisa <= 30) || (F.st === 'kedaluwarsa' && x.kondisi === 'Kedaluwarsa') || (F.st === 'dicabut' && x.kondisi === 'Dicabut');
    var ty = F.ty === 'semua' || x.tipe === F.ty;
    return st && ty && (!q || (x.kode + ' ' + x.klien + ' ' + x.pic + ' ' + x.email + ' ' + x.telepon + ' ' + x.paket).toLowerCase().indexOf(q) >= 0);
  });
}
function renderLic() {
  $$('#seg button').forEach(function (b) { b.classList.toggle('on', b.dataset.st === F.st); });
  var rows = filt(), pages = Math.max(1, Math.ceil(rows.length / F.per)); if (F.pg > pages) F.pg = pages;
  var cut = rows.slice((F.pg - 1) * F.per, F.pg * F.per);
  var none = '<div class="empty">Belum ada lisensi yang cocok. Tekan “+ Lisensi” untuk membuat.</div>';
  $('#lic-body').innerHTML = cut.length ? cut.map(function (x) {
    return '<tr><td><b>' + esc(x.klien) + '</b><div class="sub">' + esc(x.pic || '—') + (x.telepon ? ' · ' + esc(x.telepon) : '') + '</div></td>' +
      '<td><span class="mono">' + esc(x.kode) + '</span><button class="ib sm" data-a="copy" data-k="' + esc(x.kode) + '" title="Salin kode" aria-label="Salin kode"><span class="mi">content_copy</span></button></td>' +
      '<td><b>' + esc(x.paket) + '</b>' + tipeChip(x) + '<div class="sub">' + x.maks_karyawan + ' karyawan · ' + x.jml_instalasi + '/' + x.maks_instalasi + (x.fitur ? ' · Menu khusus' : '') + '</div></td>' +
      '<td>' + hargaCell(x) + '</td><td>' + kondChip(x) + '<div class="sub">' + esc(x.berlaku_sampai || 'Selamanya') + '</div></td><td class="act">' + acts(x) + '</td></tr>';
  }).join('') : '<tr><td colspan="6" class="empty">' + none.replace(/<\/?div[^>]*>/g, '') + '</td></tr>';
  $('#lic-cards').innerHTML = cut.length ? cut.map(function (x) {
    var deal = x.harga_deal || x.harga_awal, hr = x.tipe === 'Trial' ? '<b>Gratis · 14 Hari</b>' : '<b>' + rps(deal) + '</b>' + (x.harga_awal > deal ? ' <s>' + rps(x.harga_awal) + '</s>' : '');
    var rt = x.tipe === 'Trial' ? 'Lanjut ' + rps(x.harga_lanjut || x.harga_awal) + '/bln' : x.tipe === 'Beli License' ? (x.harga_lanjut > 0 ? 'Maint. ' + rps(x.harga_lanjut) + '/thn' : '') : 'Lanjut ' + rps(x.harga_lanjut || deal) + '/bln';
    return '<div class="lc"><div class="t"><div><b>' + esc(x.klien) + '</b><div class="sub">' + esc(x.paket) + ' · ' + x.maks_karyawan + '</div></div>' + kondChip(x) + '</div>' +
      '<div class="k"><span class="mono">' + esc(x.kode) + '</span>' + tipeChip(x) + '</div><div class="pr"><div>' + hr + '</div><div class="sub">' + rt + '</div></div>' +
      '<div class="bt2"><span>' + esc(x.berlaku_sampai || 'Selamanya') + '</span><span>' + acts(x) + '</span></div></div>';
  }).join('') : none;
  $('#pg-sum').textContent = rows.length + ' dari ' + ST.items.length;
  $('#pg-prev').disabled = F.pg <= 1; $('#pg-next').disabled = F.pg >= pages;
}

/* ---------- penawaran & invoice ---------- */
function dv(d) {
  if (d.tipe === 'Invoice') {
    if (d.status === 'Lunas') return { c: 'ok', t: 'Lunas' }; if (d.status === 'Dibatalkan') return { c: 'nu', t: 'Dibatalkan' };
    if (d.jatuh_tempo) { var s = diff(today(), d.jatuh_tempo); if (s < 0) return { c: 'er', t: 'Jatuh Tempo', k: 'reminder' }; if (s <= 7) return { c: 'wn', t: 'H-' + s + ' Reminder', k: 'reminder' }; }
    return { c: 'nu', t: d.status };
  }
  return { c: d.status === 'Disetujui' ? 'ok' : 'nu', t: d.status };
}
function lanjutTxt(skema, v) { return skema === 'Beli License' ? (v > 0 ? 'Maint. ' + rp(v) + '/thn' : '—') : rp(v) + '/bln'; }
function renderBilling() {
  $$('#dseg button').forEach(function (b) { b.classList.toggle('on', b.dataset.df === DF); });
  var rows = ST.dokumen.filter(function (d) { var v = dv(d); return DF === 'semua' || (DF === 'penawaran' && d.tipe === 'Penawaran') || (DF === 'invoice' && d.tipe === 'Invoice') || (DF === 'reminder' && v.k === 'reminder'); });
  var btn = function (a, t, cls, n) { return '<button class="btn sm ' + (cls || '') + '" data-a="' + a + '" data-n="' + esc(n) + '">' + t + '</button>'; };
  var ac = function (d) {
    var h = btn('dv', 'Lihat', '', d.no), v = dv(d);
    if (d.tipe === 'Penawaran' && d.status !== 'Disetujui' && d.status !== 'Dibatalkan') h += ' ' + btn('d2i', 'Jadikan Invoice', 'p', d.no);
    if (v.k === 'reminder') h += ' ' + btn('dsend', 'Kirim Reminder', '', d.no) + (d.kode && find(d.kode) ? ' ' + btn('dren', 'Renewal', 'p', d.no) : '');
    return h;
  };
  $('#doc-body').innerHTML = rows.length ? rows.map(function (d) {
    var v = dv(d);
    return '<tr><td><b class="mono">' + esc(d.no) + '</b> · ' + d.tipe + (d.jatuh_tempo ? ' <span class="sub">JT ' + esc(d.jatuh_tempo) + '</span>' : '') + '<div>' + esc(d.klien) + '</div></td><td>' + esc(d.skema) + '</td><td class="r">' + rp(d.harga_awal) + '</td><td class="r"><b>' + rp(d.harga_deal) + '</b></td><td>' + lanjutTxt(d.skema, d.harga_lanjut) + '</td><td><span class="bd ' + v.c + '">' + esc(v.t) + '</span></td><td class="r" style="white-space:nowrap">' + ac(d) + '</td></tr>';
  }).join('') : '<tr><td colspan="7" class="empty">Belum ada dokumen. Tekan “Buat Penawaran” atau “Buat Invoice”.</td></tr>';
  $('#doc-cards').innerHTML = rows.length ? rows.map(function (d) {
    var v = dv(d);
    return '<div class="lc"><div class="t"><div><b class="mono">' + esc(d.no) + '</b> · ' + d.tipe + '<div>' + esc(d.klien) + '</div></div><span class="bd ' + v.c + '">' + esc(v.t) + '</span></div><div class="pr"><div class="sub">' + esc(d.skema) + ' · Awal ' + rps(d.harga_awal) + '<br><b style="color:var(--on)">Deal ' + rps(d.harga_deal) + '</b></div><div class="sub">' + lanjutTxt(d.skema, d.harga_lanjut) + '</div></div><div class="btns">' + ac(d) + '</div></div>';
  }).join('') : '<div class="empty">Belum ada dokumen.</div>';
}

/* ---------- paket ---------- */
function paketUse(n, all) { return ST.items.filter(function (x) { return x.paket === n && (all || (x.kondisi !== 'Dicabut' && x.kondisi !== 'Kedaluwarsa')); }).length; }
function renderPaket() {
  var names = {}; ST.fitur.forEach(function (f) { names[f[0]] = f[1]; });
  $('#pk-grid').innerHTML = ST.paket.length ? ST.paket.map(function (p, i) {
    var ks = p.fitur ? p.fitur.split(',') : ST.fitur.map(function (f) { return f[0]; });
    var ft = ks.length === ST.fitur.length ? 'Seluruh ' + ks.length + ' fitur HRIS' : ks.length <= 3 ? ks.map(function (k) { return names[k] || k; }).join(', ') : ks.length + ' fitur HRIS';
    return '<div class="card pk"><h3>' + esc(p.nama) + '</h3><div class="sub">Maks. ' + p.maks_karyawan + ' karyawan</div><div class="pr">' + rp(p.harga_bulanan) + ' <small>/bulan</small></div><div>' + esc(ft) + '</div><div class="sub">' + paketUse(p.nama) + ' klien aktif</div><button class="btn" data-a="pk-edit" data-i="' + i + '">Ubah Paket</button></div>';
  }).join('') : '<div class="card empty">Belum ada paket.</div>';
}
function editPaket(i) {
  var ex = i != null ? ST.paket[i] : null, p = ex || { nama: '', maks_karyawan: 25, harga_bulanan: 0, keterangan: '', fitur: '' };
  var sel = p.fitur ? p.fitur.split(',') : (ex ? ST.fitur.map(function (f) { return f[0]; }) : []), used = ex ? paketUse(ex.nama, true) : 0;
  var m = modal(mhead(ex ? 'Ubah Paket' : 'Tambah Paket', ex && used ? 'Dipakai ' + used + ' lisensi — nama tidak bisa diubah.' : '') + '<div class="mb">' +
    fl('Nama paket', inp('p-n', p.nama, used ? 'readonly' : '')) + '<div class="g2">' + fl('Maks. karyawan', inp('p-m', p.maks_karyawan, 'type="number" min="1"')) + fl('Harga per bulan (Rp)', inp('p-h', p.harga_bulanan, 'type="number" min="0"')) + '</div>' +
    fl('Keterangan', inp('p-k', p.keterangan)) + '<div class="sec-t">Fitur dalam paket</div><div class="fg">' + ST.fitur.map(function (f) { return '<label><input type="checkbox" data-pf="' + f[0] + '"' + (sel.indexOf(f[0]) >= 0 ? ' checked' : '') + '> ' + esc(f[1]) + '</label>'; }).join('') + '</div></div>' +
    '<div class="mf">' + (ex && !used ? '<button class="btn d" id="p-del" style="margin-right:auto">Hapus</button>' : '') + '<button class="btn" data-x>Batal</button><button class="btn p" id="p-ok">Simpan Paket</button></div>');
  var save = function (items, msg) { return api('paketSave', { items: items }).then(function () { m.close(); toast(msg + pm()); return load(); }); };
  $('#p-ok', m).onclick = function (e) {
    run(e.target, function () {
      var o = { nama: $('#p-n', m).value, maks_karyawan: $('#p-m', m).value, harga_bulanan: $('#p-h', m).value, keterangan: $('#p-k', m).value, fitur: $$('[data-pf]', m).filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.pf; }).join(',') };
      var items = ST.paket.map(function (x) { return { nama: x.nama, maks_karyawan: x.maks_karyawan, harga_bulanan: x.harga_bulanan, keterangan: x.keterangan, fitur: x.fitur }; });
      if (ex) items[i] = o; else items.push(o);
      return save(items, 'Paket disimpan.');
    });
  };
  var dl = $('#p-del', m); if (dl) dl.onclick = function (e) { if (confirm('Hapus paket ' + ex.nama + '?')) run(e.target, function () { return save(ST.paket.filter(function (_, j) { return j !== i; }), 'Paket dihapus.'); }); };
}

/* ---------- storage drive ---------- */
function renderStorage() {
  var L = ST.items.filter(function (x) { return x.drive_kuota_gb > 0; }).map(function (x) { x._pc = Math.round(x.drive_pakai_gb / x.drive_kuota_gb * 100); return x; }).sort(function (a, b) { return b._pc - a._pc; });
  var tu = 0, tk = 0, hi = 0, ta = 0, td = today(); L.forEach(function (x) { tu += x.drive_pakai_gb; tk += x.drive_kuota_gb; if (x._pc >= 80) hi++; if ((x.cek_terakhir || '').indexOf(td) === 0) ta++; });
  var big = tk >= 1000, f = function (n) { return big ? (Math.round(n / 10) / 100).toString().replace('.', ',') : gb(n); };
  $('#st-stats').innerHTML = '<div class="card stat"><div class="sl">Total Terpakai<span class="mi">hard_drive</span></div><b>' + f(tu) + ' / ' + f(tk) + ' ' + (big ? 'TB' : 'GB') + '</b></div><div class="card stat"><div class="sl">Drive ≥80%<span class="mi wn">warning</span></div><b>' + hi + '</b></div><div class="card stat"><div class="sl">Aktif Hari Ini<span class="mi ok">cloud_done</span></div><b>' + ta + ' Drive</b></div>';
  $('#st-body').innerHTML = L.length ? L.map(function (x) {
    var c = x._pc >= 90 ? 'er' : x._pc >= 80 ? 'wn' : '';
    return '<tr><td><b>' + esc(x.klien) + '</b><div class="sub mono">' + esc(x.drive_id || '—') + '</div></td><td><div class="prog ' + c + '"><i style="width:' + Math.min(100, x._pc) + '%"></i></div><span class="sub">' + gb(x.drive_pakai_gb) + ' / ' + gb(x.drive_kuota_gb) + ' GB · ' + x._pc + '%</span></td><td class="sub">' + esc(ago(x.cek_terakhir)) + '</td><td><span class="bd ' + (c || 'ok') + '">' + (x._pc >= 90 ? 'Kritis' : x._pc >= 80 ? 'Hampir Penuh' : 'Normal') + '</span></td></tr>';
  }).join('') : '<tr><td colspan="4" class="empty">Belum ada data. Aplikasi klien melaporkan pemakaian Drive saat validasi lisensi (lihat README).</td></tr>';
}

/* ---------- log & aktivitas ---------- */
function loadLog() {
  api('log').then(function (r) {
    LOGROWS = r.items;
    $('#log-body').innerHTML = r.items.length ? r.items.map(function (x) { return '<tr><td class="sub">' + esc(x.waktu) + '</td><td class="mono">' + esc(x.kode) + '</td><td class="mono sub">' + esc(x.instalasi) + '</td><td>' + esc(x.versi) + '</td><td><span class="bd ' + (x.hasil === 'valid' ? 'ok' : 'er') + '">' + esc(x.hasil) + '</span></td></tr>'; }).join('') : '<tr><td colspan="5" class="empty">Belum ada validasi.</td></tr>';
  }).catch(function (e) { toast(e.message, true); });
}
function loadAkt() {
  api('aktivitas').then(function (r) {
    $('#akt-body').innerHTML = r.items.length ? r.items.map(function (x) { return '<tr><td class="sub">' + esc(x.waktu) + '</td><td><b>' + esc(x.aksi) + '</b></td><td class="mono">' + esc(x.kode || '—') + '</td><td>' + esc(x.perubahan) + '</td><td><span class="bd nu">' + esc(x.sumber) + '</span></td></tr>'; }).join('') : '<tr><td colspan="5" class="empty">Belum ada aktivitas.</td></tr>';
  }).catch(function (e) { toast(e.message, true); });
}
function exportLog() { var go = function () { csv('log-validasi', ['Waktu', 'Kode', 'Instalasi', 'Versi', 'Hasil'], LOGROWS.map(function (x) { return [x.waktu, x.kode, x.instalasi, x.versi, x.hasil]; })); }; if (LOGROWS.length) go(); else api('log').then(function (r) { LOGROWS = r.items; go(); }).catch(function (e) { toast(e.message, true); }); }

/* ---------- profil perusahaan ---------- */
function renderProfil() {
  var p = ST.profil || {}; LOGO = undefined;
  $('#pf-box').innerHTML =
    '<div class="g2">' + fl('Nama resmi PT *', inp('f-n', p.pt_nama, 'placeholder="PT Nama Perusahaan Anda"')) + fl('Singkatan (judul PWA)', inp('f-s', p.pt_singkatan, 'maxlength="20"')) + '</div>' +
    '<div class="g2">' + fl('Email support', inp('f-e', p.pt_email_support, 'type="email"')) + fl('WhatsApp support', inp('f-w', p.pt_wa_support, 'type="tel"')) + '</div>' +
    fl('Alamat kantor', '<textarea class="in" id="f-a" rows="2">' + esc(p.pt_alamat) + '</textarea>') +
    '<div class="fl"><span>Logo perusahaan</span><div class="lgo"><div class="logo xl" id="f-lp">' + (p.pt_logo ? '<img alt="" src="' + esc(p.pt_logo) + '">' : SHIELD) + '</div><button class="btn" id="f-up" type="button"><span class="mi">upload</span>Ganti Logo</button><button class="btn" id="f-rm" type="button">Hapus</button><input type="file" id="f-f" accept="image/png,image/jpeg,image/webp" hidden></div><small>PNG/JPG, otomatis dikecilkan agar muat di Sheet.</small></div>' +
    fl('NPWP perusahaan', inp('f-p', p.pt_npwp)) +
    '<label class="sw"><input type="checkbox" id="f-nt"' + (p.notif ? ' checked' : '') + '> Kirim pengingat renewal otomatis ke klien (email H-30, H-7, H-1)</label>' +
    '<div class="row" style="margin-top:20px"><button class="btn p" id="f-ok"><span class="mi">save</span>Simpan Profil Perusahaan</button></div>';
  $('#f-up').onclick = function () { $('#f-f').click(); };
  $('#f-rm').onclick = function () { LOGO = ''; $('#f-lp').innerHTML = SHIELD; };
  $('#f-f').onchange = function (e) { var fl_ = e.target.files[0]; if (fl_) resizeLogo(fl_).then(function (d) { LOGO = d; $('#f-lp').innerHTML = '<img alt="" src="' + d + '">'; }).catch(function (er) { toast(er.message, true); }); };
  $('#f-nt').onchange = function (e) { setNotif(e.target.checked, e.target); };
  $('#f-ok').onclick = function (e) {
    run(e.target, function () {
      var o = { pt_nama: $('#f-n').value, pt_singkatan: $('#f-s').value, pt_email_support: $('#f-e').value, pt_wa_support: $('#f-w').value, pt_alamat: $('#f-a').value, pt_npwp: $('#f-p').value };
      if (LOGO !== undefined) o.pt_logo = LOGO;
      return api('profilSave', o).then(function () { toast('Profil perusahaan disimpan.'); return load(); });
    });
  };
}
function setNotif(on, el) { run(el, function () { return api('notifSet', { on: on }).then(function () { ST.profil.notif = on; toast(on ? 'Pengingat otomatis aktif (setiap pukul 08.00).' : 'Pengingat otomatis dimatikan.'); }).catch(function (e) { if (el) el.checked = !on; throw e; }); }); }
function resizeLogo(file) {
  return new Promise(function (res, rej) {
    var r = new FileReader();
    r.onerror = function () { rej(new Error('Gagal membaca gambar.')); };
    r.onload = function () {
      var im = new Image(); im.onerror = function () { rej(new Error('File bukan gambar yang valid.')); };
      im.onload = function () {
        var out = null, sizes = [160, 128, 96, 64];
        for (var i = 0; i < sizes.length && !out; i++) {
          var s = Math.min(1, sizes[i] / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          var d = c.toDataURL('image/png'); if (d.length > 44000) d = c.toDataURL('image/jpeg', 0.8); if (d.length <= 44000) out = d;
        }
        out ? res(out) : rej(new Error('Gambar terlalu kompleks. Pakai logo yang lebih sederhana.'));
      };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

/* ---------- lainnya (mobile) ---------- */
function renderMore() {
  var top = ST.items.filter(function (x) { return x.drive_kuota_gb > 0; }).map(function (x) { x._pc = Math.round(x.drive_pakai_gb / x.drive_kuota_gb * 100); return x; }).sort(function (a, b) { return b._pc - a._pc; }).slice(0, 3);
  $('#more-box').innerHTML =
    '<div class="card" style="padding:16px"><h2>Pengaturan</h2><div class="row" style="margin-top:12px;gap:12px"><div class="logo xl">' + (B.logo ? '<img alt="" src="' + esc(B.logo) + '">' : SHIELD) + '</div><div><div class="sub">Branding perusahaan</div><b>' + esc(B.nama || 'Nama PT belum diisi') + '</b></div></div><div class="row" style="margin-top:12px"><button class="btn" data-go="profil"><span class="mi">business</span>Ubah Profil &amp; Logo</button></div>' +
    '<label class="sw"><input type="checkbox" id="m-nt"' + (ST.profil.notif ? ' checked' : '') + '> Notifikasi renewal otomatis (email H-30 / H-7 / H-1)</label></div>' +
    '<div class="card" style="padding:16px"><div class="phead"><h2>Storage Drive Klien</h2><button class="btn sm" data-go="storage">Lihat semua</button></div>' +
    (top.length ? top.map(function (x) { var c = x._pc >= 90 ? 'er' : x._pc >= 80 ? 'wn' : ''; return '<div style="margin-top:12px"><div class="row" style="justify-content:space-between"><b>' + esc(x.klien) + '</b><span class="bd ' + (c || 'ok') + '">' + x._pc + '%</span></div><div class="prog ' + c + '" style="margin-top:6px"><i style="width:' + Math.min(100, x._pc) + '%"></i></div><div class="sub">' + gb(x.drive_pakai_gb) + '/' + gb(x.drive_kuota_gb) + ' GB · Akses: ' + esc(ago(x.cek_terakhir)) + '</div></div>'; }).join('') : '<div class="sub" style="margin-top:8px">Belum ada data Drive dari klien.</div>') + '</div>' +
    '<div class="card" style="padding:16px"><div class="btns"><button class="btn" id="m-log"><span class="mi">download</span>Ekspor Log Validasi CSV</button><button class="btn" data-go="log"><span class="mi">fact_check</span>Log Validasi</button><button class="btn" data-go="aktivitas"><span class="mi">history</span>Aktivitas</button><button class="btn d" id="m-out"><span class="mi">logout</span>Keluar</button></div></div>';
  $('#m-nt').onchange = function (e) { setNotif(e.target.checked, e.target); };
  $('#m-log').onclick = exportLog; $('#m-out').onclick = logout;
}
function logout() { api('logout').catch(function () { }).then(endSession); }

/* ---------- modal & field ---------- */
function modal(html, cls) {
  var s = document.createElement('div'); s.className = 'scrim'; s.innerHTML = '<div class="modal ' + (cls || '') + '" role="dialog" aria-modal="true">' + html + '</div>';
  s.addEventListener('mousedown', function (e) { if (e.target === s) s.remove(); });
  $('#mroot').appendChild(s); s.close = function () { s.remove(); };
  $$('[data-x]', s).forEach(function (b) { b.onclick = function () { s.remove(); }; });
  return s;
}
function mhead(t, sub) { return '<div class="mh"><div><h3>' + t + '</h3>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div><button class="ib" data-x aria-label="Tutup"><span class="mi">close</span></button></div>'; }
function fl(l, inner) { return '<label class="fl"><span>' + l + '</span>' + inner + '</label>'; }
function inp(id, v, ex) { return '<input class="in" id="' + id + '" value="' + esc(v) + '" ' + (ex || '') + '>'; }
function sel(id, opts, cur) { return '<select class="in" id="' + id + '">' + opts.map(function (o) { var v = o[0], l = o[1]; return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>'; }
function mdone(btn, m, msg) { return function () { m.close(); toast(msg + pm()); return load(); }; }

/* ---------- buat lisensi ---------- */
function createLic() {
  var pk = ST.paket; if (!pk.length) return toast('Buat paket dulu di tab Paket.', true);
  var m = modal(mhead('Buat Lisensi Baru') + '<div class="mb">' +
    fl('Nama PT / CV klien *', inp('c-k', '')) + '<div class="g2">' + fl('Nama PIC *', inp('c-pic', '')) + fl('Telepon / WhatsApp', inp('c-t', '', 'type="tel"')) + '</div>' +
    fl('Email (untuk kirim kode)', inp('c-e', '', 'type="email"')) +
    '<div class="g2">' + fl('Paket', sel('c-p', pk.map(function (p) { return [p.nama, p.nama + ' (' + p.maks_karyawan + ' karyawan)']; }))) + fl('Tipe lisensi', sel('c-ty', [['Langganan', 'Langganan'], ['Beli License', 'Beli License'], ['Trial', 'Trial (14 Hari)']])) + '</div>' +
    '<div class="g3">' + fl('Harga awal (Rp)', inp('c-a', '', 'type="number" min="0"')) + fl('Harga deal (Rp)', inp('c-d', '', 'type="number" min="0"')) + fl('Perpanjangan / beli (Rp)', inp('c-l', '', 'type="number" min="0"')) + '</div>' +
    fl('Durasi', '<select class="in" id="c-du"></select>') + '</div>' +
    '<div class="mf"><button class="btn" data-x>Batal</button><button class="btn p" id="c-ok">Terbitkan Lisensi</button></div>');
  var sync = function () {
    var ty = $('#c-ty', m).value, p = pk.filter(function (x) { return x.nama === $('#c-p', m).value; })[0], du = $('#c-du', m);
    du.innerHTML = ty === 'Trial' ? '<option value="14h">14 Hari (Trial)</option>' : ty === 'Beli License' ? '<option value="selamanya">Selamanya (Beli License)</option>' : '<option value="1">1 Bulan</option><option value="6">6 Bulan</option><option value="12" selected>12 Bulan</option>';
    du.disabled = ty !== 'Langganan';
    var ph = p ? 'Ikut paket: ' + rp(p.harga_bulanan) : ''; $('#c-a', m).placeholder = ph; $('#c-d', m).placeholder = 'Sama dengan harga awal'; $('#c-l', m).placeholder = ty === 'Beli License' ? 'Maintenance / tahun (opsional)' : 'Ikut harga awal';
  };
  $('#c-ty', m).onchange = sync; $('#c-p', m).onchange = sync; sync();
  $('#c-ok', m).onclick = function (e) {
    run(e.target, function () {
      var email = $('#c-e', m).value;
      return api('create', { klien: $('#c-k', m).value, pic: $('#c-pic', m).value, telepon: $('#c-t', m).value, email: email, paket: $('#c-p', m).value, tipe: $('#c-ty', m).value, harga_awal: $('#c-a', m).value, harga_deal: $('#c-d', m).value, harga_lanjut: $('#c-l', m).value, durasi: $('#c-du', m).value }).then(function (r) {
        m.close(); return load().then(function () {
          var d = modal(mhead('Lisensi dibuat', 'Kirim kode ini ke klien.') + '<div class="mb"><div class="card mono" style="margin:14px 0;padding:16px;font-size:18px;text-align:center">' + esc(r.kode) + '</div></div><div class="mf"><button class="btn p" id="d-c"><span class="mi">content_copy</span>Salin Kode</button>' + (email ? '<button class="btn" id="d-m"><span class="mi">mail</span>Kirim Email</button>' : '') + '<button class="btn" data-x>Tutup</button></div>');
          $('#d-c', d).onclick = function () { copy(r.kode); };
          var dm = $('#d-m', d); if (dm) dm.onclick = function (ev) { run(ev.target, function () { return api('email', { kode: r.kode }).then(function () { toast('Kode dikirim ke ' + email); }); }); };
        });
      });
    });
  };
}

/* ---------- detail klien ---------- */
function detail(k) {
  var x = find(k); if (!x) return;
  var names = {}; ST.fitur.forEach(function (f) { names[f[0]] = f[1]; });
  var wa = waNum(x.telepon), bt = function (a, ic, t, cls) { return '<button class="btn sm ' + (cls || '') + '" data-d="' + a + '"><span class="mi" style="font-size:16px">' + ic + '</span>' + t + '</button>'; };
  var m = modal(mhead(esc(x.klien) + ' ' + tipeChip(x), kondChip(x) + ' · <span class="mono">' + esc(x.kode) + '</span>') + '<div class="mb">' +
    '<div class="g3"><div class="kv"><span>Harga awal</span><b>' + rp(x.harga_awal) + '</b></div><div class="kv"><span>Harga deal</span><b>' + rp(x.harga_deal) + '</b></div><div class="kv"><span>Perpanjangan / beli</span><b>' + lanjutTxt(x.tipe === 'Beli License' ? 'Beli License' : 'Langganan', x.harga_lanjut) + '</b></div></div>' +
    '<div class="dtg"><div><span>Paket</span><b>' + esc(x.paket) + ' · maks. ' + x.maks_karyawan + ' karyawan</b></div><div><span>Berlaku sampai</span><b>' + esc(x.berlaku_sampai || 'Selamanya') + '</b></div><div><span>Versi aplikasi</span><b>' + (x.versi ? 'v' + esc(x.versi) : '—') + '</b></div><div><span>Terakhir aktif</span><b>' + esc(x.cek_terakhir || 'belum pernah') + '</b></div><div><span>Instalasi</span><b>' + x.jml_instalasi + ' / ' + x.maks_instalasi + '</b></div><div><span>Dibuat</span><b>' + esc(x.dibuat) + '</b></div></div>' +
    '<div class="sec-t">Fitur aktif' + (x.fitur ? ' (khusus klien ini)' : '') + '</div><div class="chips">' + (x.fitur_efektif || []).map(function (f) { return '<span class="bd ok">' + esc(names[f] || f) + '</span>'; }).join('') + '</div>' +
    '<div class="btns" style="margin-top:14px">' + (wa ? '<a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + encodeURIComponent('Halo ' + (x.pic || x.klien) + ', kami dari ' + (B.nama || 'Next One') + '. ') + '"><span class="mi" style="font-size:16px">chat</span>WhatsApp</a>' : '') + (x.link_app ? '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(x.link_app) + '"><span class="mi" style="font-size:16px">open_in_new</span>Buka aplikasi klien</a>' : '') + bt('quo', 'request_quote', 'Buat Penawaran') + bt('inv', 'receipt', 'Buat Invoice') + bt('rem', 'notifications_active', 'Reminder') + '</div>' +
    '<div class="sec-t">Kelola lisensi</div><div class="btns">' + (x.tipe === 'Trial' ? bt('cv', 'upgrade', 'Konversi Trial', 'p') : '') + (x.berlaku_sampai ? bt('ren', 'autorenew', 'Renewal') : '') + bt('menu', 'tune', 'Atur Menu & Fitur') + bt('pk', 'inventory_2', 'Ganti Paket') + bt('mail', 'mail', 'Email Kode') + bt('unb', 'link_off', 'Lepas Instalasi') + bt('st', x.status === 'Aktif' ? 'block' : 'check_circle', x.status === 'Aktif' ? 'Cabut Lisensi' : 'Aktifkan', x.status === 'Aktif' ? 'd' : '') + '</div>' +
    '<div class="sec-t">Data klien</div>' + fl('Nama PT / CV', inp('e-k', x.klien)) + '<div class="g2">' + fl('Nama PIC', inp('e-pic', x.pic)) + fl('Telepon / WhatsApp', inp('e-t', x.telepon, 'type="tel"')) + '</div>' + fl('Email', inp('e-e', x.email, 'type="email"')) +
    fl('Link aplikasi klien (https://script.google.com/…/exec)', inp('e-l', x.link_app)) + '<div class="g3">' + fl('Harga awal', inp('e-a', x.harga_awal, 'type="number" min="0"')) + fl('Harga deal', inp('e-d', x.harga_deal, 'type="number" min="0"')) + fl('Perpanjangan / maint.', inp('e-n', x.harga_lanjut, 'type="number" min="0"')) + '</div>' + fl('Catatan', inp('e-c', x.catatan)) + '</div>' +
    '<div class="mf"><button class="btn" data-x>Tutup</button><button class="btn p" data-d="save">Simpan Data</button></div>', 'w');
  m.addEventListener('click', function (e) {
    var b = e.target.closest('[data-d]'); if (!b) return; var a = b.dataset.d;
    if (a === 'quo') { m.close(); docForm({ tipe: 'Penawaran', kode: k }); }
    else if (a === 'inv') { m.close(); docForm({ tipe: 'Invoice', kode: k }); }
    else if (a === 'rem') remind(k, b);
    else if (a === 'ren') { m.close(); renewal(k); }
    else if (a === 'cv') { m.close(); convertTrial(k); }
    else if (a === 'menu') { m.close(); menuFitur(k); }
    else if (a === 'pk') { m.close(); gantiPaket(k); }
    else if (a === 'mail') run(b, function () { return api('email', { kode: k }).then(function () { toast('Kode dikirim ke ' + x.email); }); });
    else if (a === 'unb') { if (confirm('Lepas semua instalasi terikat pada ' + x.klien + '? Klien bisa memasang ulang kode ini di instalasi baru.')) run(b, function () { return api('unbind', { kode: k }).then(mdone(b, m, 'Instalasi dilepas.')); }); }
    else if (a === 'st') { var on = x.status !== 'Aktif'; if (confirm((on ? 'Aktifkan kembali ' : 'Cabut ') + 'lisensi ' + x.klien + '?' + (on ? '' : ' Aplikasi klien masuk mode baca saja pada validasi berikutnya.'))) run(b, function () { return api('setStatus', { kode: k, aktif: on }).then(mdone(b, m, on ? 'Diaktifkan.' : 'Dicabut.')); }); }
    else if (a === 'save') run(b, function () { return api('note', { kode: k, klien: $('#e-k', m).value, pic: $('#e-pic', m).value, telepon: $('#e-t', m).value, email: $('#e-e', m).value, link_app: $('#e-l', m).value, catatan: $('#e-c', m).value, harga_awal: $('#e-a', m).value, harga_deal: $('#e-d', m).value, harga_lanjut: $('#e-n', m).value }).then(mdone(b, m, 'Data klien disimpan.')); });
  });
}
function remind(k, btn) { var x = find(k); if (!x) return; if (!x.email) return toast('Email klien belum diisi (buka Detail untuk mengisi).', true); if (!x.berlaku_sampai) return toast('Lisensi ini berlaku selamanya.', true); if (confirm('Kirim email reminder ke ' + x.email + '?')) run(btn, function () { return api('reminder', { kode: k }).then(function () { toast('Reminder dikirim ke ' + x.email); }); }); }
function reactivate(k, btn) { var x = find(k); if (confirm('Aktifkan kembali lisensi ' + x.klien + '?')) run(btn, function () { return api('setStatus', { kode: k, aktif: true }).then(function () { toast('Diaktifkan.' + pm()); return load(); }); }); }

/* ---------- atur menu & ganti paket ---------- */
function menuFitur(k) {
  var x = find(k), pkg = ST.paket.filter(function (p) { return p.nama === x.paket; })[0], all = ST.fitur.map(function (f) { return f[0]; }), pkKs = pkg && pkg.fitur ? pkg.fitur.split(',') : all, cur = x.fitur ? x.fitur.split(',') : (x.fitur_efektif || pkKs);
  var m = modal(mhead('Atur Menu & Fitur', esc(x.klien) + ' · paket ' + esc(x.paket)) + '<div class="mb">' +
    '<label class="sw" style="margin-top:12px"><input type="radio" name="fxm" value="paket"' + (x.fitur ? '' : ' checked') + '> Ikut paket ' + esc(x.paket) + ' (otomatis berubah bila paket diubah)</label>' +
    '<label class="sw" style="margin-top:8px"><input type="radio" name="fxm" value="khusus"' + (x.fitur ? ' checked' : '') + '> Khusus klien ini — centang menu yang boleh tampil</label>' +
    '<div id="fx-box" style="' + (x.fitur ? '' : 'opacity:.5;pointer-events:none') + '"><div class="btns"><button class="btn sm" id="fx-all">Semua</button><button class="btn sm" id="fx-pk">Samakan paket</button><button class="btn sm" id="fx-none">Kosongkan</button></div><div class="fx">' +
    ST.fitur.map(function (f) { return '<label class="fxi"><input type="checkbox" data-xf="' + f[0] + '"' + (cur.indexOf(f[0]) >= 0 ? ' checked' : '') + '><span><b>' + esc(f[1]) + '</b><small>' + esc((ST.menu || {})[f[0]] || '') + '</small></span></label>'; }).join('') + '</div></div>' +
    '<div class="sub" style="margin-top:10px">Menu inti (Dashboard, Data Karyawan, Profil, Pengaturan) selalu tampil. Perubahan masuk ke aplikasi klien saat validasi berikutnya atau lewat sinyal langsung.</div></div>' +
    '<div class="mf"><button class="btn" data-x>Batal</button><button class="btn p" id="fx-ok">Simpan</button></div>', 'w');
  var khusus = function () { return $('input[name=fxm]:checked', m).value === 'khusus'; }, setAll = function (ks) { $$('[data-xf]', m).forEach(function (i) { i.checked = ks.indexOf(i.dataset.xf) >= 0; }); };
  $$('input[name=fxm]', m).forEach(function (r) { r.onchange = function () { $('#fx-box', m).style.cssText = khusus() ? '' : 'opacity:.5;pointer-events:none'; }; });
  $('#fx-all', m).onclick = function () { setAll(all); }; $('#fx-pk', m).onclick = function () { setAll(pkKs); }; $('#fx-none', m).onclick = function () { setAll([]); };
  $('#fx-ok', m).onclick = function (e) { run(e.target, function () { return api('setFitur', { kode: k, fitur: khusus() ? $$('[data-xf]', m).filter(function (i) { return i.checked; }).map(function (i) { return i.dataset.xf; }) : null }).then(mdone(e.target, m, 'Menu klien disimpan.')); }); };
}
function gantiPaket(k) {
  var x = find(k), m = modal(mhead('Ganti Paket', esc(x.klien) + ' · saat ini ' + esc(x.paket)) + '<div class="mb">' + fl('Paket', sel('g-p', ST.paket.map(function (p) { return [p.nama, p.nama + ' (' + p.maks_karyawan + ' karyawan)']; }), x.paket)) +
    '<div class="g2">' + fl('Maks. karyawan (kosong = ikut paket)', inp('g-m', '', 'type="number" min="1"')) + fl('Maks. instalasi', inp('g-i', x.maks_instalasi, 'type="number" min="1"')) + '</div>' +
    '<label class="sw"><input type="checkbox" id="g-fc"' + (x.fitur ? ' checked' : '') + '> Pertahankan menu khusus klien ini</label></div><div class="mf"><button class="btn" data-x>Batal</button><button class="btn p" id="g-ok">Simpan</button></div>');
  $('#g-ok', m).onclick = function (e) { run(e.target, function () { return api('setPaket', { kode: k, paket: $('#g-p', m).value, maks_karyawan: $('#g-m', m).value, maks_instalasi: $('#g-i', m).value, fitur: $('#g-fc', m).checked && x.fitur ? x.fitur.split(',') : null }).then(mdone(e.target, m, 'Paket diperbarui.')); }); };
}

/* ---------- renewal & konversi trial ---------- */
function renewal(k) {
  var x = find(k); if (!x) return;
  var m = modal(mhead('Renewal Lisensi', esc(x.klien) + ' · berlaku sampai ' + esc(x.berlaku_sampai || 'selamanya')) + '<div class="mb">' + fl('Durasi', sel('r-d', [['1', '1 Bulan'], ['6', '6 Bulan'], ['12', '12 Bulan']], '1')) + fl('Harga perpanjangan (Rp / bulan)', inp('r-h', x.harga_lanjut || x.harga_deal || '', 'type="number" min="0"')) +
    '<label class="sw"><input type="checkbox" id="r-i" checked> Terbitkan invoice &amp; kirim konfirmasi ke klien</label></div><div class="mf"><button class="btn" data-x>Batal</button><button class="btn p" id="r-ok">Proses Renewal</button></div>');
  $('#r-ok', m).onclick = function (e) { run(e.target, function () { return api('renew', { kode: k, bulan: $('#r-d', m).value, harga: $('#r-h', m).value, invoice: $('#r-i', m).checked }).then(function (r) { m.close(); toast('Renewal diproses' + (r && r.invoice ? ' · ' + r.invoice : '') + '.' + pm()); return load(); }); }); };
}
function convertTrial(k) {
  var x = find(k); if (!x) return;
  var m = modal(mhead('Konversi Trial', esc(x.klien)) + '<div class="mb">' + fl('Skema tujuan', sel('v-s', [['Langganan', 'Langganan'], ['Beli License', 'Beli License']], 'Langganan')) +
    '<div class="g3">' + fl('Harga awal (Rp)', inp('v-a', x.harga_awal, 'type="number" min="0"')) + fl('Harga deal (Rp)', inp('v-d', x.harga_deal, 'type="number" min="0"')) + fl('Perpanjangan / maint. (Rp)', inp('v-l', x.harga_lanjut, 'type="number" min="0"')) + '</div>' +
    '<div class="sub" style="margin-top:10px">Langganan aktif 1 bulan dari hari ini (perpanjang lewat Renewal). Beli License aktif selamanya.</div></div><div class="mf"><button class="btn" data-x>Batal</button><button class="btn p" id="v-ok">Aktifkan Lisensi</button></div>');
  $('#v-ok', m).onclick = function (e) { run(e.target, function () { return api('convert', { kode: k, skema: $('#v-s', m).value, harga_awal: $('#v-a', m).value, harga_deal: $('#v-d', m).value, harga_lanjut: $('#v-l', m).value }).then(mdone(e.target, m, 'Trial dikonversi.')); }); };
}

/* ---------- penawaran / invoice: form & pratinjau ---------- */
function docForm(o) {
  var x = o.kode ? find(o.kode) : null, kode = x ? x.kode : '', tipe = o.tipe || 'Penawaran', sk = x && x.tipe === 'Beli License' ? 'Beli License' : 'Langganan', price = function (f) { return x ? (x[f] || '') : ''; };
  var m = modal(mhead('Buat Penawaran / Invoice') + '<div class="mb"><div class="g2">' + fl('Dokumen', sel('q-t', [['Penawaran', 'Penawaran'], ['Invoice', 'Invoice']], tipe)) + fl('Jatuh tempo', inp('q-j', tipe === 'Invoice' ? addDays(today(), 7) : '', 'type="date"')) + '</div>' +
    fl('Klien', inp('q-k', x ? x.klien : '', 'list="q-dl"') + '<datalist id="q-dl">' + ST.items.map(function (i) { return '<option value="' + esc(i.klien) + '">'; }).join('') + '</datalist>') + fl('Email klien', inp('q-e', x ? x.email : '', 'type="email"')) +
    fl('Skema', sel('q-s', [['Langganan', 'Langganan'], ['Beli License', 'Beli License']], sk)) + '<div class="g3">' + fl('Harga awal (Rp)', inp('q-a', price('harga_awal'), 'type="number" min="0"')) + fl('Harga deal (Rp)', inp('q-d', price('harga_deal'), 'type="number" min="0"')) + fl('Perpanjangan / maint. (Rp)', inp('q-l', price('harga_lanjut'), 'type="number" min="0"')) + '</div></div>' +
    '<div class="mf"><button class="btn" data-x>Batal</button><button class="btn p" id="q-ok">Simpan Dokumen</button></div>');
  $('#q-t', m).onchange = function (e) { $('#q-j', m).value = e.target.value === 'Invoice' ? addDays(today(), 7) : ''; };
  $('#q-k', m).onchange = function (e) { var f = ST.items.filter(function (i) { return i.klien === e.target.value; })[0]; if (f) { kode = f.kode; if (!$('#q-e', m).value) $('#q-e', m).value = f.email; } else kode = ''; };
  $('#q-ok', m).onclick = function (e) { run(e.target, function () { return api('docSave', { tipe: $('#q-t', m).value, kode: kode, klien: $('#q-k', m).value, email: $('#q-e', m).value, skema: $('#q-s', m).value, jatuh_tempo: $('#q-j', m).value, harga_awal: $('#q-a', m).value, harga_deal: $('#q-d', m).value, harga_lanjut: $('#q-l', m).value }).then(function (r) { m.close(); toast('Dokumen ' + r.no + ' disimpan.'); return load().then(function () { show('billing'); docView(r.no); }); }); }); };
}
function docView(n) {
  var d = findDoc(n); if (!d) return; var v = dv(d), isInv = d.tipe === 'Invoice';
  var m = modal(mhead(esc(d.no) + ' · ' + d.tipe + ' ' + esc(d.klien), '<span class="bd ' + v.c + '">' + esc(v.t) + '</span>' + (d.jatuh_tempo ? ' · jatuh tempo ' + esc(d.jatuh_tempo) : '')) + '<div class="mb"><div class="doc"><div class="dh"><div class="logo">' + (B.logo ? '<img alt="" src="' + esc(B.logo) + '">' : SHIELD) + '</div><div><b>' + esc(B.nama || 'Next One') + '</b><div class="sub">' + esc((ST.profil.pt_alamat || '') + (ST.profil.pt_npwp ? ' · NPWP ' + ST.profil.pt_npwp : '')) + '</div></div></div>' +
    '<table><tr><td class="sub">Kepada</td><td class="r"><b>' + esc(d.klien) + '</b></td></tr><tr><td class="sub">Skema</td><td class="r">' + esc(d.skema) + '</td></tr><tr><td class="sub">Harga awal</td><td class="r">' + rp(d.harga_awal) + '</td></tr><tr><td class="sub">Harga deal</td><td class="r"><b>' + rp(d.harga_deal) + '</b></td></tr><tr><td class="sub">' + (d.skema === 'Beli License' ? 'Maintenance' : 'Perpanjangan') + '</td><td class="r">' + lanjutTxt(d.skema, d.harga_lanjut) + '</td></tr></table>' + (d.catatan ? '<div class="sub" style="margin-top:8px">' + esc(d.catatan) + '</div>' : '') + '</div></div>' +
    '<div class="mf">' + (isInv && d.status !== 'Lunas' && d.status !== 'Dibatalkan' ? '<button class="btn" id="v-lunas" style="margin-right:auto"><span class="mi" style="font-size:16px">check</span>Tandai Lunas</button>' : '') + '<button class="btn" data-x>Tutup</button><button class="btn p" id="v-send"><span class="mi" style="font-size:16px">mail</span>' + (isInv ? 'Kirim Reminder' : 'Kirim Penawaran') + '</button></div>');
  $('#v-send', m).onclick = function (e) { run(e.target, function () { return api('docSend', { no: n }).then(function () { m.close(); toast('Dokumen dikirim.'); return load(); }); }); };
  var lu = $('#v-lunas', m); if (lu) lu.onclick = function (e) { run(e.target, function () { return api('docStatus', { no: n, status: 'Lunas' }).then(function () { m.close(); toast('Ditandai lunas.'); return load(); }); }); };
}

/* ---------- notifikasi ---------- */
function notifModal() {
  var L = notifItems();
  var m = modal(mhead('Notifikasi Kontrak', 'Trial dan lisensi yang perlu ditindaklanjuti') + '<div class="mb">' + (L.length ? L.map(function (x) {
    var t = x.kondisi === 'Kedaluwarsa' ? 'Kontrak kedaluwarsa · Perlu renewal' : x.kondisi === 'Trial' ? 'Trial berakhir ' + x.sisa + ' hari lagi' : 'Habis kontrak ' + x.sisa + ' hari lagi';
    return '<div class="nitem"><div><b>' + esc(x.klien) + '</b><div class="sub">' + t + ' · ' + esc(x.tipe) + '</div></div><div class="row" style="flex-wrap:nowrap">' + (x.tipe === 'Trial' ? '<button class="ib" data-a="cv" data-k="' + esc(x.kode) + '" title="Konversi trial"><span class="mi">upgrade</span></button>' : '<button class="ib" data-a="rem" data-k="' + esc(x.kode) + '" title="Kirim reminder"><span class="mi">mail</span></button><button class="ib" data-a="ren" data-k="' + esc(x.kode) + '" title="Renewal"><span class="mi">autorenew</span></button>') + '</div></div>';
  }).join('') : '<div class="empty">Tidak ada notifikasi.</div>') + '</div><div class="mf"><button class="btn" data-x>Tutup</button></div>');
  m.addEventListener('click', function (e) { if (e.target.closest('[data-a]')) m.close(); });
}

/* ---------- event ---------- */
function init() {
  applyBrand();
  ['storage', 'log', 'aktivitas', 'profil'].forEach(function (v) { var p = $('#p-' + v); var b = document.createElement('button'); b.className = 'btn sm m-only'; b.dataset.go = 'more'; b.innerHTML = '<span class="mi" style="font-size:16px">arrow_back</span>Lainnya'; p.insertBefore(b, p.firstChild); });
  $('#lg-go').onclick = doLogin; $('#pw').onkeydown = function (e) { if (e.key === 'Enter') doLogin(); };
  $('#pw-eye').onclick = function () { var p = $('#pw'), s = p.type === 'password'; p.type = s ? 'text' : 'password'; this.firstChild.textContent = s ? 'visibility_off' : 'visibility'; };
  $$('.js-theme').forEach(function (b) { b.onclick = function () { setTheme(!document.documentElement.classList.contains('dark')); }; });
  $('#b-copy').onclick = function () { copy(ST.url); var i = $('#b-copyi'); i.textContent = 'check'; setTimeout(function () { i.textContent = 'link'; }, 1500); };
  $('#b-new').onclick = createLic; $('#b-notif').onclick = notifModal; $('#b-prof').onclick = function () { show('profil'); }; $('#b-out').onclick = logout;
  $$('.tab').forEach(function (t) { t.onclick = function () { show(t.dataset.v); }; });
  $$('.bnav button').forEach(function (t) { t.onclick = function () { show(t.dataset.v); }; });
  var qt; $('#q').oninput = function (e) { var v = e.target.value; clearTimeout(qt); qt = setTimeout(function () { F.q = v; F.pg = 1; renderLic(); }, 120); };
  $$('#seg button').forEach(function (b) { b.onclick = function () { F.st = b.dataset.st; F.pg = 1; renderLic(); }; });
  $('#ty').onchange = function (e) { F.ty = e.target.value; F.pg = 1; renderLic(); };
  $('#per').onchange = function (e) { F.per = Number(e.target.value); F.pg = 1; renderLic(); };
  $('#pg-prev').onclick = function () { F.pg--; renderLic(); }; $('#pg-next').onclick = function () { F.pg++; renderLic(); };
  $('#x-lic').onclick = function () { csv('lisensi', ['Kode', 'Klien', 'PIC', 'Telepon', 'Email', 'Paket', 'Tipe', 'Maks karyawan', 'Harga awal', 'Harga deal', 'Perpanjangan/maint', 'Berlaku sampai', 'Kondisi', 'Instalasi', 'Cek terakhir', 'Versi'], filt().map(function (x) { return [x.kode, x.klien, x.pic, x.telepon, x.email, x.paket, x.tipe, x.maks_karyawan, x.harga_awal, x.harga_deal, x.harga_lanjut, x.berlaku_sampai || 'Selamanya', x.kondisi, x.jml_instalasi + '/' + x.maks_instalasi, x.cek_terakhir, x.versi]; })); };
  $$('#dseg button').forEach(function (b) { b.onclick = function () { DF = b.dataset.df; renderBilling(); }; });
  $('#d-quo').onclick = function () { docForm({ tipe: 'Penawaran' }); }; $('#d-inv').onclick = function () { docForm({ tipe: 'Invoice' }); };
  $('#pk-add').onclick = function () { editPaket(null); }; $('#x-log').onclick = exportLog;
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); show(g.dataset.go); return; }
    var a = e.target.closest('[data-a]'); if (!a) return; var k = a.dataset.k, n = a.dataset.n, t = a.dataset.a;
    if (t === 'copy') copy(k); else if (t === 'dt') detail(k); else if (t === 'inv') docForm({ tipe: 'Invoice', kode: k }); else if (t === 'quo') docForm({ tipe: 'Penawaran', kode: k });
    else if (t === 'rem') remind(k, a); else if (t === 'ren') renewal(k); else if (t === 'cv') convertTrial(k); else if (t === 'react') reactivate(k, a);
    else if (t === 'dv') docView(n); else if (t === 'pk-edit') editPaket(Number(a.dataset.i));
    else if (t === 'd2i') run(a, function () { return api('docToInvoice', { no: n }).then(function (r) { toast('Invoice ' + r.no + ' dibuat.'); return load().then(function () { docView(r.no); }); }); });
    else if (t === 'dsend') { var d = findDoc(n); if (confirm('Kirim reminder ' + n + ' ke ' + (d && d.email ? d.email : 'email klien') + '?')) run(a, function () { return api('docSend', { no: n }).then(function () { toast('Reminder dikirim.'); return load(); }); }); }
    else if (t === 'dren') { var d2 = findDoc(n); if (d2 && d2.kode) renewal(d2.kode); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var s = $$('.scrim'); if (s.length) s[s.length - 1].remove(); } });
  $('#srv-ch').onclick = function (e) { e.preventDefault(); var w = $('#srv-wrap'); w.dataset.open = w.hidden ? '1' : ''; w.hidden = !w.hidden; if (!w.hidden) $('#srv').focus(); };
  var ip; window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ip = e; $('#b-install').hidden = false; });
  $('#b-install').onclick = function () { if (ip) { ip.prompt(); ip = null; $('#b-install').hidden = true; } };
  window.addEventListener('appinstalled', function () { $('#b-install').hidden = true; });
  var off = function () { $('#ofl').hidden = navigator.onLine !== false; }; window.addEventListener('online', off); window.addEventListener('offline', off); off();
  if ('serviceWorker' in navigator && /^https:|localhost/.test(location.protocol + location.hostname)) navigator.serviceWorker.register('sw.js').catch(function () { });
  fetchBrand();
  if (TOKEN && apiUrl()) load().catch(function (e) { if (navigator.onLine === false) { toast(e.message, true); } else endSession(); }); else showLogin();
}
init();
})();
