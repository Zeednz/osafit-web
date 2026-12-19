/**
 * OSAFIT - Penghubung frontend (Netlify) ke backend (Google Apps Script)
 *
 * File ini meniru google.script.run, jadi kode di script.js TIDAK perlu diubah:
 *   google.script.run.withSuccessHandler(...).withFailureHandler(...).namaFungsi(...)
 * akan dikirim ke Apps Script lewat fetch.
 *
 * Wajib dimuat SEBELUM script.js.
 */
(function () {
  // URL web app Apps Script (Deploy > Manage deployments > Web app URL, berakhiran /exec)
  const API_URL = 'https://script.google.com/macros/s/AKfycbxr3dHWzIRKPXLQfuQ9Qckl-UIOxA-XgakS923lZARRB9kXp86mzBv5plm2Q-7p0cKb/exec';

  const BATAS_WAKTU_MS = 45000;

  async function panggil(nama, args) {
    const kontrol = new AbortController();
    const timer = setTimeout(function () { kontrol.abort(); }, BATAS_WAKTU_MS);
    try {
      // text/plain agar termasuk "simple request" (tanpa preflight CORS)
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ fn: nama, args: args }),
        signal: kontrol.signal
      });
      const data = await res.json();
      if (!data || data.ok !== true) {
        throw new Error((data && data.galatServer) || 'Respons server tidak valid');
      }
      return data.hasil;
    } finally {
      clearTimeout(timer);
    }
  }

  function buat(sukses, gagal) {
    return new Proxy({}, {
      get: function (_, prop) {
        if (prop === 'withSuccessHandler') return function (f) { return buat(f, gagal); };
        if (prop === 'withFailureHandler') return function (f) { return buat(sukses, f); };
        if (typeof prop !== 'string') return undefined;
        return function () {
          const args = Array.prototype.slice.call(arguments);
          panggil(prop, args).then(
            function (hasil) { if (sukses) sukses(hasil); },
            function (err) {
              if (gagal) gagal(err);
              else console.error('Panggilan ' + prop + ' gagal:', err);
            }
          );
        };
      }
    });
  }

  window.google = { script: { run: buat(null, null) } };
})();
