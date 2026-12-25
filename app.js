const API_URL = 'https://script.google.com/macros/s/AKfycbxamwhZKS9R2VvQqwZs_vvv03tDxADWiKNil8S0Kn8YGlQgBzZHFeWCqpg2NSDurUkkcA/exec';

const tanggalInput = document.getElementById('tanggal');
const form = document.getElementById('kasForm');
const btnSubmit = document.getElementById('btnSubmit');
const tbody = document.getElementById('tabelBody');

tanggalInput.valueAsDate = new Date();

function formatRupiah(angka) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(Number(angka) || 0);
}

async function apiGetList() {
  const res = await fetch(`${API_URL}?action=list`);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Gagal memuat data');
  return json.data || [];
}

async function apiPost(payload) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Operasi gagal');
  return json;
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
      if (item.tipe === 'Masuk') masuk += nominal;
      else keluar += nominal;

      const badgeClass = item.tipe === 'Masuk' ? 'bg-success' : 'bg-danger';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${item.tanggal}</td>
        <td><span class="badge ${badgeClass}">${item.tipe}</span></td>
        <td>${item.keterangan}</td>
        <td class="text-end fw-semibold">${formatRupiah(nominal)}</td>
        <td class="text-center">
          <button class="btn btn-sm btn-outline-danger" data-id="${item.id}">Hapus</button>
        </td>
      `;
      tr.querySelector('button').addEventListener('click', () => hapusData(item.id));
      tbody.appendChild(tr);
    });
  }

  document.getElementById('totalMasuk').innerText = formatRupiah(masuk);
  document.getElementById('totalKeluar').innerText = formatRupiah(keluar);
  document.getElementById('saldoAkhir').innerText = formatRupiah(masuk - keluar);
}

async function muatUlang() {
  tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Memuat data...</td></tr>';
  try {
    const data = await apiGetList();
    renderData(data);
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center text-danger">${err.message}</td></tr>`;
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  btnSubmit.disabled = true;
  btnSubmit.innerText = 'Menyimpan...';

  try {
    await apiPost({
      action: 'add',
      tanggal: tanggalInput.value,
      tipe: document.getElementById('tipe').value,
      nominal: Number(document.getElementById('nominal').value),
      keterangan: document.getElementById('keterangan').value.trim()
    });
    form.reset();
    tanggalInput.valueAsDate = new Date();
    await muatUlang();
  } catch (err) {
    alert('Gagal menyimpan: ' + err.message);
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerText = 'Simpan Transaksi';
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
