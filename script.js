(function () {
  const TAHAP_LIST = [
    'Pendaftaran Dibuka',
    'Pendaftaran Ditutup',
    'Pemilihan Dibuka',
    'Pemilihan Ditutup'
  ];

  const BATAS = { nama: 80, ttl: 80, asal: 80, motto: 200, visi: 1500, misi: 3000, program: 3000 };

  let statePemilih = null;
  let daftarPaslonCache = [];
  let daftarPaslonBeranda = [];
  let paslonModalAktif = null;
  let pinPanitia = '';
  let tahapSaatIni = '';
  let timerSlideshow = null;
  let timerFadeMasuk = null;

  const $ = (id) => document.getElementById(id);

  function tampilkanView(namaView) {
    document.querySelectorAll('.view').forEach((el) => {
      el.hidden = el.id !== 'view-' + namaView;
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.remove('aktif');
    });
    const navTarget = namaView === 'sukses' ? 'daftar'
      : namaView === 'suara-sukses' ? 'pemilih'
      : namaView;
    const navBtn = $('nav-' + navTarget);
    if (navBtn) navBtn.classList.add('aktif');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  $('nav-home').addEventListener('click', () => {
    tampilkanView('home');
    muatStatus();
  });

  $('nav-daftar').addEventListener('click', () => {
    if (tahapSaatIni !== TAHAP_LIST[0]) return;
    bukaHalamanDaftar();
  });

  $('nav-pemilih').addEventListener('click', () => {
    if (tahapSaatIni !== TAHAP_LIST[2]) return;
    resetBilikSuara();
    tampilkanView('pemilih');
  });

  $('nav-chart').addEventListener('click', () => {
    kunciChart();
    tampilkanView('chart');
  });

  function muatStatus() {
    $('info-umum').textContent = 'Memeriksa status tahapan...';
    google.script.run
      .withSuccessHandler((res) => {
        tahapSaatIni = res.tahap;
        const idx = TAHAP_LIST.indexOf(res.tahap);
        const items = $('tahap').querySelectorAll('li');
        items.forEach((li, i) => {
          li.classList.remove('lewat', 'aktif');
          if (i < idx) li.classList.add('lewat');
          if (i === idx) li.classList.add('aktif');
        });

        const navDaftar = $('nav-daftar');
        const navPemilih = $('nav-pemilih');

        if (res.tahap === TAHAP_LIST[0]) {
          navDaftar.disabled = false;
          navDaftar.title = 'Daftar sebagai pasangan calon';
          navPemilih.disabled = true;
          navPemilih.title = 'Sesi pemilihan belum dibuka';
          $('info-umum').textContent = 'Pendaftaran pasangan calon sedang berlangsung (' + res.jumlahPaslon + ' paslon terdaftar).';
        } else if (res.tahap === TAHAP_LIST[1]) {
          navDaftar.disabled = true;
          navDaftar.title = 'Pendaftaran sudah ditutup';
          navPemilih.disabled = true;
          navPemilih.title = 'Sesi pemilihan belum dibuka';
          $('info-umum').textContent = 'Pendaftaran ditutup. Panitia sedang memverifikasi berkas dan foto ' + res.jumlahPaslon + ' pasangan calon.';
        } else if (res.tahap === TAHAP_LIST[2]) {
          navDaftar.disabled = true;
          navDaftar.title = 'Pendaftaran sudah selesai';
          navPemilih.disabled = false;
          navPemilih.title = 'Masuk sebagai pemilih';
          $('info-umum').textContent = 'Pemilihan sedang berlangsung. Silakan masuk melalui menu Pemilih di atas.';
        } else {
          navDaftar.disabled = true;
          navDaftar.title = 'Pendaftaran sudah selesai';
          navPemilih.disabled = true;
          navPemilih.title = 'Sesi pemilihan sudah ditutup';
          $('info-umum').textContent = 'Seluruh rangkaian pemilihan telah selesai.';
        }

        daftarPaslonBeranda = res.paslon || [];
        renderSlideshowHero(daftarPaslonBeranda);
        renderKartuBeranda(daftarPaslonBeranda);
      })
      .withFailureHandler(() => {
        $('info-umum').textContent = 'Gagal memuat status. Muat ulang halaman ini.';
      })
      .getStatusAwal();
  }

  function renderSlideshowHero(list) {
    const wadah = $('hero-slideshow');
    if (!wadah) return;

    if (timerSlideshow) { clearInterval(timerSlideshow); timerSlideshow = null; }
    if (timerFadeMasuk) { clearTimeout(timerFadeMasuk); timerFadeMasuk = null; }
    wadah.innerHTML = '';

    const slideLogo = document.createElement('div');
    slideLogo.className = 'hero-slide slide-logo aktif';
    slideLogo.innerHTML = `
      <img src="https://lh3.googleusercontent.com/d/1BVvduv5IeMfNihlHWDtMuH8-Cz2Kprxk"
           alt="Logo OSAFIT"
           onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
      <div class="hero-slide-placeholder" style="display:none;">
        <span class="slide-nama">OSAFIT</span>
      </div>
    `;
    wadah.appendChild(slideLogo);

    list.forEach((p) => {
      const slide = document.createElement('div');
      slide.className = 'hero-slide';
      const labelNomor = escapeHtml(p.kategori) + ' 0' + p.nomor;
      const placeholderHtml = `
        <div class="hero-slide-placeholder">
          <span class="slide-no">${labelNomor}</span>
          <span class="slide-nama">${escapeHtml(p.ketuaNama)} &amp; ${escapeHtml(p.wakilNama)}</span>
        </div>
      `;

      if (p.fotoUrl) {
        slide.innerHTML = `
          <img src="${escapeHtml(p.fotoUrl)}" alt="Foto ${labelNomor}"
               onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
          <div class="hero-slide-placeholder" style="display:none;">
            <span class="slide-no">${labelNomor}</span>
            <span class="slide-nama">${escapeHtml(p.ketuaNama)} &amp; ${escapeHtml(p.wakilNama)}</span>
          </div>
        `;
      } else {
        slide.innerHTML = placeholderHtml;
      }
      wadah.appendChild(slide);
    });

    const slides = wadah.querySelectorAll('.hero-slide');
    if (slides.length > 1) {
      let aktifIdx = 0;
      timerSlideshow = setInterval(() => {
        slides[aktifIdx].classList.remove('aktif');
        timerFadeMasuk = setTimeout(() => {
          aktifIdx = (aktifIdx + 1) % slides.length;
          slides[aktifIdx].classList.add('aktif');
        }, 1800);
      }, 6000);
    }
  }

  function buatElemenKartuPaslon(p, bisaPilih) {
    const card = document.createElement('article');
    card.className = 'kartu-paslon';

    const labelNomor = escapeHtml(p.kategori) + ' 0' + p.nomor;
    const fotoHtml = p.fotoUrl
      ? `<img src="${escapeHtml(p.fotoUrl)}" alt="Foto ${labelNomor}" loading="lazy" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
         <div class="paslon-placeholder" style="display:none;">Foto ${labelNomor}<br><small>(Belum diunggah panitia)</small></div>`
      : `<div class="paslon-placeholder">Foto ${labelNomor}<br><small>(Belum diunggah panitia)</small></div>`;

    const tombolPilihHtml = bisaPilih
      ? `<button type="button" class="tombol" data-pilih="${p.nomor}" data-kat="${escapeHtml(p.kategori)}">Pilih ${labelNomor}</button>`
      : '';

    const likeHtml = (!bisaPilih && p.id)
      ? `<button type="button" class="tombol-like" data-like="${escapeHtml(p.id)}" aria-pressed="false" aria-label="Suka ${labelNomor}">
           <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
           <span class="like-jumlah">0</span>
         </button>`
      : '';

    card.innerHTML = `
      <div class="paslon-foto-wrap">
        <span class="paslon-nomor-chip">${labelNomor}</span>
        ${fotoHtml}
        ${likeHtml}
      </div>
      <div class="paslon-badan">
        <div class="paslon-pasangan-grid">
          <div class="paslon-orang">
            <div class="paslon-peran">Calon Ketua</div>
            <div class="paslon-nama">${escapeHtml(p.ketuaNama)}</div>
            <div class="paslon-asal">${escapeHtml(p.ketuaTtl)}</div>
            <div class="paslon-asal">${escapeHtml(p.ketuaAsal)}</div>
            <div class="paslon-motto">"${escapeHtml(p.ketuaMotto)}"</div>
          </div>
          <div class="paslon-orang wakil">
            <div class="paslon-peran">Calon Wakil Ketua</div>
            <div class="paslon-nama">${escapeHtml(p.wakilNama)}</div>
            <div class="paslon-asal">${escapeHtml(p.wakilTtl)}</div>
            <div class="paslon-asal">${escapeHtml(p.wakilAsal)}</div>
            <div class="paslon-motto">"${escapeHtml(p.wakilMotto)}"</div>
          </div>
        </div>
        <div class="paslon-aksi">
          <button type="button" class="tombol-sekunder" data-detail="${p.nomor}" data-kat="${escapeHtml(p.kategori)}">Lihat Visi, Misi &amp; Program</button>
          ${tombolPilihHtml}
        </div>
      </div>
    `;
    return card;
  }

  function renderDaftarPerKategori(list, idPutra, idPutri, bisaPilih) {
    const wadahPutra = $(idPutra);
    const wadahPutri = $(idPutri);
    if (!wadahPutra || !wadahPutri) return;

    wadahPutra.innerHTML = '';
    wadahPutri.innerHTML = '';

    const putra = list.filter((p) => String(p.kategori).toLowerCase() !== 'putri');
    const putri = list.filter((p) => String(p.kategori).toLowerCase() === 'putri');

    if (!putra.length) {
      wadahPutra.innerHTML = '<p class="bantu" style="grid-column: 1 / -1; text-align:center;">Belum ada pasangan calon Putra.</p>';
    } else {
      putra.forEach((p) => wadahPutra.appendChild(buatElemenKartuPaslon(p, bisaPilih)));
    }

    if (!putri.length) {
      wadahPutri.innerHTML = '<p class="bantu" style="grid-column: 1 / -1; text-align:center;">Belum ada pasangan calon Putri.</p>';
    } else {
      putri.forEach((p) => wadahPutri.appendChild(buatElemenKartuPaslon(p, bisaPilih)));
    }

    [wadahPutra, wadahPutri].forEach((wadah) => {
      wadah.querySelectorAll('[data-detail]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const no = Number(btn.getAttribute('data-detail'));
          const kat = btn.getAttribute('data-kat');
          const sumber = bisaPilih ? daftarPaslonCache : daftarPaslonBeranda;
          const paslon = sumber.find((x) => x.nomor === no && x.kategori === kat);
          if (paslon) bukaModalPaslon(paslon, bisaPilih);
        });
      });

      if (bisaPilih) {
        wadah.querySelectorAll('[data-pilih]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const no = Number(btn.getAttribute('data-pilih'));
            const kat = btn.getAttribute('data-kat');
            const paslon = daftarPaslonCache.find((x) => x.nomor === no && x.kategori === kat);
            if (paslon) kirimSuaraLangsung(paslon);
          });
        });
      }
    });
  }

  function renderKartuBeranda(list) {
    renderDaftarPerKategori(list, 'beranda-daftar-putra', 'beranda-daftar-putri', false);
    perbaruiTombolLike();
    muatLike();
  }

  function renderKartuPaslon(list, kategoriAkses) {
    renderDaftarPerKategori(list, 'bilik-daftar-putra', 'bilik-daftar-putri', true);

    const tampilPutra = kategoriAkses !== 'Putri';
    const tampilPutri = kategoriAkses !== 'Putra';

    $('judul-bilik-putra').hidden = !tampilPutra;
    $('bilik-daftar-putra').hidden = !tampilPutra;

    $('judul-bilik-putri').hidden = !tampilPutri;
    $('bilik-daftar-putri').hidden = !tampilPutri;
    $('judul-bilik-putri').style.marginTop = tampilPutra ? '2.75rem' : '0';
  }

  ['visi', 'misi', 'program'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('input', () => {
      $('hit-' + id).textContent = el.value.length + '/' + BATAS[id];
    });
  });

  function bukaHalamanDaftar() {
    $('form-paslon').reset();
    ['visi', 'misi', 'program'].forEach((id) => {
      $('hit-' + id).textContent = '0/' + BATAS[id];
    });
    bersihkanGalatForm();
    tampilkanView('daftar');
  }

  $('kembali-daftar').addEventListener('click', () => { tampilkanView('home'); muatStatus(); });
  $('btn-selesai').addEventListener('click', () => { tampilkanView('home'); muatStatus(); });

  function bersihkanGalatForm() {
    document.querySelectorAll('#form-paslon .err').forEach((e) => (e.textContent = ''));
    document.querySelectorAll('#form-paslon .field').forEach((f) => f.classList.remove('salah'));
    $('galat').hidden = true;
    $('galat').textContent = '';
  }

  $('form-paslon').addEventListener('submit', (e) => {
    e.preventDefault();
    bersihkanGalatForm();

    const payload = {
      kategori: $('paslonKategori').value,
      ketuaNama: $('ketuaNama').value.trim(),
      ketuaTtl: $('ketuaTtl').value.trim(),
      ketuaAsal: $('ketuaAsal').value.trim(),
      ketuaMotto: $('ketuaMotto').value.trim(),
      wakilNama: $('wakilNama').value.trim(),
      wakilTtl: $('wakilTtl').value.trim(),
      wakilAsal: $('wakilAsal').value.trim(),
      wakilMotto: $('wakilMotto').value.trim(),
      visi: $('visi').value.trim(),
      misi: $('misi').value.trim(),
      program: $('program').value.trim()
    };

    const wajib = [
      ['paslonKategori', 'kategori', 'Kategori Putra atau Putri wajib dipilih.'],
      ['ketuaNama', 'ketuaNama', 'Nama calon ketua wajib diisi.'],
      ['ketuaTtl', 'ketuaTtl', 'Tempat, tanggal lahir calon ketua wajib diisi.'],
      ['ketuaAsal', 'ketuaAsal', 'Asal daerah calon ketua wajib diisi.'],
      ['ketuaMotto', 'ketuaMotto', 'Motto hidup calon ketua wajib diisi.'],
      ['wakilNama', 'wakilNama', 'Nama calon wakil ketua wajib diisi.'],
      ['wakilTtl', 'wakilTtl', 'Tempat, tanggal lahir calon wakil ketua wajib diisi.'],
      ['wakilAsal', 'wakilAsal', 'Asal daerah calon wakil ketua wajib diisi.'],
      ['wakilMotto', 'wakilMotto', 'Motto hidup calon wakil ketua wajib diisi.'],
      ['visi', 'visi', 'Visi wajib diisi.'],
      ['misi', 'misi', 'Misi wajib diisi.'],
      ['program', 'program', 'Program wajib diisi.']
    ];

    let adaSalah = false;
    wajib.forEach(([id, key, msg]) => {
      if (!payload[key]) {
        $('err-' + id).textContent = msg;
        $(id).closest('.field').classList.add('salah');
        adaSalah = true;
      }
    });
    if (adaSalah) return;

    const btn = $('btn-kirim');
    btn.disabled = true;
    btn.textContent = 'Mengirim pendaftaran...';

    google.script.run
      .withSuccessHandler((res) => {
        btn.disabled = false;
        btn.textContent = 'Kirim pendaftaran';
        if (!res.ok) {
          $('galat').textContent = res.pesan;
          $('galat').hidden = false;
          return;
        }
        $('s-kategori').textContent = 'No. urut ' + res.kategori;
        $('s-nomor').textContent = res.nomor;
        $('s-pasangan').textContent = res.ketuaNama + ' & ' + res.wakilNama;
        tampilkanView('sukses');
      })
      .withFailureHandler(() => {
        btn.disabled = false;
        btn.textContent = 'Kirim pendaftaran';
        $('galat').textContent = 'Koneksi terputus. Silakan coba kirim ulang.';
        $('galat').hidden = false;
      })
      .daftarPaslon(payload);
  });

  $('kembali-pemilih').addEventListener('click', () => { resetBilikSuara(); tampilkanView('home'); muatStatus(); });
  $('btn-keluar-pemilih').addEventListener('click', resetBilikSuara);
  $('btn-selesai-voting').addEventListener('click', () => { resetBilikSuara(); tampilkanView('home'); muatStatus(); });

  function aturBidangUnit() {
    const karyawan = $('pemilihPeran').value === 'Karyawan';
    $('field-pemilihKelas').hidden = karyawan;
    $('field-pemilihUnit').hidden = !karyawan;
  }
  $('pemilihPeran').addEventListener('change', aturBidangUnit);

  function resetBilikSuara() {
    statePemilih = null;
    daftarPaslonCache = [];
    paslonModalAktif = null;
    $('form-login-pemilih').reset();
    aturBidangUnit();
    $('galat-pemilih').hidden = true;
    $('galat-bilik').hidden = true;
    $('step-login-pemilih').hidden = false;
    $('step-bilik-suara').hidden = true;
    $('bilik-daftar-putra').innerHTML = '';
    $('bilik-daftar-putri').innerHTML = '';
    tutupModal();
  }

  $('form-login-pemilih').addEventListener('submit', (e) => {
    e.preventDefault();
    const galatEl = $('galat-pemilih');
    galatEl.hidden = true;

    const nama = $('pemilihNama').value.trim();
    const peran = $('pemilihPeran').value;
    const unit = peran === 'Karyawan' ? $('pemilihUnit').value.trim() : $('pemilihKelas').value;

    if (!nama || !unit) {
      galatEl.textContent = 'Nama lengkap dan ' + (peran === 'Karyawan' ? 'unit/bagian' : 'kelas') + ' wajib diisi.';
      galatEl.hidden = false;
      return;
    }

    const btn = $('btn-cek-pemilih');
    btn.disabled = true;
    btn.textContent = 'Memproses data...';

    google.script.run
      .withSuccessHandler((res) => {
        btn.disabled = false;
        btn.textContent = 'Buka surat suara';

        if (!res.ok) {
          galatEl.textContent = res.pesan;
          galatEl.hidden = false;
          return;
        }

        statePemilih = { kunci: res.pemilih.kunci, profil: res.pemilih };
        daftarPaslonCache = res.paslon || [];

        $('info-nama-pemilih').textContent = res.pemilih.nama;
        $('info-peran-pemilih').textContent = res.pemilih.peran;
        $('info-unit-pemilih').textContent = (res.pemilih.peran === 'Karyawan' ? 'Unit: ' : 'Kelas: ') + res.pemilih.unit;

        renderKartuPaslon(daftarPaslonCache, res.pemilih.kategoriAkses);
        $('step-login-pemilih').hidden = true;
        $('step-bilik-suara').hidden = false;
      })
      .withFailureHandler(() => {
        btn.disabled = false;
        btn.textContent = 'Buka surat suara';
        galatEl.textContent = 'Terjadi gangguan jaringan. Silakan coba lagi.';
        galatEl.hidden = false;
      })
      .verifikasiPemilih({ nama: nama, peran: peran, unit: unit });
  });

  function bukaModalPaslon(p, bisaPilih) {
    paslonModalAktif = bisaPilih ? p : null;
    $('btn-pilih-dari-modal').hidden = !bisaPilih;
    $('modal-nomor').textContent = p.kategori + ' 0' + p.nomor;
    $('modal-judul').textContent = p.ketuaNama + ' & ' + p.wakilNama;
    $('modal-konten').innerHTML = `
      <div class="modal-blok"><h4>Visi</h4><p>${escapeHtml(p.visi)}</p></div>
      <div class="modal-blok"><h4>Misi</h4><p>${escapeHtml(p.misi)}</p></div>
      <div class="modal-blok"><h4>Program Kerja</h4><p>${escapeHtml(p.program)}</p></div>
    `;
    $('modal-paslon').hidden = false;
  }

  function tutupModal() {
    $('modal-paslon').hidden = true;
    paslonModalAktif = null;
  }

  $('btn-tutup-modal').addEventListener('click', tutupModal);
  $('btn-batal-modal').addEventListener('click', tutupModal);
  $('btn-pilih-dari-modal').addEventListener('click', () => {
    const p = paslonModalAktif;
    tutupModal();
    if (p) kirimSuaraLangsung(p);
  });

  function kirimSuaraLangsung(paslon) {
    if (!statePemilih) return;
    $('galat-bilik').hidden = true;

    const semuaTombol = document.querySelectorAll('#step-bilik-suara button');
    semuaTombol.forEach((b) => (b.disabled = true));

    google.script.run
      .withSuccessHandler((res) => {
        if (!res.ok) {
          semuaTombol.forEach((b) => (b.disabled = false));
          $('galat-bilik').textContent = res.pesan;
          $('galat-bilik').hidden = false;
          return;
        }
        resetBilikSuara();
        tampilkanView('suara-sukses');
      })
      .withFailureHandler(() => {
        semuaTombol.forEach((b) => (b.disabled = false));
        $('galat-bilik').textContent = 'Koneksi terputus saat mengirim suara. Silakan coba lagi.';
        $('galat-bilik').hidden = false;
      })
      .kirimSuara({
        kunci: statePemilih.kunci,
        nomorPaslon: paslon.nomor,
        kategori: paslon.kategori
      });
  }

  function kunciChart() {
    pinPanitia = '';
    $('form-pin-panitia').reset();
    $('galat-pin').hidden = true;
    $('galat-chart').hidden = true;
    $('chart-gerbang').hidden = false;
    $('chart-isi').hidden = true;
    $('wadah-chart-putra').innerHTML = '';
    $('wadah-chart-putri').innerHTML = '';
  }

  $('form-pin-panitia').addEventListener('submit', (e) => {
    e.preventDefault();
    const pin = $('pinPanitia').value.trim();
    const galat = $('galat-pin');
    galat.hidden = true;

    if (!pin) {
      galat.textContent = 'PIN wajib diisi.';
      galat.hidden = false;
      return;
    }

    const btn = $('btn-pin');
    btn.disabled = true;
    btn.textContent = 'Memeriksa...';

    google.script.run
      .withSuccessHandler((res) => {
        btn.disabled = false;
        btn.textContent = 'Buka hasil';
        if (!res.ok) {
          galat.textContent = res.pesan;
          galat.hidden = false;
          $('pinPanitia').value = '';
          return;
        }
        pinPanitia = pin;
        $('form-pin-panitia').reset();
        $('chart-gerbang').hidden = true;
        $('chart-isi').hidden = false;
        tampilkanHasil(res);
      })
      .withFailureHandler(() => {
        btn.disabled = false;
        btn.textContent = 'Buka hasil';
        galat.textContent = 'Koneksi bermasalah. Coba lagi.';
        galat.hidden = false;
      })
      .getHasilRekap(pin);
  });

  $('btn-refresh-chart').addEventListener('click', muatChart);
  $('btn-kunci-chart').addEventListener('click', kunciChart);

  function muatChart() {
    const galatEl = $('galat-chart');
    const btn = $('btn-refresh-chart');
    galatEl.hidden = true;
    btn.disabled = true;
    btn.textContent = 'Memuat...';

    google.script.run
      .withSuccessHandler((res) => {
        btn.disabled = false;
        btn.textContent = 'Perbarui Data';
        if (!res.ok) {
          kunciChart();
          $('galat-pin').textContent = res.pesan;
          $('galat-pin').hidden = false;
          return;
        }
        tampilkanHasil(res);
      })
      .withFailureHandler(() => {
        btn.disabled = false;
        btn.textContent = 'Perbarui Data';
        galatEl.textContent = 'Gagal mengambil data hasil suara. Coba lagi.';
        galatEl.hidden = false;
      })
      .getHasilRekap(pinPanitia);
  }

  function renderSatuLingkaran(wadah, list) {
    wadah.innerHTML = '';
    if (!list.length) {
      wadah.innerHTML = '<p class="bantu" style="text-align:center;">Belum ada pasangan calon.</p>';
      return;
    }

    const WARNA = ['#1d4ed8', '#facc15', '#0ea5e9', '#f97316', '#10b981', '#8b5cf6'];
    const total = list.reduce((sum, p) => sum + p.suara, 0);

    let sudut = 0;
    const segmen = [];
    list.forEach((p, idx) => {
      const porsi = total > 0 ? (p.suara / total) * 100 : 0;
      const akhir = sudut + porsi;
      if (porsi > 0) segmen.push(`${WARNA[idx % WARNA.length]} ${sudut.toFixed(2)}% ${akhir.toFixed(2)}%`);
      sudut = akhir;
    });

    const lingkaranEl = document.createElement('div');
    lingkaranEl.className = 'lingkaran-wrap';
    lingkaranEl.style.background = segmen.length ? `conic-gradient(${segmen.join(', ')})` : '#e2e8f0';
    lingkaranEl.innerHTML = `
      <div class="lingkaran-tengah">
        <span>Total Suara</span>
        <strong>${total}</strong>
      </div>
    `;
    wadah.appendChild(lingkaranEl);

    const legendaEl = document.createElement('div');
    legendaEl.className = 'legenda-chart';
    list.forEach((p, idx) => {
      const persen = total > 0 ? ((p.suara / total) * 100).toFixed(1) : '0.0';
      const item = document.createElement('div');
      item.className = 'baris-chart';
      item.innerHTML = `
        <div class="legenda-kiri">
          <span class="titik-warna" style="background:${WARNA[idx % WARNA.length]};"></span>
          <span class="baris-chart-nama">0${p.nomor} &mdash; ${escapeHtml(p.ketuaNama)} &amp; ${escapeHtml(p.wakilNama)}</span>
        </div>
        <span class="baris-chart-skor">${p.suara} (${persen}%)</span>
      `;
      legendaEl.appendChild(item);
    });
    wadah.appendChild(legendaEl);
  }

  function tampilkanHasil(res) {
    $('chart-tahap').textContent = res.tahap;
    $('stat-total-suara').textContent = res.totalSuara;
    $('stat-total-paslon').textContent = res.paslon.length;

    const putra = res.paslon.filter((p) => String(p.kategori).toLowerCase() !== 'putri');
    const putri = res.paslon.filter((p) => String(p.kategori).toLowerCase() === 'putri');

    renderSatuLingkaran($('wadah-chart-putra'), putra);
    renderSatuLingkaran($('wadah-chart-putri'), putri);
  }

  // ====== LIKE PASLON (beranda) ======
  let likeJumlah = {};            // { P001: 12, ... }
  let likeSaya = {};              // { P001: true } = paslon yang sudah saya sukai
  const likeSedangProses = {};    // cegah klik ganda per paslon
  let idPerangkatCache = '';

  function idPerangkat() {
    if (idPerangkatCache) return idPerangkatCache;
    let id = '';
    try { id = localStorage.getItem('osafit_perangkat') || ''; } catch (e) {}
    if (!/^[A-Za-z0-9-]{16,64}$/.test(id)) {
      id = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
      try { localStorage.setItem('osafit_perangkat', id); } catch (e) {}
    }
    idPerangkatCache = id;
    return id;
  }

  function perbaruiTombolLike() {
    document.querySelectorAll('.tombol-like').forEach((btn) => {
      const id = btn.getAttribute('data-like');
      btn.setAttribute('aria-pressed', likeSaya[id] ? 'true' : 'false');
      btn.querySelector('.like-jumlah').textContent = likeJumlah[id] || 0;
    });
  }

  function muatLike() {
    google.script.run
      .withSuccessHandler((res) => {
        if (!res || !res.ok) return;
        likeJumlah = res.jumlah || {};
        likeSaya = {};
        (res.saya || []).forEach((id) => { likeSaya[id] = true; });
        perbaruiTombolLike();
      })
      .withFailureHandler(() => {})
      .getLike(idPerangkat());
  }

  // Satu pendengar klik untuk semua tombol like (tetap jalan walau kartu digambar ulang)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest ? e.target.closest('.tombol-like') : null;
    if (!btn) return;
    const id = btn.getAttribute('data-like');
    if (!id || likeSedangProses[id]) return;
    likeSedangProses[id] = true;

    const sebelumSuka = !!likeSaya[id];
    const sebelumJumlah = likeJumlah[id] || 0;

    // Tampilan langsung berubah dulu, lalu disamakan dengan jawaban server
    likeSaya[id] = !sebelumSuka;
    likeJumlah[id] = Math.max(0, sebelumJumlah + (sebelumSuka ? -1 : 1));
    perbaruiTombolLike();

    google.script.run
      .withSuccessHandler((res) => {
        likeSedangProses[id] = false;
        if (res && res.ok) {
          likeSaya[id] = !!res.suka;
          likeJumlah[id] = res.jumlah;
        } else {
          likeSaya[id] = sebelumSuka;
          likeJumlah[id] = sebelumJumlah;
        }
        perbaruiTombolLike();
      })
      .withFailureHandler(() => {
        likeSedangProses[id] = false;
        likeSaya[id] = sebelumSuka;
        likeJumlah[id] = sebelumJumlah;
        perbaruiTombolLike();
      })
      .toggleLike(idPerangkat(), id);
  });

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  muatStatus();
})();
