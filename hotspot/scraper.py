"""
iDengue Active Hotspot (Lokaliti Hotspot) Scraper & Dashboard Data Builder
Pure Python standard library implementation (zero external dependencies).

Sources:
  - Hotspots Table: https://idengue.mysa.gov.my/hotspotutama.php
  - Homepage Freshness Check: https://idengue.mysa.gov.my/index.php
"""

import csv
import json
import os
import re
import ssl
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser

MYT = timezone(timedelta(hours=8))
IDENGUE_HOTSPOT_URL = "https://idengue.mysa.gov.my/hotspotutama.php"
IDENGUE_HOME_URL = "https://idengue.mysa.gov.my/index.php"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
DAILY_DIR = os.path.join(DATA_DIR, "daily")
MASTER_CSV = os.path.join(DATA_DIR, "hs_idengue_trend_master.csv")
LATEST_CSV = os.path.join(DATA_DIR, "latest.csv")
LATEST_JSON = os.path.join(DATA_DIR, "latest.json")
DASHBOARD_DATA_JS = os.path.join(BASE_DIR, "data.js")

FIELDNAMES = [
    "tarikh_snapshot",
    "negeri",
    "lokali_wabak",
    "kumulatif_kes",
    "tarikh_mula_wabak",
    "tempoh_wabak",
    "kadar_kes_per_hari",
    "timestamp_snapshot",
]


class RobustTableParser(HTMLParser):
    """
    Robust HTML table parser handling malformed / unclosed <tr> and <td> tags
    commonly found in legacy PHP-rendered iDengue pages.
    """

    def __init__(self) -> None:
        super().__init__()
        self.rows: list[list[str]] = []
        self.current_row: list[str] = []
        self.current_cell: list[str] = []
        self.in_cell: bool = False

    def _flush_cell(self) -> None:
        if self.in_cell:
            cell_text = " ".join("".join(self.current_cell).split())
            self.current_row.append(cell_text)
            self.current_cell = []
            self.in_cell = False

    def _flush_row(self) -> None:
        self._flush_cell()
        if self.current_row:
            self.rows.append(self.current_row)
            self.current_row = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag_l = tag.lower()
        if tag_l == "tr":
            self._flush_row()
        elif tag_l in ("td", "th"):
            self._flush_cell()
            self.in_cell = True

    def handle_endtag(self, tag: str) -> None:
        tag_l = tag.lower()
        if tag_l in ("td", "th"):
            self._flush_cell()
        elif tag_l == "tr":
            self._flush_row()

    def handle_data(self, data: str) -> None:
        if self.in_cell:
            self.current_cell.append(data)

    def close(self) -> None:
        self._flush_row()
        super().close()


def fetch_html(url: str, timeout: int = 30) -> str:
    """Fetch raw HTML from MYSA iDengue with SSL fallback for gov certs."""
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/124.0.0.0 Safari/537.36"
        ),
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9,ms;q=0.8",
    }

    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, context=ctx, timeout=timeout) as response:
        return response.read().decode("utf-8", errors="ignore")


def parse_human_date_str(date_str: str) -> str:
    """Convert '05 Dec 2026' or '1 Dis 2026' into 'YYYY-MM-DD'."""
    if not date_str:
        return ""
    clean = " ".join(date_str.strip().split())
    month_map = {
        "jan": "Jan", "feb": "Feb", "mac": "Mar", "mar": "Mar", "apr": "Apr",
        "mei": "May", "may": "May", "jun": "Jun", "jul": "Jul", "ogo": "Aug",
        "ogos": "Aug", "aug": "Aug", "sep": "Sep", "sept": "Sep", "okt": "Oct",
        "oct": "Oct", "nov": "Nov", "dis": "Dec", "dec": "Dec",
    }
    parts = clean.split()
    if len(parts) == 3:
        day, month, year = parts
        month_norm = month_map.get(month.lower(), month)
        normalized = f"{day} {month_norm} {year}"
        for fmt in ("%d %b %Y", "%d %B %Y"):
            try:
                return datetime.strptime(normalized, fmt).strftime("%Y-%m-%d")
            except ValueError:
                continue
    return clean


def parse_start_date(raw_date: str) -> str:
    """Parse DD-MM-YYYY or DD/MM/YYYY to ISO YYYY-MM-DD."""
    cleaned = raw_date.strip()
    for fmt in ("%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(cleaned, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return cleaned


def fetch_portal_freshness() -> dict:
    """
    Check homepage TARIKH KEMASKINI / KES HARIAN PADA banner to detect
    whether the MYSA iDengue portal itself is lagging behind today's date.
    """
    try:
        html = fetch_html(IDENGUE_HOME_URL, timeout=20)
        # Try explicit TARIKH KEMASKINI or KES HARIAN PADA date
        for pattern in (
            r"TARIKH\s+KEMASKINI[^<]*<[^>]*>\s*([0-9]{1,2}\s+[A-Za-z]+\s+[0-9]{4})",
            r"KES\s+HARIAN.*?PADA.*?<span[^>]*>\s*([0-9]{1,2}\s+[A-Za-z]+\s+[0-9]{4})",
        ):
            m = re.search(pattern, html, re.IGNORECASE | re.DOTALL)
            if m:
                raw = " ".join(m.group(1).split())
                iso = parse_human_date_str(raw)
                return {"raw": raw, "iso": iso}
    except Exception as exc:
        print(f"[WARN] Could not verify homepage TARIKH KEMASKINI: {exc}")
    return {"raw": "", "iso": ""}


def scrape_hotspots(html: str, now_myt: datetime) -> list[dict]:
    """Parse active hotspot records from hotspotutama.php HTML."""
    parser = RobustTableParser()
    parser.feed(html)
    parser.close()

    if not parser.rows:
        raise ValueError("Unable to extract table rows from hotspotutama.php.")

    header_idx = None
    for idx, row in enumerate(parser.rows):
        joined = " ".join(row).upper()
        if "NEGERI" in joined and ("LOKALI" in joined or "WABAK" in joined):
            header_idx = idx
            break

    if header_idx is None:
        header_idx = 0

    headers_raw = [re.sub(r"\s+", "_", col.strip().lower()) for col in parser.rows[header_idx]]
    data_rows = parser.rows[header_idx + 1 :]

    def find_col(pred, fallback_idx: int) -> int:
        for i, c in enumerate(headers_raw):
            if pred(c):
                return i
        return fallback_idx

    negeri_idx = find_col(lambda c: "negeri" in c, 1)
    lokali_idx = find_col(lambda c: "lokali" in c, 2)
    kes_idx = find_col(lambda c: "kumulatif" in c or c.endswith("kes"), 3)
    tarikh_idx = find_col(lambda c: "tarikh" in c or "mula" in c, 4)
    tempoh_idx = find_col(lambda c: "tempoh" in c, 5)

    snapshot_date = now_myt.strftime("%Y-%m-%d")
    snapshot_time = now_myt.strftime("%Y-%m-%d %H:%M:%S")

    records: list[dict] = []
    seen_keys: set[tuple[str, str]] = set()

    for row in data_rows:
        if len(row) <= max(negeri_idx, lokali_idx, kes_idx, tarikh_idx, tempoh_idx):
            continue

        negeri = " ".join(row[negeri_idx].split()).upper()
        if not negeri or "TOTAL" in negeri or "JUMLAH" in negeri:
            continue

        lokali = " ".join(row[lokali_idx].split()).upper()
        if not lokali:
            continue

        kes_digits = re.sub(r"\D", "", row[kes_idx])
        kumulatif_kes = int(kes_digits) if kes_digits else 0

        tarikh_mula = parse_start_date(row[tarikh_idx])

        tempoh_digits = re.sub(r"\D", "", row[tempoh_idx])
        tempoh_wabak = int(tempoh_digits) if tempoh_digits else 0

        kadar = round(kumulatif_kes / max(tempoh_wabak, 1), 2)

        dedup_key = (negeri, lokali)
        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)

        records.append({
            "tarikh_snapshot": snapshot_date,
            "negeri": negeri,
            "lokali_wabak": lokali,
            "kumulatif_kes": kumulatif_kes,
            "tarikh_mula_wabak": tarikh_mula,
            "tempoh_wabak": tempoh_wabak,
            "kadar_kes_per_hari": kadar,
            "timestamp_snapshot": snapshot_time,
        })

    records.sort(key=lambda r: (r["negeri"], -r["tempoh_wabak"], r["lokali_wabak"]))
    return records


def save_csv(path: str, rows: list[dict]) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDNAMES)
        writer.writeheader()
        writer.writerows(rows)


def normalize_master_row(raw: dict) -> dict:
    """Normalize loaded CSV rows to clean typed dictionaries."""
    kes = int(float(raw.get("kumulatif_kes") or 0))
    tempoh = int(float(raw.get("tempoh_wabak") or 0))
    kadar_raw = raw.get("kadar_kes_per_hari")
    kadar = round(float(kadar_raw), 2) if kadar_raw not in (None, "") else round(kes / max(tempoh, 1), 2)
    return {
        "tarikh_snapshot": str(raw.get("tarikh_snapshot", "")).strip(),
        "negeri": str(raw.get("negeri", "")).strip().upper(),
        "lokali_wabak": str(raw.get("lokali_wabak", "")).strip().upper(),
        "kumulatif_kes": kes,
        "tarikh_mula_wabak": str(raw.get("tarikh_mula_wabak", "")).strip(),
        "tempoh_wabak": tempoh,
        "kadar_kes_per_hari": kadar,
        "timestamp_snapshot": str(raw.get("timestamp_snapshot", "")).strip(),
    }


def load_all_snapshots_from_disk() -> list[dict]:
    """Load existing master CSV and merge any unindexed daily files for completeness."""
    all_rows_by_key: dict[tuple[str, str, str], dict] = {}

    if os.path.exists(MASTER_CSV):
        with open(MASTER_CSV, "r", encoding="utf-8") as f:
            for raw in csv.DictReader(f):
                row = normalize_master_row(raw)
                if row["tarikh_snapshot"] and row["negeri"] and row["lokali_wabak"]:
                    all_rows_by_key[(row["tarikh_snapshot"], row["negeri"], row["lokali_wabak"])] = row

    if os.path.exists(DAILY_DIR):
        for fname in sorted(os.listdir(DAILY_DIR)):
            if fname.endswith(".csv"):
                fpath = os.path.join(DAILY_DIR, fname)
                with open(fpath, "r", encoding="utf-8") as f:
                    for raw in csv.DictReader(f):
                        row = normalize_master_row(raw)
                        if row["tarikh_snapshot"] and row["negeri"] and row["lokali_wabak"]:
                            key = (row["tarikh_snapshot"], row["negeri"], row["lokali_wabak"])
                            if key not in all_rows_by_key:
                                all_rows_by_key[key] = row

    rows = list(all_rows_by_key.values())
    rows.sort(key=lambda r: (r["tarikh_snapshot"], r["negeri"], -r["tempoh_wabak"], r["lokali_wabak"]))
    return rows


def build_state_summary(records: list[dict]) -> list[dict]:
    """Aggregate hotspot counts, cumulative cases, duration, and velocity per state."""
    by_state: dict[str, dict] = {}
    for r in records:
        st = r["negeri"]
        entry = by_state.setdefault(st, {
            "negeri": st,
            "hotspot_count": 0,
            "total_kes": 0,
            "sum_tempoh": 0,
            "max_tempoh": 0,
            "max_kadar": 0.0,
        })
        entry["hotspot_count"] += 1
        entry["total_kes"] += r["kumulatif_kes"]
        entry["sum_tempoh"] += r["tempoh_wabak"]
        if r["tempoh_wabak"] > entry["max_tempoh"]:
            entry["max_tempoh"] = r["tempoh_wabak"]
        if r["kadar_kes_per_hari"] > entry["max_kadar"]:
            entry["max_kadar"] = r["kadar_kes_per_hari"]

    summary = []
    for st, e in by_state.items():
        cnt = e["hotspot_count"]
        summary.append({
            "negeri": st,
            "hotspot_count": cnt,
            "total_kes": e["total_kes"],
            "avg_tempoh": round(e["sum_tempoh"] / cnt, 1) if cnt else 0.0,
            "max_tempoh": e["max_tempoh"],
            "max_kadar": round(e["max_kadar"], 2),
        })

    summary.sort(key=lambda x: (-x["hotspot_count"], -x["total_kes"], x["negeri"]))
    return summary


def build_dashboard_bundles(master_rows: list[dict], latest_records: list[dict], portal_info: dict, now_myt: datetime) -> None:
    """Build latest.json and hotspot/data.js for zero-CORS frontend loading."""
    snapshot_date = latest_records[0]["tarikh_snapshot"] if latest_records else now_myt.strftime("%Y-%m-%d")

    by_date: dict[str, list[dict]] = {}
    for row in master_rows:
        by_date.setdefault(row["tarikh_snapshot"], []).append(row)

    dates = sorted(by_date.keys())
    summary_series = []
    for dt in dates:
        recs = by_date[dt]
        cnt = len(recs)
        tot_kes = sum(r["kumulatif_kes"] for r in recs)
        avg_dur = round(sum(r["tempoh_wabak"] for r in recs) / cnt, 1) if cnt else 0.0
        max_dur = max((r["tempoh_wabak"] for r in recs), default=0)
        states_active = len(set(r["negeri"] for r in recs))
        summary_series.append({
            "date": dt,
            "hotspot_count": cnt,
            "total_kes": tot_kes,
            "avg_tempoh": avg_dur,
            "max_tempoh": max_dur,
            "states_active": states_active,
        })

    states_summary = build_state_summary(latest_records)
    latest_cnt = len(latest_records)
    latest_tot_kes = sum(r["kumulatif_kes"] for r in latest_records)
    latest_avg_dur = round(sum(r["tempoh_wabak"] for r in latest_records) / latest_cnt, 1) if latest_cnt else 0.0
    latest_max_dur = max((r["tempoh_wabak"] for r in latest_records), default=0)

    portal_iso = portal_info.get("iso") or ""
    portal_raw = portal_info.get("raw") or ""
    lag_days = None
    if portal_iso:
        try:
            d_snap = datetime.strptime(snapshot_date, "%Y-%m-%d").date()
            d_portal = datetime.strptime(portal_iso, "%Y-%m-%d").date()
            lag_days = (d_snap - d_portal).days
        except ValueError:
            lag_days = None

    latest_payload = {
        "snapshot_date": snapshot_date,
        "scraped_at": now_myt.isoformat(),
        "portal_updated_date": portal_iso,
        "portal_updated_raw": portal_raw,
        "portal_lag_days": lag_days,
        "total_hotspots": latest_cnt,
        "total_kes": latest_tot_kes,
        "avg_tempoh": latest_avg_dur,
        "max_tempoh": latest_max_dur,
        "states_summary": states_summary,
        "records": latest_records,
    }

    with open(LATEST_JSON, "w", encoding="utf-8") as f:
        json.dump(latest_payload, f, ensure_ascii=False, indent=2)

    bundle = {
        "latest": latest_payload,
        "dates": dates,
        "summary_series": summary_series,
        "snapshots": by_date,
    }

    with open(DASHBOARD_DATA_JS, "w", encoding="utf-8") as f:
        f.write("// Auto-generated by hotspot/scraper.py for zero-CORS client-side loading\n")
        f.write(f"window.IDENGUE_HOTSPOTS = {json.dumps(bundle, ensure_ascii=False, indent=2)};\n")


def main() -> None:
    print("=" * 65)
    print("iDengue Active Hotspot Surveillance & Trend Scraper")
    print(f"Target URL: {IDENGUE_HOTSPOT_URL}")
    print("=" * 65)

    now_myt = datetime.now(MYT)

    print("\n[1/4] Fetching active hotspot HTML & portal freshness date...")
    html = fetch_html(IDENGUE_HOTSPOT_URL)
    print(f"-> Retrieved {len(html)} bytes from hotspotutama.php.")
    portal_info = fetch_portal_freshness()
    if portal_info["raw"]:
        print(f"-> Portal TARIKH KEMASKINI: {portal_info['raw']} ({portal_info['iso']})")

    print("\n[2/4] Parsing active hotspot localities...")
    latest_records = scrape_hotspots(html, now_myt)
    if not latest_records:
        raise RuntimeError("Parsed 0 hotspot records; aborting overwrite.")

    snap_date = latest_records[0]["tarikh_snapshot"]
    print(f"-> Snapshot Date (MYT): {snap_date}")
    print(f"-> Active Hotspots    : {len(latest_records)} localities across {len(set(r['negeri'] for r in latest_records))} states")

    print("\n[3/4] Updating daily archive & longitudinal master CSV...")
    daily_csv_path = os.path.join(DAILY_DIR, f"hs_idengue_{snap_date}.csv")
    save_csv(daily_csv_path, latest_records)
    save_csv(LATEST_CSV, latest_records)

    existing_rows = load_all_snapshots_from_disk()
    filtered_rows = [r for r in existing_rows if r["tarikh_snapshot"] != snap_date]
    master_rows = filtered_rows + latest_records
    master_rows.sort(key=lambda r: (r["tarikh_snapshot"], r["negeri"], -r["tempoh_wabak"], r["lokali_wabak"]))
    save_csv(MASTER_CSV, master_rows)

    print(f"-> Daily Snapshot : {daily_csv_path}")
    print(f"-> Master CSV     : {MASTER_CSV} ({len(master_rows)} total rows across {len(set(r['tarikh_snapshot'] for r in master_rows))} dates)")

    print("\n[4/4] Building latest.json & hotspot/data.js...")
    build_dashboard_bundles(master_rows, latest_records, portal_info, now_myt)
    print(f"-> Latest JSON    : {LATEST_JSON}")
    print(f"-> Dashboard JS   : {DASHBOARD_DATA_JS}")

    print("\nSummary by State:")
    for s in build_state_summary(latest_records):
        print(f"  {s['negeri']:<22} | Hotspots: {s['hotspot_count']:>3} | Cases: {s['total_kes']:>4} | Avg Days: {s['avg_tempoh']:>5.1f} | Max: {s['max_tempoh']}d")


if __name__ == "__main__":
    main()
