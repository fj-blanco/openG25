"""Integrity checks for the public catalog. Run with Python 3.11 or newer."""

import csv
import hashlib
import json
import math
from collections import defaultdict
from pathlib import Path

assets = Path(__file__).resolve().parents[1] / "assets"


def rows(name):
    with (assets / (name + ".csv")).open(encoding="utf-8", newline="") as stream:
        yield from csv.reader(stream)


def test_tables():
    catalog = json.loads((assets / "catalog.json").read_text())
    counts = catalog["counts"]
    for file, h in catalog["tables"].items():
        assert hashlib.sha256((assets / file).read_bytes()).hexdigest() == h, file
    factors = json.loads((assets / "scale.json").read_text())
    assert len(factors) == 25 and min(factors) > 0
    ancient = {}
    for source, prefix, count in [
        ("populations", "modern", "detailed"),
        ("regional", "regional", "regional"),
        ("ancient", "ancient", "ancient_groups"),
        ("aadr_groups", "aadr_groups", "aadr_groups"),
        ("samples", "samples", "samples"),
    ]:
        table = rows(source)
        header = next(table)
        assert header[-25:] == ["PC" + str(i) for i in range(1, 26)]
        labels = set()
        total = 0
        for row, scaled, unscaled in zip(
            table, rows(prefix + "_scaled"), rows(prefix + "_unscaled"), strict=True
        ):
            if source == "samples":
                name = row[1] + ":" + row[0]
                if int(row[3]) > 0:
                    assert row[0] not in ancient
                    ancient[row[0]] = row
            else:
                name = "OpenG25_" + row[0].replace(" · ", " ").replace(" ", "_")
                assert int(row[1]) >= 3
                total += int(row[1])
            assert name == scaled[0] == unscaled[0] and name not in labels
            labels.add(name)
            assert len(scaled) == len(unscaled) == 26 and len(row) == len(header)
            for x, y, z, factor in zip(row[-25:], scaled[1:], unscaled[1:], factors, strict=True):
                assert math.isfinite(float(x)) and float(x) == float(y)
                assert abs(float(z) * factor - float(x)) <= 6e-8
        assert len(labels) == counts[count]
        if source in ("populations", "regional"):
            assert total == counts["panel"]
    assert len(ancient) == counts["ancient"]
    for scale in ("scaled", "unscaled"):
        separate = {k: rows(k + "_individuals_" + scale) for k in ("modern", "ancient")}
        for r in rows("samples_" + scale):
            key = "ancient" if r[0].rsplit(":", 1)[1] in ancient else "modern"
            assert r == next(separate[key])
        assert all(next(it, None) is None for it in separate.values())
    index = json.loads((assets / "ancient-index.json").read_text())
    assert set(index["study"]) <= ancient.keys() and set(index["ena"]) <= ancient.keys()
    assert len(set(index["study"])) == counts["ak"] and len(index["ena"]) == counts["ena"]
    shared = set(index["study"])
    for scale in ("scaled", "unscaled"):
        overlap = rows("akbari_" + scale)
        for row in rows("ancient_individuals_" + scale):
            if row[0].rsplit(":", 1)[1] in shared:
                assert row == next(overlap)
        assert next(overlap, None) is None
    links = defaultdict(list)
    data = rows("aadr_members")
    next(data)
    for group, key in data:
        assert ancient[key][1] == group and key not in links[group]
        links[group].append(key)
    data = rows("aadr_groups")
    next(data)
    for row in data:
        keys = links.pop(row[0])
        assert len(keys) == int(row[1]) >= 5
        for col in range(-25, 0):
            assert (
                abs(sum(float(ancient[k][col]) for k in keys) / len(keys) - float(row[col]))
                < 5.01e-8
            )
    assert not links


if __name__ == "__main__":
    test_tables()
    print("All coordinate tables agree.")
