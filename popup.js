let state;
let tick = null;

const $ = (id) => document.getElementById(id);

async function init() {
  state = await loadState();
  render();
  $("toggleBtn").addEventListener("click", toggleTimer);
  $("addClientBtn").addEventListener("click", addClient);
  $("invoiceBtn").addEventListener("click", () => {
    if (HAS_CHROME && chrome.tabs) chrome.tabs.create({ url: chrome.runtime.getURL("invoice.html") });
    else location.href = "invoice.html";
  });
}

function render() {
  $("proBadge").classList.toggle("hidden", !isPro(state));
  renderClients();
  renderTimer();
  renderEntries();
  $("limitNote").textContent = isPro(state)
    ? ""
    : `(${state.clients.length}/${FREE_CLIENT_LIMIT} free)`;
}

function renderClients() {
  const sel = $("clientSelect");
  sel.textContent = "";
  if (state.clients.length === 0) {
    sel.append(el("option", { value: "", textContent: "Add a client first" }));
    sel.disabled = true;
    return;
  }
  sel.disabled = !!state.running;
  state.clients.forEach((c) =>
    sel.append(el("option", { value: c.id, textContent: c.name }))
  );
  if (state.running) sel.value = state.running.clientId;
}

function renderTimer() {
  const btn = $("toggleBtn");
  clearInterval(tick);
  if (state.running) {
    btn.textContent = "Stop";
    btn.classList.add("danger");
    $("desc").value = state.running.desc || "";
    $("desc").disabled = true;
    const update = () => ($("clock").textContent = fmtDuration(Date.now() - state.running.start));
    update();
    tick = setInterval(update, 1000);
  } else {
    btn.textContent = "Start";
    btn.classList.remove("danger");
    $("desc").disabled = false;
    $("clock").textContent = "00:00:00";
  }
}

function renderEntries() {
  const ul = $("entries");
  ul.textContent = "";
  const recent = [...state.entries].sort((a, b) => b.end - a.end).slice(0, 8);
  if (recent.length === 0) {
    ul.append(el("li", { className: "muted", textContent: "No time tracked yet." }));
  }
  recent.forEach((e) => {
    const client = state.clients.find((c) => c.id === e.clientId);
    const del = el("button", { className: "link", textContent: "×", title: "Delete" });
    del.addEventListener("click", () => deleteEntry(e.id));
    ul.append(
      el("li", {}, [
        el("span", { className: "grow", textContent: `${client ? client.name : "?"} · ${e.desc || "Work"}` }),
        el("span", { className: "muted", textContent: fmtDuration(e.end - e.start) }),
        del,
      ])
    );
  });
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const todayMs = state.entries
    .filter((e) => e.end >= dayStart.getTime())
    .reduce((s, e) => s + (e.end - e.start), 0);
  $("totalToday").textContent = todayMs ? `· today ${toHours(todayMs).toFixed(2)} h` : "";
}

async function toggleTimer() {
  if (state.running) {
    const r = state.running;
    const entry = { id: uid(), clientId: r.clientId, desc: r.desc, start: r.start, end: Date.now() };
    state.entries.push(entry);
    state.running = null;
    await saveState({ entries: state.entries, running: null });
  } else {
    const clientId = $("clientSelect").value;
    if (!clientId) return;
    state.running = { clientId, desc: $("desc").value.trim(), start: Date.now() };
    await saveState({ running: state.running });
  }
  render();
}

async function addClient() {
  const name = $("newName").value.trim();
  const rate = parseFloat($("newRate").value) || 0;
  const msg = $("clientMsg");
  msg.textContent = "";
  if (!name) {
    msg.textContent = "Enter a client name.";
    return;
  }
  if (!isPro(state) && state.clients.length >= FREE_CLIENT_LIMIT) {
    msg.textContent = `Free plan is limited to ${FREE_CLIENT_LIMIT} clients. Activate Pro in the invoice page.`;
    return;
  }
  state.clients.push({ id: uid(), name, rate });
  await saveState({ clients: state.clients });
  $("newName").value = "";
  $("newRate").value = "";
  render();
}

async function deleteEntry(id) {
  state.entries = state.entries.filter((e) => e.id !== id);
  await saveState({ entries: state.entries });
  render();
}

init();
