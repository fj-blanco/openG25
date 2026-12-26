"""Integrity checks on all downloadable tables. Only the standard library is needed."""
import csv
import json
import math
from pathlib import Path

assets = Path(__file__).resolve().parents[1] / "assets"


def rows(name):
    with (assets / (name + ".csv")).open(encoding="utf-8", newline="") as stream:
        yield from csv.reader(stream)


def test_tables():
    factors = json.loads((assets / "scale.json").read_text())
    assert len(factors) == 25
    for source, prefix, size in [
        ("populations", "modern", 536),
        ("regional", "regional", 507),
        ("samples", "samples", 10418),
    ]:
        table = rows(source)
        header = next(table)
        assert header[-25:] == ["PC" + str(i) for i in range(1, 26)]
        labels = set()
        total = 0
        for row, scaled, unscaled in zip(
            table, rows(prefix + "_scaled"), rows(prefix + "_unscaled"), strict=True
        ):
            name = row[1] + ":" + row[0] if source == "samples" else "OpenG25_" + row[0]
            assert name == scaled[0] == unscaled[0] and name not in labels
            labels.add(name)
            if source != "samples":
                total += int(row[1])
            assert len(scaled) == len(unscaled) == 26 and len(row) == len(header)
            for x, y, z, factor in zip(row[-25:], scaled[1:], unscaled[1:], factors):
                assert math.isfinite(float(x)) and float(x) == float(y)
                assert abs(float(z)*factor - float(x)) <= 6e-8
        assert len(labels) == size
        if source != "samples":
            assert total == 7839
    table = rows("ancient")
    header = next(table)
    groups = list(table)
    assert len(groups) == 50
    assert all(len(r) == len(header) and all(math.isfinite(float(x)) for x in r[-25:]) for r in groups)


if __name__ == "__main__":
    test_tables()
    print("All coordinate tables agree.")
