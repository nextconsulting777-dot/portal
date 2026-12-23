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
  $$('.js-mark').forEach(function (e) {   // logo utama Next.ONE; bila PT mengunggah logo sendiri, logo itu yang tampil
    var big = e.dataset.size === 'xl';
    e.className = 'js-mark ' + (B.logo ? 'logo' + (big ? ' xl' : '') : 'wordmark' + (big ? ' big' : ''));
    e.innerHTML = B.logo ? '<img alt="' + esc(n) + '" src="' + esc(B.logo) + '">' : '<img alt="Next.ONE" src="icons/logo-horizontal.png">';
  });
  var bsm = $('.hdr .bsm'); if (bsm) bsm.style.display = B.logo ? '' : 'none';
  var nb = $('#nobrand'); if (nb) nb.hidden = !!B.nama;
}

/* ---------- sesi ---------- */
function showLogin() { srvUi(); $('#app').hidden = true; $('#login').hidden = false; $('#pw').value = ''; setTimeout(function () { $('#pw').focus(); }, 50); }
function showApp() { $('#login').hidden = true; $('#app').hidden = false; }
function endSession() { TOKEN = ''; lsSet('lic_t', ''); showLogin(); }
function srvOk(u) { return /^https:\/\/script\.google\.com\/(macros|a\/macros\/[^\/]+|a\/[^\/]+\/macros)\/s\/[A-Za-z0-9_\-]+\/exec$/.test(u); }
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
function webBase() { return /^https:$/.test(location.protocol) ? location.origin + location.pathname.replace(/[^\/]*$/, '') : ''; }
function load() {
  return api('list', { web: webBase() }).then(function (d) {
    ST = d; var p = d.profil || {};
    B = { nama: p.pt_nama || '', singkatan: p.pt_singkatan || '', email: p.pt_email_support || '', logo: p.pt_logo || '', ver: d.ver, tahun: d.tahun };
    lsSet('lic_brand', JSON.stringify({ nama: B.nama, singkatan: B.singkatan, email: B.email, logo: B.logo, ver: B.ver, tahun: B.tahun }));
    applyBrand(); showApp(); draw(); route();
  });
}

/* ---------- navigasi ---------- */
var SUBV = { storage: 1, log: 1, aktivitas: 1, profil: 1, email: 1, bayar: 1 };
function show(v) {
  VIEW = v;
  if (v !== 'detail' && location.hash.indexOf('#klien-') === 0) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } }
  $$('.panel').forEach(function (p) { p.hidden = p.id !== 'p-' + v; });
  $$('.tab').forEach(function (t) { var on = t.dataset.v === v || (v === 'detail' && t.dataset.v === 'lisensi'); t.classList.toggle('on', on); t.setAttribute('aria-selected', on); });
  $$('.bnav button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v || (v === 'detail' && b.dataset.v === 'lisensi') || (b.dataset.v === 'more' && SUBV[v])); });
  if (v === 'detail') renderDetail(); if (v === 'log') loadLog(); if (v === 'aktivitas') loadAkt(); if (v === 'profil') renderProfil(); if (v === 'email') renderEmail(); if (v === 'bayar') renderBayar(); if (v === 'more') renderMore(); if (v === 'storage') renderStorage(); if (v === 'billing') renderBilling(); if (v === 'paket') renderPaket();
  window.scrollTo(0, 0);
}
function draw() {
  var y = window.scrollY || 0;
  renderStats(); renderLic(); renderBadges();
  if (VIEW === 'billing') renderBilling(); if (VIEW === 'paket') renderPaket(); if (VIEW === 'storage') renderStorage(); if (VIEW === 'profil') renderProfil(); if (VIEW === 'more') renderMore();
  show(VIEW); window.scrollTo(0, y);
}
function renderBadges() {
  var rem = ST.dokumen.filter(function (d) { return dv(d).k === 'reminder'; }).length, nb = $('#n-bill'); nb.textContent = rem; nb.hidden = !rem;
  var nc = notifItems().length, d = $('#b-nc'); d.textContent = nc; d.hidden = !nc;
}
function notifItems() { return ST.items.filter(function (x) { return x.kondisi === 'Segera Berakhir' || x.kondisi === 'Kedaluwarsa' || (x.kondisi === 'Trial' && x.sisa !== null && x.sisa <= 3); }); }

/* ---------- lisensi ---------- */
function validK(x) { return x.kondisi === 'Aktif' || x.kondisi === 'Segera Berakhir' || x.kondisi === 'Trial'; }
function mrrOf(x) { if (x.kondisi !== 'Aktif' && x.kondisi !== 'Segera Berakhir') return 0; if (x.tipe === 'Langganan') return x.harga_deal || x.harga_awal || 0; if (x.tipe === 'Beli License') return (x.harga_lanjut || 0) / 12; return 0; }
function renderStats() {
  var I = ST.items, c = function (k) { return I.filter(function (x) { return x.kondisi === k; }).length; }, mrr = 0;
  I.forEach(function (x) { mrr += mrrOf(x); });
  $('#s-tot').textContent = I.length; $('#s-akt').textContent = I.filter(validK).length; $('#s-seg').textContent = c('Segera Berakhir'); $('#s-exp').textContent = c('Kedaluwarsa');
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
function acts(x) { return acts0(x) + '<button class="ib sm danger" data-a="del" data-k="' + esc(x.kode) + '" title="Hapus lisensi" aria-label="Hapus lisensi"><span class="mi">delete</span></button>'; }
function acts0(x) {
  var k = esc(x.kode), b = function (a, ic, t) { return '<button class="ib sm" data-a="' + a + '" data-k="' + k + '" title="' + t + '" aria-label="' + t + '"><span class="mi">' + ic + '</span></button>'; };
  var h = '';
  if (x.kondisi === 'Dicabut') return h + b('react', 'check_circle', 'Aktifkan kembali');
  if (x.tipe === 'Trial') return h + b('quo', 'request_quote', 'Buat penawaran') + b('cv', 'upgrade', 'Konversi trial');
  if (x.tipe === 'Beli License' && !x.berlaku_sampai) return h + b('inv', 'receipt_long', 'Buat invoice');
  return h + (x.kondisi === 'Aktif' ? b('inv', 'receipt_long', 'Buat invoice') : b('rem', 'notifications_active', 'Kirim reminder')) + b('ren', 'autorenew', 'Renewal');
}
function filt() {
  var q = F.q.toLowerCase().trim();
  return ST.items.filter(function (x) {
    var st = F.st === 'semua' || (F.st === 'aktif' && validK(x)) || (F.st === 'trial' && x.kondisi === 'Trial') || (F.st === 'seg' && x.kondisi === 'Segera Berakhir') || (F.st === 'mrr' && mrrOf(x) > 0) ||
      (F.st === '30' && x.status === 'Aktif' && x.sisa !== null && x.sisa >= 0 && x.sisa <= 30) || (F.st === 'kedaluwarsa' && x.kondisi === 'Kedaluwarsa') || (F.st === 'dicabut' && x.kondisi === 'Dicabut');
    var ty = F.ty === 'semua' || x.tipe === F.ty;
    return st && ty && (!q || (x.kode + ' ' + x.klien + ' ' + x.pic + ' ' + x.email + ' ' + x.telepon + ' ' + x.paket).toLowerCase().indexOf(q) >= 0);
  });
}
function setFilter(st) { F.st = st; F.ty = 'semua'; F.q = ''; F.pg = 1; $('#q').value = ''; $('#ty').value = 'semua'; renderLic(); var t = $('.tcard'); if (t && t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function renderLic() {
  $$('#seg button').forEach(function (b) { b.classList.toggle('on', b.dataset.st === F.st); });
  $$('.stat[data-sf]').forEach(function (b) { b.classList.toggle('on', b.dataset.sf === F.st); });
  var rows = filt(), pages = Math.max(1, Math.ceil(rows.length / F.per)); if (F.pg > pages) F.pg = pages;
  var cut = rows.slice((F.pg - 1) * F.per, F.pg * F.per);
  $('#lic-body').innerHTML = cut.length ? cut.map(function (x) {
    return '<tr data-k="' + esc(x.kode) + '"><td><b>' + esc(x.klien) + '</b><div class="sub">' + esc(x.pic || '—') + (x.telepon ? ' · ' + esc(x.telepon) : '') + '</div></td>' +
      '<td><span class="mono">' + esc(x.kode) + '</span><button class="ib sm" data-a="copy" data-k="' + esc(x.kode) + '" title="Salin kode" aria-label="Salin kode"><span class="mi">content_copy</span></button></td>' +
      '<td><b>' + esc(x.paket) + '</b>' + tipeChip(x) + '<div class="sub">' + x.maks_karyawan + ' karyawan · ' + x.jml_instalasi + '/' + x.maks_instalasi + (x.fitur ? ' · Menu khusus' : '') + '</div></td>' +
      '<td>' + hargaCell(x) + '</td><td>' + kondChip(x) + '<div class="sub">' + esc(x.berlaku_sampai || 'Selamanya') + '</div></td><td class="act">' + acts(x) + '</td></tr>';
  }).join('') : '<tr><td colspan="6" class="empty">Belum ada lisensi yang cocok. Tekan “+ Lisensi” untuk membuat.</td></tr>';
  $('#lic-cards').innerHTML = cut.length ? cut.map(function (x) {
    var deal = x.harga_deal || x.harga_awal, hr, rt = '';
    if (x.tipe === 'Trial') { hr = '<b>Gratis · 14 Hari</b>'; rt = 'Lanjut ' + rps(x.harga_lanjut || x.harga_awal) + '/bln'; }
    else if (!deal) hr = '<span class="sub">Harga belum diisi</span>';
    else { hr = '<b>' + rps(deal) + '</b>' + (x.harga_awal > deal ? ' <s>' + rps(x.harga_awal) + '</s>' : ''); rt = x.tipe === 'Beli License' ? (x.harga_lanjut > 0 ? 'Maint. ' + rps(x.harga_lanjut) + '/thn' : '') : 'Lanjut ' + rps(x.harga_lanjut || deal) + '/bln'; }
    return '<div class="lc" data-k="' + esc(x.kode) + '"><div class="t"><div><b>' + esc(x.klien) + '</b><div class="sub">' + esc(x.paket) + ' · ' + x.maks_karyawan + '</div></div>' + kondChip(x) + '</div>' +
      '<div class="k"><span class="mono">' + esc(x.kode) + '</span>' + tipeChip(x) + '</div><div class="pr"><div>' + hr + '</div><div class="sub">' + rt + '</div></div>' +
      '<div class="bt2"><span>' + esc(x.berlaku_sampai || 'Selamanya') + '</span><span>' + acts(x) + '</span></div></div>';
  }).join('') : '<div class="empty">Belum ada lisensi yang cocok. Tekan “+ Lisensi” untuk membuat.</div>';
  $('#pg-sum').textContent = rows.length + ' dari ' + ST.items.length;
  $('#pg-prev').disabled = F.pg <= 1; $('#pg-next').disabled = F.pg >= pages;
}

/* ---------- billing: penawaran, invoice & pembayaran ---------- */
function sisaOf(d) { return Math.max(0, (d.harga_deal || 0) - (d.dibayar || 0)); }
function openInv(d) { return d.tipe === 'Invoice' && d.status !== 'Lunas' && d.status !== 'Dibatalkan'; }
function dv(d) {
  if (d.tipe === 'Invoice') {
    if (d.status === 'Lunas') return { c: 'ok', t: 'Lunas' }; if (d.status === 'Dibatalkan') return { c: 'nu', t: 'Dibatalkan' };
    var part = d.dibayar > 0;
    if (d.jatuh_tempo) { var s = diff(today(), d.jatuh_tempo); if (s < 0) return { c: 'er', t: 'Jatuh Tempo', k: 'reminder' }; if (s <= 7) return { c: 'wn', t: 'H-' + s + (part ? ' · Sebagian' : ' Reminder'), k: 'reminder' }; }
    return part ? { c: 'wn', t: 'Dibayar Sebagian' } : { c: 'nu', t: d.status };
  }
  return { c: d.status === 'Disetujui' ? 'ok' : 'nu', t: d.status };
}
function lanjutTxt(skema, v) { return skema === 'Beli License' ? (v > 0 ? 'Maint. ' + rp(v) + '/thn' : '—') : rp(v) + '/bln'; }
function vaNo(d) { var p = ((ST.bayar || {}).va) || {}, m = /^INV-(\d{4})-(\d+)$/.exec(d.no || ''); return m && p.prefix ? p.prefix + m[1].slice(2) + ('0000' + m[2]).slice(-4) : ''; }
function payCell(d) {
  if (d.tipe !== 'Invoice') return '<span class="sub">—</span>';
  var tot = d.harga_deal || 0, paid = d.dibayar || 0, pc = tot ? Math.min(100, Math.round(paid / tot * 100)) : 0;
  return '<div class="prog ' + (paid > 0 && paid < tot ? 'wn' : '') + '" style="min-width:110px"><i style="width:' + pc + '%"></i></div><span class="sub">' + rp(paid) + ' / ' + rp(tot) + '</span>';
}
function docActs(d) {
  var v = dv(d), ib = function (a, ic, t, cls) { return '<button class="ib sm ' + (cls || '') + '" data-a="' + a + '" data-n="' + esc(d.no) + '" title="' + t + '" aria-label="' + t + '"><span class="mi">' + ic + '</span></button>'; }, h = '';
  if (d.tipe === 'Penawaran' && d.status !== 'Disetujui' && d.status !== 'Dibatalkan') h += ib('d2i', 'receipt_long', 'Jadikan invoice');
  if (openInv(d)) h += ib('dpay', 'payments', 'Catat pembayaran') + ib('dlink', 'link', 'Salin link pembayaran');
  if (d.status !== 'Lunas' && d.status !== 'Dibatalkan') h += ib('dsend', 'send', d.tipe === 'Penawaran' ? 'Kirim penawaran' : v.k === 'reminder' ? 'Kirim reminder' : 'Kirim invoice');
  if (v.k === 'reminder' && d.kode && find(d.kode)) h += ib('dren', 'autorenew', 'Renewal');
  return h + ib('ddel', 'delete', 'Hapus dokumen', 'danger');
}
function renderBilling() {
  var td = today(), ym = td.slice(0, 7), belum = 0, nb = 0, telat = 0, nt = 0, bulan = 0, nbulan = 0, pen = 0;
  ST.dokumen.forEach(function (d) {
    if (openInv(d)) { var s = sisaOf(d); belum += s; nb++; if (d.jatuh_tempo && d.jatuh_tempo < td) { telat += s; nt++; } }
    if (d.tipe === 'Penawaran' && (d.status === 'Draft' || d.status === 'Terkirim')) pen++;
  });
  (ST.pembayaran || []).forEach(function (p) { if (String(p.waktu).slice(0, 7) === ym) { bulan += p.jumlah; nbulan++; } });
  $('#b-belum').textContent = rp(belum); $('#b-belum-n').textContent = nb + ' invoice'; $('#b-telat').textContent = rp(telat); $('#b-telat-n').textContent = nt + ' invoice';
  $('#b-bulan').textContent = rp(bulan); $('#b-bulan-n').textContent = nbulan + ' pembayaran'; $('#b-pen').textContent = pen;
  $$('#dseg button').forEach(function (b) { b.classList.toggle('on', b.dataset.df === DF); });
  $$('.stat[data-bf]').forEach(function (b) { b.classList.toggle('on', b.dataset.bf === DF); });
  var rows = ST.dokumen.filter(function (d) {
    return DF === 'semua' || (DF === 'penawaran' && d.tipe === 'Penawaran') || (DF === 'invoice' && d.tipe === 'Invoice') || (DF === 'belum' && openInv(d)) ||
      (DF === 'telat' && openInv(d) && d.jatuh_tempo && d.jatuh_tempo < td) || (DF === 'lunas' && d.tipe === 'Invoice' && d.status === 'Lunas') || (DF === 'bulan' && d.tipe === 'Invoice' && String(d.tgl_bayar).slice(0, 7) === ym);
  });
  $('#doc-body').innerHTML = rows.length ? rows.map(function (d) {
    var v = dv(d);
    return '<tr data-n="' + esc(d.no) + '"><td><b class="mono">' + esc(d.no) + '</b> · ' + d.tipe + '<div>' + esc(d.klien) + '</div></td><td>' + esc(d.skema) + '</td><td class="r"><b>' + rp(d.harga_deal) + '</b></td><td>' + payCell(d) + '</td><td>' + esc(d.jatuh_tempo || '—') + '</td><td><span class="bd ' + v.c + '">' + esc(v.t) + '</span></td><td class="r" style="white-space:nowrap">' + docActs(d) + '</td></tr>';
  }).join('') : '<tr><td colspan="7" class="empty">Tidak ada dokumen pada filter ini.</td></tr>';
  $('#doc-cards').innerHTML = rows.length ? rows.map(function (d) {
    var v = dv(d);
    return '<div class="lc" data-n="' + esc(d.no) + '"><div class="t"><div><b class="mono">' + esc(d.no) + '</b> · ' + d.tipe + '<div>' + esc(d.klien) + '</div></div><span class="bd ' + v.c + '">' + esc(v.t) + '</span></div><div class="pr"><div><b>' + rps(d.harga_deal) + '</b><div class="sub">' + esc(d.skema) + (d.jatuh_tempo ? ' · JT ' + esc(d.jatuh_tempo) : '') + '</div></div></div>' + (d.tipe === 'Invoice' ? '<div style="margin-top:8px">' + payCell(d) + '</div>' : '') + '<div class="btns">' + docActs(d) + '</div></div>';
  }).join('') : '<div class="empty">Tidak ada dokumen pada filter ini.</div>';
}

/* ---------- paket ---------- */
function paketUse(n, all) { return ST.items.filter(function (x) { return x.paket === n && (all || (x.kondisi !== 'Dicabut' && x.kondisi !== 'Kedaluwarsa')); }).length; }
function renderPaket() {
  var names = {}; ST.fitur.forEach(function (f) { names[f[0]] = f[1]; });
  $('#pk-grid').innerHTML = ST.paket.length ? ST.paket.map(function (p, i) {
    var ks = p.fitur ? p.fitur.split(',') : ST.fitur.map(function (f) { return f[0]; });
    var ft = ks.length === ST.fitur.length ? 'Seluruh ' + ks.length + ' fitur HRIS' : ks.length <= 3 ? ks.map(function (k) { return names[k] || k; }).join(', ') : ks.length + ' fitur HRIS';
    return '<div class="card pk"><h3>' + esc(p.nama) + '</h3><div class="sub">Maks. ' + p.maks_karyawan + ' karyawan</div><div class="pr">' + rp(p.harga_bulanan) + ' <small>/bulan</small></div><div>' + esc(ft) + '</div><div class="sub">' + paketUse(p.nama) + ' klien aktif</div><div class="row"><button class="btn" data-a="pk-edit" data-i="' + i + '">Ubah Paket</button><button class="ib danger" data-a="pk-del" data-i="' + i + '" title="Hapus paket" aria-label="Hapus paket"><span class="mi">delete</span></button></div></div>';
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
  var all = ST.items.map(function (x) { x._pc = x.drive_kuota_gb > 0 ? Math.round(x.drive_pakai_gb / x.drive_kuota_gb * 100) : -1; return x; }).sort(function (a, b) { return b._pc - a._pc || String(a.klien).localeCompare(b.klien); });
  var rep = all.filter(function (x) { return x._pc >= 0; }), tu = 0, tk = 0, hi = 0; rep.forEach(function (x) { tu += x.drive_pakai_gb; tk += x.drive_kuota_gb; if (x._pc >= 80) hi++; });
  var big = tk >= 1000, f = function (n) { return big ? (Math.round(n / 10) / 100).toString().replace('.', ',') : gb(n); };
  $('#st-stats').innerHTML = '<div class="card stat"><span class="sl">Total Terpakai<span class="mi">hard_drive</span></span><b>' + (rep.length ? f(tu) + ' / ' + f(tk) + ' ' + (big ? 'TB' : 'GB') : '—') + '</b></div>' +
    '<div class="card stat"><span class="sl">Drive ≥80%<span class="mi wn">warning</span></span><b>' + hi + '</b></div>' +
    '<div class="card stat"><span class="sl">Sudah melaporkan<span class="mi ok">cloud_done</span></span><b>' + rep.length + ' / ' + all.length + ' klien</b></div>';
  $('#st-body').innerHTML = all.length ? all.map(function (x) {
    if (x._pc < 0) return '<tr data-k="' + esc(x.kode) + '"><td><b>' + esc(x.klien) + '</b><div class="sub mono">' + esc(x.kode) + '</div></td><td class="sub">Belum melaporkan pemakaian Drive</td><td class="sub">' + esc(ago(x.cek_terakhir)) + '</td><td><span class="bd nu">Belum ada data</span></td></tr>';
    var c = x._pc >= 90 ? 'er' : x._pc >= 80 ? 'wn' : '';
    return '<tr data-k="' + esc(x.kode) + '"><td><b>' + esc(x.klien) + '</b><div class="sub mono">' + esc(x.drive_id || x.kode) + '</div></td><td><div class="prog ' + c + '"><i style="width:' + Math.min(100, x._pc) + '%"></i></div><span class="sub">' + gb(x.drive_pakai_gb) + ' / ' + gb(x.drive_kuota_gb) + ' GB · ' + x._pc + '%</span></td><td class="sub">' + esc(ago(x.cek_terakhir)) + '</td><td><span class="bd ' + (c || 'ok') + '">' + (x._pc >= 90 ? 'Kritis' : x._pc >= 80 ? 'Hampir Penuh' : 'Normal') + '</span></td></tr>';
  }).join('') : '<tr><td colspan="4" class="empty">Belum ada klien.</td></tr>';
}
var DRIVE_SNIP = "/* Tambahkan di License.gs aplikasi klien Next One */\nfunction driveInfo_() {\n  try {\n    var GB = 1073741824;\n    return {\n      id: Session.getEffectiveUser().getEmail(),\n      pakai_gb: Math.round(DriveApp.getStorageUsed() / GB * 100) / 100,\n      kuota_gb: Math.round(DriveApp.getStorageLimit() / GB * 100) / 100\n    };\n  } catch (e) { return null; }\n}\n\n/* Lalu pada body POST validasi ke License Server, tambahkan field drive: */\n/* { key: ..., domain: ..., version: ..., url: ..., drive: driveInfo_() } */";
function driveGuide() {
  var m = modal(mhead('Panduan koneksi Storage Drive', 'Data Drive hanya terisi bila aplikasi klien ikut mengirimnya.') + '<div class="mb"><p style="margin:12px 0 0">Validasi lisensi saat ini hanya mengirim kode, ID instalasi, versi, dan link aplikasi. Karena itu klien yang sudah terhubung tetap tampil <b>“Belum melaporkan”</b> sampai aplikasinya mengirim pemakaian Drive.</p>' +
    '<ol style="margin:12px 0 0;padding-left:20px;line-height:22px"><li>Buka proyek Apps Script <b>aplikasi klien</b> (file <span class="mono">License.gs</span>).</li><li>Tempel fungsi di bawah, lalu tambahkan <span class="mono">drive: driveInfo_()</span> pada data yang dikirim saat validasi.</li><li>Di <span class="mono">appsscript.json</span> klien, pastikan ada izin <span class="mono">drive.readonly</span> dan <span class="mono">userinfo.email</span>, lalu deploy versi baru.</li><li>Setelah klien memvalidasi lagi (otomatis tiap hari, atau tombol Validasi Ulang), datanya muncul di sini.</li></ol>' +
    '<div class="code" id="dg-code"></div></div><div class="mf"><button class="btn" data-x>Tutup</button><button class="btn p" id="dg-copy"><span class="mi">content_copy</span>Salin kode</button></div>', 'w');
  $('#dg-code', m).textContent = DRIVE_SNIP; $('#dg-copy', m).onclick = function () { copy($('#dg-code', m).textContent); };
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
    '<div class="card" style="padding:16px"><div class="btns"><button class="btn" id="m-log"><span class="mi">download</span>Ekspor Log Validasi CSV</button><button class="btn" data-go="bayar"><span class="mi">account_balance_wallet</span>Metode Pembayaran</button><button class="btn" data-go="email"><span class="mi">mail</span>Template Email</button><button class="btn" data-go="log"><span class="mi">fact_check</span>Log Validasi</button><button class="btn" data-go="aktivitas"><span class="mi">history</span>Aktivitas</button><button class="btn d" id="m-out"><span class="mi">logout</span>Keluar</button></div></div>';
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

/* ---------- detail klien (halaman, bukan pop-up) ---------- */
var DK = '', PUSHED = false;
function openDetail(k) { if (!find(k)) return; DK = k; PUSHED = true; try { location.hash = 'klien-' + k; } catch (e) { } show('detail'); }
function closeDetail() { if (PUSHED && history.length > 1) { PUSHED = false; history.back(); } else show('lisensi'); }
function route() {
  var m = /^#klien-(SHR-[A-Z0-9-]+)$/.exec(location.hash);
  if (m && find(m[1])) { if (VIEW !== 'detail' || DK !== m[1]) { DK = m[1]; show('detail'); } }
  else if (VIEW === 'detail') show('lisensi');
}
function initial(s) { return (String(s || '?').replace(/^(PT|CV|UD)\.?\s+/i, '').trim().charAt(0) || '?').toUpperCase(); }
function renderDetail() {
  var x = find(DK);
  if (!x) { show('lisensi'); return; }
  var names = {}; ST.fitur.forEach(function (f) { names[f[0]] = f[1]; });
  var wa = waNum(x.telepon), dated = !!x.berlaku_sampai, deal = x.harga_deal || x.harga_awal, beli = x.tipe === 'Beli License';
  var sisaTxt = !dated ? 'Tanpa batas waktu' : x.sisa < 0 ? 'Lewat ' + (-x.sisa) + ' hari' : x.sisa === 0 ? 'Berakhir hari ini' : x.sisa + ' hari lagi';
  var row = function (a, ic, t, cls) { return '<button class="arow ' + (cls || '') + '" data-dx="' + a + '"><span class="mi">' + ic + '</span>' + t + '<span class="mi ch">chevron_right</span></button>'; };
  var docs = ST.dokumen.filter(function (d) { return d.kode === x.kode || d.klien === x.klien; });
  var prim = x.tipe === 'Trial' ? '<button class="btn p" data-dx="cv"><span class="mi">upgrade</span>Konversi Trial</button>' : dated ? '<button class="btn p" data-dx="ren"><span class="mi">autorenew</span>Renewal</button>' : '';
  var drv = x.drive_kuota_gb > 0 ? (function () { var pc = Math.round(x.drive_pakai_gb / x.drive_kuota_gb * 100), c = pc >= 90 ? 'er' : pc >= 80 ? 'wn' : ''; return '<div class="card sec"><h3>Storage Drive</h3><div class="prog ' + c + '"><i style="width:' + Math.min(100, pc) + '%"></i></div><div class="sub">' + gb(x.drive_pakai_gb) + ' dari ' + gb(x.drive_kuota_gb) + ' GB terpakai · ' + pc + '%' + (x.drive_id ? ' · ' + esc(x.drive_id) : '') + '</div></div>'; })() : '';
  $('#dt-box').innerHTML =
    '<div class="panel"><button class="back" data-dx="back"><span class="mi">arrow_back</span>Semua lisensi</button>' +
    '<div class="card dh-hero"><div class="dh-id"><div class="avt">' + esc(initial(x.klien)) + '</div><div style="min-width:0"><h2 class="dh-name">' + esc(x.klien) + '</h2><div class="dh-meta">' + kondChip(x) + tipeChip(x) + '<span class="mono">' + esc(x.kode) + '</span><button class="ib sm" data-dx="copy" title="Salin kode" aria-label="Salin kode"><span class="mi">content_copy</span></button></div></div></div>' +
    '<div class="row">' + (wa ? '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + encodeURIComponent('Halo ' + (x.pic || x.klien) + ', kami dari ' + (B.nama || 'Next One') + '. ') + '"><span class="mi">chat</span>WhatsApp</a>' : '') + prim + '</div></div>' +
    '<div class="kpis"><div class="card kpi"><span>Masa berlaku</span><b>' + esc(x.berlaku_sampai || 'Selamanya') + '</b><small>' + sisaTxt + '</small></div>' +
    '<div class="card kpi"><span>Harga deal</span><b>' + (x.tipe === 'Trial' ? 'Gratis' : deal ? rp(deal) : '—') + '</b><small>' + (x.harga_awal > deal && deal ? 'Awal ' + rp(x.harga_awal) : x.tipe === 'Trial' ? 'Trial 14 hari' : deal ? 'Sama dengan harga awal' : 'Belum diisi') + '</small></div>' +
    '<div class="card kpi"><span>' + (beli ? 'Maintenance' : 'Perpanjangan') + '</span><b>' + (x.harga_lanjut > 0 ? rp(x.harga_lanjut) : '—') + '</b><small>' + (x.harga_lanjut > 0 ? (beli ? 'per tahun' : 'per bulan') : 'Belum diisi') + '</small></div>' +
    '<div class="card kpi"><span>Instalasi</span><b>' + x.jml_instalasi + ' / ' + x.maks_instalasi + '</b><small>' + (x.versi ? 'Aplikasi v' + esc(x.versi) : 'Belum terpasang') + '</small></div></div>' +
    '<div class="dgrid"><div class="dcol">' +
    '<div class="card sec"><h3>Informasi lisensi</h3><div class="dl"><div><span>Paket</span><b>' + esc(x.paket) + ' · maks. ' + x.maks_karyawan + ' karyawan</b></div><div><span>Tipe</span><b>' + esc(x.tipe) + '</b></div><div><span>Terakhir aktif</span><b>' + (x.cek_terakhir ? esc(x.cek_terakhir) + ' · ' + esc(ago(x.cek_terakhir)) : 'Belum pernah') + '</b></div><div><span>Dibuat</span><b>' + esc(x.dibuat) + '</b></div><div><span>PIC</span><b>' + esc(x.pic || '—') + '</b></div><div><span>Kontak</span><b>' + esc([x.telepon, x.email].filter(Boolean).join(' · ') || '—') + '</b></div><div><span>Aplikasi klien</span><b>' + (x.link_app ? '<a target="_blank" rel="noopener" href="' + esc(x.link_app) + '">Buka aplikasi</a>' : '—') + '</b></div><div><span>Menu</span><b>' + (x.fitur ? 'Khusus klien ini' : 'Mengikuti paket') + '</b></div></div></div>' +
    '<div class="card sec"><h3>Fitur aktif <button class="btn sm" data-dx="menu"><span class="mi" style="font-size:16px">tune</span>Atur</button></h3><div class="chips" style="margin-top:0">' + ((x.fitur_efektif || []).map(function (f) { return '<span class="bd ok">' + esc(names[f] || f) + '</span>'; }).join('') || '<span class="sub">Belum ada fitur.</span>') + '</div></div>' +
    drv +
    '<div class="card sec"><h3>Penawaran &amp; Invoice <span class="row"><button class="btn sm" data-dx="quo">+ Penawaran</button><button class="btn sm" data-dx="inv">+ Invoice</button></span></h3>' +
    (docs.length ? docs.map(function (d) { var v = dv(d); return '<div class="mrow" data-dx="doc" data-n="' + esc(d.no) + '"><div><b class="mono">' + esc(d.no) + '</b><div class="sub">' + d.tipe + ' · ' + esc(d.skema) + '</div></div><div style="text-align:right"><b>' + rp(d.harga_deal) + '</b><div><span class="bd ' + v.c + '">' + esc(v.t) + '</span></div></div></div>'; }).join('') : '<div class="sub">Belum ada dokumen untuk klien ini.</div>') + '</div>' +
    '<div class="card sec"><h3>Data klien</h3><div class="g2" style="margin-top:-12px">' + fl('Nama PT / CV', inp('e-k', x.klien)) + fl('Nama PIC', inp('e-pic', x.pic)) + fl('Telepon / WhatsApp', inp('e-t', x.telepon, 'type="tel"')) + fl('Email', inp('e-e', x.email, 'type="email"')) + '</div>' +
    fl('Link aplikasi klien (https://script.google.com/…/exec)', inp('e-l', x.link_app)) + '<div class="g3">' + fl('Harga awal (Rp)', inp('e-a', x.harga_awal, 'type="number" min="0"')) + fl('Harga deal (Rp)', inp('e-d', x.harga_deal, 'type="number" min="0"')) + fl(beli ? 'Maintenance (Rp/thn)' : 'Perpanjangan (Rp/bln)', inp('e-n', x.harga_lanjut, 'type="number" min="0"')) + '</div>' + fl('Catatan', inp('e-c', x.catatan)) +
    '<div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn p" data-dx="save"><span class="mi">save</span>Simpan perubahan</button></div></div>' +
    '<div class="card sec"><h3>Riwayat aktivitas</h3><div id="dt-akt" class="sub">Memuat…</div></div>' +
    '</div><aside class="dcol side"><div class="card sec" style="padding:12px"><h3 style="padding:4px 10px 0;margin-bottom:6px">Tindakan</h3><div class="alist">' +
    (x.tipe === 'Trial' ? row('cv', 'upgrade', 'Konversi trial', 'p') : '') + (dated ? row('ren', 'autorenew', 'Renewal', x.tipe === 'Trial' ? '' : 'p') : '') + row('quo', 'request_quote', 'Buat penawaran') + row('inv', 'receipt_long', 'Buat invoice') + (dated ? row('rem', 'notifications_active', 'Kirim reminder') : '') + row('mail', 'mail', 'Kirim email kode') +
    '<hr>' + row('menu', 'tune', 'Atur menu &amp; fitur') + row('pk', 'inventory_2', 'Ganti paket') + (x.jml_instalasi ? row('unb', 'link_off', 'Lepas instalasi') : '') +
    '<hr>' + (x.status === 'Aktif' ? row('st', 'block', 'Cabut lisensi', 'd') : row('st', 'check_circle', 'Aktifkan kembali')) + row('del', 'delete', 'Hapus lisensi', 'd') +
    '</div></div></aside></div></div>';
  loadDetailAkt(x.kode);
}
function loadDetailAkt(k) {
  api('aktivitas').then(function (r) {
    var box = $('#dt-akt'); if (!box || DK !== k) return;
    var L = r.items.filter(function (a) { return a.kode === k; }).slice(0, 8);
    box.innerHTML = L.length ? '<ul class="tl">' + L.map(function (a) { return '<li><b>' + esc(a.aksi) + '</b><div class="sub">' + esc(a.waktu) + (a.perubahan ? ' · ' + esc(a.perubahan) : '') + '</div></li>'; }).join('') + '</ul>' : 'Belum ada aktivitas tercatat.';
  }).catch(function () { var box = $('#dt-akt'); if (box) box.textContent = 'Riwayat tidak bisa dimuat.'; });
}
function detailAct(a, btn) {
  var k = DK, x = find(k); if (!x) return;
  if (a === 'back') closeDetail();
  else if (a === 'copy') copy(k);
  else if (a === 'quo') docForm({ tipe: 'Penawaran', kode: k });
  else if (a === 'inv') docForm({ tipe: 'Invoice', kode: k });
  else if (a === 'rem') remind(k, btn);
  else if (a === 'ren') renewal(k);
  else if (a === 'cv') convertTrial(k);
  else if (a === 'menu') menuFitur(k);
  else if (a === 'pk') gantiPaket(k);
  else if (a === 'del') deleteLic(k, btn);
  else if (a === 'mail') { if (!x.email) return toast('Email klien belum diisi. Isi di bagian Data klien.', true); run(btn, function () { return api('email', { kode: k }).then(function () { toast('Kode dikirim ke ' + x.email); }); }); }
  else if (a === 'unb') { if (confirm('Lepas semua instalasi terikat pada ' + x.klien + '? Klien bisa memasang ulang kode ini di instalasi baru.')) run(btn, function () { return api('unbind', { kode: k }).then(function () { toast('Instalasi dilepas.'); return load(); }); }); }
  else if (a === 'st') { var on = x.status !== 'Aktif'; if (confirm((on ? 'Aktifkan kembali ' : 'Cabut ') + 'lisensi ' + x.klien + '?' + (on ? '' : ' Aplikasi klien masuk mode baca saja pada validasi berikutnya.'))) run(btn, function () { return api('setStatus', { kode: k, aktif: on }).then(function () { toast((on ? 'Diaktifkan.' : 'Dicabut.') + pm()); return load(); }); }); }
  else if (a === 'save') run(btn, function () { return api('note', { kode: k, klien: $('#e-k').value, pic: $('#e-pic').value, telepon: $('#e-t').value, email: $('#e-e').value, link_app: $('#e-l').value, catatan: $('#e-c').value, harga_awal: $('#e-a').value, harga_deal: $('#e-d').value, harga_lanjut: $('#e-n').value }).then(function () { toast('Data klien disimpan.'); return load(); }); });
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
function penawaranView(d, v) {
  var m = modal(mhead(esc(d.no) + ' · Penawaran', esc(d.klien) + ' · <span class="bd ' + v.c + '">' + esc(v.t) + '</span>') + '<div class="mb"><div class="doc"><div class="dh"><div class="logo">' + (B.logo ? '<img alt="" src="' + esc(B.logo) + '">' : SHIELD) + '</div><div><b>' + esc(B.nama || 'Next One') + '</b><div class="sub">' + esc((ST.profil.pt_alamat || '') + (ST.profil.pt_npwp ? ' · NPWP ' + ST.profil.pt_npwp : '')) + '</div></div></div>' +
    '<table><tr><td class="sub">Kepada</td><td class="r"><b>' + esc(d.klien) + '</b></td></tr><tr><td class="sub">Skema</td><td class="r">' + esc(d.skema) + '</td></tr><tr><td class="sub">Harga awal</td><td class="r">' + rp(d.harga_awal) + '</td></tr><tr><td class="sub">Harga deal</td><td class="r"><b>' + rp(d.harga_deal) + '</b></td></tr><tr><td class="sub">' + (d.skema === 'Beli License' ? 'Maintenance' : 'Perpanjangan') + '</td><td class="r">' + lanjutTxt(d.skema, d.harga_lanjut) + '</td></tr></table>' + (d.catatan ? '<div class="sub" style="margin-top:8px">' + esc(d.catatan) + '</div>' : '') + '</div></div>' +
    '<div class="mf">' + (d.status !== 'Disetujui' && d.status !== 'Dibatalkan' ? '<button class="btn" id="v-inv" style="margin-right:auto"><span class="mi" style="font-size:16px">receipt_long</span>Jadikan Invoice</button>' : '') + '<button class="btn" data-x>Tutup</button><button class="btn p" id="v-send"><span class="mi" style="font-size:16px">mail</span>Kirim Penawaran</button></div>');
  $('#v-send', m).onclick = function (e) { run(e.target, function () { return api('docSend', { no: d.no }).then(function () { m.close(); toast('Penawaran dikirim.'); return load(); }); }); };
  var vi = $('#v-inv', m); if (vi) vi.onclick = function (e) { run(e.target, function () { return api('docToInvoice', { no: d.no }).then(function (r) { m.close(); toast('Invoice ' + r.no + ' dibuat.'); return load().then(function () { docView(r.no); }); }); }); };
}
function docView(n) {
  var d = findDoc(n); if (!d) return;
  if (d.tipe !== 'Invoice') return penawaranView(d, dv(d));
  var m = modal('<div id="iv-head"></div><div class="mb" id="iv-body"></div><div class="mf" id="iv-foot"></div>', 'w');
  m.tab = null; m.addEventListener('click', function (e) { invClick(m, n, e); }); m.addEventListener('change', function (e) { invChange(m, n, e); });
  drawInvoice(m, n);
}
function methodPane(d, k, sis) {
  var pc = ST.bayar || {};
  if (k === 'transfer') return (pc.transfer || []).map(function (t) { return '<div class="acct"><div><b>' + esc(t.bank) + '</b><div class="mono big">' + esc(t.no) + '</div><div class="sub">' + (t.an ? 'a.n. ' + esc(t.an) : '') + '</div></div><button class="btn sm" data-cp="' + esc(t.no) + '"><span class="mi" style="font-size:16px">content_copy</span>Salin</button></div>'; }).join('') + '<div class="sub" style="margin-top:8px">Transfer tepat ' + rp(sis) + ' dan sertakan nomor invoice ' + esc(d.no) + ' pada berita.</div>';
  if (k === 'va') { var v = vaNo(d); return '<div class="acct"><div><b>' + esc((pc.va || {}).nama || 'Virtual Account') + '</b><div class="mono big">' + esc(v || '—') + '</div><div class="sub">' + ((pc.va || {}).an ? 'a.n. ' + esc(pc.va.an) + ' · ' : '') + 'khusus invoice ' + esc(d.no) + '</div></div>' + (v ? '<button class="btn sm" data-cp="' + esc(v) + '"><span class="mi" style="font-size:16px">content_copy</span>Salin</button>' : '') + '</div>'; }
  if (k === 'qris') {
    if (sis <= 0) return '<div class="sub">Invoice sudah lunas, QR tidak diperlukan.</div>';
    try { return '<div class="qrbox">' + QRIS.svg(QRIS.dynamic(pc.qris.payload, sis)) + '</div><div class="sub" style="text-align:center;margin-top:8px">Scan dengan aplikasi bank atau e-wallet. Nominal <b>' + rp(sis) + '</b> sudah terisi otomatis' + (pc.qris.merchant ? ' · ' + esc(pc.qris.merchant) : '') + '.</div>'; }
    catch (e) { return '<div class="alert"><span class="mi">error</span><span>' + esc(e.message) + '</span></div>'; }
  }
  return '';
}
function drawInvoice(m, n) {
  var d = findDoc(n); if (!d) { m.close(); return; }
  var v = dv(d), tot = d.harga_deal || 0, paid = d.dibayar || 0, sis = sisaOf(d), pc = ST.bayar || {}, avail = pc.metode || [];
  var on = (d.metode ? d.metode.split(',') : avail).filter(function (k) { return avail.indexOf(k) >= 0; }), NAMA = { transfer: 'Transfer Bank', va: 'Virtual Account', qris: 'QRIS' };
  if (!m.tab || on.indexOf(m.tab) < 0) m.tab = on[0] || null;
  var pays = (ST.pembayaran || []).filter(function (p) { return p.no === n; }), pct = tot ? Math.min(100, Math.round(paid / tot * 100)) : 0;
  $('#iv-head', m).innerHTML = mhead(esc(d.no) + ' · Invoice', esc(d.klien) + ' · <span class="bd ' + v.c + '">' + esc(v.t) + '</span>' + (d.jatuh_tempo ? ' · jatuh tempo ' + esc(d.jatuh_tempo) : ''));
  $$('[data-x]', m).forEach(function (b) { b.onclick = function () { m.close(); }; });
  $('#iv-body', m).innerHTML =
    '<div class="g3"><div class="kv"><span>Total tagihan</span><b>' + rp(tot) + '</b></div><div class="kv"><span>Sudah dibayar</span><b>' + rp(paid) + '</b></div><div class="kv"><span>Sisa tagihan</span><b>' + rp(sis) + '</b></div></div>' +
    '<div class="prog ' + (paid > 0 && paid < tot ? 'wn' : '') + '" style="margin-top:12px"><i style="width:' + pct + '%"></i></div><div class="sub">' + pct + '% terbayar · ' + esc(d.skema) + (d.catatan ? ' · ' + esc(d.catatan) : '') + '</div>' +
    '<div class="sec-t">Cara pembayaran untuk klien</div>' +
    (avail.length ? '<div class="row" style="margin-top:8px">' + avail.map(function (k) { return '<label class="chk"><input type="checkbox" data-mt="' + k + '"' + (on.indexOf(k) >= 0 ? ' checked' : '') + '> ' + NAMA[k] + '</label>'; }).join('') + '</div>' +
      (on.length ? '<div class="seg" style="margin-top:12px">' + on.map(function (k) { return '<button data-ptab="' + k + '" class="' + (k === m.tab ? 'on' : '') + '">' + NAMA[k] + '</button>'; }).join('') + '</div><div>' + methodPane(d, m.tab, sis) + '</div>' : '<div class="sub" style="margin-top:10px">Pilih minimal satu metode agar klien tahu cara membayar.</div>')
      : '<div class="info"><span class="mi">info</span><span>Belum ada metode pembayaran. Atur transfer bank, virtual account, atau QRIS di <a href="#" data-go="bayar" data-xm>Metode Pembayaran</a>.</span></div>') +
    '<div class="sec-t">Riwayat pembayaran</div>' +
    (pays.length ? pays.map(function (p) { return '<div class="mrow" style="cursor:default"><div><b>' + rp(p.jumlah) + '</b><div class="sub">' + esc(p.waktu) + ' · ' + esc(p.metode) + (p.ref ? ' · ' + esc(p.ref) : '') + (p.catatan ? ' · ' + esc(p.catatan) : '') + '</div></div><button class="ib sm danger" data-pdel="' + esc(p.id) + '" title="Hapus catatan pembayaran" aria-label="Hapus catatan pembayaran"><span class="mi">delete</span></button></div>'; }).join('') : '<div class="sub" style="margin-top:6px">Belum ada pembayaran tercatat.</div>');
  $('#iv-foot', m).innerHTML = '<button class="btn" data-iv="link" style="margin-right:auto"><span class="mi" style="font-size:16px">link</span>Salin link bayar</button><button class="btn" data-x>Tutup</button>' +
    (d.status !== 'Dibatalkan' && d.status !== 'Lunas' ? '<button class="btn" data-iv="send"><span class="mi" style="font-size:16px">mail</span>' + (v.k === 'reminder' ? 'Kirim reminder' : 'Kirim invoice') + '</button>' : '') +
    (openInv(d) ? '<button class="btn p" data-iv="pay"><span class="mi" style="font-size:16px">payments</span>Catat pembayaran</button>' : '');
  $$('[data-x]', m).forEach(function (b) { b.onclick = function () { m.close(); }; });
}
function invClick(m, n, e) {
  var t, cp = e.target.closest('[data-cp]'); if (cp) { copy(cp.dataset.cp); return; }
  var g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); m.close(); show(g.dataset.go); return; }
  if ((t = e.target.closest('[data-ptab]'))) { m.tab = t.dataset.ptab; drawInvoice(m, n); return; }
  if ((t = e.target.closest('[data-pdel]'))) { if (confirm('Hapus catatan pembayaran ini? Status invoice dihitung ulang.')) run(t, function () { return api('payHapus', { id: t.dataset.pdel }).then(function () { toast('Catatan pembayaran dihapus.'); return load().then(function () { drawInvoice(m, n); }); }); }); return; }
  if (!(t = e.target.closest('[data-iv]'))) return;
  var a = t.dataset.iv, d = findDoc(n);
  if (a === 'pay') payModal(n, function () { drawInvoice(m, n); });
  else if (a === 'link') run(t, function () { return api('docLink', { no: n }).then(function (r) { copy(r.link); warnCfg(); }); });
  else if (a === 'send') { if (confirm('Kirim ' + n + ' ke email klien?')) run(t, function () { return api('docSend', { no: n }).then(function () { toast('Email terkirim.'); return load().then(function () { drawInvoice(m, n); }); }); }); }
}
function invChange(m, n, e) {
  var c = e.target.closest('[data-mt]'); if (!c) return;
  var ks = $$('[data-mt]', m).filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.mt; });
  run(c, function () { return api('docMetode', { no: n, metode: ks }).then(function () { var d = findDoc(n); if (d) d.metode = ks.join(','); drawInvoice(m, n); }); });
}
function warnCfg() { if (!CFG.API_URL) setTimeout(function () { toast('Perhatian: isi API_URL di web/config.js agar link ini bisa dibuka klien.', true); }, 600); }
function payModal(n, cb) {
  var d = findDoc(n); if (!d) return; var em = d.email || (d.kode && find(d.kode) ? find(d.kode).email : '');
  var m = modal(mhead('Catat pembayaran', esc(d.no) + ' · ' + esc(d.klien) + ' · sisa ' + rp(sisaOf(d))) + '<div class="mb"><div class="g2">' + fl('Jumlah (Rp)', inp('y-j', sisaOf(d), 'type="number" min="1"')) + fl('Metode', sel('y-m', [['Transfer Bank', 'Transfer Bank'], ['Virtual Account', 'Virtual Account'], ['QRIS', 'QRIS'], ['Tunai', 'Tunai'], ['Lainnya', 'Lainnya']])) + '</div>' +
    '<div class="g2">' + fl('Tanggal bayar', inp('y-t', today(), 'type="date"')) + fl('No. referensi', inp('y-r', '', 'maxlength="60" placeholder="mis. nomor transaksi"')) + '</div>' + fl('Catatan', inp('y-c', '', 'maxlength="200"')) +
    '<label class="sw"><input type="checkbox" id="y-k"' + (em ? ' checked' : ' disabled') + '> Kirim bukti terima ke klien' + (em ? '' : ' (email klien belum ada)') + '</label></div><div class="mf"><button class="btn" data-x>Batal</button><button class="btn p" id="y-ok">Simpan pembayaran</button></div>');
  $('#y-ok', m).onclick = function (e) {
    run(e.target, function () {
      return api('payCatat', { no: n, jumlah: $('#y-j', m).value, metode: $('#y-m', m).value, tanggal: $('#y-t', m).value, ref: $('#y-r', m).value, catatan: $('#y-c', m).value, kirim: $('#y-k', m).checked }).then(function (r) {
        m.close(); toast(r.lunas ? 'Pembayaran dicatat — invoice LUNAS.' : 'Pembayaran dicatat.'); return load().then(function () { if (cb) cb(); });
      });
    });
  };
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

/* ---------- pengaturan metode pembayaran ---------- */
var BY = null;
function qrStatus(p) {
  p = String(p || '').trim(); if (!p) return '<span class="sub">Belum diisi.</span>';
  var c = QRIS.check(p); return c.ok ? '<span class="bd ok">Valid</span> <span class="sub">' + esc(c.merchant || 'merchant') + (c.kota ? ' · ' + esc(c.kota) : '') + ' · QRIS ' + c.jenis + (c.jenis === 'dinamis' ? ' (nominal bawaan akan diganti per invoice)' : '') + '</span>' : '<span class="bd er">' + esc(c.error) + '</span>';
}
function renderBayar() {
  var p = ST.bayar || {};
  BY = { en: (p.enabled || []).slice(), transfer: (p.transfer || []).map(function (x) { return { bank: x.bank, no: x.no, an: x.an }; }), va: { nama: (p.va || {}).nama || '', prefix: (p.va || {}).prefix || '', an: (p.va || {}).an || '' }, qris: (p.qris || {}).payload || '', catatan: p.catatan || '' };
  if (!BY.transfer.length) BY.transfer.push({ bank: '', no: '', an: '' });
  drawBayar();
}
function collectBy() {
  if (!$('#by-box') || !$('#by-q')) return;
  BY.en = $$('[data-by]').filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.by; });
  BY.transfer = $$('.bank-row').map(function (r) { return { bank: $('[data-f=bank]', r).value, no: $('[data-f=no]', r).value, an: $('[data-f=an]', r).value }; });
  BY.va = { nama: $('#by-vn').value, prefix: $('#by-vp').value, an: $('#by-va').value }; BY.qris = $('#by-q').value; BY.catatan = $('#by-c').value;
}
function drawBayar() {
  var on = function (k) { return BY.en.indexOf(k) >= 0 ? ' checked' : ''; };
  $('#by-box').innerHTML =
    (CFG.API_URL ? '' : '<div class="banner"><span class="mi">warning</span><span>Halaman pembayaran klien belum aktif: isi <b>API_URL</b> di <span class="mono">web/config.js</span> dengan URL /exec lalu push ke GitHub.</span></div>') +
    '<div class="card bycard"><h3>Transfer Bank <label class="sw2"><input type="checkbox" data-by="transfer"' + on('transfer') + '> Aktif</label></h3><p class="hint">Rekening tujuan transfer manual. Maksimal 5 rekening.</p>' +
    BY.transfer.map(function (t, i) { return '<div class="bank-row"><input class="in" data-f="bank" placeholder="Bank (mis. BCA)" value="' + esc(t.bank) + '" maxlength="40"><input class="in" data-f="no" placeholder="Nomor rekening" inputmode="numeric" value="' + esc(t.no) + '" maxlength="30"><input class="in" data-f="an" placeholder="Atas nama" value="' + esc(t.an) + '" maxlength="60"><button class="ib" data-bx="rm" data-i="' + i + '" title="Hapus rekening" aria-label="Hapus rekening"><span class="mi">delete</span></button></div>'; }).join('') +
    (BY.transfer.length < 5 ? '<div style="margin-top:10px"><button class="btn sm" data-bx="add"><span class="mi" style="font-size:16px">add</span>Tambah rekening</button></div>' : '') + '</div>' +
    '<div class="card bycard" style="margin-top:16px"><h3>Virtual Account <label class="sw2"><input type="checkbox" data-by="va"' + on('va') + '> Aktif</label></h3><p class="hint">Nomor VA dibuat otomatis untuk setiap invoice dari kode awal VA dari bank Anda.</p>' +
    '<div class="g3">' + fl('Nama bank / penyedia', inp('by-vn', BY.va.nama, 'placeholder="BCA Virtual Account" maxlength="40"')) + fl('Kode awal VA (3–10 digit)', inp('by-vp', BY.va.prefix, 'inputmode="numeric" maxlength="10" placeholder="88012"')) + fl('Atas nama', inp('by-va', BY.va.an, 'maxlength="60"')) + '</div>' +
    '<div class="info"><span class="mi">info</span><span>Nomor VA = kode awal + 2 digit tahun + 4 digit urut invoice. Contoh: <b class="mono" id="by-vx"></b> untuk INV-2026-0042. Pastikan bank Anda mengizinkan nomor VA bebas setelah kode awal; pembayaran dicocokkan manual lewat tombol “Catat pembayaran”.</span></div></div>' +
    '<div class="card bycard" style="margin-top:16px"><h3>QRIS <label class="sw2"><input type="checkbox" data-by="qris"' + on('qris') + '> Aktif</label></h3><p class="hint">Tempel isi (payload) QRIS statis toko Anda, atau unggah gambar QRIS agar dibaca otomatis. Tiap invoice mendapat QR dengan nominal terisi.</p>' +
    fl('Payload QRIS', '<textarea class="in" id="by-q" rows="4" spellcheck="false" placeholder="000201010211…" style="font-family:\'Red Hat Mono\',monospace;font-size:12px">' + esc(BY.qris) + '</textarea>') +
    '<div class="row" style="margin-top:8px"><button class="btn sm" data-bx="up"><span class="mi" style="font-size:16px">upload</span>Unggah gambar QRIS</button><button class="btn sm" data-bx="test"><span class="mi" style="font-size:16px">qr_code_2</span>Lihat contoh QR Rp10.000</button><input type="file" id="by-f" accept="image/*" hidden></div><div id="by-qs" style="margin-top:8px">' + qrStatus(BY.qris) + '</div></div>' +
    '<div class="card bycard" style="margin-top:16px"><h3>Catatan pembayaran</h3><p class="hint">Tampil di halaman pembayaran klien (mis. jam konfirmasi, kebijakan).</p><textarea class="in" id="by-c" rows="2" maxlength="300">' + esc(BY.catatan) + '</textarea></div>' +
    '<div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn p" data-bx="save"><span class="mi">save</span>Simpan metode pembayaran</button></div>';
  var upd = function () { var x = $('#by-vx'); if (x) x.textContent = ($('#by-vp').value.trim() || '88012') + '26' + '0042'; }; $('#by-vp').oninput = upd; upd();
  $('#by-q').oninput = function () { $('#by-qs').innerHTML = qrStatus(this.value); };
  $('#by-f').onchange = function (e) { var f = e.target.files[0]; if (f) decodeQr(f); e.target.value = ''; };
}
function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Gagal memuat pembaca QR.')); }; document.head.appendChild(s); }); }
function decodeQr(file) {
  var img = new Image(), url = URL.createObjectURL(file);
  var fail = function (msg) { toast(msg || 'QR tidak terbaca. Tempel payload QRIS secara manual.', true); };
  img.onerror = function () { URL.revokeObjectURL(url); fail('File bukan gambar yang valid.'); };
  img.onload = function () {
    var s = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    var data = cx.getImageData(0, 0, c.width, c.height);
    (window.jsQR ? Promise.resolve() : loadScript('vendor/jsqr.js')).then(function () {
      var r = window.jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
      if (!r || !r.data) return fail();
      $('#by-q').value = r.data; $('#by-qs').innerHTML = qrStatus(r.data); toast(QRIS.check(r.data).ok ? 'QRIS terbaca.' : 'QR terbaca, tetapi bukan payload QRIS yang valid.', !QRIS.check(r.data).ok);
    }).catch(function (e) { fail(e.message); });
  };
  img.src = url;
}
function bayarAct(a, btn) {
  collectBy();
  if (a === 'add') { BY.transfer.push({ bank: '', no: '', an: '' }); drawBayar(); }
  else if (a === 'rm') { BY.transfer.splice(Number(btn.dataset.i), 1); if (!BY.transfer.length) BY.transfer.push({ bank: '', no: '', an: '' }); drawBayar(); }
  else if (a === 'up') $('#by-f').click();
  else if (a === 'test') {
    var c = QRIS.check(BY.qris); if (!c.ok) return toast(c.error, true);
    var m = modal(mhead('Contoh QR Rp10.000', 'Hanya contoh, jangan dibayar.') + '<div class="mb"><div class="qrbox">' + QRIS.svg(QRIS.dynamic(BY.qris, 10000)) + '</div><div class="sub" style="text-align:center;margin-top:8px">' + esc(c.merchant) + (c.kota ? ' · ' + esc(c.kota) : '') + '</div></div><div class="mf"><button class="btn" data-x>Tutup</button></div>');
  }
  else if (a === 'save') run(btn, function () { return api('bayarSave', { metode: BY.en, transfer: BY.transfer, va: BY.va, qris: BY.qris, catatan: BY.catatan }).then(function () { toast('Metode pembayaran disimpan.'); return load(); }); });
}

/* ---------- hapus ---------- */
function deleteLic(k, btn, m) {
  var x = find(k); if (!x) return;
  var warn = x.jml_instalasi ? '\n\nLisensi ini terpasang di ' + x.jml_instalasi + ' instalasi. Aplikasi klien akan menganggap kodenya tidak dikenal dan masuk mode baca saja.' : '';
  if (!confirm('Hapus lisensi ' + x.klien + ' (' + x.kode + ') secara permanen?' + warn + '\n\nTindakan ini tidak bisa dibatalkan.')) return;
  run(btn, function () { return api('hapus', { kode: k }).then(function () { if (m) m.close(); toast('Lisensi ' + x.klien + ' dihapus.'); return load(); }); });
}
function deleteDoc(n, btn) {
  var d = findDoc(n); if (!d) return;
  if (!confirm('Hapus ' + d.tipe.toLowerCase() + ' ' + d.no + ' untuk ' + d.klien + '?\n\nTindakan ini tidak bisa dibatalkan.')) return;
  run(btn, function () { return api('docHapus', { no: n }).then(function () { toast('Dokumen ' + n + ' dihapus.'); return load(); }); });
}
function deletePaket(i, btn) {
  var p = ST.paket[i]; if (!p) return; var used = paketUse(p.nama, true);
  if (used) return toast('Paket ' + p.nama + ' dipakai ' + used + ' lisensi. Pindahkan lisensinya ke paket lain dulu.', true);
  if (!confirm('Hapus paket ' + p.nama + '?\n\nTindakan ini tidak bisa dibatalkan.')) return;
  run(btn, function () { return api('paketSave', { items: ST.paket.filter(function (_, j) { return j !== i; }) }).then(function () { toast('Paket ' + p.nama + ' dihapus.'); return load(); }); });
}

/* ---------- template email ---------- */
var TP = null, TD = {}, TTD = '', TK = 'kode', LF = null;
function renderEmail() {
  if (TP) return drawEmail();
  $('#em-box').innerHTML = '<div class="empty">Memuat template…</div>';
  return api('tplGet').then(function (r) {
    TP = r; TD = {}; r.order.forEach(function (k) { var t = r.templates[k]; TD[k] = { s: t.subjek || t.d_subjek, i: t.isi || t.d_isi }; });
    TTD = r.ttd || r.d_ttd; if (!r.templates[TK]) TK = r.order[0]; drawEmail();
  }).catch(function (e) { $('#em-box').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
}
function drawEmail() {
  var t = TP.templates[TK], d = TD[TK];
  $('#em-box').innerHTML = '<div class="seg" id="em-seg">' + TP.order.map(function (k) { return '<button data-tk="' + k + '" class="' + (k === TK ? 'on' : '') + '">' + esc(TP.templates[k].label) + '</button>'; }).join('') + '</div>' +
    '<div class="em-info">' + esc(t.info) + '</div>' + fl('Subjek', inp('em-s', d.s, 'maxlength="150"')) +
    fl('Isi email', '<textarea class="in" id="em-i" rows="12" maxlength="3000">' + esc(d.i) + '</textarea>') +
    '<div class="sub" style="margin-top:8px">Klik variabel untuk menyisipkannya di posisi kursor:</div><div class="vchips" id="em-v">' +
    t.vars.map(function (v) { return '<button type="button" class="vc" data-vv="' + v[0] + '" title="' + esc(v[1]) + '">{' + v[0] + '}</button>'; }).join('') + '</div>' +
    '<div class="fl"><span>Tanda tangan (variabel {ttd}, dipakai semua template) <button type="button" class="btn sm" id="em-rt" style="margin-left:8px">Bawaan</button></span><textarea class="in" id="em-t" rows="4" maxlength="600">' + esc(TTD) + '</textarea></div>' +
    '<div class="row" style="margin-top:20px;justify-content:space-between"><button class="btn" id="em-rs"><span class="mi">restart_alt</span>Kembalikan ke bawaan</button><div class="row"><button class="btn" id="em-pv"><span class="mi">visibility</span>Pratinjau</button><button class="btn" id="em-ts"><span class="mi">send</span>Kirim email uji</button><button class="btn p" id="em-ok"><span class="mi">save</span>Simpan</button></div></div>';
  var s = $('#em-s'), i = $('#em-i'), tt = $('#em-t');
  s.oninput = function () { TD[TK].s = s.value; }; i.oninput = function () { TD[TK].i = i.value; }; tt.oninput = function () { TTD = tt.value; };
  s.onfocus = function () { LF = s; }; i.onfocus = function () { LF = i; }; tt.onfocus = function () { LF = tt; }; LF = i;
  $$('#em-seg button').forEach(function (b) { b.onclick = function () { TK = b.dataset.tk; drawEmail(); }; });
  $$('.vc').forEach(function (b) {
    b.onmousedown = function (e) { e.preventDefault(); };
    b.onclick = function () {
      var f = LF || i, a = f.selectionStart == null ? f.value.length : f.selectionStart, z = f.selectionEnd == null ? a : f.selectionEnd, ins = '{' + b.dataset.vv + '}';
      f.value = f.value.slice(0, a) + ins + f.value.slice(z); f.focus(); f.setSelectionRange(a + ins.length, a + ins.length); f.dispatchEvent(new Event('input'));
    };
  });
  $('#em-rt').onclick = function () { TTD = TP.d_ttd; tt.value = TTD; };
  $('#em-rs').onclick = function () { if (confirm('Kembalikan template “' + t.label + '” ke teks bawaan?')) { TD[TK] = { s: t.d_subjek, i: t.d_isi }; drawEmail(); } };
  $('#em-pv').onclick = function (e) { run(e.target, function () { return api('tplPreview', { key: TK, subjek: TD[TK].s, isi: TD[TK].i, ttd: TTD }).then(function (r) { var m = modal(mhead('Pratinjau email', 'Memakai data contoh') + '<div class="mb"><div class="sub">Kepada: ' + esc(r.kepada) + '</div><div class="sub" style="margin-top:6px">Subjek</div><b>' + esc(r.subjek) + '</b><div class="pre">' + esc(r.isi) + '</div></div><div class="mf"><button class="btn" data-x>Tutup</button></div>'); }); }); };
  $('#em-ts').onclick = function () {
    var m = modal(mhead('Kirim email uji', 'Dikirim dengan data contoh, subjek diawali [UJI].') + '<div class="mb">' + fl('Kirim ke', inp('em-to', B.email || '', 'type="email" placeholder="email@anda.com"')) + '</div><div class="mf"><button class="btn" data-x>Batal</button><button class="btn p" id="em-go">Kirim</button></div>');
    $('#em-go', m).onclick = function (e) { run(e.target, function () { return api('tplTest', { key: TK, to: $('#em-to', m).value, subjek: TD[TK].s, isi: TD[TK].i, ttd: TTD }).then(function () { m.close(); toast('Email uji dikirim ke ' + $('#em-to', m).value + '.'); }); }); };
  };
  $('#em-ok').onclick = function (e) {
    run(e.target, function () {
      var items = {}; TP.order.forEach(function (k) { var x = TP.templates[k]; items[k] = { subjek: TD[k].s === x.d_subjek ? '' : TD[k].s, isi: TD[k].i === x.d_isi ? '' : TD[k].i }; });
      return api('tplSave', { items: items, ttd: TTD === TP.d_ttd ? '' : TTD }).then(function () { toast('Template email disimpan.'); TP = null; return renderEmail(); });
    });
  };
}

/* ---------- event ---------- */
function init() {
  applyBrand();
  ['storage', 'log', 'aktivitas', 'profil', 'email', 'bayar'].forEach(function (v) { var p = $('#p-' + v); var b = document.createElement('button'); b.className = 'btn sm m-only'; b.dataset.go = 'more'; b.innerHTML = '<span class="mi" style="font-size:16px">arrow_back</span>Lainnya'; p.insertBefore(b, p.firstChild); });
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
  $('#st-guide').onclick = driveGuide; window.addEventListener('hashchange', route);
  $('#pk-add').onclick = function () { editPaket(null); }; $('#x-log').onclick = exportLog;
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); show(g.dataset.go); return; }
    var sf = e.target.closest('[data-sf]'); if (sf) { setFilter(sf.dataset.sf); return; }
    var bf = e.target.closest('[data-bf]'); if (bf) { DF = bf.dataset.bf; renderBilling(); return; }
    var bx = e.target.closest('[data-bx]'); if (bx) { bayarAct(bx.dataset.bx, bx); return; }
    var dx = e.target.closest('[data-dx]'); if (dx) { if (dx.dataset.dx === 'doc') docView(dx.dataset.n); else detailAct(dx.dataset.dx, dx); return; }
    var a = e.target.closest('[data-a]');
    if (!a) { var rw = e.target.closest('tr[data-k], .lc[data-k]'); if (rw) { openDetail(rw.dataset.k); return; } var rd = e.target.closest('tr[data-n], .lc[data-n]'); if (rd) docView(rd.dataset.n); return; }
    var k = a.dataset.k, n = a.dataset.n, t = a.dataset.a;
    if (t === 'copy') copy(k); else if (t === 'dt') openDetail(k); else if (t === 'inv') docForm({ tipe: 'Invoice', kode: k }); else if (t === 'quo') docForm({ tipe: 'Penawaran', kode: k });
    else if (t === 'rem') remind(k, a); else if (t === 'ren') renewal(k); else if (t === 'cv') convertTrial(k); else if (t === 'react') reactivate(k, a);
    else if (t === 'del') deleteLic(k, a); else if (t === 'ddel') deleteDoc(n, a); else if (t === 'pk-del') deletePaket(Number(a.dataset.i), a);
    else if (t === 'dv') docView(n); else if (t === 'pk-edit') editPaket(Number(a.dataset.i));
    else if (t === 'd2i') run(a, function () { return api('docToInvoice', { no: n }).then(function (r) { toast('Invoice ' + r.no + ' dibuat.'); return load().then(function () { docView(r.no); }); }); });
    else if (t === 'dsend') { var d = findDoc(n); if (d && confirm('Kirim ' + (d.tipe === 'Penawaran' ? 'penawaran ' : dv(d).k === 'reminder' ? 'reminder ' : 'invoice ') + n + ' ke ' + (d.email || 'email klien') + '?')) run(a, function () { return api('docSend', { no: n }).then(function () { toast('Email terkirim.'); return load(); }); }); }
    else if (t === 'dpay') payModal(n); else if (t === 'dlink') run(a, function () { return api('docLink', { no: n }).then(function (r) { copy(r.link); warnCfg(); }); });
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
