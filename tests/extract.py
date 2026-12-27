"""Optional byte-pinned AirData source check. Standard library only."""
import csv
import hashlib
import io
import json
import sys
import zipfile
from decimal import Decimal

expected = "32ec38a1dce00d2ea055d43f84b9abf5e09c5a11738c844d2afd294fe896b99f"
with open(sys.argv[1], "rb") as stream:
    if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
        raise ValueError("Archive changed. Check the EPA revision before comparing.")
blocks = {}
with zipfile.ZipFile(sys.argv[1]) as z, z.open("hourly_88101_2023.csv") as stream:
    reader = csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8"))
    for row in reader:
        key = tuple(row[f] for f in ("State Code", "County Code", "Site Num", "Parameter Code", "POC"))
        if key != ("01", "003", "0010", "88101", "3"):
            break  # Only the first contiguous monitor block of this archive.
        day, hour = row["Date GMT"], int(row["Time GMT"][:2])
        if not day.startswith("2023-"):
            continue
        stamp = f"{day}T{11 + 12*(hour//12):02d}:00Z"
        block = blocks.setdefault(stamp, [None]*12)
        j = 11 - hour % 12
        if block[j] is not None:
            raise ValueError("Duplicate hour")
        block[j] = -1
        if (row["Method Code"] != "209" or row["Qualifier"] or
                row["Units of Measure"] != "Micrograms/cubic meter (LC)" or
                not row["Time GMT"].endswith(":00") or not row["Sample Measurement"]):
            continue
        tick = Decimal(row["Sample Measurement"]) * 10
        if tick == int(tick) and 0 <= tick <= 9990:
            block[j] = int(tick)
good = {k:v for k,v in sorted(blocks.items()) if all(x is not None and x >= 0 for x in v)}
print(len(good), "complete windows out of", len(blocks), "observed blocks", file=sys.stderr)
if len(good)<100:
    raise ValueError("Insufficient complete records")
print(json.dumps(good, separators=(',', ':')))
