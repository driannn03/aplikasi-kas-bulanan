const API_URL = 'https://script.google.com/macros/s/AKfycbxamwhZKS9R2VvQqwZs_vvv03tDxADWiKNil8S0Kn8YGlQgBzZHFeWCqpg2NSDurUkkcA/exec';

const tanggalInput = document.getElementById('tanggal');
const tipeInput = document.getElementById('tipe');
const nominalInput = document.getElementById('nominal');
const keteranganInput = document.getElementById('keterangan');
const form = document.getElementById('kasForm');
const btnSubmit = document.getElementById('btnSubmit');
const tbody = document.getElementById('tabelBody');
const totalMasukEl = document.getElementById('totalMasuk');
const totalKeluarEl = document.getElementById('totalKeluar');
const saldoAkhirEl = document.getElementById('saldoAkhir');

if (tanggalInput) {
  tanggalInput.valueAsDate = new Date();
}

function formatRupiah(angka) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(Number(angka) || 0);
}

function isPemasukan(tipe) {
  const nilai = String(tipe || '').trim().toLowerCase();
  return nilai === 'masuk' || nilai === 'uang masuk' || nilai.includes('masuk');
}

function escapeHtml(teks) {
  return String(teks ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

function renderData(data) {
  tbody.innerHTML = '';
  let masuk = 0;
  let keluar = 0;

  if (!data.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Belum ada transaksi.</td></tr>';
  } else {
    data.forEach((item) => {
      const nominal = Number(item.nominal) || 0;
      const pemasukan = isPemasukan(item.tipe);

      if (pemasukan) masuk += nominal;
      else keluar += nominal;

      const badgeClass = pemasukan ? 'bg-success' : 'bg-danger';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(item.tanggal)}</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(item.tipe)}</span></td>
        <td>${escapeHtml(item.keterangan)}</td>
        <td class="text-end fw-semibold">${formatRupiah(nominal)}</td>
        <td class="text-center">
          <button type="button" class="btn btn-sm btn-outline-danger" data-id="${escapeHtml(item.id)}">Hapus</button>
        </td>
      `;

      const btnHapus = tr.querySelector('button');
      btnHapus.addEventListener('click', () => hapusData(item.id));
      tbody.appendChild(tr);
    });
  }

  if (totalMasukEl) totalMasukEl.innerText = formatRupiah(masuk);
  if (totalKeluarEl) totalKeluarEl.innerText = formatRupiah(keluar);
  if (saldoAkhirEl) saldoAkhirEl.innerText = formatRupiah(masuk - keluar);
}

async function muatUlang() {
  tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Memuat data...</td></tr>';
  try {
    const data = await apiGetList();
    renderData(data);
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center text-danger">${escapeHtml(err.message)}</td></tr>`;
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  btnSubmit.disabled = true;
  const labelAwal = btnSubmit.innerText;
  btnSubmit.innerText = 'Menyimpan...';

  try {
    await apiPost({
      action: 'add',
      tanggal: tanggalInput.value,
      tipe: tipeInput.value,
      nominal: Number(nominalInput.value),
      keterangan: keteranganInput.value.trim()
    });
    form.reset();
    if (tanggalInput) tanggalInput.valueAsDate = new Date();
    await muatUlang();
  } catch (err) {
    alert('Gagal menyimpan: ' + err.message);
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerText = labelAwal || 'Simpan Transaksi';
  }
});

async function hapusData(id) {
  if (!confirm('Yakin ingin menghapus transaksi ini?')) return;
  tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Menghapus data...</td></tr>';
  try {
    await apiPost({ action: 'delete', id });
    await muatUlang();
  } catch (err) {
    alert('Gagal menghapus: ' + err.message);
    await muatUlang();
  }
}

muatUlang();
