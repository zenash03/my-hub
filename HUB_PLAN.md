# HTML Tools Hub — Project Plan

## Goal
I have many single-file HTML projects (3D/1/64 diecast tools: display cases, diorama, rail generator, etc.) scattered around and I keep losing them. Build **one React website (the Hub)** that holds all of them in one place, so that:

1. Every tool is listed on a home page and opens inside the Hub.
2. Adding a new HTML later is easy: I say "add this HTML to my hub" and it gets registered, committed and deployed.
3. Each tool can save its settings under a short, memorable **Settings ID** that I can load again later.

---

## Tech stack
- **Vite + React + React Router**
- **GitHub repo**, deployed as a static site with free hosting
- **Hosting: NOT DECIDED YET.** Ask me before setting it up: **GitHub Pages** or **Vercel**. Also confirm whether I already have a GitHub account.
  - GitHub Pages: set `base` in `vite.config.js` and use `HashRouter` (or a 404.html fallback), plus a GitHub Actions deploy workflow.
  - Vercel: `BrowserRouter` with SPA rewrite in `vercel.json`.

---

## Two ways to add a tool
Each tool is one of two types, chosen per tool:

| Type | How it works | When to use |
|---|---|---|
| `embed` (default) | Original HTML file goes in `public/tools/`, unchanged, and is shown in an `<iframe>` on the tool page | Quick import, nothing breaks |
| `react` | Tool is rewritten as a React component in `src/tools/<Name>/` | Tools I use a lot or that should share code |

Start with **everything as `embed`**. Convert to `react` later, one tool at a time, only when I ask.

---

## Project structure
```
my-hub/
├─ public/
│  └─ tools/                  # embedded HTML files, as-is
│     ├─ mini-gt-case.html
│     └─ rail-generator.html
├─ presets/                   # saved settings, one JSON file per module
│  ├─ MGT.json
│  └─ RAIL.json
├─ src/
│  ├─ registry.js             # THE single list of all tools
│  ├─ tools/                  # converted React tools
│  ├─ settings/
│  │  ├─ codec.js             # settings <-> export code (compress + base64url)
│  │  ├─ ids.js               # Settings ID parse/format/next-ID logic
│  │  ├─ store.js             # presets/ + this browser's saved settings, ID/code lookup
│  │  ├─ toolHandle.js        # get/apply hook for React tools
│  │  └─ bridge.js            # postMessage bridge to embedded iframes
│  ├─ components/             # ToolCard, SettingsPanel, Layout...
│  └─ pages/
│     ├─ Home.jsx             # grid of tools, search + tag filter
│     ├─ ToolPage.jsx         # renders embed iframe or react component + SettingsPanel
│     └─ Settings.jsx         # global "Load by ID" page
├─ public/tools/_bridge.js    # small script injected into each embedded HTML
└─ HUB_PLAN.md                # this file
```

---

## registry.js (single source of truth)
Every tool must have an entry. Example:
```js
export const tools = [
  {
    code: "MGT",                    // module code, 3–4 uppercase letters, unique
    slug: "mini-gt-case",           // URL: /tool/mini-gt-case
    name: "MINI GT Display Case",
    type: "embed",                  // "embed" | "react"
    file: "/tools/mini-gt-case.html", // for embed
    // component: lazy(() => import("./tools/MiniGtCase")), // for react
    tags: ["1/64", "display case", "3d print"],
    description: "Display case for Mini GT 1/64 diecast + box",
    added: "2026-12",
  },
];
```
The home page, routes and settings lookup are all generated from this list.

---

## Settings ID system

### Format
```
<MODULE>-<YYMM>-<NNN>
```
- `MODULE` = tool's module code from the registry (e.g. `MGT`, `RAIL`, `DIO`)
- `YYMM` = year + month the setting was saved (e.g. `2612` = Dec 2026)
- `NNN` = 3-digit counter, **restarts at 001 every month, per module**

Examples: `MGT-2612-001`, `RAIL-2612-002`, `DIO-2701-001`

Regex: `^[A-Z]{3,4}-\d{4}-\d{3}$`

### Storage — presets/<MODULE>.json
```json
{
  "MGT-2612-001": {
    "name": "Standard case, clear lid",
    "saved": "2026-12-08",
    "settings": { "width": 80, "height": 40, "wall": 1.6 }
  }
}
```
Presets are committed to the repo, so they're never lost and work on any device.

### Export code (backup / instant use)
- Settings JSON → compress (e.g. `lz-string` `compressToEncodedURIComponent`) → prefix with module code: `MGT:<compressed>`
- Lets me use or share a setting immediately, before it's saved into `presets/`.

### UI (SettingsPanel on every tool page)
- **Save settings**: reads current values, stores them in this browser (localStorage) under the **next free ID** (from `presets/<MODULE>.json` + this browser, for current YYMM) with an optional name, then shows the export code with copy buttons.
- **Load settings**: one input that accepts either a Settings ID (`MGT-2612-003`) or an export code (`MGT:...`), then applies it to the tool.
- Global **Settings page**: type any ID → jumps to the right tool and applies it.

### Saving a preset permanently (workflow with Claude Code)
I give Claude Code the ID + export code (or settings JSON) → it adds the entry to `presets/<MODULE>.json`, commits and pushes.

---

## Bridge for embedded HTML tools
Embedded tools run in an iframe, so the Hub talks to them with `postMessage`:

- Hub → tool: `{ type: "hub:getSettings" }`, `{ type: "hub:applySettings", settings }`
- Tool → Hub: `{ type: "hub:settings", settings }`, `{ type: "hub:ready" }`

When importing an HTML file, add one line before `</body>`:
```html
<script src="./_bridge.js"></script>
```
and define two functions in the tool's own script, where they can reach its state:
```js
window.hubGetSettings = () => ({ ... });      // everything needed to rebuild the design, as plain JSON
window.hubApplySettings = (settings) => { ... }; // set it back and redraw; throw if unusable
```
The Hub's Save and Load buttons stay disabled for a tool without these. React tools call `useToolHandle(onHandle, get, apply)` from `src/settings/toolHandle.js` instead.

**Do not change the tool's own logic or look** when adding the bridge.

---

## Phases
1. **Setup**: ask about hosting + GitHub; create repo, Vite React app, Layout, Home, ToolPage, registry, deploy an empty Hub live.
2. **Import**: I'll attach my HTML files. Add each one as `embed`: copy to `public/tools/`, assign a module code (ask me if unclear), add a registry entry.
3. **Settings**: build codec, ID logic, SettingsPanel, bridge; add bridge line + adapter to each embedded tool; test save/load round-trip per tool.
4. **Convert** (only on request): rewrite chosen tools as React components, keep the same module code and settings keys so old IDs still work.
5. **Ongoing**: handle the recurring commands below.

---

## Recurring commands I'll give
| I say | Do this |
|---|---|
| "Add this HTML to my hub" | Copy file to `public/tools/`, pick/confirm module code, add bridge line, add registry entry, commit, push |
| "Save setting `<ID>` / this code" | Add entry to `presets/<MODULE>.json`, commit, push |
| "Convert `<tool>` to React" | Rewrite in `src/tools/`, switch registry `type`, keep settings keys compatible |
| "Update `<tool>`" | Replace the file / component, keep its module code and slug |

## Rules
- Never delete or rename a tool, module code, or preset without asking.
- Module codes are permanent once assigned (old Settings IDs depend on them).
- Keep settings keys backward compatible when a tool changes.
- Every change: run `npm run build` to check, then commit with a clear message.
