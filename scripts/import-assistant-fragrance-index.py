"""Generate a compact recognition index from a local Scento CC BY 4.0 export."""
import hashlib
import json
import pathlib
import sys

source = pathlib.Path(sys.argv[1])
target = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "src/shared/server-lib/data/assistant-scento-index.json")
data = [json.loads(line) for line in source.read_text(encoding="utf-8").splitlines() if line.strip()]
data.sort(key=lambda row: (row.get("popularity_rank") or 10**9, row["id"]))
houses = sorted({row["house"] for row in data}, key=str.casefold)
rows = [[hashlib.sha256(row["id"].encode()).hexdigest()[:12], houses.index(row["house"]), row["name"], row.get("concentration", "")] for row in data]
assert len({r[0] for r in rows}) == len(rows)
target.write_text(json.dumps({"houses": houses, "fragrances": rows}, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf-8")
