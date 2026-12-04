# GlassDesk — Windows 11 Glassmorphism Desktop Widget Manager

**GlassDesk** is a lightweight, customizable desktop widget manager for **Windows 11**, featuring a frosted-glass **Clock & Calendar** widget, a **Quick Note** sticky widget, a clean **Control Center** hub, and a **GitHub Pages** download website.

## Features

- **Clock & Calendar Widget:**
  - Smooth 60fps SVG analog clock with hour, minute, and accent second hands.
  - Digital clock with 12-hour / 24-hour toggle and optional seconds.
  - Interactive monthly calendar with previous/next month navigation, quick "Today" jump, and Sunday/Monday week start toggle.
- **Quick Note Widget:**
  - Minimalist glassmorphic sticky note that auto-saves locally across restarts.
- **Glassmorphism Customizer (Control Center):**
  - Live **Background Opacity** (`0%` – `95%`), **Blur / Frost Intensity** (`0px` – `40px`), and **Border Opacity** sliders.
  - Custom **Background Tint**, **Text Color** (crisp `#FFFFFF` default), and **Accent Color** pickers with preset swatches.
  - **Compact / Normal / Expanded** size presets, **Lock Position** (prevents accidental dragging/resizing), **Always on Top**, and **Reset Position**.
  - **System Tray** integration and optional **Launch on Windows Boot** toggle.
- **Extensible Registry Architecture:**
  - Add new widget types in `src/widgets/registry.js` and they automatically appear in the Control Center.

---

## Project Structure

```text
glassdesk-widgets/
├── .github/workflows/build-release.yml   # GitHub Actions Windows .exe release pipeline
├── assets/                               # App icon (.png & .ico)
├── docs/                                 # GitHub Pages website + live interactive preview
├── src/
│   ├── main/                             # Electron main process, preload bridge, JSON config store
│   ├── widgets/                          # Central registry, shared glass base, clock-calendar, quick-note
│   └── app/                              # Control Center UI
├── package.json
└── README.md
```

---

## 1. Run Locally in Development Mode

### Prerequisites
- [Node.js](https://nodejs.org/) **18+** (Node 20 or 22 recommended)
- Windows 11 (or Windows 10)

### Commands
```bash
npm install
npm start
```

Settings and widget positions are automatically saved to:
```text
%APPDATA%\glassdesk-widgets\config.json
```

---

## 2. Build Windows `.exe` Locally

Generate both the **NSIS Installer** (`GlassDesk-Setup-1.0.0.exe`) and **Portable Executable** (`GlassDesk-Portable-1.0.0.exe`) into `dist/`:

```bash
npm run build
```

Or build a single target:
```bash
npm run build:nsis
npm run build:portable
```

---

## 3. Publish to GitHub, Automated Releases & GitHub Pages

### Step A: Configure the Download Website (`docs/script.js`)
Open `docs/script.js` and replace `YOUR_USERNAME` with your GitHub username (and repository name if renamed):

```js
const GITHUB_CONFIG = {
  owner: 'YOUR_USERNAME',
  repo: 'glassdesk-widgets'
};
```

### Step B: Push Code to GitHub
```bash
git init
git add .
git commit -m "Initial commit: GlassDesk Windows 11 widgets"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/glassdesk-widgets.git
git push -u origin main
```

### Step C: Trigger Automated `.exe` Build & GitHub Release
Push a version tag starting with `v` to run `.github/workflows/build-release.yml` on `windows-latest`:

```bash
git tag v1.0.0
git push origin v1.0.0
```

GitHub Actions will build both `.exe` artifacts and automatically publish a **GitHub Release** with downloadable binaries. The `docs/` website automatically detects the latest release via the GitHub Releases API.

### Step D: Enable GitHub Pages
1. Open your repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Select branch **`main`** and folder **`/docs`**, then click **Save**.
4. Your landing page will be live at `https://YOUR_USERNAME.github.io/glassdesk-widgets/`.

---

## Windows SmartScreen Note

Unsigned open-source `.exe` builds trigger a Windows Defender SmartScreen warning (*"Windows protected your PC"*). Click **More info** → **Run anyway** to install or launch GlassDesk.
