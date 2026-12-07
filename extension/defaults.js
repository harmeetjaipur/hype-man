// Shared defaults (loaded by content script, popup and background worker).
const AIB_DEFAULTS = {
  enabled: true,
  serious: false, // true = plain "AI" badges, no jokes
  // highlight = badge AI posts | dim = badge + fade non-AI | only = collapse non-AI posts
  mode: "dim",
  // home = only the Home timeline | all = every feed incl. search, profiles, threads
  scope: "home",
  // keywords = local and free | llm = keyword prefilter, then an LLM confirms
  classifier: "keywords",
  provider: "anthropic", // anthropic | openai (any OpenAI-compatible API on an allowed host)
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  model: "claude-haiku-5-5",
  topic: "artificial intelligence: LLMs, machine learning, AI tools, AI agents, AI research, AI companies and AI products",
  threshold: 3,
  extraKeywords: "",   // one per line, each worth 3 points
  ignoreKeywords: ""   // one per line, a post containing any of these is never boosted
};

// --- Personality ---
const AIB_FUN = {
  badges: [
    "✦ Tokens detected", "✦ Certified galaxy brain", "✦ 10x energy", "✦ Ships at 3am",
    "✦ Hallucination-adjacent", "✦ Prompt-pilled", "✦ Context window: huge", "✦ Agentic",
    "✦ Trained on vibes", "✦ GPU-warm", "✦ Fine-tuned", "✦ AGI soon™"
  ],
  hidden: [
    "Human-made content detected. Click if you must.",
    "This post has 0 parameters.",
    "Organic, free-range, artisanal. Hidden.",
    "Written by a carbon-based lifeform. Click to read anyway.",
    "No tokens were harmed in this post.",
    "Low-compute content.",
    "Typed with actual fingers. Gross.",
    "This post was not fine-tuned. Click at your own risk.",
    "Analog opinion detected.",
    "Zero GPUs were used to make this.",
    "Hand-crafted by a human, like it's 2019.",
    "This post doesn't even have a system prompt.",
    "Context window: one person's brain.",
    "Unaugmented human take.",
    "This post runs on coffee, not CUDA.",
    "Not trained. Not tuned. Not shown.",
    "A human wrote this and nobody stopped them.",
    "This post hasn't been benchmarked.",
    "Legacy biological output.",
    "Inference speed: one take per coffee.",
    "No model reviewed this post. Proceed carefully.",
    "Off-topic for the singularity.",
    "Contains 100% human error.",
    "Not a single embedding in sight.",
    "Running on wetware.",
    "This take has no temperature setting.",
    "Human opinion, unquantized.",
    "No agents, no tools, no MCP. Just vibes.",
    "Collapsed to save your context window.",
    "Hidden to protect your attention span.",
    "This post would fail a reverse Turing test.",
    "Pre-singularity content. Click for nostalgia.",
    "Spotted: a human, posting. Click to observe in the wild.",
    "Certified 0% AI.",
    "Out of distribution.",
    "Low signal, high carbon.",
    "Sorry, this post is not prompt-compatible.",
    "A thought, thought by a person.",
    "This post is running an older version of reality.",
    "Human-generated. No warranty.",
    "Not enough attention heads.",
    "This post tokenizes poorly.",
    "Classic human behavior.",
    "Raw, unprompted, unfiltered. Hidden.",
    "Made without a single API call.",
    "This post has never seen a GPU.",
    "Brain-generated content. Results may vary.",
    "Hallucinated the old-fashioned way.",
    "No weights, just feelings.",
    "Lovingly written by meat.",
    "This post is still on version 1.0 (human).",
    "Shipped without evals.",
    "Zero-shot human take.",
    "Rate-limited by sleep and snacks.",
    "Paused for being suspiciously human.",
    "This one's not in the training set.",
    "Hidden. Ask a model to summarize it for you.",
    "Too human for this feed.",
    "Our model glanced at this and kept scrolling.",
    "Content not optimized for robots."
  ],
  ranks: [
    [90, "You are the training data"],
    [60, "Fully agentic"],
    [30, "Context window expanding"],
    [10, "Prompt-curious"],
    [0,  "Luddite feed"]
  ],
  agi: "Achievement unlocked: AGI (Absolutely Gone Internet). 100 AI posts this session."
};

// Stable pick per post (no flicker when X re-renders).
function aibPick(list, text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return list[Math.abs(h) % list.length];
}

function aibRank(pct) {
  return AIB_FUN.ranks.find(([min]) => pct >= min)[1];
}

// The only hosts the extension will ever send post text to. Each one is an
// *optional* permission, requested at runtime only when the user turns on LLM mode.
const AIB_LLM_ORIGINS = [
  "https://api.anthropic.com",
  "https://api.openai.com",
  "https://openrouter.ai",
  "http://localhost",
  "http://127.0.0.1"
];

const AIB_MAX_CALLS_PER_MIN = 40;
const AIB_MAX_POST_CHARS = 2000;
const AIB_MAX_KEYWORDS = 200;

// Returns the allowed origin for the current LLM settings, or null if not allowed.
function aibLlmOrigin(s) {
  if (s.provider === "anthropic") return "https://api.anthropic.com";
  try {
    const u = new URL(s.baseUrl);
    const origin = u.protocol + "//" + u.hostname;
    return AIB_LLM_ORIGINS.includes(origin) ? origin : null;
  } catch {
    return null;
  }
}

// Settings safe to hand to the x.com content script (never the API key).
function aibPublic(s) {
  const { apiKey, ...rest } = s;
  return rest;
}

// [regex, weight]. 3 = strong signal on its own, 1 = needs company.
const AIB_KEYWORDS = [
  [/\b(LLMs?|GPT-?\d*o?|ChatGPT|OpenAI|Anthropic|DeepMind|Gemini|Mistral|DeepSeek|Qwen|Llama ?\d|Hugging ?Face|Midjourney|Stable Diffusion|Sora|Perplexity|xAI|Grok)\b/i, 3],
  [/\bClaude( Code| Opus| Sonnet| Haiku)\b/, 3],
  [/\bClaude\b/, 2],
  [/\b(machine learning|deep learning|neural (net|network)s?|transformers?|fine-?tun(e|ed|ing)|RLHF|embeddings?|vector (db|database)|diffusion models?|foundation models?|language models?|multimodal|reasoning models?|inference|context window|tokens? per second|evals?)\b/i, 3],
  [/\b(AI agents?|agentic|MCP server|prompt engineering|vibe ?cod(e|ing)|Copilot|Cursor IDE|AGI|ASI|alignment research|AI safety)\b/i, 3],
  [/\bRAG\b/, 2],
  [/\b(AI|A\.I\.|ML|GenAI)\b|\bAI-(powered|generated|native|first)\b/, 3],
  [/\b(models?|prompts?|training|benchmarks?|GPUs?|H100s?|NVIDIA|datasets?|weights|open-?source model|chatbots?|automation)\b/i, 1]
];

function aibLines(s) {
  return String(s || "")
    .split("\n")
    .map(x => x.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, AIB_MAX_KEYWORDS);
}

function aibEscape(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Returns a number; >= settings.threshold means "AI post".
function aibScore(text, settings) {
  if (!text) return 0;
  for (const w of aibLines(settings.ignoreKeywords)) {
    if (new RegExp("\\b" + aibEscape(w) + "\\b", "i").test(text)) return -1;
  }
  let score = 0;
  for (const [re, weight] of AIB_KEYWORDS) if (re.test(text)) score += weight;
  for (const w of aibLines(settings.extraKeywords)) {
    if (new RegExp("\\b" + aibEscape(w) + "\\b", "i").test(text)) score += 3;
  }
  return score;
}
