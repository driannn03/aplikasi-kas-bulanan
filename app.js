/**
 * Frontend Aplikasi Catatan Kas
 * Fitur: Kategori Dinamis, Upload Gambar/Struk (Base64), Edit & Hapus Transaksi (Bootstrap Modal)
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyJ1LzcP6XHUN6xuLwfKJpoMVHO4NT1AoLXBEiYfHEHtqY1oxt6aREFh7R9e3_DsusIEA/exec';

// Daftar Kategori berdasarkan Tipe Transaksi
const KATEGORI_LIST = {
  Masuk: [
    'Gaji',
    'Penjualan barang (COD)',
    'Lain-lain'
  ],
  Keluar: [
    'Bayar Hutang',
    'Jajan',
    'Service',
    'Pembelian Barang (COD)',
    'Pakaian',
    'Makan',
    'Lain-lain'
  ]
};

// Referensi Elemen DOM Form Tambah
const tanggalInput = document.getElementById('tanggal');
const tipeInput = document.getElementById('tipe');
const kategoriInput = document.getElementById('kategori');
const nominalInput = document.getElementById('nominal');
const keteranganInput = document.getElementById('keterangan');
const buktiInput = document.getElementById('bukti');
const form = document.getElementById('kasForm');
const btnSubmit = document.getElementById('btnSubmit');

// Referensi Elemen DOM Tabel & Ringkasan
const tbody = document.getElementById('tabelBody');
const totalMasukEl = document.getElementById('totalMasuk');
const totalKeluarEl = document.getElementById('totalKeluar');
const saldoAkhirEl = document.getElementById('saldoAkhir');
const notifArea = document.getElementById('notifArea');

// Referensi Elemen DOM Tab Data Gaji & Sisa
const tanggalGajianInput = document.getElementById('tanggalGajian');
const infoPeriodeBerjalanEl = document.getElementById('infoPeriodeBerjalan');
const gajiPeriodeIniEl = document.getElementById('gajiPeriodeIni');
const keluarPeriodeIniEl = document.getElementById('keluarPeriodeIni');
const sisaPeriodeIniEl = document.getElementById('sisaPeriodeIni');
const persenSaveIniEl = document.getElementById('persenSaveIni');
const totalSaveSemuaEl = document.getElementById('totalSaveSemua');
const tabelGajiBody = document.getElementById('tabelGajiBody');

// Referensi Elemen DOM Modal Edit
const editModalEl = document.getElementById('editModal');
const editModal = new bootstrap.Modal(editModalEl);
const editForm = document.getElementById('editForm');
const editIdInput = document.getElementById('editId');
const editTanggalInput = document.getElementById('editTanggal');
const editTipeInput = document.getElementById('editTipe');
const editKategoriInput = document.getElementById('editKategori');
const editNominalInput = document.getElementById('editNominal');
const editKeteranganInput = document.getElementById('editKeterangan');
const editBuktiInput = document.getElementById('editBukti');
const editBuktiInfo = document.getElementById('editBuktiInfo');
const btnSaveEdit = document.getElementById('btnSaveEdit');

// Referensi Elemen DOM Modal Hapus
const deleteModalEl = document.getElementById('deleteModal');
const deleteModal = new bootstrap.Modal(deleteModalEl);
const btnConfirmDelete = document.getElementById('btnConfirmDelete');

let dataTransaksi = [];
let pendingDeleteId = null;

// Set tanggal hari ini secara default
if (tanggalInput) {
  tanggalInput.valueAsDate = new Date();
}

// Muat preferensi tanggal gajian dari localStorage
const savedTanggalGajian = Number(localStorage.getItem('tanggalGajian'));
if (tanggalGajianInput && savedTanggalGajian >= 1 && savedTanggalGajian <= 31) {
  tanggalGajianInput.value = savedTanggalGajian;
}
if (tanggalGajianInput) {
  tanggalGajianInput.addEventListener('change', () => {
    let tgl = Number(tanggalGajianInput.value) || 25;
    tgl = Math.max(1, Math.min(31, tgl));
    tanggalGajianInput.value = tgl;
    localStorage.setItem('tanggalGajian', String(tgl));
    renderDataGaji(dataTransaksi);
  });
}

/**
 * Mengisi opsi dropdown kategori sesuai tipe yang dipilih (Masuk / Keluar).
 */
function updateKategoriOptions(selectTipe, selectKategori, selectedValue = '') {
  const tipe = selectTipe.value;
  const opsi = KATEGORI_LIST[tipe] || ['Lain-lain'];
  selectKategori.innerHTML = '';

  opsi.forEach((kat) => {
    const opt = document.createElement('option');
    opt.value = kat;
    opt.textContent = kat;
    if (kat === selectedValue) opt.selected = true;
    selectKategori.appendChild(opt);
  });

  // Jika data lama memiliki kategori yang belum ada di daftar, tetap tampilkan
  if (selectedValue && !opsi.includes(selectedValue)) {
    const optExtra = document.createElement('option');
    optExtra.value = selectedValue;
    optExtra.textContent = selectedValue;
    optExtra.selected = true;
    selectKategori.appendChild(optExtra);
  }
}

// Inisialisasi kategori awal dan listener perubahan tipe
updateKategoriOptions(tipeInput, kategoriInput);
tipeInput.addEventListener('change', () => updateKategoriOptions(tipeInput, kategoriInput));
editTipeInput.addEventListener('change', () => updateKategoriOptions(editTipeInput, editKategoriInput));

/**
 * Menampilkan pesan notifikasi inline (tanpa alert).
 */
function tampilNotif(pesan, jenis = 'success') {
  const cls = jenis === 'danger' ? 'alert-danger' : 'alert-success';
  notifArea.innerHTML = `
    <div class="alert ${cls} alert-dismissible fade show" role="alert">
      ${escapeHtml(pesan)}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Tutup"></button>
    </div>
  `;
  setTimeout(() => {
    if (notifArea.firstChild) notifArea.innerHTML = '';
  }, 4000);
}

/**
 * Format angka menjadi mata uang Rupiah.
 */
function formatRupiah(angka) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(Number(angka) || 0);
}

/**
 * Deteksi apakah transaksi bertipe pemasukan.
 */
function isPemasukan(tipe) {
  const nilai = String(tipe || '').trim().toLowerCase();
  return nilai === 'masuk' || nilai === 'uang masuk' || nilai.includes('masuk');
}

/**
 * Proteksi teks terhadap karakter HTML/XSS.
 */
function escapeHtml(teks) {
  return String(teks ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Mengonversi file gambar menjadi objek Base64 untuk dikirim ke Apps Script.
 */
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    if (file.size > 3 * 1024 * 1024) {
      return reject(new Error('Ukuran gambar terlalu besar (maksimal 3MB).'));
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      resolve({
        name: file.name,
        mimeType: file.type || 'image/jpeg',
        base64
      });
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Parser response JSON yang aman.
 */
async function parseJsonResponse(res, fallbackMessage) {
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(fallbackMessage || 'Respons server tidak valid.');
  }
  if (!json || json.ok === false) {
    throw new Error((json && json.error) || fallbackMessage || 'Operasi gagal.');
  }
  return json;
}

async function apiGetList() {
  const url = `${API_URL}?action=list&_t=${Date.now()}`;
  const res = await fetch(url, { cache: 'no-store' });
  const json = await parseJsonResponse(res, 'Gagal memuat data.');
  return Array.isArray(json.data) ? json.data : [];
}

async function apiPost(payload) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return parseJsonResponse(res, 'Operasi gagal.');
}

/**
 * Menampilkan data transaksi ke tabel dan menghitung total saldo.
 */
function renderData(data) {
  dataTransaksi = data;
  tbody.innerHTML = '';
  let masuk = 0;
  let keluar = 0;

  if (!data.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Belum ada transaksi.</td></tr>';
  } else {
    data.forEach((item) => {
      const nominal = Number(item.nominal) || 0;
      const pemasukan = isPemasukan(item.tipe);

      if (pemasukan) masuk += nominal;
      else keluar += nominal;

      const badgeClass = pemasukan ? 'bg-success' : 'bg-danger';
      const buktiHtml = item.buktiUrl
        ? `<a href="${escapeHtml(item.buktiUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-info">Lihat</a>`
        : `<span class="text-muted small">-</span>`;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(item.tanggal)}</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(item.tipe)}</span></td>
        <td><span class="badge badge-kategori">${escapeHtml(item.kategori || '-')}</span></td>
        <td>${escapeHtml(item.keterangan)}</td>
        <td class="text-end fw-semibold">${formatRupiah(nominal)}</td>
        <td class="text-center">${buktiHtml}</td>
        <td class="text-center text-nowrap">
          <button type="button" class="btn btn-sm btn-outline-warning me-1 btn-edit">Edit</button>
          <button type="button" class="btn btn-sm btn-outline-danger btn-hapus">Hapus</button>
        </td>
      `;

      tr.querySelector('.btn-edit').addEventListener('click', () => bukaModalEdit(item));
      tr.querySelector('.btn-hapus').addEventListener('click', () => bukaModalHapus(item.id));
      tbody.appendChild(tr);
    });
  }

  if (totalMasukEl) totalMasukEl.innerText = formatRupiah(masuk);
  if (totalKeluarEl) totalKeluarEl.innerText = formatRupiah(keluar);
  if (saldoAkhirEl) saldoAkhirEl.innerText = formatRupiah(masuk - keluar);

  // Perbarui rekap pada tab Data Gaji & Sisa
  renderDataGaji(data);
}

/**
 * Menghitung kunci & rentang tanggal periode gaji berdasarkan tanggal gajian.
 */
function getPeriodeInfo(dateStr, payDay) {
  const parts = String(dateStr || '').split('-');
  if (parts.length !== 3) return null;
  const y = Number(parts[0]);
  const m = Number(parts[1]); // 1-12
  const d = Number(parts[2]);
  if (!y || !m || !d) return null;

  let startYear = y;
  let startMonth = m;
  if (d < payDay) {
    startMonth -= 1;
    if (startMonth === 0) {
      startMonth = 12;
      startYear -= 1;
    }
  }

  let endYear = startYear;
  let endMonth = startMonth + 1;
  if (endMonth === 13) {
    endMonth = 1;
    endYear += 1;
  }

  const startDate = new Date(startYear, startMonth - 1, payDay);
  const endDate = new Date(endYear, endMonth - 1, payDay - 1);
  const fmt = (dt) => dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  const key = `${startYear}-${String(startMonth).padStart(2, '0')}`;

  return { key, label: `${fmt(startDate)} – ${fmt(endDate)}` };
}

/**
 * Menampilkan ringkasan & tabel Data Gaji & Sisa per periode gaji.
 */
function renderDataGaji(data) {
  if (!tabelGajiBody) return;
  const payDay = Math.max(1, Math.min(31, Number(tanggalGajianInput?.value) || 25));

  // Hitung periode berjalan berdasarkan tanggal hari ini
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const currentPeriod = getPeriodeInfo(todayStr, payDay);
  if (infoPeriodeBerjalanEl && currentPeriod) {
    infoPeriodeBerjalanEl.innerText = currentPeriod.label;
  }

  // Kelompokkan transaksi per periode
  const groups = {};
  data.forEach((item) => {
    const info = getPeriodeInfo(item.tanggal, payDay);
    if (!info) return;
    if (!groups[info.key]) {
      groups[info.key] = { key: info.key, label: info.label, gaji: 0, masukLain: 0, keluar: 0 };
    }

    const nominal = Number(item.nominal) || 0;
    const kat = String(item.kategori || '').trim().toLowerCase();
    if (isPemasukan(item.tipe)) {
      if (kat === 'gaji') groups[info.key].gaji += nominal;
      else groups[info.key].masukLain += nominal;
    } else {
      groups[info.key].keluar += nominal;
    }
  });

  // Update kartu periode berjalan
  const curr = (currentPeriod && groups[currentPeriod.key]) || { gaji: 0, masukLain: 0, keluar: 0 };
  const sisaCurr = (curr.gaji + curr.masukLain) - curr.keluar;
  const basisCurr = curr.gaji > 0 ? curr.gaji : (curr.gaji + curr.masukLain);
  const persenCurr = basisCurr > 0 ? Math.round((sisaCurr / basisCurr) * 100) : 0;

  if (gajiPeriodeIniEl) gajiPeriodeIniEl.innerText = formatRupiah(curr.gaji);
  if (keluarPeriodeIniEl) keluarPeriodeIniEl.innerText = formatRupiah(curr.keluar);
  if (sisaPeriodeIniEl) {
    sisaPeriodeIniEl.innerText = formatRupiah(sisaCurr);
    sisaPeriodeIniEl.className = `mb-0 fw-bold ${sisaCurr >= 0 ? 'text-primary' : 'text-danger'}`;
  }
  if (persenSaveIniEl) persenSaveIniEl.innerText = `${persenCurr}% tersisa`;

  // Render tabel per periode (terbaru di atas)
  const sorted = Object.values(groups).sort((a, b) => b.key.localeCompare(a.key));
  tabelGajiBody.innerHTML = '';

  if (!sorted.length) {
    tabelGajiBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Belum ada data transaksi.</td></tr>';
    if (totalSaveSemuaEl) totalSaveSemuaEl.innerText = formatRupiah(0);
    return;
  }

  let totalSave = 0;
  sorted.forEach((p) => {
    const sisa = (p.gaji + p.masukLain) - p.keluar;
    totalSave += sisa;
    const basis = p.gaji > 0 ? p.gaji : (p.gaji + p.masukLain);
    const persen = basis > 0 ? Math.round((sisa / basis) * 100) : 0;
    const badgeCls = sisa >= 0 ? 'bg-success-subtle text-success-emphasis' : 'bg-danger-subtle text-danger-emphasis';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="fw-semibold">${escapeHtml(p.label)}</td>
      <td class="text-end text-success fw-semibold">${formatRupiah(p.gaji)}</td>
      <td class="text-end text-muted">${formatRupiah(p.masukLain)}</td>
      <td class="text-end text-danger">${formatRupiah(p.keluar)}</td>
      <td class="text-end fw-bold ${sisa >= 0 ? 'text-primary' : 'text-danger'}">${formatRupiah(sisa)}</td>
      <td class="text-center"><span class="badge ${badgeCls}">${persen}%</span></td>
    `;
    tabelGajiBody.appendChild(tr);
  });

  if (totalSaveSemuaEl) totalSaveSemuaEl.innerText = formatRupiah(totalSave);
}

/**
 * Memuat ulang daftar transaksi dari server.
 */
async function muatUlang() {
  tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Memuat data...</td></tr>';
  try {
    const data = await apiGetList();
    renderData(data);
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

/**
 * Handler Submit Form Tambah Transaksi.
 */
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  btnSubmit.disabled = true;
  const labelAwal = btnSubmit.innerText;
  btnSubmit.innerText = 'Menyimpan...';

  try {
    const file = buktiInput.files[0];
    const buktiData = await readFileAsBase64(file);

    await apiPost({
      action: 'add',
      tanggal: tanggalInput.value,
      tipe: tipeInput.value,
      kategori: kategoriInput.value,
      nominal: Number(nominalInput.value),
      keterangan: keteranganInput.value.trim(),
      bukti: buktiData
    });

    form.reset();
    if (tanggalInput) tanggalInput.valueAsDate = new Date();
    updateKategoriOptions(tipeInput, kategoriInput);
    tampilNotif('Transaksi berhasil disimpan!', 'success');
    await muatUlang();
  } catch (err) {
    tampilNotif('Gagal menyimpan: ' + err.message, 'danger');
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerText = labelAwal;
  }
});

/**
 * Membuka modal Edit dengan data transaksi yang dipilih.
 */
function bukaModalEdit(item) {
  editIdInput.value = item.id;
  editTanggalInput.value = item.tanggal;
  editTipeInput.value = isPemasukan(item.tipe) ? 'Masuk' : 'Keluar';
  updateKategoriOptions(editTipeInput, editKategoriInput, item.kategori);
  editNominalInput.value = Number(item.nominal) || 0;
  editKeteranganInput.value = item.keterangan || '';
  editBuktiInput.value = '';
  editBuktiInfo.innerHTML = item.buktiUrl
    ? `Bukti saat ini: <a href="${escapeHtml(item.buktiUrl)}" target="_blank" rel="noopener noreferrer">Lihat gambar</a>`
    : 'Belum ada gambar struk.';
  editModal.show();
}

/**
 * Handler Submit Form Edit Transaksi.
 */
editForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  btnSaveEdit.disabled = true;
  const labelAwal = btnSaveEdit.innerText;
  btnSaveEdit.innerText = 'Menyimpan...';

  try {
    const file = editBuktiInput.files[0];
    const buktiData = await readFileAsBase64(file);

    await apiPost({
      action: 'edit',
      id: editIdInput.value,
      tanggal: editTanggalInput.value,
      tipe: editTipeInput.value,
      kategori: editKategoriInput.value,
      nominal: Number(editNominalInput.value),
      keterangan: editKeteranganInput.value.trim(),
      bukti: buktiData
    });

    editModal.hide();
    tampilNotif('Transaksi berhasil diperbarui!', 'success');
    await muatUlang();
  } catch (err) {
    tampilNotif('Gagal memperbarui: ' + err.message, 'danger');
  } finally {
    btnSaveEdit.disabled = false;
    btnSaveEdit.innerText = labelAwal;
  }
});

/**
 * Membuka modal konfirmasi hapus.
 */
function bukaModalHapus(id) {
  pendingDeleteId = id;
  deleteModal.show();
}

/**
 * Eksekusi hapus saat tombol "Ya, Hapus" diklik.
 */
btnConfirmDelete.addEventListener('click', async () => {
  if (!pendingDeleteId) return;
  deleteModal.hide();
  tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Menghapus data...</td></tr>';

  try {
    await apiPost({ action: 'delete', id: pendingDeleteId });
    tampilNotif('Transaksi berhasil dihapus!', 'success');
  } catch (err) {
    tampilNotif('Gagal menghapus: ' + err.message, 'danger');
  } finally {
    pendingDeleteId = null;
    await muatUlang();
  }
});

// Muat data pertama kali saat halaman dibuka
muatUlang();
