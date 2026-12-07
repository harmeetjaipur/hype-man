const FIELDS = ["enabled", "serious", "mode", "scope", "classifier", "provider", "baseUrl", "apiKey", "model", "topic", "threshold", "extraKeywords", "ignoreKeywords"];
const $ = id => document.getElementById(id);

function current() {
  const out = {};
  for (const f of FIELDS) {
    const el = $(f);
    out[f] = el.type === "checkbox" ? el.checked
      : el.type === "number" ? Math.min(10, Math.max(1, Number(el.value) || 3))
      : el.value;
  }
  return out;
}

// --- optional host permissions: only the one LLM host in use is ever granted ---
let lastStats = null;
function applyPersonality() {
  const serious = $("serious").checked;
  $("tagline").textContent = serious ? "Highlights AI posts in your X feed." : "More AI in your feed. Way more.";
  for (const o of $("mode").options) o.textContent = serious ? o.dataset.plain : o.dataset.fun;
  if (!lastStats) return;
  const total = lastStats.ai + lastStats.other;
  if (!total) { $("rank").textContent = ""; return; }
  const pct = Math.round((100 * lastStats.ai) / total);
  $("rank").textContent = serious ? "" : "Rank: " + aibRank(pct);
}

async function refreshPermission() {
  const s = current();
  const llm = s.classifier === "llm";
  $("llmBox").classList.toggle("hidden", !llm);
  $("baseBox").classList.toggle("hidden", s.provider !== "openai");
  if (!llm) return;

  const origin = aibLlmOrigin(s);
  $("baseErr").textContent = s.provider === "openai" && !origin ? "This host isn't allowed. Use one of the hosts listed above." : "";
  if (!origin) {
    $("permStatus").textContent = "No access: host not allowed";
    $("permStatus").className = "";
    $("grant").classList.add("hidden");
    return;
  }
  const has = await chrome.permissions.contains({ origins: [origin + "/*"] });
  const host = new URL(origin).hostname;
  $("permStatus").textContent = has ? "✓ Access to " + host : "Needs permission for " + host;
  $("permStatus").className = has ? "ok" : "";
  $("grant").classList.toggle("hidden", has);
}

async function dropUnusedPermissions() {
  const s = current();
  const keep = s.classifier === "llm" ? aibLlmOrigin(s) : null;
  const drop = AIB_LLM_ORIGINS.filter(o => o !== keep).map(o => o + "/*");
  try { await chrome.permissions.remove({ origins: drop }); } catch { /* none held */ }
}

$("grant").addEventListener("click", async () => {
  const origin = aibLlmOrigin(current());
  if (!origin) return;
  await chrome.permissions.request({ origins: [origin + "/*"] }); // must run in a click handler
  await dropUnusedPermissions();
  refreshPermission();
});

// --- settings ---
let t;
function save() {
  applyPersonality();
  refreshPermission();
  clearTimeout(t);
  t = setTimeout(async () => {
    await chrome.storage.local.set({ ...current(), lastError: "" });
    dropUnusedPermissions();
  }, 300);
}

async function init() {
  const s = { ...AIB_DEFAULTS, ...(await chrome.storage.local.get({ ...AIB_DEFAULTS, lastError: "" })) };
  for (const f of FIELDS) {
    const el = $(f);
    if (el.type === "checkbox") el.checked = s[f]; else el.value = s[f];
    el.addEventListener(el.tagName === "SELECT" || el.type === "checkbox" ? "change" : "input", save);
  }
  $("lastError").textContent = s.lastError ? "Last LLM error: " + s.lastError : "";
  $("provider").addEventListener("change", () => {
    if ($("provider").value === "anthropic" && !/claude/i.test($("model").value)) $("model").value = "claude-haiku-5-5";
    if ($("provider").value === "openai" && /claude/i.test($("model").value)) $("model").value = "gpt-4o-mini";
    save();
  });
  applyPersonality();
  refreshPermission();
  loadStats();
}

async function loadStats() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const r = await chrome.tabs.sendMessage(tab.id, { type: "aib-stats" });
    const total = r.ai + r.other;
    $("sAi").textContent = r.ai;
    $("sOther").textContent = r.other;
    $("sPct").textContent = total ? Math.round((100 * r.ai) / total) + "%" : "–";
    lastStats = r;
    applyPersonality();
  } catch {
    if (!$("serious").checked) $("rank").textContent = "Open x.com. The hype awaits.";
  }
}

init();
