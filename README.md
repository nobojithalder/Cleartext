<div align="center">
  <h1><img src="docs/cleartext-mark.svg" alt="" width="34" height="34" align="absmiddle"> Cleartext</h1>
  <p>Clean AI-generated text locally in your browser.</p>
  <p><a href="https://cleartext.nobojit.com/"><img src="docs/visit-cleartext.svg" alt="Visit the live Cleartext site"></a></p>
  <img src="docs/cleartext-preview.png" alt="Cleartext interface" width="100%">
</div>

## What it does

- **Strip hidden artifacts** — Removes zero-width characters, special spaces, trailing whitespace, and Greek/Cyrillic lookalikes.
- **Clean AI & chat clutter** — Strips `[1]` / `【†source】` citations, `utm_*` / `ref=chatgpt.com` tracking params, assistant openers/sign-offs, fancy bullets, and Markdown marks with `Standard`, `AI / Chat`, and `Strict` presets.
- **Inspect & fix inline** — Highlights formatting cues, stock phrasing, and repeated sentence openings with one-click inline rewrites and removals.
- **Private & adaptive** — Runs 100% locally with zero network requests, a strict Content Security Policy, and automatic light/dark mode.

> Signal highlights are editing prompts, not authorship proof.

## Run locally

Open `index.html` directly, or serve the folder locally:

```sh
python -m http.server 8000
```
