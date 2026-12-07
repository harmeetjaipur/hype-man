// AI Booster content script: classifies each post on X and marks it.
// It never reads extension storage or the API key; settings arrive by message.
(() => {
  let settings = { ...AIB_DEFAULTS };
  delete settings.apiKey;
  const verdicts = new Map(); // text -> "ai" | "other" | "pending"
  const stats = { ai: 0, other: 0 };
  const counted = new WeakSet();
  // Posts the user opened in "only" mode. Kept by text, because X destroys and
  // rebuilds posts as you scroll, which would otherwise re-collapse them.
  const revealed = new Set();

  async function loadSettings() {
    try {
      const s = await chrome.runtime.sendMessage({ type: "aib-get-settings" });
      if (s && typeof s === "object") settings = { ...settings, ...s };
    } catch { /* worker restarting: keep current settings */ }
  }

  function inScope() {
    if (!settings.enabled) return false;
    if (settings.scope === "all") return true;
    return location.pathname === "/home";
  }

  function updateBodyClasses() {
    const b = document.body;
    if (!b) return;
    const on = inScope();
    b.classList.toggle("aib-on", on);
    for (const m of ["highlight", "dim", "only"]) b.classList.toggle("aib-mode-" + m, on && settings.mode === m);
  }

  function textOf(article) {
    return [...article.querySelectorAll('[data-testid="tweetText"]')]
      .map(n => n.textContent) // not innerText: it returns "" once a post is collapsed by CSS
      .join("\n")
      .trim();
  }

  function remember(text, v) {
    verdicts.set(text, v);
    if (verdicts.size > 3000) verdicts.delete(verdicts.keys().next().value);
  }

  // Only CSS classes and data attributes are changed on X's posts.
  function mark(article, v) {
    const text = article.dataset.aibText || "";
    if (v === "ai") article.dataset.aibBadge = settings.serious ? "✦ AI" : aibPick(AIB_FUN.badges, text);
    if (v === "other") article.dataset.aibHidden = settings.serious ? "Not about AI" : aibPick(AIB_FUN.hidden, text);
    article.classList.toggle("aib-ai", v === "ai");
    article.classList.toggle("aib-other", v === "other");
    article.classList.toggle("aib-pending", v === "pending");
    article.classList.toggle("aib-revealed", v !== "ai" && revealed.has(text));
    if (v !== "pending" && !counted.has(article)) {
      counted.add(article);
      stats[v === "ai" ? "ai" : "other"]++;
      if (stats.ai === 100 && !settings.serious) toast(AIB_FUN.agi);
    }
  }

  // Small toast appended to <body>, outside X's React tree. Text only, no HTML.
  function toast(message) {
    const el = document.createElement("div");
    el.className = "aib-toast";
    el.textContent = "🏆 " + message;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add("aib-toast-out"), 5000);
    setTimeout(() => el.remove(), 5600);
  }

  async function classifyWithLLM(text) {
    try {
      const res = await chrome.runtime.sendMessage({ type: "aib-classify", text });
      if (res && typeof res.ai === "boolean") return res.ai ? "ai" : "other";
    } catch { /* extension reloaded or worker asleep */ }
    return null; // caller falls back to keywords
  }

  function process(article) {
    const text = textOf(article);
    if (article.dataset.aibText === text && article.dataset.aibDone) return;
    article.dataset.aibText = text;
    article.dataset.aibDone = "1";

    const cached = verdicts.get(text);
    if (cached && cached !== "pending") return mark(article, cached);
    if (cached === "pending") return mark(article, "pending");

    const score = aibScore(text, settings);
    const byKeywords = score >= settings.threshold ? "ai" : "other";

    // No AI vocabulary (or an ignored word): never spend an API call.
    if (settings.classifier !== "llm" || score <= 0) {
      remember(text, byKeywords);
      return mark(article, byKeywords);
    }

    mark(article, "pending");
    remember(text, "pending");
    classifyWithLLM(text).then(v => {
      const verdict = v || byKeywords;
      remember(text, verdict);
      document.querySelectorAll('article[data-testid="tweet"]').forEach(a => {
        if (a.dataset.aibText === text) mark(a, verdict);
      });
    });
  }

  function scan() {
    updateBodyClasses();
    if (!inScope()) return;
    document.querySelectorAll('article[data-testid="tweet"]').forEach(process);
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scan(); });
  }

  // Classify new posts in the same tick X inserts them, before the browser paints,
  // so collapsed posts never appear at full height and then shrink.
  function onMutations(mutations) {
    if (inScope()) {
      for (const m of mutations) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.matches('article[data-testid="tweet"]')) process(n);
          else if (n.firstElementChild) n.querySelectorAll('article[data-testid="tweet"]').forEach(process);
        }
      }
    }
    schedule(); // full pass next frame: catches text filled in later and route changes
  }

  function reset() {
    verdicts.clear();
    document.querySelectorAll("article[data-aib-done]").forEach(a => {
      delete a.dataset.aibDone;
      a.classList.remove("aib-ai", "aib-other", "aib-pending", "aib-revealed");
    });
    scan();
  }

  // In "only" mode a collapsed post expands when clicked, instead of opening it.
  document.addEventListener("click", e => {
    if (!document.body.classList.contains("aib-mode-only")) return;
    const a = e.target.closest && e.target.closest("article.aib-other:not(.aib-revealed), article.aib-pending:not(.aib-revealed)");
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    a.classList.add("aib-revealed");
    if (a.dataset.aibText) {
      revealed.add(a.dataset.aibText);
      if (revealed.size > 500) revealed.delete(revealed.values().next().value);
    }
  }, true);

  const CLASSIFY_KEYS = ["serious", "classifier", "threshold", "extraKeywords", "ignoreKeywords", "topic", "model", "provider", "baseUrl"];

  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (sender.id !== chrome.runtime.id || !msg) return;
    if (msg.type === "aib-stats") reply({ ...stats, active: inScope() });
    if (msg.type === "aib-settings-changed" && msg.settings && typeof msg.settings === "object") {
      const before = JSON.stringify(CLASSIFY_KEYS.map(k => settings[k]));
      settings = { ...settings, ...msg.settings };
      delete settings.apiKey;
      const after = JSON.stringify(CLASSIFY_KEYS.map(k => settings[k]));
      before !== after ? reset() : scan();
    }
  });

  loadSettings().then(() => {
    new MutationObserver(onMutations).observe(document.body, { childList: true, subtree: true });
    scan();
  });
})();
