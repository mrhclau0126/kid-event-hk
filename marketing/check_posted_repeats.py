"""List events that a post list repeats from earlier post lists.

Rule (Gilbert, 2026-12-22): an event that has been featured once is not
featured again. Run before every new post list:

    python marketing/check_posted_repeats.py <new-key>     # e.g. 1223eve
    python marketing/check_posted_repeats.py               # all repeats so far

Exit code 1 when the given key repeats anything, so a round can stop on it.
"""
import json, sys, pathlib

sys.stdout.reconfigure(encoding="utf-8")
root = pathlib.Path(__file__).resolve().parent.parent
lists = json.loads((root / "lists.json").read_text(encoding="utf-8"))
events = json.loads((root / "events-data.json").read_text(encoding="utf-8"))
events = events if isinstance(events, list) else events.get("events", [])
title = {str(e["id"]): e.get("title", "") for e in events}

keys = [k for k, v in lists.items() if isinstance(v, dict) and v.get("ids")]
target = sys.argv[1] if len(sys.argv) > 1 else None
if target and target not in lists:
    sys.exit(f"no such list key: {target}")

bad = 0
for k in ([target] if target else keys):
    for i in lists[k]["ids"]:
        earlier = [o for o in keys if o != k and i in lists[o]["ids"]
                   and (target or keys.index(o) < keys.index(k))]
        if earlier:
            bad += 1
            print(f"REPEAT  {k}: {title.get(str(i), i)}  <- {', '.join(earlier)}")
print("OK, no repeats" if not bad else f"{bad} repeat(s)")
sys.exit(1 if (bad and target) else 0)
