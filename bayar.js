/* Halaman pembayaran invoice untuk klien (publik; dibuka lewat link berisi token acak). */
(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function rp(n) { n = Math.round(Number(n) || 0); return 'Rp' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function waNum(t) { return String(t || '').replace(/[^0-9]/g, '').replace(/^0/, '62'); }
function srvOk(u) { return /^https:\/\/script\.google\.com\/(macros|a\/macros\/[^\/]+|a\/[^\/]+\/macros)\/s\/[A-Za-z0-9_\-]+\/exec$/.test(u); }
if (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.classList.add('dark');
var SHIELD = '<img alt="" src="icons/logo.png">', app = $('#app'), R = null, TAB = null;
function toast(m) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2500); }
function copy(t) {
  function fb() { var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); toast('Disalin.'); } catch (e) { toast('Salin manual: ' + t); } a.remove(); }
  try { navigator.clipboard.writeText(t).then(function () { toast('Disalin.'); }, fb); } catch (e) { fb(); }
}
function fail(msg) { app.innerHTML = '<div class="card sec" style="text-align:center"><div class="mi" style="font-size:40px;color:var(--ol)">link_off</div><h2 style="margin-top:8px">' + esc(msg) + '</h2><div class="sub">Periksa kembali link dari email Anda, atau hubungi penerbit invoice.</div></div>'; }
function pane(k) {
  var d = R.doc, p = R.pay;
  if (k === 'transfer') return p.transfer.map(function (t) { return '<div class="acct"><div><b>' + esc(t.bank) + '</b><div class="mono big">' + esc(t.no) + '</div><div class="sub">' + (t.an ? 'a.n. ' + esc(t.an) : '') + '</div></div><button class="btn sm" data-cp="' + esc(t.no) + '"><span class="mi" style="font-size:16px">content_copy</span>Salin</button></div>'; }).join('') + '<div class="sub" style="margin-top:8px">Transfer tepat <b>' + rp(d.sisa) + '</b> dan cantumkan nomor invoice <b>' + esc(d.no) + '</b> pada berita transfer.</div>';
  if (k === 'va') return '<div class="acct"><div><b>' + esc(p.va.nama) + '</b><div class="mono big">' + esc(p.va.nomor) + '</div><div class="sub">' + (p.va.an ? 'a.n. ' + esc(p.va.an) + ' · ' : '') + 'khusus invoice ' + esc(d.no) + '</div></div><button class="btn sm" data-cp="' + esc(p.va.nomor) + '"><span class="mi" style="font-size:16px">content_copy</span>Salin</button></div><div class="sub" style="margin-top:8px">Bayar melalui ATM, mobile banking, atau internet banking: pilih menu Virtual Account lalu masukkan nomor di atas.</div>';
  if (k === 'qris') { try { return '<div class="qrbox">' + QRIS.svg(QRIS.dynamic(p.qris.payload, d.sisa)) + '</div><div class="sub" style="text-align:center;margin-top:8px">Scan dengan aplikasi bank atau e-wallet apa pun. Nominal <b>' + rp(d.sisa) + '</b> sudah terisi otomatis.</div>'; } catch (e) { return '<div class="alert"><span class="mi">error</span><span>QR tidak dapat ditampilkan. Gunakan metode lain atau hubungi penerbit invoice.</span></div>'; } }
  return '';
}
var NAMA = { transfer: 'Transfer Bank', va: 'Virtual Account', qris: 'QRIS' };
function render() {
  var d = R.doc, v = R.vendor, p = R.pay, lunas = d.status === 'Lunas', batal = d.status === 'Dibatalkan', pct = d.total ? Math.min(100, Math.round(d.dibayar / d.total * 100)) : 0;
  document.title = 'Invoice ' + d.no + (v.nama ? ' · ' + v.nama : '');
  var ms = lunas || batal ? [] : p.metode; if (!TAB || ms.indexOf(TAB) < 0) TAB = ms[0] || null;
  var wa = waNum(v.wa), msg = 'Halo ' + (v.nama || '') + ', saya sudah membayar invoice ' + d.no + ' sebesar ' + rp(d.sisa) + ' atas nama ' + d.klien + '.';
  var conf = wa ? '<a class="btn p" style="width:100%" target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + encodeURIComponent(msg) + '"><span class="mi">chat</span>Konfirmasi lewat WhatsApp</a>' : (v.email ? '<a class="btn p" style="width:100%" href="mailto:' + esc(v.email) + '?subject=' + encodeURIComponent('Konfirmasi pembayaran ' + d.no) + '&body=' + encodeURIComponent(msg) + '"><span class="mi">mail</span>Konfirmasi lewat email</a>' : '');
  app.innerHTML =
    '<div class="pay-head"><div class="logo">' + (v.logo ? '<img alt="" src="' + esc(v.logo) + '">' : SHIELD) + '</div><div><b>' + esc(v.nama || 'Penerbit invoice') + '</b>' + (v.alamat ? '<div class="sub">' + esc(v.alamat) + '</div>' : '') + '</div></div>' +
    '<div class="card sec"><div class="sub">Invoice</div><div class="row" style="justify-content:space-between"><b class="mono" style="font-size:15px">' + esc(d.no) + '</b><span class="bd ' + (lunas ? 'ok' : batal ? 'nu' : d.dibayar > 0 ? 'wn' : 'nu') + '">' + (lunas ? 'Lunas' : batal ? 'Dibatalkan' : d.dibayar > 0 ? 'Dibayar sebagian' : 'Menunggu pembayaran') + '</span></div>' +
    '<div class="amount">' + rp(lunas || batal ? d.total : d.sisa) + '</div><div class="sub">' + (lunas ? 'Total tagihan' : batal ? 'Invoice dibatalkan' : 'Sisa yang harus dibayar') + '</div>' +
    (d.dibayar > 0 && !lunas ? '<div class="prog wn" style="margin-top:12px"><i style="width:' + pct + '%"></i></div><div class="sub">Total ' + rp(d.total) + ' · sudah dibayar ' + rp(d.dibayar) + '</div>' : '') +
    '<dl><dt>Kepada</dt><dd>' + esc(d.klien) + '</dd><dt>Skema</dt><dd>' + esc(d.skema) + '</dd>' + (d.jatuh_tempo ? '<dt>Jatuh tempo</dt><dd>' + esc(d.jatuh_tempo) + '</dd>' : '') + (v.npwp ? '<dt>NPWP penerbit</dt><dd>' + esc(v.npwp) + '</dd>' : '') + '</dl>' + (d.catatan ? '<div class="sub" style="margin-top:10px">' + esc(d.catatan) + '</div>' : '') + '</div>' +
    (lunas ? '<div class="okb"><span class="mi">check_circle</span>Invoice ini sudah lunas. Terima kasih atas pembayaran Anda.</div>' : batal ? '' :
      '<div class="card sec"><h2>Cara pembayaran</h2>' + (ms.length ? '<div class="seg">' + ms.map(function (k) { return '<button data-tab="' + k + '" class="' + (k === TAB ? 'on' : '') + '">' + NAMA[k] + '</button>'; }).join('') + '</div><div>' + pane(TAB) + '</div>' : '<div class="sub">Metode pembayaran belum diatur. Silakan hubungi penerbit invoice.</div>') + (p.catatan ? '<div class="info"><span class="mi">info</span><span>' + esc(p.catatan) + '</span></div>' : '') + '</div>' +
      (conf ? '<div class="card sec"><h2>Sudah membayar?</h2><div class="sub" style="margin-bottom:12px">Kirim konfirmasi agar pembayaran Anda segera dicatat.</div>' + conf + '</div>' : '')) +
    '<div class="foot2 noprint">' + (v.email || v.wa ? 'Pertanyaan? Hubungi ' + esc([v.email, v.wa ? 'WhatsApp ' + v.wa : ''].filter(Boolean).join(' · ')) + '<br>' : '') + '<button class="btn sm" id="pr" style="margin-top:8px"><span class="mi" style="font-size:16px">print</span>Cetak / simpan PDF</button></div>';
  $('#pr').onclick = function () { window.print(); };
}
app.addEventListener('click', function (e) {
  var c = e.target.closest('[data-cp]'); if (c) { copy(c.dataset.cp); return; }
  var t = e.target.closest('[data-tab]'); if (t) { TAB = t.dataset.tab; render(); }
});
var T = (new URLSearchParams(location.search).get('t') || '').trim(), API = (window.CONFIG && window.CONFIG.API_URL) || '';   // sengaja TIDAK diambil dari link: mencegah link palsu menampilkan rekening orang lain
if (!srvOk(API)) fail('Halaman pembayaran belum dikonfigurasi');
else if (!/^[A-Za-z0-9]{20,40}$/.test(T)) fail('Link pembayaran tidak valid');
else fetch(API + '?action=invoice&t=' + encodeURIComponent(T)).then(function (r) { return r.json(); }).then(function (r) { if (!r || !r.ok) return fail('Invoice tidak ditemukan'); R = r; render(); }).catch(function () { fail('Tidak dapat memuat invoice'); });
})();
