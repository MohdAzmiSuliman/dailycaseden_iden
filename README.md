# 🦟 Malaysia Dengue Count Dashboard (iDengue Surveillance)

🌐 **Live Dashboard:** **[https://MohdAzmiSuliman.github.io/dailycaseden_iden/](https://MohdAzmiSuliman.github.io/dailycaseden_iden/)** *(auto-redirects to Daily Cases; switch between **Daily Cases** & **Hotspot Localities** from the top bar)*

> Jump to: **[Part 1: For Readers (About This Site)](#for-readers)** · **[Part 2: For Myself (How I Built It / Vibe-Coding Notes)](#for-myself)**

---

<a id="for-readers"></a>
## 📖 Part 1: For Readers — About This Dashboard

### Why This Site Exists

The official Malaysian dengue portal, [iDengue](https://idengue.mysa.gov.my/index.php) (by CPRC Kementerian Kesihatan Malaysia & Agensi Angkasa Malaysia / MYSA), only displays a **single-day snapshot** — today's daily case count and the year-to-date cumulative count. Once a new day is published, previous daily figures disappear from the main view.

**The intent of this dashboard** is to bridge that gap by automatically archiving daily iDengue snapshots and turning them into an open, easy-to-read **epidemiological trend dashboard** for public health practitioners, researchers, students, and the general public. Instead of seeing isolated daily numbers, you can see whether cases are rising, plateauing, or falling across Malaysia and within each state.

### What You Can Do on the Website

- **Track Short- & Medium-Term Trends (2x2 Overview)**:
  - **Weekly Total Cases**: Grouped cleanly by official Malaysian **Epidemiological Weeks (Minggu Epidemiologi / ME, Sunday–Saturday)**.
  - **Daily Total Cases**: Track day-to-day fluctuations across the latest reporting window.
  - **14-Day Moving Average & 7-Day Projection**: Smooths out weekend/holiday reporting noise using a 14-day rolling average (showing the last 7 observed days) and projects a **7-day forward trajectory** based on the underlying 28-day trend.
  - **Unreleased Bulletins (N/A Dates)**: Transparently flags dates when official iDengue bulletins were not released.
- **Compare States Fairly**:
  - Toggle between **Malaysia Total** and **Multi-State Comparison** (defaults to **Perak ±2** neighboring-rank states: *Negeri Sembilan, Sabah, Perak, Kelantan, Pulau Pinang*, with quick presets and custom state chips).
  - Uses a high-contrast alternating color palette so states with similar rankings are immediately distinguishable.
  - Explore the full **15-State Ranking Bar Chart** with toggles for **Cumulative Cases**, **Daily Cases**, and **Incidence Rate per 100,000 population** (adjusted using DOSM population baselines), plus **Linear / Logarithmic scales** and an interactive **X-axis zoom slider** so lower-burden states aren't overshadowed by Selangor.
- **Browse Historical Snapshots & Customize Your View**:
  - Step backward and forward day-by-day in the main surveillance table.
  - Switch seamlessly between **Bahasa Melayu (BM)** and **English (EN)**, and toggle between **Light** and **Dark** themes.
- **Track Active Hotspot Localities (`.../hotspot/`)**:
  - Dedicated sub-dashboard tracking iDengue's active **Hotspot Localities (`hotspotutama.php`)** across states — including outbreak start date (`Tarikh Mula Wabak`), outbreak duration (days), and derived daily infection velocity (`kadar_kes_per_hari`).
  - Highlights long-running outbreaks (≥ 60 days critical threshold), longitudinal snapshot trends, duration vs. case scatter plots, and an automated **Portal Freshness Banner** showing whether MYSA's public `TARIKH KEMASKINI` lags behind the scrape date.

### 📊 Latest Archived Snapshot (21 Nov 2026 / ME 46)

*Archive coverage: 83 days (31 Aug 2026 – 21 Nov 2026, ME 35 – ME 46)*

| # | Negeri | Kes Harian (21 Nov 2026) | Jumlah Kes Terkumpul (YTD) | % Sumbangan |
| -: | :--- | :---: | :---: | :---: |
| 1 | **SELANGOR** | 109 | 35,451 | 41.76% |
| 2 | **WILAYAH PERSEKUTUAN** | 35 | 14,016 | 16.51% |
| 3 | **JOHOR** | 62 | 13,916 | 16.39% |
| 4 | **NEGERI SEMBILAN** | 20 | 5,672 | 6.68% |
| 5 | **SABAH** | 4 | 4,995 | 5.88% |
| 6 | **PERAK** | 5 | 2,735 | 3.22% |
| 7 | **KELANTAN** | 1 | 2,010 | 2.37% |
| 8 | **PULAU PINANG** | 11 | 1,479 | 1.74% |
| 9 | **SARAWAK** | 5 | 1,109 | 1.31% |
| 10 | **PAHANG** | 5 | 1,040 | 1.23% |
| 11 | **KEDAH** | 5 | 799 | 0.94% |
| 12 | **MELAKA** | 2 | 733 | 0.86% |
| 13 | **TERENGGANU** | 2 | 719 | 0.85% |
| 14 | **PERLIS** | 0 | 199 | 0.23% |
| 15 | **WILAYAH PERSEKUTUAN LABUAN** | 1 | 21 | 0.02% |
| ★ | **MALAYSIA (TOTAL)** | **267** | **84,894** | **100.0%** |

### Data Sources & Transparency Note

- **Primary Case Data**: CPRC Kementerian Kesihatan Malaysia (KKM) & Agensi Angkasa Malaysia (MYSA) via [iDengue](https://idengue.mysa.gov.my/index.php).
- **Population Denominator (Incidence Rate)**: Department of Statistics Malaysia (DOSM / OpenDOSM) baseline estimates.
- **Handling Missing Days**: When iDengue skips publishing a daily bulletin, the dashboard flags the date under *N/A Dates* and calculates the missing daily delta retrospectively from the cumulative total difference so weekly totals remain accurate.
- **Disclaimer**: This is an independent, automated surveillance mirror built for visual trend analysis. Always refer to official KKM / CPRC releases for formal public health reporting.

---

<a id="for-myself"></a>
## 🛠️ Part 2: For Myself — Builder's & Vibe-Coding Notes

### How I Built This (Vibe Coding with Antigravity)

This entire project — scraper, historical pipeline, frontend dashboard, and cloud automation — was **vibe-coded iteratively using Google Antigravity**. Instead of designing a bloated full-stack app upfront, I started with a working minimal scraper + static HTML page and shaped every feature directly from inspecting the live dashboard day by day.

**My Vibe-Coding Loop in Antigravity:**
1. **`pull remote`** to sync the latest GitHub Actions scraped data into my local workspace.
2. **Spin up a quick local server** (`python -m http.server 8000`) and inspect the live dashboard in the browser.
3. **Critique & iterate in plain English** — whenever something looked off or felt clunky, I described what I wanted changed:
   - *Pain point:* Selangor's numbers dwarfed smaller states like Perlis and Labuan → *Vibe-coded:* Linear/Log scale toggle + interactive X-axis zoom & truncation slider.
   - *Pain point:* iDengue occasionally skips publishing a day → *Vibe-coded:* Retrospective gap resolver (`cumulative_curr - daily_curr - cumulative_prev`) + dedicated *N/A Dates* panel.
   - *Pain point:* Comparing Perak with similar-rank states showed Sabah and Pulau Pinang in nearly identical green shades → *Vibe-coded:* Perak (±2) as the default quick preset + a rank-alternating high-contrast light/dark color palette.
   - *Pain point:* Daily curves were noisy and needed short-term direction → *Vibe-coded:* Strict 2x2 CSS grid layout + 14-day moving average chart showing 7 observed days and a 7-day forward projection using a 28-day baseline trend regression.
4. **Verify locally, update docs, and `push remote`** so GitHub Pages updates automatically.

**Design Philosophy:**
- **Zero frameworks, zero build step, $0 / RM 0 hosting**: Standard-library Python (`urllib`, `re`, `csv`, `json`) + vanilla HTML/CSS/JS + Chart.js CDN + GitHub Actions + GitHub Pages.

### Project Architecture & File Map

| File / Folder | Role |
| :--- | :--- |
| `index.html` | Root GitHub Pages entrypoint that auto-redirects straight into `daily_cases/`. |
| `shared/style.css` | Shared theme variables (`[data-theme="light" \| "dark"]`), subproject navigation tabs, strict 2x2 grid CSS (`grid-template-areas`), and hotspot severity badges. |
| `daily_cases/` | **Subproject 1 (National & State Cases)**: Contains `index.html`, `app.js`, `scraper.py`, zero-CORS `data.js`, and `data/` (`daily/`, `historical_dengue_cases.csv`, `latest.csv`, `latest.json`). |
| `hotspot/` | **Subproject 2 (Active Hotspot Localities)**: Contains `index.html`, `app.js`, pure stdlib `scraper.py` (`RobustTableParser` + `TARIKH KEMASKINI` portal freshness check), zero-CORS `data.js`, and `data/` (`daily/`, `hs_idengue_trend_master.csv`, `latest.csv`, `latest.json`). |
| `.github/workflows/daily_scrape.yml` | 6×/day GitHub Actions cron workflow running both `daily_cases/scraper.py` and `hotspot/scraper.py` independently and committing updated datasets. |

### Key Implementation Details & Gotchas to Remember

- **Epidemiological Week Calendar (Sun–Sat)**:
  - **2025**: ME 01 starts `2024-12-29` → ME 53 ends `2026-01-03` (53 weeks).
  - **2026**: ME 01 starts `2026-01-04` → ME 52 ends `2027-01-02` (52 weeks).
  - *(Reminder: update `ew_2027_start` / calendar logic before 2027 if needed — `2027-01-03` is already pre-wired in `scraper.py`.)*
- **Retrospective Gap Calculation**:
  - When a date gap (≥ 2 days) occurs between the last stored date and the new iDengue report, `resolve_gaps()` computes `cum_before_curr = cum_curr - daily_curr` and distributes `cum_before_curr - cum_prev` across missing dates tagged as `retrospective_calculation`.
- **14-Day MA & 7-Day Projection Math**:
  - The smoothed curve always uses a 14-day moving average window; the 7-day forward projection estimates the daily trend slope from the trailing 28 days of baseline data and rolls the 14-day window forward day by day.
- **Cache Busting on GitHub Pages**:
  - `data.js` and `app.js` are dynamically injected with `?v=Date.now()` in `index.html`.
  - When making major CSS layout edits to `style.css`, bump the query version string (`style.css?v=...`) in `index.html` so browsers don't hold onto old grid rules.
- **Temporal Dead Zone Watchout in `app.js`**:
  - Always initialize `const tc = getChartThemeColors();` at the top of any `render*Chart()` function before calling `getStateColor(state, tc.isDark)`.

### Local Development & Manual Commands

```bash
# 1. Sync latest automated data from GitHub
git pull origin main

# 2. Run scrapers manually once (fetches live iDengue & rebuilds data/ + data.js)
python daily_cases/scraper.py
python hotspot/scraper.py

# 3. Preview dashboard locally from repo root at http://localhost:8000
python -m http.server 8000
```

### Automation & Deployment Setup (GitHub Actions + Pages)

- **Workflow**: `.github/workflows/daily_scrape.yml`
  - **Schedule (6 off-peak daily slots)**:
    - `23 1 * * *` (**01:23 UTC / 9:23 AM MYT**)
    - `41 4 * * *` (**04:41 UTC / 12:41 PM MYT**)
    - `19 7 * * *` (**07:19 UTC / 3:19 PM MYT**)
    - `53 9 * * *` (**09:53 UTC / 5:53 PM MYT**)
    - `37 13 * * *` (**13:37 UTC / 9:37 PM MYT**)
    - `11 19 * * *` (**19:11 UTC / 3:11 AM MYT**)
    - *(Uses staggered odd minutes away from `:00`/`:15`/`:30`/`:45` and `00:xx UTC` to avoid GitHub runner queue drops/delays.)*
  - **Manual trigger**: Supported via `workflow_dispatch` in the GitHub Actions tab.
  - **Commit behavior**: Only commits & pushes `daily_cases/data/`, `daily_cases/data.js`, `hotspot/data/`, and `hotspot/data.js` if `git diff --staged` detects new data.
- **GitHub Pages**:
  - Repository: `https://github.com/MohdAzmiSuliman/dailycaseden_iden`
  - Configured under **Settings → Pages → Deploy from a branch (`main`, `/ (root)`)**.
  - Live URL: `https://MohdAzmiSuliman.github.io/dailycaseden_iden/`
