const SUPABASE_URL = "https://lifhsscxrrwfwxfvrkrn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_jtI0KwJM7fhQOLt_SHGpqw_3Wc-7thH";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let semuaPegawai = [];
let listDivisi = [];
let listJabatan = [];

const loginOverlay = document.getElementById("loginOverlay");
const appWrapper = document.getElementById("appWrapper");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const logoutBtn = document.getElementById("logoutBtn");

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
  return (nama || "PG")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(n => n[0])
    .join("")
    .toUpperCase();
}

window.scrollToForm = function() {
  document.getElementById("formSection").scrollIntoView({ behavior: "smooth" });
  document.getElementById("nip").focus();
};

function tampilkanDashboard() {
  if (loginOverlay) loginOverlay.style.display = "none";
  if (appWrapper) appWrapper.style.display = "flex";
  initApp();
}

function tampilkanLogin() {
  if (appWrapper) appWrapper.style.display = "none";
  if (loginOverlay) loginOverlay.style.display = "flex";
}

async function cekSesiLogin() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    tampilkanDashboard();
  } else {
    tampilkanLogin();
  }
}

if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (loginError) loginError.textContent = "";
    const btn = document.getElementById("loginBtn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Memverifikasi...";
    }

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    const { error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (btn) {
      btn.disabled = false;
      btn.textContent = "Masuk ke Dashboard";
    }

    if (error) {
      if (loginError) loginError.textContent = "Email atau password salah!";
      return;
    }

    loginForm.reset();
    showToast("Login berhasil! Selamat datang.");
    tampilkanDashboard();
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    semuaPegawai = [];
    window.semuaPegawai = [];
    tampilkanLogin();
  });
}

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
  window.semuaPegawai = semuaPegawai;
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
          <button type="button" class="btn-sm btn-edit" onclick="editPegawai(${p.id})">Edit</button>
          <button type="button" class="btn-sm btn-delete" onclick="hapusPegawai(${p.id})">Hapus</button>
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
      (p.nama || "").toLowerCase().includes(q) ||
      (p.nip || "").toLowerCase().includes(q) ||
      (p.email || "").toLowerCase().includes(q);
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

window.cetakLaporanPegawaiPDF = function () {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("Library PDF belum termuat. Periksa koneksi internet lalu refresh halaman.");
    return;
  }

  const dataSumber = Array.isArray(window.semuaPegawai) && window.semuaPegawai.length > 0
    ? window.semuaPegawai
    : semuaPegawai;

  if (!dataSumber || dataSumber.length === 0) {
    alert("Tidak ada data pegawai untuk dicetak.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  const namaInstansi = "KANTOR PELAYANAN TERPADU CITRA BANGSA";
  const subInstansi = "SISTEM INFORMASI MANAJEMEN KEPEGAWAIAN (SIMPEG CLOUD)";
  const judulLaporan = "LAPORAN DATA SELURUH PEGAWAI";

  const sekarang = new Date();
  const tanggalCetak = sekarang.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });

  const totalPegawai = dataSumber.length;
  const totalAktif = dataSumber.filter(p => (p.status_aktif || "").toLowerCase() === "aktif").length;
  const totalNonAktif = totalPegawai - totalAktif;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(namaInstansi, 148.5, 15, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(subInstansi, 148.5, 20.5, { align: "center" });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(14, 24, 283, 24);
  doc.setLineWidth(0.25);
  doc.line(14, 25.3, 283, 25.3);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text(judulLaporan, 148.5, 32, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`Tanggal Cetak : ${tanggalCetak}`, 14, 39);
  doc.text(
    `Total Pegawai : ${totalPegawai}  |  Aktif : ${totalAktif}  |  Cuti / Nonaktif : ${totalNonAktif}`,
    283,
    39,
    { align: "right" }
  );

  const rows = dataSumber.map((p, index) => [
    index + 1,
    p.nip || "-",
    p.nama || "-",
    p.email || "-",
    p.divisi?.nama_divisi || "-",
    p.jabatan?.nama_jabatan || "-",
    formatRupiah(p.jabatan?.gaji_pokok ?? 0),
    p.status_aktif || "-"
  ]);

  doc.autoTable({
    startY: 43,
    head: [[
      "No",
      "NIP",
      "Nama Lengkap",
      "Email",
      "Divisi",
      "Jabatan",
      "Gaji Pokok",
      "Status"
    ]],
    body: rows,
    theme: "grid",
    margin: { left: 14, right: 14, bottom: 38 },
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center"
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { cellWidth: 24 },
      2: { cellWidth: 52 },
      3: { cellWidth: 58 },
      4: { cellWidth: 42 },
      5: { cellWidth: 46 },
      6: { halign: "right", cellWidth: 32 },
      7: { halign: "center", cellWidth: 23 }
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    didDrawPage: function (data) {
      const pageCount = doc.internal.getNumberOfPages();
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `SIMPEG Cloud — Kantor Pelayanan Terpadu Citra Bangsa | Halaman ${data.pageNumber} dari ${pageCount}`,
        14,
        doc.internal.pageSize.getHeight() - 8
      );
    }
  });

  let finalY = doc.lastAutoTable.finalY + 10;
  const pageHeight = doc.internal.pageSize.getHeight();

  if (finalY + 42 > pageHeight - 12) {
    doc.addPage();
    finalY = 22;
  }

  const ttdX = 220;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Kupang, ${tanggalCetak}`, ttdX, finalY);
  doc.text("Mengetahui,", ttdX, finalY + 5);
  doc.setFont("helvetica", "bold");
  doc.text("Kepala Kantor Pelayanan Terpadu Citra Bangsa", ttdX, finalY + 10);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("( Gerrard Pandie )", ttdX, finalY + 30);
  doc.setFont("helvetica", "bold");
  doc.text("NIP. 248111025", ttdX, finalY + 35.5);

  doc.save("Laporan_Data_Pegawai_Kantor_Pelayanan_Terpadu_Citra_Bangsa.pdf");
};

searchInput.addEventListener("input", applyFilters);
filterDivisi.addEventListener("change", applyFilters);

cekSesiLogin();
