# ✦ Hype Man

**More AI in your feed. Way more.**

Some extensions hide AI posts. We think that's a hallucination.

Hype Man is a Chrome extension for X (Twitter). It finds posts about AI, gives them a badge with opinions ("✦ Tokens detected", "✦ Ships at 3am"), and moves everything else out of the way. You spend your scroll on AI, X notices, and your feed drifts toward more AI.

![Hype Mode](store/assets/screenshot-1-hype-mode-1280x800.png)

## Modes
- **Curious:** AI posts get a badge. Nothing else changes.
- **Hype Mode:** AI posts get a badge and everything else fades (hover to read it).
- **The Singularity:** posts that aren't about AI collapse into one line ("This post has 0 parameters."). Click a line to open the post.

Turn on **Serious mode** in the popup to get plain "✦ AI" badges and no jokes.

## Detection
- **Keywords** (default): free and instant, and runs entirely on your device.
- **Keywords + LLM** (optional): posts that use AI words are double-checked by an LLM with your own key. Works with Anthropic, OpenAI, OpenRouter, or a local model through Ollama or LM Studio (`http://localhost:11434/v1`).

## Install from source
1. Clone this repo.
2. Go to `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `extension/` folder.
4. Open https://x.com/home.

## Build the store zip
The zip must have `manifest.json` at its top level.

PowerShell:
```powershell
Compress-Archive -Path extension\* -DestinationPath hype-man.zip -Force
```
macOS/Linux:
```bash
cd extension && zip -r ../hype-man.zip . && cd ..
```

## Project layout
```
extension/      the extension (load this folder unpacked)
  manifest.json   MV3 manifest
  defaults.js     settings, keyword scorer, all the jokes
  content.js      runs on x.com: classifies and restyles posts
  content.css     badges, fading, collapsed lines, toast
  background.js   the only code that sees the API key and calls LLMs
  popup.html/js   settings, stats and feed rank
store/          Chrome Web Store listing text, privacy policy and images
```

## Security
- **API key isolation:** extension storage is locked to trusted contexts (`setAccessLevel: TRUSTED_CONTEXTS`). The x.com content script can't read storage and only ever receives settings with the key removed. Only the background worker uses the key.
- **No LLM access by default:** the AI provider hosts are *optional* permissions. Chrome asks for one only when you click "Grant access" in LLM mode, only for the provider you picked. Permissions you're not using are removed automatically.
- **Host allowlist:** post text can only go to api.anthropic.com, api.openai.com, openrouter.ai, localhost or 127.0.0.1. Other base URLs are refused in both the popup and the worker.
- **Message validation:** the worker only answers this extension's own content script running on https://x.com or https://twitter.com.
- **Prompt-injection containment:** posts are wrapped as untrusted data, the model can return at most 5 tokens, and only a reply that starts with "YES" counts. The worst a malicious post can do is earn itself a highlight.
- **Cost limits:** at most 40 LLM calls per minute and 3 at a time, results cached per post, and posts with no AI vocabulary never sent.
- **Fetch hardening:** `credentials: "omit"`, `redirect: "error"`, and errors are stored as a short status only.
- **DOM safety:** posts are only restyled through CSS classes and data attributes. The only element added is the achievement toast, appended to <body> with textContent, so it never contains HTML.
- **Strict CSP** on extension pages: no remote code, no `eval`.
- **Tip:** use a separate API key with a spending limit.

## License
[MIT](LICENSE) © 2026 Harmeet. You're free to use, modify and share it.

The name "Hype Man" and the store listing images are not covered by the license, so please don't publish forks under the same name.
