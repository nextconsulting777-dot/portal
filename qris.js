/* Pembantu QRIS & QR code (dipakai admin dan halaman pembayaran klien). Butuh vendor/qrcode.js untuk QR.svg(). */
(function (g) {
  function crc16(s) { var c = 0xFFFF, i, j; for (i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (j = 0; j < 8; j++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return ('0000' + c.toString(16).toUpperCase()).slice(-4); }
  function tlv(s) { var out = [], i = 0; while (i < s.length) { var id = s.substr(i, 2), l = parseInt(s.substr(i + 2, 2), 10); if (!/^\d{2}$/.test(id) || isNaN(l) || i + 4 + l > s.length) return null; out.push({ id: id, val: s.substr(i + 4, l) }); i += 4 + l; } return out; }
  function check(s) {
    s = String(s || '').trim(); if (s.indexOf('000201') !== 0) return { ok: false, error: 'Bukan payload QRIS (harus diawali 000201).' };
    var t = tlv(s); if (!t) return { ok: false, error: 'Format payload QRIS rusak.' };
    var last = t[t.length - 1]; if (last.id !== '63' || last.val.length !== 4) return { ok: false, error: 'Payload QRIS tidak memiliki CRC.' };
    if (crc16(s.slice(0, -4)) !== last.val.toUpperCase()) return { ok: false, error: 'CRC payload QRIS tidak cocok; salin ulang payload dengan utuh.' };
    var f = function (id) { var x = t.filter(function (y) { return y.id === id; })[0]; return x ? x.val : ''; };
    return { ok: true, merchant: f('59'), kota: f('60'), jenis: f('01') === '12' ? 'dinamis' : 'statis' };
  }
  /** QRIS statis -> dinamis dengan nominal (tag 54), CRC dihitung ulang. */
  function dynamic(s, amount) {
    var c = check(s); if (!c.ok) throw new Error(c.error);
    var amt = Math.round(Number(amount)); if (!(amt > 0) || amt > 999999999999) throw new Error('Nominal tidak valid.');
    var t = tlv(String(s).trim()).filter(function (x) { return x.id !== '54' && x.id !== '63'; });
    t.forEach(function (x) { if (x.id === '01') x.val = '12'; });
    t.push({ id: '54', val: String(amt) });
    t.sort(function (a, b) { return parseInt(a.id, 10) - parseInt(b.id, 10); });   // urut ID sesuai standar EMV
    var body = t.map(function (x) { return x.id + ('0' + x.val.length).slice(-2) + x.val; }).join('') + '6304';
    return body + crc16(body);
  }
  function svg(text, cell) {
    if (typeof g.qrcode !== 'function') throw new Error('Pustaka QR belum dimuat.');
    var q = g.qrcode(0, 'M'); q.addData(String(text)); q.make();
    return q.createSvgTag({ cellSize: cell || 4, margin: 2, scalable: true });
  }
  g.QRIS = { crc16: crc16, tlv: tlv, check: check, dynamic: dynamic, svg: svg };
})(typeof window !== 'undefined' ? window : globalThis);
