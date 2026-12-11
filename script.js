
"use strict";

/* ==========================================
   SUIKHAL-QUMI-ETTIHAD ERP PRO
   Powered by Usman Qureshi
   ========================================== */

const KEY = "SQE_PRO_ERP_2026";
const $ = id => document.getElementById(id);

const today = new Date().toLocaleDateString("en-CA");
const currentMonth = today.slice(0, 7);

let db = {
  members: [],
  payments: []
};

/* DATABASE */

try {
  const saved = JSON.parse(localStorage.getItem(KEY));

  if (
    saved &&
    Array.isArray(saved.members) &&
    Array.isArray(saved.payments)
  ) {
    db = saved;
  }
} catch (error) {
  console.error("Database loading error:", error);
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch (error) {
    alert("Storage full or unavailable. Please create a backup.");
    console.error(error);
  }
}

/* HELPERS */

function money(n) {
  return "PKR " + Number(n || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 2
  });
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function hide(id) {
  const el = $(id);
  if (el) el.classList.remove("show");
}

function show(id) {
  const el = $(id);
  if (el) el.classList.add("show");
}

function navButtons() {
  return document.querySelectorAll(".nav-btn");
}

function safeText(id, value) {
  const el = $(id);
  if (el) el.textContent = value;
}

/* INITIAL PAGE SETUP */

function initialize() {
  safeText("dateText", new Date().toLocaleDateString("en-PK", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  }));

  [
    "dashMonth",
    "ledgerMonth",
    "reportMonth",
    "areaMonth",
    "payMonth"
  ].forEach(id => {
    if ($(id)) $(id).value = currentMonth;
  });

  if ($("payDate")) $("payDate").value = today;

  fillMemberSelect();
  dashboard();

  console.log("SQE ERP initialized successfully.");
}

/* NAVIGATION */

const pages = {
  dashboard: "Dashboard Overview",
  members: "Members Directory",
  ledger: "Monthly Payment Ledger",
  payment: "Payment Entry",
  reports: "Financial Reports",
  areas: "Area Summary",
  backup: "Backup & Restore"
};

function go(page, btn) {
  if (!pages[page] || !$(page)) {
    console.error("Page not found:", page);
    return;
  }

  document.querySelectorAll(".page").forEach(p => {
    p.classList.remove("active");
  });

  $(page).classList.add("active");

  navButtons().forEach(p => {
    p.classList.remove("active");
  });

  if (btn) btn.classList.add("active");

  safeText("topTitle", pages[page]);

  if ($("sidebar")) {
    $("sidebar").classList.remove("open");
  }

  refresh();
}

function refresh() {
  fillMemberSelect();

  if ($("dashboard")?.classList.contains("active")) dashboard();
  if ($("members")?.classList.contains("active")) members();
  if ($("ledger")?.classList.contains("active")) ledger();
  if ($("reports")?.classList.contains("active")) reports();
  if ($("areas")?.classList.contains("active")) areaSummary();

  if ($("backup")?.classList.contains("active")) {
    safeText("backupMembers", db.members.length);
    safeText("backupPayments", db.payments.length);
  }
}

/* MEMBER FUNCTIONS */

function memberById(id) {
  return db.members.find(m => m.id === id);
}

function received(id, mo) {
  return db.payments
    .filter(p => p.memberId === id && p.month === mo)
    .reduce((s, p) => s + Number(p.amount), 0);
}

function rows(mo) {
  return db.members
    .filter(m => !m.join || m.join.slice(0, 7) <= mo)
    .map(m => {
      const r = received(m.id, mo);
      const fee = Number(m.fee) || 0;
      const balance = Math.max(0, fee - r);

      return {
        ...m,
        received: r,
        balance,
        status: r >= fee ? "Paid" : r > 0 ? "Partial" : "Pending"
      };
    });
}

function status(s) {
  return `<span class="status ${String(s).toLowerCase()}">${esc(s)}</span>`;
}

function avatar(name) {
  return esc((name || "?").trim().slice(0, 1).toUpperCase());
}

function memberCell(m) {
  return `
    <div class="member-cell">
      <div class="avatar">${avatar(m.name)}</div>
      <div>
        <div class="member-name">${esc(m.name)}</div>
        <div class="member-id">${esc(m.id)}</div>
      </div>
    </div>
  `;
}

/* DASHBOARD */

function dashboard() {
  if (!$("sMembers")) return;

  const mo = $("dashMonth")?.value || currentMonth;
  const list = rows(mo);

  const expected = list.reduce((s, m) => s + Number(m.fee), 0);
  const rec = list.reduce((s, m) => s + m.received, 0);
  const balance = Math.max(0, expected - rec);

  safeText("sMembers", db.members.length);
  safeText("sExpected", money(expected));
  safeText("sReceived", money(rec));
  safeText("sPending", money(balance));

  const rate = expected
    ? Math.min(100, Math.round(rec / expected * 100))
    : 0;

  safeText("collectionRate", rate + "%");

  if ($("progressBar")) $("progressBar").style.width = rate + "%";

  safeText("progressAmount", money(rec));
  safeText("performanceInfo", rate + "% of expected monthly collection received.");

  safeText("fullyPaid", list.filter(x => x.status === "Paid").length);
  safeText("partPaid", list.filter(x => x.status === "Partial").length);
  safeText("notPaid", list.filter(x => x.status === "Pending").length);

  const recent = [...db.payments]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 8);

  $("recent").innerHTML = recent.map(p => {
    const m = memberById(p.memberId);

    return `
      <tr>
        <td>${m ? memberCell(m) : "Deleted member"}</td>
        <td>${esc(p.month)}</td>
        <td>${esc(p.date)}</td>
        <td>${esc(p.method)}</td>
        <td><b>${money(p.amount)}</b></td>
        <td>
          <button class="small-btn btn-light"
            onclick="receipt('${esc(p.id)}')">Receipt</button>
        </td>
      </tr>
    `;
  }).join("") || `
    <tr><td colspan="6" class="empty">No transactions recorded.</td></tr>
  `;
}

/* MEMBER MANAGEMENT */

function memberModal(id = null) {
  const m = id ? memberById(id) : null;

  if (id && !m) return alert("Member not found.");

  $("editId").value = id || "";
  safeText("memberTitle", id ? "Edit Member" : "Add New Member");

  $("mName").value = m?.name || "";
  $("mArea").value = m?.area || "";
  $("mUnit").value = m?.unit || "";
  $("mFee").value = m?.fee ?? "";
  $("mJoin").value = m?.join || today;

  show("memberModal");
}

function saveMember() {
  const id = $("editId").value;

  const obj = {
    id: id || "SQE-" + Date.now().toString().slice(-8),
    name: $("mName").value.trim(),
    area: $("mArea").value.trim(),
    unit: $("mUnit").value.trim(),
    fee: Number($("mFee").value),
    join: $("mJoin").value || today
  };

  if (
    !obj.name ||
    !obj.area ||
    !obj.unit ||
    $("mFee").value === "" ||
    !Number.isFinite(obj.fee) ||
    obj.fee < 0
  ) {
    return alert("Please complete all required fields.");
  }

  if (!id && db.members.length >= 500) {
    return alert("500 member limit reached.");
  }

  if (id) {
    db.members = db.members.map(m => m.id === id ? obj : m);
  } else {
    db.members.push(obj);
  }

  persist();
  hide("memberModal");
  refresh();

  alert(id ? "Member updated successfully." : "Member added successfully.");
}

function members() {
  if (!$("memberRows")) return;

  const q = ($("memberSearch")?.value || "").toLowerCase();
  const selectedArea = $("areaFilter")?.value || "";

  const areas = [...new Set(db.members.map(m => m.area))].sort();

  $("areaFilter").innerHTML =
    '<option value="">All Areas</option>' +
    areas.map(a => `<option value="${esc(a)}">${esc(a)}</option>`).join("");

  $("areaFilter").value = areas.includes(selectedArea) ? selectedArea : "";

  const area = $("areaFilter").value;

  const list = db.members.filter(m =>
    (!area || m.area === area) &&
    [m.id, m.name, m.area, m.unit]
      .some(x => String(x).toLowerCase().includes(q))
  );

  $("memberRows").innerHTML = list.map(m => {
    const total = db.payments
      .filter(p => p.memberId === m.id)
      .reduce((s, p) => s + Number(p.amount), 0);

    return `
      <tr>
        <td>${memberCell(m)}</td>
        <td>${esc(m.area)}</td>
        <td>${esc(m.unit)}</td>
        <td><b>${money(m.fee)}</b></td>
        <td>${money(total)}</td>
        <td>
          <div class="actions">
            <button class="small-btn btn-light"
              onclick="detail('${esc(m.id)}')">View</button>
            <button class="small-btn btn-light"
              onclick="memberModal('${esc(m.id)}')">Edit</button>
            <button class="small-btn btn-red"
              onclick="deleteMember('${esc(m.id)}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join("") || `
    <tr><td colspan="6" class="empty">No members found.</td></tr>
  `;

  safeText(
    "memberCount",
    `Showing ${list.length} of ${db.members.length} members • Capacity 500`
  );
}

function deleteMember(id) {
  if (!confirm("Delete this member and all payment records?")) return;

  db.members = db.members.filter(m => m.id !== id);
  db.payments = db.payments.filter(p => p.memberId !== id);

  persist();
  refresh();
}

/* PAYMENT ENTRY */

function fillMemberSelect() {
  if (!$("payMember")) return;

  const oldValue = $("payMember").value;

  $("payMember").innerHTML =
    '<option value="">Choose Member</option>' +
    db.members.map(m => `
      <option value="${esc(m.id)}">
        ${esc(m.name)} | ${esc(m.area)} | ${esc(m.unit)}
      </option>
    `).join("");

  if (memberById(oldValue)) $("payMember").value = oldValue;
}

function paymentInfo() {
  if (!$("payMember")) return;

  const m = memberById($("payMember").value);
  const mo = $("payMonth").value;

  if (!m || !mo) {
    ["payFee", "payAlready", "payBalance"].forEach(x => {
      if ($(x)) $(x).value = "";
    });
    return;
  }

  const r = received(m.id, mo);

  $("payFee").value = money(m.fee);
  $("payAlready").value = money(r);
  $("payBalance").value = money(Math.max(0, m.fee - r));
}

function clearPayment() {
  if (!$("payMember")) return;

  $("payMember").value = "";
  $("payAmount").value = "";
  $("payNote").value = "";
  $("payMonth").value = currentMonth;
  $("payDate").value = today;

  paymentInfo();
}

function savePayment() {
  const id = $("payMember").value;
  const mo = $("payMonth").value;
  const amount = Number($("payAmount").value);
  const m = memberById(id);

  if (
    !m ||
    !mo ||
    !$("payDate").value ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return alert("Please enter valid payment details.");
  }

  const p = {
    id: "PAY-" + Date.now() + "-" + Math.floor(Math.random() * 999),
    memberId: id,
    month: mo,
    amount,
    date: $("payDate").value,
    method: $("payMethod").value,
    note: $("payNote").value.trim()
  };

  db.payments.push(p);

  persist();

  alert("Payment recorded successfully.");

  clearPayment();
  refresh();
  receipt(p.id);
}

/* MEMBER STATEMENT */

function detail(id) {
  const m = memberById(id);
  if (!m) return;

  const payments = db.payments
    .filter(p => p.memberId === id)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const total = payments.reduce((s, p) => s + Number(p.amount), 0);
  const r = received(id, currentMonth);

  $("detailContent").innerHTML = `
    <h2>${esc(m.name)}</h2>
    <p class="muted">Member ID: ${esc(m.id)}</p>
    <p>Area: <b>${esc(m.area)}</b> • Unit: <b>${esc(m.unit)}</b></p>
    <p>Individual Monthly Fee: <b>${money(m.fee)}</b></p>

    <div class="detail-grid">
      <div class="detail-box">
        <small>LIFETIME RECEIVED</small>
        <b>${money(total)}</b>
      </div>
      <div class="detail-box">
        <small>THIS MONTH PAID</small>
        <b>${money(r)}</b>
      </div>
      <div class="detail-box">
        <small>THIS MONTH BALANCE</small>
        <b>${money(Math.max(0, m.fee - r))}</b>
      </div>
    </div>

    <h3>Payment History</h3>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Month</th>
            <th>Method</th>
            <th>Amount</th>
            <th>Receipt</th>
          </tr>
        </thead>
        <tbody>
          ${payments.map(p => `
            <tr>
              <td>${esc(p.date)}</td>
              <td>${esc(p.month)}</td>
              <td>${esc(p.method)}</td>
              <td>${money(p.amount)}</td>
              <td>
                <button class="small-btn btn-light"
                  onclick="receipt('${esc(p.id)}')">View</button>
              </td>
            </tr>
          `).join("") ||
          '<tr><td colspan="5">No payments yet.</td></tr>'}
        </tbody>
      </table>
    </div>
  `;

  show("detailModal");
}

/* RECEIPT */

function receipt(id) {
  const p = db.payments.find(x => x.id === id);
  if (!p) return;

  const m = memberById(p.memberId);

  $("receiptContent").innerHTML = `
    <div class="receipt">
      <h2>SUIKHAL-QUMI-ETTIHAD</h2>
      <p style="text-align:center">MONTHLY PAYMENT RECEIPT</p>
      <hr>

      <p>Receipt Number: <b>${esc(p.id)}</b></p>
      <p>Member: <b>${esc(m?.name || "Deleted member")}</b></p>
      <p>Member ID: ${esc(p.memberId)}</p>
      <p>Area / Unit: ${esc(m?.area || "-")} / ${esc(m?.unit || "-")}</p>
      <p>Payment Month: <b>${esc(p.month)}</b></p>
      <p>Payment Date: ${esc(p.date)}</p>
      <p>Payment Method: ${esc(p.method)}</p>

      <hr>
      <h2 style="color:#16865b">${money(p.amount)}</h2>
      <p>Remarks: ${esc(p.note || "-")}</p>
      <hr>

      <p style="text-align:center">Thank you for your contribution.</p>
      <p style="text-align:center">Application Powered by Usman Qureshi</p>
      <p style="text-align:center">Phone: 03463997211</p>
      <p style="margin-top:40px;text-align:right">
        Authorized Signature: ______________
      </p>
    </div>
  `;

  show("receiptModal");
}

/* LEDGER */

function ledger() {
  if (!$("ledgerRows")) return;

  const mo = $("ledgerMonth").value || currentMonth;
  const q = ($("ledgerSearch").value || "").toLowerCase();

  const list = rows(mo).filter(m =>
    [m.name, m.area, m.unit, m.id]
      .some(x => String(x).toLowerCase().includes(q))
  );

  $("ledgerRows").innerHTML = list.map(m => `
    <tr>
      <td>${memberCell(m)}</td>
      <td>${esc(m.area)}</td>
      <td>${esc(m.unit)}</td>
      <td>${money(m.fee)}</td>
      <td>${money(m.received)}</td>
      <td>${money(m.balance)}</td>
      <td>${status(m.status)}</td>
      <td>
        <div class="actions">
          <button class="small-btn btn-green"
            onclick="quickPay('${esc(m.id)}','${esc(mo)}')">+ Payment</button>
          <button class="small-btn btn-light"
            onclick="detail('${esc(m.id)}')">View</button>
        </div>
      </td>
    </tr>
  `).join("") || `
    <tr><td colspan="8" class="empty">No members found.</td></tr>
  `;
}

function quickPay(id, mo) {
  go("payment", navButtons()[3]);

  $("payMember").value = id;
  $("payMonth").value = mo;

  paymentInfo();
}

/* REPORTS */

function reports() {
  if (!$("reportRows")) return;

  const mo = $("reportMonth").value || currentMonth;
  const list = rows(mo);

  const exp = list.reduce((s, m) => s + Number(m.fee), 0);
  const rec = list.reduce((s, m) => s + m.received, 0);

  safeText("rExpected", money(exp));
  safeText("rReceived", money(rec));
  safeText("rBalance", money(Math.max(0, exp - rec)));
  safeText("rPaid", list.filter(m => m.status === "Paid").length);

  $("reportRows").innerHTML = list.map(m => `
    <tr>
      <td>${memberCell(m)}</td>
      <td>${esc(m.area)}</td>
      <td>${esc(m.unit)}</td>
      <td>${money(m.fee)}</td>
      <td>${money(m.received)}</td>
      <td>${money(m.balance)}</td>
      <td>${status(m.status)}</td>
    </tr>
  `).join("") || `
    <tr><td colspan="7" class="empty">No records.</td></tr>
  `;
}

/* AREA SUMMARY */

function areaSummary() {
  if (!$("areaRows")) return;

  const mo = $("areaMonth").value || currentMonth;
  const list = rows(mo);

  const areas = [...new Set(list.map(m => m.area))].sort();

  $("areaRows").innerHTML = areas.map(a => {
    const x = list.filter(m => m.area === a);

    const e = x.reduce((s, m) => s + Number(m.fee), 0);
    const r = x.reduce((s, m) => s + m.received, 0);

    return `
      <tr>
        <td><b>${esc(a)}</b></td>
        <td>${x.length}</td>
        <td>${money(e)}</td>
        <td>${money(r)}</td>
        <td>${money(Math.max(0, e - r))}</td>
        <td>${e ? Math.round(r / e * 100) : 0}%</td>
      </tr>
    `;
  }).join("") || `
    <tr><td colspan="6" class="empty">No areas registered.</td></tr>
  `;
}

/* CSV EXPORT */

function exportCSV() {
  const mo = $("reportMonth").value || currentMonth;
  const list = rows(mo);

  const header = [
    "Member ID", "Name", "Area", "Unit",
    "Monthly Fee", "Received", "Balance", "Status"
  ];

  const body = list.map(m => [
    m.id, m.name, m.area, m.unit,
    m.fee, m.received, m.balance, m.status
  ]);

  const csv = [header, ...body].map(r =>
    r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(",")
  ).join("\r\n");

  download(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
    "SUIKHAL-REPORT-" + mo + ".csv"
  );
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = name;

  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* BACKUP & RESTORE */

function backup() {
  download(
    new Blob([JSON.stringify(db, null, 2)], {
      type: "application/json"
    }),
    "SUIKHAL-BACKUP-" + today + ".json"
  );
}

function restore() {
  const f = $("restoreFile").files[0];

  if (!f) return alert("Select a backup file.");

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const d = JSON.parse(reader.result);

      if (
        !Array.isArray(d.members) ||
        !Array.isArray(d.payments) ||
        d.members.length > 500
      ) {
        throw Error("Invalid format");
      }

      if (!confirm("Replace current data with this backup?")) return;

      db = d;
      persist();

      location.reload();
    } catch (e) {
      alert("Invalid backup file.");
    }
  };

  reader.readAsText(f);
}

/* SEARCH & FILTER EVENTS */

function setupEvents() {
  const events = {
    memberSearch: members,
    areaFilter: members,
    ledgerSearch: ledger,
    dashMonth: dashboard,
    ledgerMonth: ledger,
    reportMonth: reports,
    areaMonth: areaSummary,
    payMember: paymentInfo,
    payMonth: paymentInfo
  };

  Object.entries(events).forEach(([id, fn]) => {
    if ($(id)) {
      $(id).addEventListener("input", fn);
      $(id).addEventListener("change", fn);
    }
  });
}

/* PWA SERVICE WORKER */

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then(() => console.log("SQE ERP Offline Mode Ready"))
      .catch(error => console.error("Service Worker Error:", error));
  });
}

/* ONLINE / OFFLINE STATUS */

function setupConnectionStatus() {
  if ($("connectionStatus")) return;

  const statusEl = document.createElement("div");

  statusEl.id = "connectionStatus";

  statusEl.style.cssText = `
    position:fixed;
    bottom:15px;
    right:15px;
    z-index:9999;
    padding:10px 15px;
    border-radius:30px;
    font-size:12px;
    font-weight:bold;
    color:white;
    box-shadow:0 3px 12px #0002;
  `;

  document.body.appendChild(statusEl);

  function updateConnection() {
    if (navigator.onLine) {
      statusEl.textContent = "● ONLINE";
      statusEl.style.background = "#15966b";
    } else {
      statusEl.textContent = "● OFFLINE MODE";
      statusEl.style.background = "#d99536";
    }
  }

  window.addEventListener("online", updateConnection);
  window.addEventListener("offline", updateConnection);

  updateConnection();
}

/* START APPLICATION */

function startApp() {
  initialize();
  setupEvents();
  setupConnectionStatus();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startApp);
} else {
  startApp();
}
