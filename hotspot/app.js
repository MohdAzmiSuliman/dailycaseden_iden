/**
 * Malaysia Dengue Hotspot Dashboard
 * Supports Single-State Drilldown & Multi-State Comparison modes
 */

let hotspotData = null;
let currentTheme = 'light';
let currentLang = 'ms'; // 'ms' | 'en'
let selectedSnapshotDate = null;

let currentStateMode = 'single'; // 'single' | 'comparison'
let selectedStateFilter = 'ALL'; // 'ALL' or single state name
let selectedHotspotStates = new Set(); // active states when in 'comparison' mode

let severityFilter = 'all'; // 'all' | 'critical' | 'velocity'
let sortState = { key: 'tempoh_wabak', asc: false };
let currentChart1Scale = 'logarithmic'; // 'linear' | 'logarithmic' (default log to prevent Selangor/WP dwarfing other states)

let hotspotStateChart = null;
let hotspotDurationChart = null;
let hotspotTrendChart = null;
let hotspotScatterChart = null;

// Shared rank-alternating state color palette
const STATE_COLORS_LIGHT = {
  'SELANGOR': '#DC2626',
  'WILAYAH PERSEKUTUAN': '#EA580C',
  'JOHOR': '#2563EB',
  'NEGERI SEMBILAN': '#7C3AED',
  'SABAH': '#059669',
  'PERAK': '#0F172A',
  'KELANTAN': '#E11D48',
  'PULAU PINANG': '#0284C7',
  'SARAWAK': '#D97706',
  'PAHANG': '#C2410C',
  'KEDAH': '#4F46E5',
  'MELAKA': '#C026D3',
  'TERENGGANU': '#0D9488',
  'PERLIS': '#475569',
  'WILAYAH PERSEKUTUAN LABUAN': '#65A30D',
};

const STATE_COLORS_DARK = {
  'SELANGOR': '#F87171',
  'WILAYAH PERSEKUTUAN': '#FB923C',
  'JOHOR': '#60A5FA',
  'NEGERI SEMBILAN': '#A78BFA',
  'SABAH': '#34D399',
  'PERAK': '#F8FAFC',
  'KELANTAN': '#FB7185',
  'PULAU PINANG': '#38BDF8',
  'SARAWAK': '#FBBF24',
  'PAHANG': '#FB923C',
  'KEDAH': '#818CF8',
  'MELAKA': '#F472B6',
  'TERENGGANU': '#2DD4BF',
  'PERLIS': '#94A3B8',
  'WILAYAH PERSEKUTUAN LABUAN': '#A3E635',
};

const TRANSLATIONS = {
  ms: {
    nav_daily_cases: '📊 Kes Harian',
    nav_hotspot: '🔥 Lokaliti Hotspot',
    live_badge: 'PENGAWASAN HOTSPOT',
    source_link: 'Sumber: iDengue Hotspot (MYSA / CPRC KKM) ↗',
    main_title: 'Malaysia Dengue Hotspot Dashboard',
    subtitle: 'Pemantauan Lokaliti Wabak Hotspot Aktif, Tempoh & Kadar Jangkitan Harian',
    header_note: 'Menjejak lokaliti wabak hotspot aktif daripada portal rasmi iDengue (hotspotutama.php) beserta rekod sejarah dan sela kemaskini portal.',
    hdr_snapshot: 'TARIKH SNAPSHOT',
    hdr_portal: 'TARIKH KEMASKINI PORTAL',
    hdr_states: 'NEGERI TERLIBAT',
    hdr_scraped: 'INGESTION TERAKHIR',
    hdr_scraped_tz: 'Waktu Malaysia (MYT / UTC+8)',
    kpi_count_title: 'LOKALITI HOTSPOT AKTIF',
    kpi_count_badge: 'Aktif',
    kpi_cases_title: 'JUMLAH KES DI HOTSPOT',
    kpi_cases_badge: 'Kumulatif',
    kpi_cases_desc: 'Kes terkumpul dalam lokaliti aktif',
    kpi_dur_title: 'TEMPOH WABAK TERTINGGI',
    kpi_vel_title: 'KADAR JANGKITAN TERTINGGI',
    kpi_vel_badge: 'Kes / Hari',
    btn_snap_csv: '📥 CSV Terkini',
    btn_master_csv: '🗄️ CSV Master',
    btn_json: '📦 JSON',
    btn_print: '🖨️ Cetak / PDF',
    snapshot_select_lbl: '📅 Tarikh Snapshot:',
    state_mode_lbl: 'MOD PAPARAN NEGERI:',
    mode_single: 'Semua / Negeri Tunggal',
    mode_compare: 'Bandingkan Negeri (Multi-State)',
    state_filter_lbl: 'Penapis Negeri:',
    all_states_opt: 'Semua Negeri (MALAYSIA)',
    all_chip_lbl: 'Semua Negeri',
    multi_heading: 'PILIH NEGERI HOTSPOT UNTUK DIBANDINGKAN:',
    multi_sub: 'Klik mana-mana negeri di bawah untuk membandingkan beban hotspot dan tren masa antara negeri.',
    quick_presets_lbl: 'Pilihan Pantas:',
    preset_top3: 'Top 3',
    preset_klang: 'Lembah Klang',
    preset_perak: 'Fokus Perak',
    preset_all: 'Pilih Semua',
    preset_clear: 'Reset (1)',
    selected_suffix: 'Negeri Dipilih',
    chart_state_title_all: 'Bilangan Lokaliti Hotspot Mengikut Negeri',
    chart_state_sub_all: 'Taburan beban hotspot aktif & jumlah kes mengikut negeri',
    chart_state_title_single: 'Pecahan Kes Terkumpul Mengikut Lokaliti ({state})',
    chart_state_sub_single: 'Susunan lokaliti aktif dalam {state} mengikut kumulatif kes',
    chart_state_title_compare: 'Perbandingan Hotspot Merentas {count} Negeri Pilihan',
    chart_state_sub_compare: 'Bilangan lokaliti hotspot aktif bagi negeri-negeri pilihan',
    chart_state_note: '* Apabila negeri tunggal dipilih, graf ini bertukar automatik memaparkan pecahan kes mengikut lokaliti dalam negeri tersebut.',
    scale_linear: 'Skala Normal',
    scale_log: 'Skala Log',
    chart_dur_title: '10 Lokaliti Wabak Paling Lama (Tempoh Hari)',
    chart_dur_sub: 'Merah: Kritikal (≥60 hari) · Jingga: Tinggi (45–59 hari) · Biru: Aktif (<45 hari)',
    chart_dur_note: '* Lokaliti dengan tempoh ≥60 hari memerlukan pemantauan berterusan dan semburan berkala.',
    chart_trend_title: 'Tren Sejarah Snapshot Hotspot',
    chart_trend_sub: 'Perubahan bilangan lokaliti aktif dan jumlah kes merentas tarikh arkib',
    chart_trend_title_compare: 'Tren Sejarah Hotspot Mengikut {count} Negeri Pilihan',
    chart_trend_sub_compare: 'Perbandingan perubahan bilangan lokaliti hotspot aktif merentas tarikh arkib',
    chart_trend_note: '* Merangkumi rekod sejarah terdahulu (2026-09-01, 2026-10-28) serta tangkapan automatik harian.',
    chart_scatter_title: 'Taburan Tempoh Wabak vs. Jumlah Kes',
    chart_scatter_sub: 'Mengenal pasti lokaliti berkeamatan tinggi (kes tinggi dalam tempoh singkat) vs kronik',
    chart_scatter_note: '* Paksi-X: Tempoh Wabak (hari) · Paksi-Y: Kumulatif Kes. Sentuh titik untuk butiran lokaliti.',
    table_badge: 'SENARAI LOKALITI HOTSPOT',
    table_title: 'Senarai Lengkap Lokaliti Wabak Aktif',
    table_subtitle: 'Klik tajuk lajur untuk menyusun mengikut kes, tempoh wabak, atau kadar jangkitan harian',
    sev_all: 'Semua',
    sev_critical: 'Kritikal (≥60 Hari)',
    sev_velocity: 'Kadar Tinggi (≥0.8/hari)',
    search_placeholder: 'Cari lokaliti atau negeri (cth: Tapah, Perak)...',
    th_state: 'NEGERI ⇅',
    th_locality: 'LOKALITI WABAK ⇅',
    th_cases: 'KUMULATIF KES ⇅',
    th_start: 'TARIKH MULA ⇅',
    th_duration: 'TEMPOH (HARI) ⇅',
    th_velocity: 'KES / HARI ⇅',
    th_status: 'STATUS',
    status_critical: '🔴 Kritikal (≥60h)',
    status_high: '🟠 Tinggi (45-59h)',
    status_watch: '🔵 Aktif (<45h)',
    empty_msg: 'Tiada lokaliti sepadan dengan penapis yang dipilih.',
    banner_lag: '⚠️ Sela Kemaskini Portal: Tarikh kemaskini iDengue ({portal}) lewat {days} hari daripada snapshot ({snap}). Data awam MYSA mungkin ketinggalan 1–2 hari berbanding daftar e-Dengue PKD.',
    banner_fresh: '✅ Portal Kemaskini Semasa: Tarikh kemaskini portal iDengue ({portal}) sepadan dengan tarikh snapshot ({snap}).',
    banner_frozen: '🧊 Rekod Snapshot Beku Dikesan: Snapshot {snap} mengandungi rekod yang sama ({count} lokaliti) dengan snapshot terdahulu ({prev}). Portal MYSA tidak mengemaskini jadual pada sela ini.',
    footer_tagline: 'Automated Hotspot Locality Surveillance & Longitudinal Archive',
    footer_repo: 'Public Data Repository:',
    days_unit: 'Hari',
    states_suffix: 'Negeri Aktif',
    cases_word: 'kes',
    crit_word: 'kritikal',
  },
  en: {
    nav_daily_cases: '📊 Daily Cases',
    nav_hotspot: '🔥 Hotspot Localities',
    live_badge: 'HOTSPOT SURVEILLANCE',
    source_link: 'Source: iDengue Hotspot (MYSA / CPRC MOH) ↗',
    main_title: 'Malaysia Dengue Hotspot Dashboard',
    subtitle: 'Active Dengue Outbreak Localities, Duration & Daily Case Velocity Tracking',
    header_note: 'Tracks active hotspot outbreak localities from the official iDengue portal (hotspotutama.php) with historical snapshots and portal freshness monitoring.',
    hdr_snapshot: 'SNAPSHOT DATE',
    hdr_portal: 'PORTAL LAST UPDATED',
    hdr_states: 'ACTIVE STATES',
    hdr_scraped: 'LAST INGESTED',
    hdr_scraped_tz: 'Malaysia Time (MYT / UTC+8)',
    kpi_count_title: 'ACTIVE HOTSPOT LOCALITIES',
    kpi_count_badge: 'Active',
    kpi_cases_title: 'TOTAL CASES IN HOTSPOTS',
    kpi_cases_badge: 'Cumulative',
    kpi_cases_desc: 'Cumulative cases across active localities',
    kpi_dur_title: 'LONGEST OUTBREAK DURATION',
    kpi_vel_title: 'HIGHEST CASE VELOCITY',
    kpi_vel_badge: 'Cases / Day',
    btn_snap_csv: '📥 Snapshot CSV',
    btn_master_csv: '🗄️ Master CSV',
    btn_json: '📦 JSON',
    btn_print: '🖨️ Print / PDF',
    snapshot_select_lbl: '📅 Snapshot Date:',
    state_mode_lbl: 'STATE VIEW MODE:',
    mode_single: 'All / Single State',
    mode_compare: 'Compare States (Multi-State)',
    state_filter_lbl: 'State Filter:',
    all_states_opt: 'All States (MALAYSIA)',
    all_chip_lbl: 'All States',
    multi_heading: 'SELECT HOTSPOT STATES TO COMPARE:',
    multi_sub: 'Click any state chip below to compare hotspot burden and archive trends across states.',
    quick_presets_lbl: 'Quick Presets:',
    preset_top3: 'Top 3',
    preset_klang: 'Klang Valley',
    preset_perak: 'Perak Focus',
    preset_all: 'Select All',
    preset_clear: 'Reset (1)',
    selected_suffix: 'States Selected',
    chart_state_title_all: 'Active Hotspot Localities by State',
    chart_state_sub_all: 'Distribution of active outbreaks and cumulative cases across states',
    chart_state_title_single: 'Cumulative Cases by Locality ({state})',
    chart_state_sub_single: 'Active hotspot localities in {state} ranked by cumulative cases',
    chart_state_title_compare: 'Hotspot Comparison Across {count} Selected States',
    chart_state_sub_compare: 'Active hotspot localities across selected states',
    chart_state_note: '* When a single state is selected, this chart automatically switches to locality-level cumulative cases.',
    scale_linear: 'Normal Scale',
    scale_log: 'Log Scale',
    chart_dur_title: 'Top 10 Longest-Running Outbreaks (Days)',
    chart_dur_sub: 'Red: Critical (≥60d) · Amber: High (45–59d) · Blue: Active (<45d)',
    chart_dur_note: '* Localities lasting ≥60 days require sustained vector control and repeated interventions.',
    chart_trend_title: 'Longitudinal Hotspot Archive Trend',
    chart_trend_sub: 'Change in active locality count and total hotspot cases across archived dates',
    chart_trend_title_compare: 'Hotspot Archive Trend Across {count} Selected States',
    chart_trend_sub_compare: 'Active hotspot locality trajectories across archived snapshots per selected state',
    chart_trend_note: '* Includes seeded baseline snapshots (2026-09-01, 2026-10-28) plus automated daily scrapes.',
    chart_scatter_title: 'Outbreak Duration vs. Cumulative Cases',
    chart_scatter_sub: 'Distinguishes fast-surging recent outbreaks from chronic long-duration hotspots',
    chart_scatter_note: '* X-Axis: Duration (Days) · Y-Axis: Cumulative Cases. Hover any point for locality details.',
    table_badge: 'HOTSPOT LOCALITIES DIRECTORY',
    table_title: 'Active Outbreak Localities Table',
    table_subtitle: 'Click column headers to sort by cumulative cases, duration, or daily case velocity',
    sev_all: 'All',
    sev_critical: 'Critical (≥60 Days)',
    sev_velocity: 'High Velocity (≥0.8/day)',
    search_placeholder: 'Search locality or state (e.g. Tapah, Perak)...',
    th_state: 'STATE ⇅',
    th_locality: 'HOTSPOT LOCALITY ⇅',
    th_cases: 'CUMULATIVE CASES ⇅',
    th_start: 'START DATE ⇅',
    th_duration: 'DURATION (DAYS) ⇅',
    th_velocity: 'CASES / DAY ⇅',
    th_status: 'STATUS',
    status_critical: '🔴 Critical (≥60d)',
    status_high: '🟠 High (45-59d)',
    status_watch: '🔵 Active (<45d)',
    empty_msg: 'No hotspot localities match your current filters.',
    banner_lag: '⚠️ Portal Update Lag: iDengue portal TARIKH KEMASKINI ({portal}) is {days} day(s) behind scrape date ({snap}). MYSA public figures may lag district e-Dengue registers.',
    banner_fresh: '✅ Portal Up To Date: MYSA iDengue TARIKH KEMASKINI ({portal}) matches snapshot date ({snap}).',
    banner_frozen: '🧊 Frozen Portal Snapshot Detected: {snap} contains identical records ({count} localities) to the previous snapshot ({prev}), indicating no MYSA table refresh during that span.',
    footer_tagline: 'Automated Hotspot Locality Surveillance & Longitudinal Archive',
    footer_repo: 'Public Data Repository:',
    days_unit: 'Days',
    states_suffix: 'Active States',
    cases_word: 'cases',
    crit_word: 'critical',
  }
};

function getStateColor(stateName, isDark = false) {
  const palette = isDark ? STATE_COLORS_DARK : STATE_COLORS_LIGHT;
  return palette[stateName] || (isDark ? '#38BDF8' : '#0284C7');
}

function getChartThemeColors() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  return {
    isDark,
    ticks: isDark ? '#94A3B8' : '#475569',
    stateTicks: isDark ? '#F1F5F9' : '#0F172A',
    grid: isDark ? 'rgba(51, 65, 85, 0.35)' : 'rgba(203, 213, 225, 0.65)',
    border: isDark ? '#334155' : '#CBD5E1',
    legend: isDark ? '#CBD5E1' : '#334155',
    tooltipBg: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.97)',
    tooltipTitle: isDark ? '#F8FAFC' : '#0F172A',
    tooltipBody: isDark ? '#38BDF8' : '#0284C7',
    tooltipBorder: isDark ? '#334155' : '#CBD5E1',
  };
}

document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  initLanguage();
  await initData();
  initComparisonSelection();
  setupListeners();
  renderAll();
});

function initTheme() {
  currentTheme = localStorage.getItem('idengue_theme') || 'light';
  document.documentElement.setAttribute('data-theme', currentTheme);
  document.getElementById('theme-opt-light')?.classList.toggle('active', currentTheme === 'light');
  document.getElementById('theme-opt-dark')?.classList.toggle('active', currentTheme === 'dark');
}

function setTheme(newTheme) {
  currentTheme = newTheme;
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('idengue_theme', newTheme);
  document.getElementById('theme-opt-light')?.classList.toggle('active', newTheme === 'light');
  document.getElementById('theme-opt-dark')?.classList.toggle('active', newTheme === 'dark');
  renderStateSummaryCards();
  renderStateChips();
  renderCharts();
  renderTable();
}

function initLanguage() {
  currentLang = localStorage.getItem('idengue_lang') || 'ms';
  document.documentElement.setAttribute('data-lang', currentLang);
  document.getElementById('lang-opt-ms')?.classList.toggle('active', currentLang === 'ms');
  document.getElementById('lang-opt-en')?.classList.toggle('active', currentLang === 'en');
}

function setLanguage(newLang) {
  currentLang = newLang;
  document.documentElement.setAttribute('data-lang', newLang);
  localStorage.setItem('idengue_lang', newLang);
  document.getElementById('lang-opt-ms')?.classList.toggle('active', newLang === 'ms');
  document.getElementById('lang-opt-en')?.classList.toggle('active', newLang === 'en');
  renderAll();
}

async function initData() {
  if (window.IDENGUE_HOTSPOTS && window.IDENGUE_HOTSPOTS.latest) {
    hotspotData = window.IDENGUE_HOTSPOTS;
  } else {
    try {
      const res = await fetch(`data/latest.json?v=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const latest = await res.json();
        hotspotData = {
          latest,
          dates: [latest.snapshot_date],
          summary_series: [{
            date: latest.snapshot_date,
            hotspot_count: latest.total_hotspots,
            total_kes: latest.total_kes,
            avg_tempoh: latest.avg_tempoh,
            max_tempoh: latest.max_tempoh,
            states_active: (latest.states_summary || []).length,
          }],
          snapshots: { [latest.snapshot_date]: latest.records || [] },
        };
      }
    } catch (e) {
      console.error('Failed to load hotspot data:', e);
    }
  }

  if (hotspotData && hotspotData.dates && hotspotData.dates.length > 0) {
    selectedSnapshotDate = hotspotData.dates[hotspotData.dates.length - 1];
  }
}

function getAllStatesInSnapshot(dt = selectedSnapshotDate) {
  const recs = hotspotData?.snapshots?.[dt] || [];
  const agg = {};
  recs.forEach(r => {
    if (!agg[r.negeri]) {
      agg[r.negeri] = { negeri: r.negeri, count: 0, kes: 0, sumDur: 0, crit: 0 };
    }
    agg[r.negeri].count += 1;
    agg[r.negeri].kes += r.kumulatif_kes;
    agg[r.negeri].sumDur += r.tempoh_wabak;
    if (r.tempoh_wabak >= 60) agg[r.negeri].crit += 1;
  });
  return Object.values(agg).sort((a, b) => b.count - a.count || b.kes - a.kes || a.negeri.localeCompare(b.negeri));
}

function initComparisonSelection() {
  const states = getAllStatesInSnapshot().map(s => s.negeri);
  const perakFocus = ['PERAK', 'NEGERI SEMBILAN', 'SABAH', 'PULAU PINANG'].filter(st => states.includes(st));
  if (perakFocus.length > 0) {
    selectedHotspotStates = new Set(perakFocus);
  } else {
    selectedHotspotStates = new Set(states.slice(0, 3));
  }
}

function setStateMode(mode) {
  currentStateMode = mode;
  document.getElementById('btn-mode-single')?.classList.toggle('active', mode === 'single');
  document.getElementById('btn-mode-compare')?.classList.toggle('active', mode === 'comparison');

  const singleWrap = document.getElementById('single-state-wrapper');
  const singleStrip = document.getElementById('single-state-chips-strip');
  const multiPanel = document.getElementById('multi-state-filter-panel');

  if (mode === 'comparison') {
    if (singleWrap) singleWrap.style.display = 'none';
    if (singleStrip) singleStrip.style.display = 'none';
    if (multiPanel) multiPanel.style.display = 'block';
  } else {
    if (singleWrap) singleWrap.style.display = 'flex';
    if (singleStrip) singleStrip.style.display = 'flex';
    if (multiPanel) multiPanel.style.display = 'none';
  }

  renderAll();
}

function applyHotspotPreset(preset) {
  const states = getAllStatesInSnapshot().map(s => s.negeri);
  if (states.length === 0) return;

  if (preset === 'top3') {
    selectedHotspotStates = new Set(states.slice(0, 3));
  } else if (preset === 'klang') {
    const klang = ['SELANGOR', 'WILAYAH PERSEKUTUAN'].filter(s => states.includes(s));
    selectedHotspotStates = new Set(klang.length ? klang : states.slice(0, 2));
  } else if (preset === 'perak') {
    const perak = ['PERAK', 'NEGERI SEMBILAN', 'SABAH', 'PULAU PINANG'].filter(s => states.includes(s));
    selectedHotspotStates = new Set(perak.length ? perak : states.slice(0, 3));
  } else if (preset === 'all') {
    selectedHotspotStates = new Set(states);
  } else if (preset === 'clear') {
    selectedHotspotStates = new Set([states[0]]);
  }

  ['top3', 'klang', 'perak', 'all', 'clear'].forEach(p => {
    document.getElementById(`btn-preset-${p}`)?.classList.toggle('active', p === preset);
  });

  renderAll();
}

function selectSingleState(stateName) {
  selectedStateFilter = stateName;
  const sel = document.getElementById('hotspot-state-filter');
  if (sel) sel.value = stateName;
  renderAll();
}

function toggleComparisonState(stateName) {
  if (selectedHotspotStates.has(stateName)) {
    if (selectedHotspotStates.size > 1) {
      selectedHotspotStates.delete(stateName);
    }
  } else {
    selectedHotspotStates.add(stateName);
  }
  ['top3', 'klang', 'perak', 'all', 'clear'].forEach(p => {
    document.getElementById(`btn-preset-${p}`)?.classList.remove('active');
  });
  renderAll();
}

function getActiveSnapshotRecords() {
  if (!hotspotData || !selectedSnapshotDate) return [];
  const all = hotspotData.snapshots[selectedSnapshotDate] || [];
  if (currentStateMode === 'comparison') {
    if (selectedHotspotStates.size === 0) return all;
    return all.filter(r => selectedHotspotStates.has(r.negeri));
  }
  if (selectedStateFilter === 'ALL') return all;
  return all.filter(r => r.negeri === selectedStateFilter);
}

function applyTranslations() {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.ms;
  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setTxt('nav-daily-cases', t.nav_daily_cases);
  setTxt('nav-hotspot', t.nav_hotspot);
  setTxt('lbl-live-badge', t.live_badge);
  setTxt('lbl-source-link', t.source_link);
  setTxt('lbl-main-title', t.main_title);
  setTxt('lbl-subtitle', t.subtitle);
  setTxt('lbl-header-note', t.header_note);

  setTxt('lbl-hdr-snapshot', t.hdr_snapshot);
  setTxt('lbl-hdr-portal', t.hdr_portal);
  setTxt('lbl-hdr-states', t.hdr_states);
  setTxt('lbl-hdr-scraped', t.hdr_scraped);
  setTxt('hdr-scraped-tz', t.hdr_scraped_tz);

  setTxt('lbl-kpi-count-title', t.kpi_count_title);
  setTxt('kpi-count-badge', t.kpi_count_badge);
  setTxt('lbl-kpi-cases-title', t.kpi_cases_title);
  setTxt('kpi-cases-badge', t.kpi_cases_badge);
  setTxt('lbl-kpi-cases-desc', t.kpi_cases_desc);
  setTxt('lbl-kpi-dur-title', t.kpi_dur_title);
  setTxt('lbl-kpi-vel-title', t.kpi_vel_title);
  setTxt('kpi-vel-badge', t.kpi_vel_badge);

  setTxt('lbl-btn-snap-csv', t.btn_snap_csv);
  setTxt('lbl-btn-master-csv', t.btn_master_csv);
  setTxt('lbl-btn-json', t.btn_json);
  setTxt('lbl-btn-print', t.btn_print);
  setTxt('lbl-snapshot-select', t.snapshot_select_lbl);

  setTxt('lbl-state-mode', t.state_mode_lbl);
  setTxt('lbl-mode-single', t.mode_single);
  setTxt('lbl-mode-compare', t.mode_compare);
  setTxt('lbl-state-filter', t.state_filter_lbl);
  setTxt('lbl-multi-heading', t.multi_heading);
  setTxt('lbl-multi-sub', t.multi_sub);
  setTxt('lbl-quick-presets', t.quick_presets_lbl);
  setTxt('btn-preset-top3', t.preset_top3);
  setTxt('btn-preset-klang', t.preset_klang);
  setTxt('btn-preset-perak', t.preset_perak);
  setTxt('btn-preset-all', t.preset_all);
  setTxt('btn-preset-clear', t.preset_clear);

  // Dynamic Chart 1 & Chart 3 titles
  if (currentStateMode === 'comparison') {
    const cnt = selectedHotspotStates.size;
    setTxt('lbl-chart-state-title', t.chart_state_title_compare.replace('{count}', cnt));
    setTxt('lbl-chart-state-sub', t.chart_state_sub_compare);
    setTxt('lbl-chart-trend-title', t.chart_trend_title_compare.replace('{count}', cnt));
    setTxt('lbl-chart-trend-sub', t.chart_trend_sub_compare);
  } else if (selectedStateFilter !== 'ALL') {
    setTxt('lbl-chart-state-title', t.chart_state_title_single.replace('{state}', selectedStateFilter));
    setTxt('lbl-chart-state-sub', t.chart_state_sub_single.replace('{state}', selectedStateFilter));
    setTxt('lbl-chart-trend-title', `${t.chart_trend_title} (${selectedStateFilter})`);
    setTxt('lbl-chart-trend-sub', t.chart_trend_sub);
  } else {
    setTxt('lbl-chart-state-title', t.chart_state_title_all);
    setTxt('lbl-chart-state-sub', t.chart_state_sub_all);
    setTxt('lbl-chart-trend-title', t.chart_trend_title);
    setTxt('lbl-chart-trend-sub', t.chart_trend_sub);
  }

  setTxt('lbl-chart-state-note', t.chart_state_note);
  setTxt('btn-c1-scale-linear', t.scale_linear);
  setTxt('btn-c1-scale-log', t.scale_log);
  setTxt('lbl-chart-dur-title', t.chart_dur_title);
  setTxt('lbl-chart-dur-sub', t.chart_dur_sub);
  setTxt('lbl-chart-dur-note', t.chart_dur_note);
  setTxt('lbl-chart-trend-note', t.chart_trend_note);
  setTxt('lbl-chart-scatter-title', t.chart_scatter_title);
  setTxt('lbl-chart-scatter-sub', t.chart_scatter_sub);
  setTxt('lbl-chart-scatter-note', t.chart_scatter_note);

  setTxt('lbl-table-badge', t.table_badge);
  setTxt('lbl-table-title', t.table_title);
  setTxt('lbl-table-subtitle', t.table_subtitle);
  setTxt('sev-filter-all', t.sev_all);
  setTxt('sev-filter-critical', t.sev_critical);
  setTxt('sev-filter-velocity', t.sev_velocity);

  const searchEl = document.getElementById('hotspot-search');
  if (searchEl) searchEl.placeholder = t.search_placeholder;

  setTxt('th-state', t.th_state);
  setTxt('th-locality', t.th_locality);
  setTxt('th-cases', t.th_cases);
  setTxt('th-start', t.th_start);
  setTxt('th-duration', t.th_duration);
  setTxt('th-velocity', t.th_velocity);
  setTxt('th-status', t.th_status);

  setTxt('lbl-footer-tagline', t.footer_tagline);
  setTxt('lbl-footer-repo', t.footer_repo);
}

function populateSelectors() {
  if (!hotspotData) return;
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.ms;
  const dates = hotspotData.dates || [];

  const dateSel = document.getElementById('snapshot-date-select');
  if (dateSel) {
    dateSel.innerHTML = '';
    [...dates].reverse().forEach((dt, i) => {
      const opt = document.createElement('option');
      opt.value = dt;
      opt.textContent = i === 0 ? `${dt} (${currentLang === 'en' ? 'Latest' : 'Terkini'})` : dt;
      dateSel.appendChild(opt);
    });
    dateSel.value = selectedSnapshotDate;
  }

  const idx = dates.indexOf(selectedSnapshotDate);
  const prevBtn = document.getElementById('btn-snap-prev');
  const nextBtn = document.getElementById('btn-snap-next');
  if (prevBtn) prevBtn.disabled = idx <= 0;
  if (nextBtn) nextBtn.disabled = idx === -1 || idx >= dates.length - 1;

  const statesSummary = getAllStatesInSnapshot();
  const validStates = new Set(statesSummary.map(s => s.negeri));

  const stateSel = document.getElementById('hotspot-state-filter');
  if (stateSel) {
    stateSel.innerHTML = `<option value="ALL">${t.all_states_opt}</option>`;
    statesSummary.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.negeri;
      opt.textContent = `${s.negeri} (${s.count})`;
      stateSel.appendChild(opt);
    });
    if (!validStates.has(selectedStateFilter)) {
      selectedStateFilter = 'ALL';
    }
    stateSel.value = selectedStateFilter;
  }
}

function renderStateChips() {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.ms;
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const statesSummary = getAllStatesInSnapshot();
  const totalHotspots = statesSummary.reduce((acc, s) => acc + s.count, 0);

  // 1. Single-state quick strip
  const singleStrip = document.getElementById('single-state-chips-strip');
  if (singleStrip) {
    singleStrip.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = `state-chip${selectedStateFilter === 'ALL' ? ' selected' : ''}`;
    allBtn.innerHTML = `<span class="chip-color-dot" style="background: var(--accent-cyan);"></span> ${t.all_chip_lbl} (${totalHotspots})`;
    allBtn.addEventListener('click', () => selectSingleState('ALL'));
    singleStrip.appendChild(allBtn);

    statesSummary.forEach(s => {
      const col = getStateColor(s.negeri, isDark);
      const isActive = selectedStateFilter === s.negeri;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `state-chip${isActive ? ' selected' : ''}`;
      if (isActive) {
        chip.style.borderColor = col;
        chip.style.boxShadow = `0 0 0 1px ${col}44`;
      }
      chip.innerHTML = `<span class="chip-color-dot" style="background: ${col};"></span> ${s.negeri} (${s.count})`;
      chip.addEventListener('click', () => selectSingleState(isActive ? 'ALL' : s.negeri));
      singleStrip.appendChild(chip);
    });
  }

  // 2. Multi-state comparison chip panel
  const multiContainer = document.getElementById('multi-state-chips-container');
  const countBadge = document.getElementById('selected-states-count-badge');
  if (countBadge) {
    countBadge.textContent = `${selectedHotspotStates.size} / ${statesSummary.length} ${t.selected_suffix}`;
  }
  if (multiContainer) {
    multiContainer.innerHTML = '';
    statesSummary.forEach(s => {
      const col = getStateColor(s.negeri, isDark);
      const isSelected = selectedHotspotStates.has(s.negeri);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `state-chip${isSelected ? ' selected' : ''}`;
      if (isSelected) {
        chip.style.borderColor = col;
        chip.style.boxShadow = `0 0 0 1px ${col}44`;
      }
      chip.innerHTML = `<span class="chip-color-dot" style="background: ${col};"></span> ${s.negeri} (${s.count})`;
      chip.addEventListener('click', () => toggleComparisonState(s.negeri));
      multiContainer.appendChild(chip);
    });
  }
}

function renderStateSummaryCards() {
  const grid = document.getElementById('hotspot-state-cards-grid');
  if (!grid) return;
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.ms;
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const statesSummary = getAllStatesInSnapshot();

  grid.innerHTML = '';
  statesSummary.forEach(s => {
    const col = getStateColor(s.negeri, isDark);
    const avgDur = s.count > 0 ? (s.sumDur / s.count).toFixed(0) : '0';
    const isActive = currentStateMode === 'comparison'
      ? selectedHotspotStates.has(s.negeri)
      : selectedStateFilter === s.negeri;

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `hotspot-state-card${isActive ? ' active' : ''}`;
    if (isActive) {
      card.style.borderColor = col;
    }
    card.innerHTML = `
      <div class="hotspot-state-card-head">
        <span class="hotspot-state-name">
          <span class="hotspot-state-dot" style="background:${col};"></span>
          ${s.negeri}
        </span>
        <span class="hotspot-state-count">${s.count}</span>
      </div>
      <div class="hotspot-state-meta">
        <span>${s.kes.toLocaleString()} ${t.cases_word} · ~${avgDur}d</span>
        <span class="hotspot-state-crit">${s.crit > 0 ? `${s.crit} ${t.crit_word}` : ''}</span>
      </div>
    `;
    card.addEventListener('click', () => {
      if (currentStateMode === 'comparison') {
        toggleComparisonState(s.negeri);
      } else {
        selectSingleState(selectedStateFilter === s.negeri ? 'ALL' : s.negeri);
      }
    });
    grid.appendChild(card);
  });
}

function detectFrozenSnapshot(dt) {
  const dates = hotspotData?.dates || [];
  const idx = dates.indexOf(dt);
  if (idx <= 0) return null;
  const prevDt = dates[idx - 1];
  const currRecs = hotspotData.snapshots[dt] || [];
  const prevRecs = hotspotData.snapshots[prevDt] || [];
  if (currRecs.length === 0 || currRecs.length !== prevRecs.length) return null;

  const sig = recs => recs.map(r => `${r.negeri}|${r.lokali_wabak}|${r.kumulatif_kes}|${r.tempoh_wabak}`).sort().join(';;');
  if (sig(currRecs) === sig(prevRecs)) {
    return { prevDt, count: currRecs.length };
  }
  return null;
}

function renderHeaderAndKPIs() {
  if (!hotspotData || !hotspotData.latest) return;
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.ms;
  const latest = hotspotData.latest;
  const records = getActiveSnapshotRecords();
  const allSnap = hotspotData.snapshots[selectedSnapshotDate] || [];

  document.getElementById('hdr-snapshot-date').textContent = selectedSnapshotDate;
  document.getElementById('hdr-snapshot-count').textContent = `${allSnap.length} ${currentLang === 'en' ? 'localities nationwide' : 'lokaliti seluruh negara'}`;

  document.getElementById('hdr-portal-date').textContent = latest.portal_updated_date || '-';
  const lag = latest.portal_lag_days;
  const lagLabel = lag != null && lag > 0
    ? (currentLang === 'en' ? `Lags ${lag}d behind latest scrape` : `Lewat ${lag} hari drpd tarikh scrape`)
    : (currentLang === 'en' ? 'Synchronized with scrape' : 'Selari dengan tarikh scrape');
  document.getElementById('hdr-portal-lag').textContent = lagLabel;

  const activeStatesCount = new Set(records.map(r => r.negeri)).size;
  document.getElementById('hdr-active-states').textContent = `${activeStatesCount} ${t.states_suffix}`;
  document.getElementById('hdr-total-dates').textContent = `${(hotspotData.dates || []).length} ${currentLang === 'en' ? 'archived snapshots' : 'arkib snapshot'}`;

  const scrapedDisplay = latest.scraped_at ? latest.scraped_at.slice(11, 16) : '-';
  document.getElementById('hdr-scraped-time').textContent = `${latest.snapshot_date} ${scrapedDisplay}`;

  const bannerEl = document.getElementById('portal-freshness-banner');
  const bannerTxt = document.getElementById('portal-freshness-text');
  const frozen = detectFrozenSnapshot(selectedSnapshotDate);
  if (frozen) {
    bannerEl.className = 'portal-freshness-banner warning';
    bannerTxt.textContent = t.banner_frozen
      .replace('{snap}', selectedSnapshotDate)
      .replace('{prev}', frozen.prevDt)
      .replace('{count}', frozen.count);
  } else if (selectedSnapshotDate === latest.snapshot_date && lag != null && lag > 0) {
    bannerEl.className = 'portal-freshness-banner warning';
    bannerTxt.textContent = t.banner_lag
      .replace('{portal}', latest.portal_updated_raw || latest.portal_updated_date || '-')
      .replace('{days}', lag)
      .replace('{snap}', latest.snapshot_date);
  } else if (selectedSnapshotDate === latest.snapshot_date && latest.portal_updated_date) {
    bannerEl.className = 'portal-freshness-banner fresh';
    bannerTxt.textContent = t.banner_fresh
      .replace('{portal}', latest.portal_updated_raw || latest.portal_updated_date)
      .replace('{snap}', latest.snapshot_date);
  } else {
    bannerEl.className = 'portal-freshness-banner';
    bannerTxt.textContent = `${currentLang === 'en' ? 'Viewing archived snapshot:' : 'Memaparkan arkib snapshot:'} ${selectedSnapshotDate} (${allSnap.length} ${currentLang === 'en' ? 'hotspots' : 'hotspot'})`;
  }

  // KPIs
  const totalCount = records.length;
  const totalCases = records.reduce((s, r) => s + r.kumulatif_kes, 0);
  const longestRec = [...records].sort((a, b) => b.tempoh_wabak - a.tempoh_wabak)[0];
  const fastestRec = [...records].sort((a, b) => b.kadar_kes_per_hari - a.kadar_kes_per_hari)[0];

  document.getElementById('kpi-hotspot-count').textContent = totalCount.toLocaleString();
  const avgDur = totalCount > 0 ? (records.reduce((s, r) => s + r.tempoh_wabak, 0) / totalCount).toFixed(1) : '0.0';
  document.getElementById('kpi-count-delta').textContent = `${avgDur} ${t.days_unit} (${currentLang === 'en' ? 'avg duration' : 'purata tempoh'})`;

  document.getElementById('kpi-total-cases').textContent = totalCases.toLocaleString();

  if (longestRec) {
    document.getElementById('kpi-max-dur').textContent = `${longestRec.tempoh_wabak} ${t.days_unit}`;
    document.getElementById('kpi-max-dur-state').textContent = longestRec.negeri;
    document.getElementById('kpi-max-dur-loc').textContent = longestRec.lokali_wabak;
  } else {
    document.getElementById('kpi-max-dur').textContent = '-';
    document.getElementById('kpi-max-dur-state').textContent = '-';
    document.getElementById('kpi-max-dur-loc').textContent = '-';
  }

  if (fastestRec) {
    document.getElementById('kpi-max-vel').textContent = fastestRec.kadar_kes_per_hari.toFixed(2);
    document.getElementById('kpi-vel-loc').textContent = `${fastestRec.lokali_wabak} (${fastestRec.kumulatif_kes} / ${fastestRec.tempoh_wabak}d)`;
  } else {
    document.getElementById('kpi-max-vel').textContent = '-';
    document.getElementById('kpi-vel-loc').textContent = '-';
  }
}

function renderCharts() {
  if (typeof Chart === 'undefined' || !hotspotData) return;
  renderStateDistributionChart();
  renderLongestDurationChart();
  renderLongitudinalTrendChart();
  renderScatterChart();
}

function setChart1Scale(scale) {
  currentChart1Scale = scale;
  document.getElementById('btn-c1-scale-linear')?.classList.toggle('active', scale === 'linear');
  document.getElementById('btn-c1-scale-log')?.classList.toggle('active', scale === 'logarithmic');
  renderStateDistributionChart();
}

function buildChart1XScale(values, tc) {
  const maxVal = Math.max(...values, 2);
  if (currentChart1Scale === 'logarithmic') {
    const candidateTicks = [1, 2, 5, 10, 20, 40, 80, 150, 300, 600];
    const logTicks = candidateTicks.filter(v => v <= Math.max(maxVal * 1.35, 10));
    return {
      type: 'logarithmic',
      min: 0.5, // Keeps value=1 bars visibly wide above axis baseline
      afterBuildTicks: (scale) => {
        scale.ticks = logTicks.map(v => ({ value: v, label: String(v) }));
      },
      ticks: {
        color: tc.ticks,
        font: { family: 'JetBrains Mono', size: 11 },
        callback: (v) => String(v),
      },
      grid: { color: tc.grid },
      border: { color: tc.border },
    };
  }
  return {
    type: 'linear',
    beginAtZero: true,
    ticks: { color: tc.ticks, font: { family: 'JetBrains Mono', size: 11 }, precision: 0 },
    grid: { color: tc.grid },
    border: { color: tc.border },
  };
}

function renderStateDistributionChart() {
  const ctx = document.getElementById('hotspotStateChart')?.getContext('2d');
  if (!ctx) return;
  if (hotspotStateChart) hotspotStateChart.destroy();

  const tc = getChartThemeColors();
  const isSingleState = (currentStateMode === 'single' && selectedStateFilter !== 'ALL');

  // If a single state is picked, show Locality Cases inside that state instead of a 1-bar state chart
  if (isSingleState) {
    const stateRecs = [...getActiveSnapshotRecords()]
      .sort((a, b) => b.kumulatif_kes - a.kumulatif_kes || b.tempoh_wabak - a.tempoh_wabak)
      .slice(0, 12);

    const labels = stateRecs.map(r => r.lokali_wabak.length > 26 ? r.lokali_wabak.slice(0, 24) + '…' : r.lokali_wabak);
    const values = stateRecs.map(r => r.kumulatif_kes);
    const stCol = getStateColor(selectedStateFilter, tc.isDark);

    hotspotStateChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: currentLang === 'en' ? 'Cumulative Cases' : 'Kumulatif Kes',
          data: values,
          backgroundColor: stCol + 'CC',
          borderColor: stCol,
          borderWidth: 1.5,
          borderRadius: 4,
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: tc.tooltipBg,
            titleColor: tc.tooltipTitle,
            bodyColor: tc.tooltipBody,
            borderColor: tc.tooltipBorder,
            borderWidth: 1,
            callbacks: {
              title: (items) => stateRecs[items[0].dataIndex].lokali_wabak,
              label: (item) => {
                const r = stateRecs[item.dataIndex];
                return currentLang === 'en'
                  ? ` ${r.kumulatif_kes} cases · ${r.tempoh_wabak} days (${r.kadar_kes_per_hari}/day)`
                  : ` ${r.kumulatif_kes} kes · ${r.tempoh_wabak} hari (${r.kadar_kes_per_hari}/hari)`;
              }
            }
          }
        },
        scales: {
          x: buildChart1XScale(values, tc),
          y: {
            ticks: { color: tc.stateTicks, font: { family: 'Plus Jakarta Sans', size: 10.5, weight: '600' } },
            grid: { display: false },
            border: { color: tc.border }
          }
        }
      }
    });
    return;
  }

  // Otherwise show States comparison (All states or Selected Multi-States)
  const snapRecs = getActiveSnapshotRecords();
  const agg = {};
  snapRecs.forEach(r => {
    if (!agg[r.negeri]) agg[r.negeri] = { count: 0, kes: 0 };
    agg[r.negeri].count += 1;
    agg[r.negeri].kes += r.kumulatif_kes;
  });

  const sorted = Object.entries(agg).sort((a, b) => b[1].count - a[1].count || b[1].kes - a[1].kes);
  const labels = sorted.map(([st]) => st);
  const counts = sorted.map(([, v]) => v.count);
  const kesTotals = sorted.map(([, v]) => v.kes);
  const colors = labels.map(st => getStateColor(st, tc.isDark));

  hotspotStateChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: currentLang === 'en' ? 'Active Hotspots' : 'Bilangan Hotspot',
        data: counts,
        backgroundColor: colors.map(c => c + 'CC'),
        borderColor: colors,
        borderWidth: 1.5,
        borderRadius: 4,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: tc.tooltipBg,
          titleColor: tc.tooltipTitle,
          bodyColor: tc.tooltipBody,
          borderColor: tc.tooltipBorder,
          borderWidth: 1,
          callbacks: {
            label: (item) => {
              const i = item.dataIndex;
              const unit = currentLang === 'en' ? 'hotspots' : 'lokaliti';
              const cUnit = currentLang === 'en' ? 'cases' : 'kes';
              return ` ${counts[i]} ${unit} (${kesTotals[i].toLocaleString()} ${cUnit})`;
            }
          }
        }
      },
      scales: {
        x: buildChart1XScale(counts, tc),
        y: {
          ticks: { color: tc.stateTicks, font: { family: 'Plus Jakarta Sans', size: 10.5, weight: '600' } },
          grid: { display: false },
          border: { color: tc.border }
        }
      }
    }
  });
}

function renderLongestDurationChart() {
  const ctx = document.getElementById('hotspotDurationChart')?.getContext('2d');
  if (!ctx) return;
  if (hotspotDurationChart) hotspotDurationChart.destroy();

  const tc = getChartThemeColors();
  const records = [...getActiveSnapshotRecords()]
    .sort((a, b) => b.tempoh_wabak - a.tempoh_wabak || b.kumulatif_kes - a.kumulatif_kes)
    .slice(0, 10);

  const labels = records.map(r => r.lokali_wabak.length > 26 ? r.lokali_wabak.slice(0, 24) + '…' : r.lokali_wabak);
  const durations = records.map(r => r.tempoh_wabak);
  const colors = records.map(r => {
    if (r.tempoh_wabak >= 60) return tc.isDark ? '#F87171' : '#DC2626';
    if (r.tempoh_wabak >= 45) return tc.isDark ? '#FBBF24' : '#D97706';
    return tc.isDark ? '#38BDF8' : '#0284C7';
  });

  hotspotDurationChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: currentLang === 'en' ? 'Duration (Days)' : 'Tempoh (Hari)',
        data: durations,
        backgroundColor: colors.map(c => c + 'CC'),
        borderColor: colors,
        borderWidth: 1.5,
        borderRadius: 4,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: tc.tooltipBg,
          titleColor: tc.tooltipTitle,
          bodyColor: tc.tooltipBody,
          borderColor: tc.tooltipBorder,
          borderWidth: 1,
          callbacks: {
            title: (items) => {
              const r = records[items[0].dataIndex];
              return `${r.lokali_wabak} (${r.negeri})`;
            },
            label: (item) => {
              const r = records[item.dataIndex];
              return currentLang === 'en'
                ? ` ${r.tempoh_wabak} days · ${r.kumulatif_kes} cases (${r.kadar_kes_per_hari}/day)`
                : ` ${r.tempoh_wabak} hari · ${r.kumulatif_kes} kes (${r.kadar_kes_per_hari}/hari)`;
            }
          }
        }
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: { color: tc.ticks, font: { family: 'JetBrains Mono', size: 11 } },
          grid: { color: tc.grid },
          border: { color: tc.border }
        },
        y: {
          ticks: { color: tc.stateTicks, font: { family: 'Plus Jakarta Sans', size: 10, weight: '600' } },
          grid: { display: false },
          border: { color: tc.border }
        }
      }
    }
  });
}

function renderLongitudinalTrendChart() {
  const ctx = document.getElementById('hotspotTrendChart')?.getContext('2d');
  if (!ctx) return;
  if (hotspotTrendChart) hotspotTrendChart.destroy();

  const tc = getChartThemeColors();
  const dates = hotspotData.dates || [];

  // Multi-State Line Comparison across archive dates
  if (currentStateMode === 'comparison') {
    const statesList = Array.from(selectedHotspotStates);
    const datasets = statesList.map(st => {
      const col = getStateColor(st, tc.isDark);
      const data = dates.map(dt => (hotspotData.snapshots[dt] || []).filter(r => r.negeri === st).length);
      return {
        type: 'line',
        label: st,
        data,
        borderColor: col,
        backgroundColor: col,
        borderWidth: 2.5,
        pointRadius: 4.5,
        pointHoverRadius: 7,
        tension: 0.25,
        fill: false
      };
    });

    hotspotTrendChart = new Chart(ctx, {
      type: 'line',
      data: { labels: dates, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            labels: { color: tc.legend, boxWidth: 10, font: { family: 'Plus Jakarta Sans', size: 10.5, weight: '600' } }
          },
          tooltip: {
            backgroundColor: tc.tooltipBg,
            titleColor: tc.tooltipTitle,
            bodyColor: tc.tooltipBody,
            borderColor: tc.tooltipBorder,
            borderWidth: 1
          }
        },
        scales: {
          x: {
            ticks: { color: tc.ticks, font: { family: 'JetBrains Mono', size: 11 } },
            grid: { color: tc.grid },
            border: { color: tc.border }
          },
          y: {
            beginAtZero: true,
            title: { display: true, text: currentLang === 'en' ? 'Active Hotspots' : 'Bilangan Hotspot', color: tc.ticks, font: { size: 10.5 } },
            ticks: { color: tc.ticks, font: { family: 'JetBrains Mono', size: 11 }, precision: 0 },
            grid: { color: tc.grid },
            border: { color: tc.border }
          }
        }
      }
    });
    return;
  }

  // Single-State / All-Malaysia dual-axis bar + line chart
  const series = dates.map(dt => {
    const rawRecs = hotspotData.snapshots[dt] || [];
    const recs = selectedStateFilter === 'ALL' ? rawRecs : rawRecs.filter(r => r.negeri === selectedStateFilter);
    return {
      date: dt,
      count: recs.length,
      kes: recs.reduce((s, r) => s + r.kumulatif_kes, 0)
    };
  });

  const barColor = selectedStateFilter === 'ALL'
    ? (tc.isDark ? '#38BDF8' : '#0284C7')
    : getStateColor(selectedStateFilter, tc.isDark);

  hotspotTrendChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: series.map(s => s.date),
      datasets: [
        {
          type: 'line',
          label: currentLang === 'en' ? 'Total Outbreak Cases' : 'Jumlah Kes Hotspot',
          data: series.map(s => s.kes),
          borderColor: tc.isDark ? '#F87171' : '#DC2626',
          backgroundColor: tc.isDark ? '#F87171' : '#DC2626',
          borderWidth: 2.5,
          pointRadius: 5,
          tension: 0.25,
          yAxisID: 'y1',
          order: 1
        },
        {
          type: 'bar',
          label: currentLang === 'en' ? 'Active Localities' : 'Bilangan Lokaliti',
          data: series.map(s => s.count),
          backgroundColor: barColor + '99',
          borderColor: barColor,
          borderWidth: 1.5,
          borderRadius: 4,
          barPercentage: 0.45,
          yAxisID: 'y',
          order: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          labels: { color: tc.legend, font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' } }
        },
        tooltip: {
          backgroundColor: tc.tooltipBg,
          titleColor: tc.tooltipTitle,
          bodyColor: tc.tooltipBody,
          borderColor: tc.tooltipBorder,
          borderWidth: 1
        }
      },
      scales: {
        x: {
          ticks: { color: tc.ticks, font: { family: 'JetBrains Mono', size: 11 } },
          grid: { color: tc.grid },
          border: { color: tc.border }
        },
        y: {
          position: 'left',
          beginAtZero: true,
          title: { display: true, text: currentLang === 'en' ? 'Hotspots' : 'Lokaliti', color: tc.ticks, font: { size: 10.5 } },
          ticks: { color: tc.ticks, font: { family: 'JetBrains Mono', size: 11 }, precision: 0 },
          grid: { color: tc.grid },
          border: { color: tc.border }
        },
        y1: {
          position: 'right',
          beginAtZero: true,
          title: { display: true, text: currentLang === 'en' ? 'Cases' : 'Kes', color: tc.ticks, font: { size: 10.5 } },
          ticks: { color: tc.ticks, font: { family: 'JetBrains Mono', size: 11 } },
          grid: { drawOnChartArea: false },
          border: { color: tc.border }
        }
      }
    }
  });
}

function renderScatterChart() {
  const ctx = document.getElementById('hotspotScatterChart')?.getContext('2d');
  if (!ctx) return;
  if (hotspotScatterChart) hotspotScatterChart.destroy();

  const tc = getChartThemeColors();
  const records = getActiveSnapshotRecords();
  const byState = {};
  records.forEach(r => {
    if (!byState[r.negeri]) byState[r.negeri] = [];
    byState[r.negeri].push({
      x: r.tempoh_wabak,
      y: r.kumulatif_kes,
      meta: r
    });
  });

  const datasets = Object.entries(byState)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([st, pts]) => {
      const col = getStateColor(st, tc.isDark);
      return {
        label: st,
        data: pts,
        backgroundColor: col + 'CC',
        borderColor: col,
        borderWidth: 1.5,
        pointRadius: 5.5,
        pointHoverRadius: 8
      };
    });

  hotspotScatterChart = new Chart(ctx, {
    type: 'scatter',
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: { color: tc.legend, boxWidth: 10, font: { family: 'Plus Jakarta Sans', size: 10, weight: '600' } }
        },
        tooltip: {
          backgroundColor: tc.tooltipBg,
          titleColor: tc.tooltipTitle,
          bodyColor: tc.tooltipBody,
          borderColor: tc.tooltipBorder,
          borderWidth: 1,
          callbacks: {
            title: (items) => {
              const r = items[0].raw.meta;
              return `${r.lokali_wabak} (${r.negeri})`;
            },
            label: (item) => {
              const r = item.raw.meta;
              return currentLang === 'en'
                ? ` ${r.tempoh_wabak} days | ${r.kumulatif_kes} cases (${r.kadar_kes_per_hari}/day)`
                : ` ${r.tempoh_wabak} hari | ${r.kumulatif_kes} kes (${r.kadar_kes_per_hari}/hari)`;
            }
          }
        }
      },
      scales: {
        x: {
          beginAtZero: true,
          title: { display: true, text: currentLang === 'en' ? 'Duration (Days)' : 'Tempoh Wabak (Hari)', color: tc.ticks, font: { size: 11 } },
          ticks: { color: tc.ticks, font: { family: 'JetBrains Mono', size: 11 } },
          grid: { color: tc.grid },
          border: { color: tc.border }
        },
        y: {
          beginAtZero: true,
          title: { display: true, text: currentLang === 'en' ? 'Cumulative Cases' : 'Kumulatif Kes', color: tc.ticks, font: { size: 11 } },
          ticks: { color: tc.ticks, font: { family: 'JetBrains Mono', size: 11 } },
          grid: { color: tc.grid },
          border: { color: tc.border }
        }
      }
    }
  });
}

function renderTable() {
  const tbody = document.getElementById('hotspot-table-body');
  if (!tbody || !hotspotData) return;
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.ms;

  const query = (document.getElementById('hotspot-search')?.value || '').trim().toUpperCase();
  let rows = [...getActiveSnapshotRecords()];

  if (severityFilter === 'critical') {
    rows = rows.filter(r => r.tempoh_wabak >= 60);
  } else if (severityFilter === 'velocity') {
    rows = rows.filter(r => r.kadar_kes_per_hari >= 0.8);
  }

  if (query) {
    rows = rows.filter(r => r.lokali_wabak.includes(query) || r.negeri.includes(query));
  }

  rows.sort((a, b) => {
    const k = sortState.key;
    const va = a[k];
    const vb = b[k];
    if (typeof va === 'number' && typeof vb === 'number') {
      return sortState.asc ? va - vb : vb - va;
    }
    return sortState.asc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
  });

  document.getElementById('hotspot-count-summary').textContent =
    `${rows.length} ${currentLang === 'en' ? 'localities shown' : 'lokaliti dipaparkan'} (${selectedSnapshotDate})`;

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding: 32px; color: var(--text-muted);">${t.empty_msg}</td></tr>`;
    return;
  }

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  tbody.innerHTML = '';
  rows.forEach((r, idx) => {
    const tr = document.createElement('tr');
    const stColor = getStateColor(r.negeri, isDark);
    let sevHtml = `<span class="severity-badge severity-watch">${t.status_watch}</span>`;
    if (r.tempoh_wabak >= 60) {
      sevHtml = `<span class="severity-badge severity-critical">${t.status_critical}</span>`;
    } else if (r.tempoh_wabak >= 45) {
      sevHtml = `<span class="severity-badge severity-high">${t.status_high}</span>`;
    }

    tr.innerHTML = `
      <td class="col-rank">${idx + 1}</td>
      <td class="col-state">
        <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${stColor};margin-right:6px;"></span>
        ${r.negeri}
      </td>
      <td><strong>${r.lokali_wabak}</strong></td>
      <td class="col-num">${r.kumulatif_kes.toLocaleString()}</td>
      <td class="col-num">${r.tarikh_mula_wabak}</td>
      <td class="col-num"><strong>${r.tempoh_wabak}</strong></td>
      <td class="col-num">${r.kadar_kes_per_hari.toFixed(2)}</td>
      <td>${sevHtml}</td>
    `;
    tbody.appendChild(tr);
  });
}

function setSeverityFilter(mode) {
  severityFilter = mode;
  document.getElementById('sev-filter-all')?.classList.toggle('active', mode === 'all');
  document.getElementById('sev-filter-critical')?.classList.toggle('active', mode === 'critical');
  document.getElementById('sev-filter-velocity')?.classList.toggle('active', mode === 'velocity');
  renderTable();
}

function setSortColumn(key) {
  if (sortState.key === key) {
    sortState.asc = !sortState.asc;
  } else {
    sortState.key = key;
    sortState.asc = (key === 'negeri' || key === 'lokali_wabak');
  }
  renderTable();
}

function renderAll() {
  applyTranslations();
  populateSelectors();
  renderStateChips();
  renderStateSummaryCards();
  renderHeaderAndKPIs();
  renderCharts();
  renderTable();
}

function setupListeners() {
  document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
    setTheme(currentTheme === 'light' ? 'dark' : 'light');
  });

  document.getElementById('lang-toggle-btn')?.addEventListener('click', () => {
    setLanguage(currentLang === 'ms' ? 'en' : 'ms');
  });

  document.getElementById('snapshot-date-select')?.addEventListener('change', (e) => {
    selectedSnapshotDate = e.target.value;
    initComparisonSelection();
    renderAll();
  });

  document.getElementById('btn-snap-prev')?.addEventListener('click', () => {
    const dates = hotspotData?.dates || [];
    const idx = dates.indexOf(selectedSnapshotDate);
    if (idx > 0) {
      selectedSnapshotDate = dates[idx - 1];
      initComparisonSelection();
      renderAll();
    }
  });

  document.getElementById('btn-snap-next')?.addEventListener('click', () => {
    const dates = hotspotData?.dates || [];
    const idx = dates.indexOf(selectedSnapshotDate);
    if (idx !== -1 && idx < dates.length - 1) {
      selectedSnapshotDate = dates[idx + 1];
      initComparisonSelection();
      renderAll();
    }
  });

  document.getElementById('hotspot-state-filter')?.addEventListener('change', (e) => {
    selectedStateFilter = e.target.value;
    renderAll();
  });

  document.getElementById('hotspot-search')?.addEventListener('input', () => {
    renderTable();
  });

  document.getElementById('btn-dl-snapshot-csv')?.addEventListener('click', () => {
    window.location.href = `data/daily/hs_idengue_${selectedSnapshotDate}.csv`;
  });

  document.getElementById('btn-dl-master-csv')?.addEventListener('click', () => {
    window.location.href = 'data/hs_idengue_trend_master.csv';
  });

  document.getElementById('btn-dl-json')?.addEventListener('click', () => {
    window.location.href = 'data/latest.json';
  });
}
