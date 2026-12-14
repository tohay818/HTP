# HTP Multi-Agent Workflow

A multi-agent analysis pipeline for the **House-Tree-Person (HTP)** drawing test, a classic projective psychological screening tool. Instead of asking one model to write a full report in a single pass, the project splits the traditional manual interpretation workflow into specialized agent steps.

It runs entirely in the browser as a static site. Users bring their own API key; there is no backend server.

**Live:** [https://tohay818.github.io/HTP/](https://tohay818.github.io/HTP/)

## Screenshots

<p align="center">
  <img src="assets/ui-settings.png" alt="API settings dialog" width="90%" />
  <br />
  <em>Bring your own key: configure vision and text models, test the connection, then save</em>
</p>

<p align="center">
  <img src="assets/ui-analyzing.png" alt="Multi-agent analysis in progress" width="90%" />
  <br />
  <em>Live agent pipeline progress (parallel house / tree / person / spatial analysis)</em>
</p>

<p align="center">
  <img src="assets/ui-result.png" alt="Structured HTP analysis result" width="90%" />
  <br />
  <em>Structured result view with download and research-contribution actions</em>
</p>

---

## Overview

In a typical HTP session, a person draws a house, a tree, and a person on paper. A trained counselor then interprets the drawing across several dimensions: content (what was drawn), form (how it was drawn), spatial layout, and overall psychological themes.

This project automates that process:

1. The user draws or uploads an image in the web UI.
2. A **vision-capable LLM** inspects the image at each analysis stage.
3. A **text LLM** synthesizes the structured intermediate results and writes the final report.
4. A **deterministic risk engine** applies safety rules on top of model output.
5. The UI shows a structured summary, live agent progress, and a Markdown report.

**Important:** Output is for screening reference only. It is not a clinical diagnosis.

---

## How It Works

### Pipeline stages

Each run follows a fixed sequence. Prompt files live in `prompts/` and are loaded by `js/pipeline.js`.

![HTP multi-agent pipeline](assets/pipeline.png)

**LLM calls per successful run: 7** (1 precheck + 4 parallel analyses + 1 adjudicator + 1 report).

### Why multi-agent instead of one prompt?

| Approach | Limitation |
|----------|------------|
| Single-shot vision prompt | Tends to skip steps, over-generalize, or mix form and content conclusions |
| Multi-agent pipeline | Each agent has a narrow role, structured JSON output, and an explicit merge step |

The adjudicator receives all four dimension outputs as structured JSON and reasons across them before the report is written. The four vision calls run concurrently.

### Dual-model design

| Role | Used for |
|------|----------|
| Vision model | Precheck; house, tree, person, spatial/form analysis |
| Text model | Adjudicator synthesis, final report |

Both use the **OpenAI-compatible Chat Completions API**, and the vision model must accept `image_url` content. One provider that handles both is fine; tick "use the same config" in the settings dialog.

### Prompt file numbering

| Prefix | Stage |
|--------|-------|
| `01` | Precheck |
| `02` | House |
| `03` | Tree |
| `04` | Person |
| `05` | Spatial / form |
| `06` | Adjudicator |
| `07` | Report |

Each stage has a pair: `*_system.txt` (role and output schema) and `*_user.txt` (task template with `{{variables}}`). `prompts/manifest.json` lists the active files.

### Fallback and resilience

- If the multi-agent pipeline fails after precheck passes, it falls back to a **single-pass vision analysis** (`htp_single_agent_fallback`).
- Precheck rejections (missing HTP elements, invalid drawing) are shown to the user and do not trigger the fallback.
- Chart data (`structured`) is derived from adjudicator output by deterministic mapping, with no extra LLM call.

### Frontend

- HTML5 Canvas drawing board (pencil, marker, watercolor, eraser, undo/redo) and local image upload
- Live agent-stage progress in the sidebar
- Word (`.docx`) report generated in the browser
- Optional public research contribution (see below)
- Tailwind CSS, Font Awesome, and docx.js loaded from CDN

---

## Usage

1. Open the site and click **API Settings**.
2. Fill in Base URL, API Key, and model name for the vision and text models. The key is stored only in your browser's `localStorage` and is sent only to the provider you entered.
3. Click **Test connection**. Saving is allowed only after the test passes.
4. Draw a house, a tree, and a person (or upload a photo) and submit.

### Provider requirements

Requests go directly from the browser to the provider, so the provider must allow **cross-origin (CORS)** requests. OpenAI-compatible relays such as new-api / one-api usually do. For Anthropic's own endpoint (`https://api.anthropic.com/v1`), the required browser-access header is added automatically.

### Troubleshooting

| Symptom | Likely cause |
|---------|--------------|
| "Network error or the service does not allow browser cross-origin access" | Provider blocks CORS, wrong Base URL, or no network route to it |
| `HTTP 401` / `403` on test | Invalid API key |
| `HTTP 404` on test | Wrong Base URL (it should usually end with `/v1`) or wrong model name |
| Precheck rejected | Drawing does not contain a recognizable house, tree, and person |
| Pipeline falls back to single agent | Text model error, JSON parse failure, or timeout; check the browser console |
| Blank UI styling | CDN blocked |

---

## Research Contributions

After an analysis, users can choose to publish it. The browser posts the drawing and report to a small Cloudflare Worker (`worker/index.js`), which commits them to this repository under `contributions/<date>/<id>/` (`README.md`, `report.json`, `drawing.png`). The GitHub token lives only in the Worker's secrets.

The endpoint is set in `js/config.js`; leave it empty to hide the button. Deployment steps are in [worker/README.md](worker/README.md).

---

## Project Structure

```
HTP/
├── index.html             # Page
├── css/htp.css
├── js/
│   ├── config.js          # Site config (contribution endpoint)
│   ├── settings.js        # API settings dialog (localStorage)
│   ├── pipeline.js        # Multi-agent orchestration, risk engine, chart mapping
│   ├── report-docx.js     # Browser-side Word report
│   └── htp-app.js         # Canvas, progress sidebar, results UI
├── prompts/               # Agent system/user prompt templates + manifest.json
├── worker/                # Cloudflare Worker for contributions
├── assets/                # README images
└── LICENSE
```

To preview locally, serve the repository root with any static server, e.g. `npx http-server`.

---

## Related Work

The project draws inspiration from [PsyDraw](https://github.com/LYiHub/psydraw).

---

## Disclaimer

The system produces output for **psychological screening reference only**. It does not constitute a clinical diagnosis or treatment recommendation. Results should be reviewed by a qualified mental health professional. If you or someone you know is in crisis, contact local emergency services or a mental health helpline.

## Acknowledgments

Thanks to Hongyixuan Yuan and Xintong Lu for pulling late nights with me at Hongshen Honors School. I also gratefully acknowledge Yuan’s watermelon and Lu’s milk tea, which gave me extra motivation to keep coding.
