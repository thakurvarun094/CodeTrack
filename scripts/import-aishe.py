"""Build the public search snapshot and the College Hub database migration."""
import argparse
import csv
import gzip
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read_file(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        if path.suffix == ".csv":
            yield from csv.DictReader(stream)
        else:
            yield from json.load(stream)["institutionDirectoryDto"]


def clean(value):
    return " ".join(str(value or "").replace("\x00", "").split())


def quote(value):
    return "'" + value.replace("'", "''") + "'"


def build(files):
    rows = {}
    for file in files:
        for row in read_file(file):
            code = clean(row.get("aisheCode")).upper()
            name = clean(row.get("name"))
            if re.fullmatch(r"[CUS]-\d+", code) and len(name) >= 2:
                rows[code] = (code, name, clean(row.get("districtName")), clean(row.get("stateName")))
    if len(rows) < 50000:
        raise ValueError("The full AISHE campus export is required.")
    return sorted(rows.values())


def migration(rows):
    yield """alter table public.ct_colleges add column aishe_code text;
alter table public.ct_colleges add column state text not null default '';
alter table public.ct_colleges drop constraint ct_colleges_name_check;
alter table public.ct_colleges add constraint ct_colleges_name_check check (length(trim(name)) between 2 and 500);
drop index public.ct_college_name;
create unique index ct_college_manual_name on public.ct_colleges (lower(trim(name)), lower(trim(campus))) where aishe_code is null;
create unique index ct_college_aishe_code on public.ct_colleges (aishe_code);
"""
    aliases = [
        ("Indian Institute of Technology Bombay", "Mumbai", "U-0306"),
        ("Indian Institute of Technology Delhi", "New Delhi", "U-0100"),
        ("National Institute of Technology Tiruchirappalli", "Tiruchirappalli", "U-0467"),
        ("Birla Institute of Technology and Science", "Pilani", "U-0391"),
        ("Birla Institute of Technology and Science", "Goa", "C-61982"),
        ("Birla Institute of Technology and Science", "Hyderabad", "C-55231"),
        ("Vellore Institute of Technology", "Vellore", "U-0490"),
        ("Manipal Institute of Technology", "Manipal", "C-7252"),
        ("SRM Institute of Science and Technology", "Kattankulathur", "U-0473"),
        ("Delhi Technological University", "New Delhi", "U-0098"),
    ]
    by_code = {row[0]:row for row in rows}
    for name, campus, code in aliases:
        if code not in by_code:
            continue
        state = by_code[code][3]
        yield f"update public.ct_colleges set aishe_code = {quote(code)}, state = {quote(state)} where lower(name) = lower({quote(name)}) and lower(campus) = lower({quote(campus)});\n"
    for start in range(0, len(rows), 500):
        batch = rows[start:start + 500]
        yield "insert into public.ct_colleges (aishe_code,name,campus,state) values\n"
        yield ",\n".join("(" + ",".join(quote(field) for field in row) + ")" for row in batch)
        yield "\non conflict (aishe_code) do nothing;\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("files", type=Path, nargs="+", help="AISHE CSV mirror and public JSON extracts. Later files take precedence.")
    args = parser.parse_args()
    institutions = build(args.files)
    snapshot = ROOT / "backend/data/aishe-directory.json.gz"
    snapshot.parent.mkdir(exist_ok=True)
    payload = json.dumps({"institutions": institutions}, ensure_ascii=False, separators=(",", ":")).encode()
    snapshot.write_bytes(gzip.compress(payload, mtime=0))
    target = ROOT / "supabase/migrations/202611280001_aishe_directory.sql"
    target.write_text("".join(migration(institutions)), encoding="utf-8")
    print(f"Search snapshot and migration contain {len(institutions):,} records.")
