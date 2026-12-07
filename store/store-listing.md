# Chrome Web Store listing: copy and paste

## Store listing tab

**Name** (comes from the manifest): Hype Man - more AI in your feed

**Summary** (comes from the manifest, 114 characters):
The opposite of a feed filter: finds AI posts on X, hypes them up, and shoves the humans aside. More AI. Way more.

**Description:**
Some extensions hide AI posts. We think that's a hallucination.

Hype Man finds posts about AI on X (LLMs, agents, models, research, tools, the works), gives them a badge, and politely shoves everything else out of the way. You spend your scroll on AI, X notices, and your feed gets more AI over time.

THREE LEVELS OF COMMITMENT
• Curious: AI posts get a badge. Everyone else is left alone, for now.
• Hype Mode: AI posts shine and the humans fade into the background.
• The Singularity: posts that aren't about AI collapse into a single line. ("This post has 0 parameters.")

BADGES WITH OPINIONS
Every AI post gets one: "Tokens detected", "Certified galaxy brain", "Ships at 3am", "Hallucination-adjacent" and more.

KNOW WHERE YOU STAND
The popup ranks how AI your feed is, from "Luddite feed" all the way up to "You are the training data". Hidden achievements included.

SERIOUSLY USEFUL TOO
• Detection is free, instant and runs on your device
• Optional LLM mode for sharper detection with your own Claude or OpenAI key, or a free local model through Ollama
• Add your own keywords, or words that should never be boosted
• Serious mode switches off the jokes (we won't take it personally)

PRIVATE BY DESIGN
No accounts, no tracking, no analytics, no servers. It never likes, follows or clicks anything for you. It only changes how your feed looks.

**Category:** Social & Communication (or Productivity)
**Language:** English

## Privacy practices tab

**Single purpose:**
Highlights posts about artificial intelligence in the user's X (Twitter) feed and de-emphasizes other posts.

**Permission justifications:**
- storage: Saves the user's settings (mode, keywords, optional API key) locally in the browser. Storage is restricted to extension pages, so web pages and content scripts cannot read it.
- Host permission x.com / twitter.com: Reads post text in the feed so posts can be classified and restyled. This is the extension's core function.
- Optional host permissions (api.anthropic.com, api.openai.com, openrouter.ai, localhost, 127.0.0.1): Not granted at install. Requested only if the user turns on optional LLM detection, and then only for the single provider they choose. Post text is sent to that provider for a yes/no classification using the user's own API key. localhost/127.0.0.1 lets users run a local model (e.g. Ollama) so no data leaves their computer.

**Remote code:** No, I am not using remote code.

**Data usage:**
Check "Website content" (post text is read; in optional LLM mode it is sent to the user's chosen AI provider).
Check all three certifications (not sold to third parties, not used for unrelated purposes, not used for creditworthiness).

**Privacy policy URL:** (the URL of your published privacy-policy page)

## Test instructions (for the reviewer)
Log in to x.com and open https://x.com/home. AI posts get a purple ✦ badge (e.g. "✦ Tokens detected") and other posts fade. Use the toolbar popup to switch modes. LLM mode is optional and needs the user's own API key, so it is not needed for review.
