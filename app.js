const SUPABASE_URL = "https://lifhsscxrrwfwxfvrkrn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_jtI0KwJM7fhQOLt_SHGpqw_3Wc-7thH";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let semuaPegawai = [];
let listDivisi = [];
let listJabatan = [];

const form = document.getElementById("pegawaiForm");
const searchInput = document.getElementById("searchInput");
const filterDivisi = document.getElementById("filterDivisi");

function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3000);
}

function setCloudStatus(online, text) {
  const dot = document.getElementById("statusDot");
  const statusText = document.getElementById("statusText");
  dot.className = "dot " + (online ? "online" : "offline");
  statusText.textContent = text;
}

function formatRupiah(angka) {
  return "Rp " + Number(angka || 0).toLocaleString("id-ID");
}

function getInitials(nama) {
  return nama
    .split(" ")
    .slice(0, 2)
    .map(n => n[0])
    .join("")
    .toUpperCase();
}

window.scrollToForm = function() {
  document.getElementById("formSection").scrollIntoView({ behavior: "smooth" });
  document.getElementById("nip").focus();
};

async function initApp() {
  await loadMasterData();
  await loadPegawai();
}

async function loadMasterData() {
  const [{ data: divisi, error: errDiv }, { data: jabatan, error: errJab }] = await Promise.all([
    supabaseClient.from("divisi").select("*").order("id"),
    supabaseClient.from("jabatan").select("*").order("id")
  ]);

  if (errDiv || errJab) {
    setCloudStatus(false, "Gagal koneksi API");
    console.error(errDiv || errJab);
    return;
  }

  listDivisi = divisi || [];
  listJabatan = jabatan || [];

  document.getElementById("divisiSelect").innerHTML = listDivisi
    .map(d => `<option value="${d.id}">${d.nama_divisi}</option>`)
    .join("");

  filterDivisi.innerHTML = `<option value="">Semua Divisi</option>` + listDivisi
    .map(d => `<option value="${d.id}">${d.nama_divisi}</option>`)
    .join("");

  document.getElementById("jabatanSelect").innerHTML = listJabatan
    .map(j => `<option value="${j.id}">${j.nama_jabatan} (${formatRupiah(j.gaji_pokok)})</option>`)
    .join("");

  document.getElementById("totalDivisi").textContent = listDivisi.length;
}

async function loadPegawai() {
  const { data, error } = await supabaseClient
    .from("pegawai")
    .select("*, divisi(nama_divisi), jabatan(nama_jabatan, gaji_pokok)")
    .order("id", { ascending: true });

  if (error) {
    setCloudStatus(false, "Error memuat data");
    document.getElementById("pegawaiTableBody").innerHTML =
      `<tr><td colspan="7" class="empty-state">Gagal memuat data: ${error.message}</td></tr>`;
    return;
  }

  setCloudStatus(true, "Terhubung • Supabase Cloud");
  semuaPegawai = data || [];
  updateStats(semuaPegawai);
  applyFilters();
}

function updateStats(data) {
  document.getElementById("totalPegawai").textContent = data.length;
  const aktif = data.filter(p => p.status_aktif === "Aktif").length;
  const nonAktif = data.length - aktif;
  document.getElementById("totalAktif").textContent = aktif;
  document.getElementById("totalCuti").textContent = nonAktif;
}

function renderTable(data) {
  const tbody = document.getElementById("pegawaiTableBody");
  document.getElementById("tableCountText").textContent = `Menampilkan ${data.length} dari ${semuaPegawai.length} pegawai`;

  if (data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-state">Data pegawai tidak ditemukan.</td></tr>`;
    return;
  }

  tbody.innerHTML = data.map((p, idx) => {
    const badgeClass =
      p.status_aktif === "Aktif" ? "badge-aktif" :
      p.status_aktif === "Cuti" ? "badge-cuti" : "badge-nonaktif";

    return `
      <tr>
        <td>${idx + 1}</td>
        <td>
          <div class="emp-cell">
            <div class="avatar">${getInitials(p.nama)}</div>
            <div>
              <span class="emp-name">${p.nama}</span>
              <span class="emp-email">${p.email}</span>
            </div>
          </div>
        </td>
        <td><strong>${p.nip}</strong></td>
        <td>${p.divisi ? p.divisi.nama_divisi : "-"}</td>
        <td>
          <div>${p.jabatan ? p.jabatan.nama_jabatan : "-"}</div>
          <small style="color:#64748b">${p.jabatan ? formatRupiah(p.jabatan.gaji_pokok) : ""}</small>
        </td>
        <td><span class="badge ${badgeClass}">${p.status_aktif}</span></td>
        <td>
          <button class="btn-sm btn-edit" onclick="editPegawai(${p.id})">Edit</button>
          <button class="btn-sm btn-delete" onclick="hapusPegawai(${p.id})">Hapus</button>
        </td>
      </tr>
    `;
  }).join("");
}

function applyFilters() {
  const q = searchInput.value.toLowerCase();
  const divId = filterDivisi.value;

  const filtered = semuaPegawai.filter(p => {
    const matchText =
      p.nama.toLowerCase().includes(q) ||
      p.nip.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q);
    const matchDiv = divId === "" || String(p.id_divisi) === divId;
    return matchText && matchDiv;
  });

  renderTable(filtered);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("pegawaiId").value;
  const payload = {
    nip: document.getElementById("nip").value.trim(),
    nama: document.getElementById("nama").value.trim(),
    email: document.getElementById("email").value.trim(),
    id_divisi: Number(document.getElementById("divisiSelect").value),
    id_jabatan: Number(document.getElementById("jabatanSelect").value),
    status_aktif: document.getElementById("statusSelect").value
  };

  let res;
  if (id) {
    res = await supabaseClient.from("pegawai").update(payload).eq("id", id);
  } else {
    res = await supabaseClient.from("pegawai").insert([payload]);
  }

  if (res.error) {
    alert("Gagal menyimpan: " + res.error.message);
    return;
  }

  showToast(id ? "Data pegawai berhasil diperbarui!" : "Pegawai baru berhasil ditambahkan!");
  resetForm();
  await loadPegawai();
});

window.editPegawai = function(id) {
  const p = semuaPegawai.find(item => item.id === id);
  if (!p) return;
  document.getElementById("pegawaiId").value = p.id;
  document.getElementById("nip").value = p.nip;
  document.getElementById("nama").value = p.nama;
  document.getElementById("email").value = p.email;
  document.getElementById("divisiSelect").value = p.id_divisi;
  document.getElementById("jabatanSelect").value = p.id_jabatan;
  document.getElementById("statusSelect").value = p.status_aktif;
  document.getElementById("formTitle").textContent = "Edit Data Pegawai: " + p.nama;
  document.getElementById("submitBtn").textContent = "Update Data Pegawai";
  document.getElementById("cancelBtn").style.display = "inline-block";
  scrollToForm();
};

window.hapusPegawai = async function(id) {
  if (!confirm("Yakin ingin menghapus data pegawai ini?")) return;
  const { error } = await supabaseClient.from("pegawai").delete().eq("id", id);
  if (error) {
    alert("Gagal menghapus: " + error.message);
    return;
  }
  showToast("Data pegawai berhasil dihapus.");
  await loadPegawai();
};

document.getElementById("cancelBtn").addEventListener("click", resetForm);

function resetForm() {
  form.reset();
  document.getElementById("pegawaiId").value = "";
  document.getElementById("formTitle").textContent = "Tambah Data Pegawai Baru";
  document.getElementById("submitBtn").textContent = "Simpan Data Pegawai";
  document.getElementById("cancelBtn").style.display = "none";
}

searchInput.addEventListener("input", applyFilters);
filterDivisi.addEventListener("change", applyFilters);

initApp();