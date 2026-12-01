// Shared helpers for popup and invoice pages.
const FREE_CLIENT_LIMIT = 3;
// TODO(owner): replace with your Gumroad product ID (Gumroad > Product > Content > License key section).
const GUMROAD_PRODUCT_ID = "REPLACE_WITH_GUMROAD_PRODUCT_ID";
const UPGRADE_URL = "https://gumroad.com/"; // TODO(owner): replace with your product URL

const DEFAULTS = {
  clients: [],
  entries: [],
  running: null,
  license: null,
  settings: { name: "", email: "", address: "", currency: "USD", tax: 0 },
};

const HAS_CHROME = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
async function loadState() {
  if (HAS_CHROME) return chrome.storage.local.get(DEFAULTS);
  const out = {};
  for (const k of Object.keys(DEFAULTS)) {
    try {
      const v = localStorage.getItem("ft_" + k);
      out[k] = v === null ? structuredClone(DEFAULTS[k]) : JSON.parse(v);
    } catch (e) {
      out[k] = structuredClone(DEFAULTS[k]);
    }
  }
  return out;
}
async function saveState(patch) {
  if (HAS_CHROME) return chrome.storage.local.set(patch);
  for (const k of Object.keys(patch)) localStorage.setItem("ft_" + k, JSON.stringify(patch[k]));
}
function isPro(state) {
  return !!(state.license && state.license.valid);
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function fmtDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
}
function toHours(ms) {
  return ms / 3600000;
}
function money(n, currency) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(n);
  } catch (e) {
    return `${currency} ${n.toFixed(2)}`;
  }
}
function el(tag, props, children) {
  const node = document.createElement(tag);
  if (props) Object.assign(node, props);
  (children || []).forEach((c) => node.append(c));
  return node;
}

async function verifyLicense(key) {
  const body = new URLSearchParams({
    product_id: GUMROAD_PRODUCT_ID,
    license_key: key.trim(),
    increment_uses_count: "false",
  });
  const res = await fetch("https://api.gumroad.com/v2/licenses/verify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json();
  const p = data.purchase || {};
  const ok = data.success === true && !p.refunded && !p.chargebacked && !p.disputed;
  return ok;
}
