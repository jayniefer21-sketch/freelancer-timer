let state;
const $ = (id) => document.getElementById(id);

function ymd(d) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

async function init() {
  state = await loadState();
  const now = new Date();
  $("from").value = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
  $("to").value = ymd(now);
  $("currency").value = state.settings.currency || "USD";
  $("tax").value = state.settings.tax || 0;
  $("myName").value = state.settings.name || "";
  $("myEmail").value = state.settings.email || "";
  $("myAddress").value = state.settings.address || "";
  $("invNo").value = "INV-" + ymd(now).replaceAll("-", "") + "-1";
  $("upgradeLink").href = UPGRADE_URL;

  const sel = $("client");
  if (state.clients.length === 0) {
    sel.append(el("option", { value: "", textContent: "No clients yet - add one on the timer page" }));
  }
  state.clients.forEach((c) => sel.append(el("option", { value: c.id, textContent: c.name })));
  syncRate();

  sel.addEventListener("change", () => { syncRate(); render(); });
  ["from", "to", "rate", "tax", "currency", "invNo", "myName", "myEmail", "myAddress"].forEach((id) =>
    $(id).addEventListener("input", () => { persistSettings(); render(); })
  );
  $("printBtn").addEventListener("click", () => window.print());
  $("activateBtn").addEventListener("click", activate);
  renderPro();
  render();
}

function syncRate() {
  const c = state.clients.find((x) => x.id === $("client").value);
  $("rate").value = c ? c.rate : 0;
}

async function persistSettings() {
  state.settings = {
    name: $("myName").value,
    email: $("myEmail").value,
    address: $("myAddress").value,
    currency: ($("currency").value || "USD").toUpperCase(),
    tax: parseFloat($("tax").value) || 0,
  };
  await saveState({ settings: state.settings });
}

function renderPro() {
  const pro = isPro(state);
  $("proStatus").textContent = pro
    ? "Pro active. Unlimited clients, no watermark."
    : `Free plan: up to ${FREE_CLIENT_LIMIT} clients, small footer on invoices.`;
  $("proForm").classList.toggle("hidden", pro);
}

async function activate() {
  const key = $("licenseKey").value.trim();
  const msg = $("licenseMsg");
  if (!key) { msg.textContent = "Enter your license key."; return; }
  msg.textContent = "Checking...";
  try {
    const ok = await verifyLicense(key);
    if (ok) {
      state.license = { key, valid: true, checked: Date.now() };
      await saveState({ license: state.license });
      msg.textContent = "";
      renderPro();
      render();
    } else {
      msg.textContent = "That key was not accepted.";
    }
  } catch (e) {
    msg.textContent = "Could not reach the license server. Check your connection.";
  }
}

function render() {
  const root = $("invoice");
  root.textContent = "";
  const currency = ($("currency").value || "USD").toUpperCase();
  const client = state.clients.find((c) => c.id === $("client").value);
  const rate = parseFloat($("rate").value) || 0;
  const taxPct = parseFloat($("tax").value) || 0;
  const from = new Date($("from").value + "T00:00:00").getTime();
  const to = new Date($("to").value + "T23:59:59").getTime();

  const rows = state.entries
    .filter((e) => client && e.clientId === client.id && e.start >= from && e.end <= to)
    .sort((a, b) => a.start - b.start);

  const head = el("div", { className: "inv-head" }, [
    el("div", {}, [
      el("h1", { textContent: "INVOICE" }),
      el("div", { className: "muted", textContent: $("invNo").value }),
    ]),
    el("div", { className: "right" }, [
      el("strong", { textContent: $("myName").value }),
      el("div", { textContent: $("myEmail").value }),
      el("div", { textContent: $("myAddress").value }),
    ]),
  ]);
  const billTo = el("div", {}, [
    el("div", { className: "muted", textContent: "Bill to" }),
    el("strong", { textContent: client ? client.name : "-" }),
    el("div", { className: "muted", textContent: `Period: ${$("from").value} to ${$("to").value}` }),
  ]);

  const table = el("table");
  table.append(
    el("thead", {}, [
      el("tr", {}, [
        el("th", { textContent: "Date" }),
        el("th", { textContent: "Description" }),
        el("th", { className: "num", textContent: "Hours" }),
        el("th", { className: "num", textContent: "Amount" }),
      ]),
    ])
  );
  const tbody = el("tbody");
  let totalHours = 0;
  rows.forEach((e) => {
    const h = toHours(e.end - e.start);
    totalHours += h;
    tbody.append(
      el("tr", {}, [
        el("td", { textContent: new Date(e.start).toLocaleDateString() }),
        el("td", { textContent: e.desc || "Work" }),
        el("td", { className: "num", textContent: h.toFixed(2) }),
        el("td", { className: "num", textContent: money(h * rate, currency) }),
      ])
    );
  });
  if (rows.length === 0) {
    tbody.append(el("tr", {}, [el("td", { colSpan: 4, className: "muted", textContent: "No tracked time in this period." })]));
  }
  table.append(tbody);

  const subtotal = totalHours * rate;
  const tax = subtotal * (taxPct / 100);
  const totals = el("div", { className: "totals" }, [
    el("div", {}, [el("span", { textContent: `Hours` }), el("span", { textContent: totalHours.toFixed(2) })]),
    el("div", {}, [el("span", { textContent: "Subtotal" }), el("span", { textContent: money(subtotal, currency) })]),
    el("div", {}, [el("span", { textContent: `Tax (${taxPct}%)` }), el("span", { textContent: money(tax, currency) })]),
    el("div", { className: "grand" }, [el("span", { textContent: "Total" }), el("span", { textContent: money(subtotal + tax, currency) })]),
  ]);

  root.append(head, billTo, table, totals);
  if (!isPro(state)) {
    root.append(el("div", { className: "watermark", textContent: "Created with Freelancer Timer & Invoice" }));
  }
}

init();
