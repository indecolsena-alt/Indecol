"""Build the downloadable CSV files: one per year and a complete one, all zipped.

Every file keeps EVERY record of DataBase/Hecho_Final.csv with all its columns
(4.4 million rows), so what the page lets people download adds up to the same
cases the page shows. Nothing is summed or dropped.

Run from the project root:
    python scripts/generar_descargas.py

Writes:
    assets/descargas/indecol-datos-<año>.zip    every record of that year
    assets/descargas/indecol-datos-completo.zip every record of every year
    assets/data/descargas.js                    rows and sizes shown by the page
"""

from __future__ import annotations

import csv
import io
import json
import zipfile

from generar_catalogo import ROOT, SOURCE

OUTPUT = ROOT / "assets" / "descargas"
INDEX = ROOT / "assets" / "data" / "descargas.js"
EXCEL_ROWS = 1_048_576
CRLF = chr(13) + chr(10)
LF = chr(10)


def amount(value: float) -> int | float:
    value = round(value, 2)
    return int(value) if value == int(value) else value


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for old in OUTPUT.glob("indecol-datos-*.zip"):
        old.unlink()
    complete_path = OUTPUT / "indecol-datos-completo.zip"
    stats: dict[str, dict] = {}
    with SOURCE.open("r", encoding="utf-8-sig", newline="") as source,             zipfile.ZipFile(complete_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as complete:
        reader = csv.reader(source)
        header = next(reader)
        year_col, cases_col = header.index("año"), header.index("casos")
        # the source is ordered by year; keep one open writer per year anyway
        buffers: dict[str, io.StringIO] = {}
        writers: dict[str, csv._writer] = {}
        counts: dict[str, int] = {}
        cases: dict[str, float] = {}
        for row in reader:
            year = row[year_col].strip()
            if year not in writers:
                buffers[year] = io.StringIO(newline="")
                writers[year] = csv.writer(buffers[year], lineterminator=CRLF)
                writers[year].writerow(header)
                counts[year] = 0
                cases[year] = 0.0
            writers[year].writerow(row)
            counts[year] += 1
            try:
                cases[year] += float(row[cases_col] or 0)
            except ValueError:
                pass
        for year in sorted(buffers):
            data = buffers[year].getvalue().encode("utf-8-sig")
            buffers[year].close()
            name = f"indecol-datos-{year}"
            info = zipfile.ZipInfo(f"{name}.csv", date_time=(2020, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            path = OUTPUT / f"{name}.zip"
            with zipfile.ZipFile(path, "w") as archive:
                archive.writestr(info, data, compresslevel=9)
            complete.writestr(info, data, compresslevel=9)
            stats[year] = {
                "file": f"assets/descargas/{path.name}",
                "rows": counts[year],
                "cases": amount(cases[year]),
                "bytes": len(data),
                "zipBytes": path.stat().st_size,
                "excel": counts[year] + 1 <= EXCEL_ROWS,
            }
            print(f"{path.name}: {counts[year]:,} filas, {len(data) / 1e6:.0f} MB, zip {path.stat().st_size / 1e6:.1f} MB")
    stats["completo"] = {
        "file": "assets/descargas/indecol-datos-completo.zip",
        "rows": sum(item["rows"] for item in stats.values()),
        "cases": amount(sum(item["cases"] for item in stats.values())),
        "bytes": sum(item["bytes"] for item in stats.values()),
        "zipBytes": complete_path.stat().st_size,
        "files": len(stats),
        "excel": False,
    }
    print(f"completo: {stats['completo']['rows']:,} filas, zip {complete_path.stat().st_size / 1e6:.1f} MB")
    INDEX.write_text(
        "window.INDECOL_DESCARGAS="
        + json.dumps(stats, ensure_ascii=False, separators=(",", ":")) + ";" + LF,
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
