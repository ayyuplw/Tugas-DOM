const storageKey = "rekammedis.patients.v1";
const patientFields = ["rmNumber", "name", "nik", "birthPlace", "birthDate", "address", "phone", "bloodType", "religion"];
const bloodTypes = ["A", "B", "AB", "O", "Tidak diketahui"];
const isPatient = (patient) => patient && patientFields.every((field) => typeof patient[field] === "string");
const isLegacyPatient = (patient) => patient && typeof patient.id === "string" && typeof patient.name === "string" &&
  typeof patient.gender === "string" && typeof patient.registeredAt === "string";

const announce = (message, isError = false) => {
  const notice = document.getElementById("patientNotice");
  if (!notice) return;
  notice.textContent = message;
  notice.classList.toggle("error", Boolean(isError));
};

const migrateLegacyPatient = (patient) => ({
  rmNumber: patient.id,
  name: patient.name,
  nik: "",
  birthPlace: "",
  birthDate: "",
  address: "",
  phone: "",
  bloodType: "",
  religion: ""
});

const readPatients = () => {
  const saved = localStorage.getItem(storageKey);
  if (saved === null) {
    localStorage.setItem(storageKey, JSON.stringify([]));
    return [];
  }
  const parsed = JSON.parse(saved);
  if (!Array.isArray(parsed)) throw new Error("Data pasien tersimpan tidak valid.");
  if (parsed.every(isPatient)) return parsed;
  if (parsed.every(isLegacyPatient)) {
    const migrated = parsed.map(migrateLegacyPatient);
    localStorage.setItem(storageKey, JSON.stringify(migrated));
    return migrated;
  }
  throw new Error("Format data pasien lama tidak dapat dimigrasikan.");
};

let patients = [];
try {
  patients = readPatients();
} catch (error) {
  announce(`Penyimpanan pasien tidak dapat dibaca: ${error.message}`, true);
}

const toISODate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const formatDate = (date) => date ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${date}T00:00:00`)) : "—";

const getStats = () => ({
  total: patients.length,
  incomplete: patients.filter((patient) => !patientFields.every((field) => patient[field].trim())).length,
  knownBlood: patients.filter((patient) => ["A", "B", "AB", "O"].includes(patient.bloodType)).length
});

const updateDashboard = () => {
  const today = document.getElementById("today");
  if (today) today.textContent = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const period = document.getElementById("period");
  if (period) period.textContent = "Penyimpanan lokal";
  const stats = getStats();
  const total = document.getElementById("totalPatients");
  const incomplete = document.getElementById("incompletePatients");
  const knownBlood = document.getElementById("knownBloodPatients");
  if (total) total.textContent = stats.total;
  if (incomplete) incomplete.textContent = stats.incomplete;
  if (knownBlood) knownBlood.textContent = stats.knownBlood;
  const bloodCounts = {
    A: patients.filter((patient) => patient.bloodType === "A").length,
    B: patients.filter((patient) => patient.bloodType === "B").length,
    AB: patients.filter((patient) => patient.bloodType === "AB").length,
    O: patients.filter((patient) => patient.bloodType === "O").length,
    Unknown: patients.filter((patient) => !patient.bloodType || patient.bloodType === "Tidak diketahui").length
  };
  Object.entries(bloodCounts).forEach(([type, count]) => {
    const element = document.getElementById(type === "Unknown" ? "bloodUnknown" : `blood${type}`);
    if (element) element.textContent = count;
  });
};

const renderReports = () => {
  const reportRows = document.getElementById("reportRows");
  if (!reportRows) return;
  const counts = [...bloodTypes.map((type) => [type, patients.filter((patient) => patient.bloodType === type).length]),
    ["Belum diisi", patients.filter((patient) => !patient.bloodType).length]];
  reportRows.replaceChildren();
  counts.forEach(([type, count]) => {
    const row = document.createElement("tr");
    const label = document.createElement("td");
    label.textContent = type;
    const amount = document.createElement("td");
    amount.textContent = count;
    const percentage = document.createElement("td");
    percentage.textContent = patients.length ? `${Math.round((count / patients.length) * 100)}%` : "0%";
    row.append(label, amount, percentage);
    reportRows.append(row);
  });
  const stats = getStats();
  document.getElementById("reportTotal").textContent = stats.total;
  document.getElementById("reportIncomplete").textContent = stats.incomplete;
  document.getElementById("reportKnownBlood").textContent = stats.knownBlood;
  document.getElementById("reportFooterTotal").textContent = stats.total;
  document.getElementById("reportFooterPercent").textContent = patients.length ? "100%" : "0%";
  document.getElementById("reportDate").textContent = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
};

const makeActionButton = (label, action, rmNumber, isDelete) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `row-button${isDelete ? " delete" : ""}`;
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.rmNumber = rmNumber;
  button.setAttribute("aria-label", `${label} pasien ${rmNumber}`);
  return button;
};

const renderPatients = () => {
  const rows = document.getElementById("patientRows");
  if (!rows) return;
  const searchInput = document.getElementById("patientSearch");
  const bloodFilter = document.getElementById("bloodFilter");
  const query = searchInput.value.trim().toLocaleLowerCase("id-ID");
  const selectedBlood = bloodFilter.value;
  const filtered = patients.filter((patient) =>
    (!query || patientFields.some((field) => patient[field].toLocaleLowerCase("id-ID").includes(query))) &&
    (!selectedBlood || (selectedBlood === "Belum diisi" ? !patient.bloodType : patient.bloodType === selectedBlood))
  ).sort((a, b) => b.rmNumber.localeCompare(a.rmNumber, "id"));
  const showAllButton = document.getElementById("showAll");
  const useLimit = showAllButton.dataset.expanded !== "true" && !query && !selectedBlood;
  const visible = useLimit ? filtered.slice(0, 5) : filtered;
  rows.replaceChildren();
  if (!visible.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.className = "empty";
    cell.colSpan = 10;
    cell.textContent = patients.length ? "Tidak ada pasien yang sesuai dengan pencarian." : "Belum ada data pasien.";
    row.append(cell);
    rows.append(row);
  } else {
    visible.forEach((patient) => {
      const row = document.createElement("tr");
      patientFields.forEach((field) => {
        const cell = document.createElement("td");
        cell.textContent = field === "birthDate" ? formatDate(patient[field]) : patient[field] || "—";
        row.append(cell);
      });
      const actionsCell = document.createElement("td");
      const actions = document.createElement("div");
      actions.className = "row-actions";
      actions.append(makeActionButton("Edit", "edit", patient.rmNumber, false), makeActionButton("Hapus", "delete", patient.rmNumber, true));
      actionsCell.append(actions);
      row.append(actionsCell);
      rows.append(row);
    });
  }
  showAllButton.hidden = Boolean(query || selectedBlood || filtered.length <= 5);
  showAllButton.textContent = showAllButton.dataset.expanded === "true" ? "Tampilkan lebih sedikit ↑" : "Lihat semua →";
  showAllButton.setAttribute("aria-expanded", showAllButton.dataset.expanded === "true");
};

const savePatients = (nextPatients) => {
  localStorage.setItem(storageKey, JSON.stringify(nextPatients));
  patients = nextPatients;
  updateDashboard();
  renderReports();
  renderPatients();
};

const initPatientPage = () => {
  const rows = document.getElementById("patientRows");
  if (!rows) return;
  const dialog = document.getElementById("patientDialog");
  const form = document.getElementById("patientForm");
  const fields = Object.fromEntries(patientFields.map((field) => [field, document.querySelector(`[name="${field}"]`)]));
  const searchInput = document.getElementById("patientSearch");
  const bloodFilter = document.getElementById("bloodFilter");
  let editingRmNumber = null;

  const nextRmNumber = () => {
    const max = patients.reduce((largest, patient) => Math.max(largest, Number(patient.rmNumber.match(/^RM-(\d+)$/i)?.[1]) || 0), 0);
    let candidate = max + 1;
    while (patients.some((patient) => patient.rmNumber.toLocaleUpperCase("id-ID") === `RM-${String(candidate).padStart(3, "0")}`)) candidate += 1;
    return `RM-${String(candidate).padStart(3, "0")}`;
  };
  const openForm = (patient) => {
    editingRmNumber = patient ? patient.rmNumber : null;
    document.getElementById("formTitle").textContent = patient ? "Edit pasien" : "Tambah pasien";
    patientFields.forEach((field) => { fields[field].value = patient ? patient[field] : ""; });
    if (!patient) fields.rmNumber.value = nextRmNumber();
    dialog.showModal();
    fields.rmNumber.focus();
  };
  const collectPatient = () => {
    const patient = Object.fromEntries(patientFields.map((field) => [field, fields[field].value.trim()]));
    patient.rmNumber = patient.rmNumber.toUpperCase();
    patient.name = patient.name.replace(/\s+/g, " ");
    patient.birthPlace = patient.birthPlace.replace(/\s+/g, " ");
    patient.religion = patient.religion.replace(/\s+/g, " ");
    return patient;
  };
  const validatePatient = (patient) => {
    const phoneDigits = patient.phone.replace(/\D/g, "");
    if (!/^[A-Z0-9/-]{3,20}$/.test(patient.rmNumber)) return "Nomor RM hanya boleh berisi huruf, angka, garis miring, atau tanda hubung.";
    if (patient.name.length < 2 || patient.name.length > 100) return "Nama harus terdiri dari 2–100 karakter.";
    if (!/^[0-9]{16}$/.test(patient.nik)) return "NIK harus terdiri dari tepat 16 angka.";
    if (patient.birthPlace.length < 2 || patient.birthPlace.length > 100) return "Tempat lahir harus terdiri dari 2–100 karakter.";
    const birthDate = new Date(`${patient.birthDate}T00:00:00`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(patient.birthDate) || Number.isNaN(birthDate.getTime()) || toISODate(birthDate) !== patient.birthDate || patient.birthDate > toISODate(new Date())) return "Tanggal lahir harus valid dan tidak boleh di masa depan.";
    if (patient.address.length < 5 || patient.address.length > 250) return "Alamat harus terdiri dari 5–250 karakter.";
    if (!/^\+?[0-9\s().-]{8,20}$/.test(patient.phone) || phoneDigits.length < 8 || phoneDigits.length > 15) return "Telepon harus berisi 8–15 angka.";
    if (!bloodTypes.includes(patient.bloodType)) return "Pilih golongan darah yang valid.";
    if (patient.religion.length < 2 || patient.religion.length > 40) return "Agama harus terdiri dari 2–40 karakter.";
    const duplicateRm = patients.some((item) => item.rmNumber.toLocaleUpperCase("id-ID") === patient.rmNumber && item.rmNumber !== editingRmNumber);
    if (duplicateRm) return "Nomor RM sudah digunakan pasien lain.";
    const duplicateNik = patients.some((item) => item.nik === patient.nik && item.rmNumber !== editingRmNumber);
    if (duplicateNik) return "NIK sudah digunakan pasien lain.";
    return "";
  };

  document.getElementById("addPatient").addEventListener("click", () => openForm(null));
  document.getElementById("closeDialog").addEventListener("click", () => dialog.close());
  document.getElementById("cancelForm").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const patient = collectPatient();
    const validationMessage = validatePatient(patient);
    if (validationMessage) {
      announce(validationMessage, true);
      return;
    }
    const nextPatients = editingRmNumber
      ? patients.map((item) => item.rmNumber === editingRmNumber ? patient : item)
      : [...patients, patient];
    try {
      savePatients(nextPatients);
      announce(editingRmNumber ? "Data pasien berhasil diperbarui." : "Pasien baru berhasil ditambahkan.");
      dialog.close();
    } catch (error) {
      announce(`Data pasien gagal disimpan: ${error.message}`, true);
    }
  });
  rows.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const patient = patients.find((item) => item.rmNumber === button.dataset.rmNumber);
    if (!patient) return;
    if (button.dataset.action === "edit") openForm(patient);
    if (button.dataset.action === "delete" && window.confirm(`Hapus data pasien ${patient.name} (${patient.rmNumber})?`)) {
      try {
        savePatients(patients.filter((item) => item.rmNumber !== patient.rmNumber));
        announce("Data pasien berhasil dihapus.");
      } catch (error) {
        announce(`Data pasien gagal dihapus: ${error.message}`, true);
      }
    }
  });
  searchInput.addEventListener("input", renderPatients);
  bloodFilter.addEventListener("change", renderPatients);
  document.getElementById("showAll").addEventListener("click", (event) => {
    const button = event.currentTarget;
    button.dataset.expanded = button.dataset.expanded === "true" ? "false" : "true";
    renderPatients();
  });
};

updateDashboard();
renderReports();
initPatientPage();
renderPatients();

document.getElementById("printReport")?.addEventListener("click", () => window.print());
