"""Optional GRCh37 detection for four-column mf exports. Runs in memory."""
import argparse
import gzip
import io
import re
import struct
import sys
from contextlib import ExitStack
from functools import lru_cache

from ._io import _open
from .core import ASSETS, Projector, Result


@lru_cache(maxsize=1)
def _map():
    anchors, positions = {}, set()
    with gzip.open(ASSETS / "map.gz") as stream:
        header = stream.read(616)
        if struct.unpack_from("<II", header) != (0x3147504F, 678540):
            raise ValueError("Incompatible marker map")
        for rs, p, flags in struct.iter_unpack("<III8x", stream.read(678540 * 20)):
            position = ((flags >> 16) & 31) * 10**9 + p
            if rs and rs % 64 == 0:
                anchors[rs] = position
            positions.add(position)
    return anchors, positions


def _matches(stream):
    # The same gates as web/chips.js. Never infer over a build declaration.
    seen = set()
    counts, probes, hits = ([0] * 23 for _ in range(3))
    rows = previous = 0
    for line in stream:
        if len(line) > 65536:
            return False
        if line.startswith(b'#'):
            if re.search(rb'assembly|build|reference|grch|hg[ _-]?\d|ncbi|vcf|^#chrom\t|wegene', line, re.I) or '微基因'.encode() in line:
                return False
            continue
        fields = line.split()
        if len(fields) != 4:
            return False
        key, chrom, pos, _ = fields
        if not (chrom.isdigit() and pos.isdigit()) or len(chrom) > 2 or len(pos) > 9:
            continue
        c, p = int(chrom), int(pos)
        if not 1 <= c <= 22:
            continue
        mf = re.fullmatch(rb'mf\d+', key)
        if not rows:
            if not mf or c != 1 or p not in (11063, 564936):
                return False
            anchors, positions = _map()
        locus = c * 10**9 + p
        rows += 1
        if not p or locus < previous or rows > 800000:
            return False
        previous = locus
        if mf:
            probes[c] += 1
            hits[c] += locus in positions
        elif re.fullmatch(rb'rs\d{1,10}', key):
            rs = int(key[2:])
            if rs in anchors:
                if anchors[rs] != locus:
                    return False
                if rs not in seen:
                    counts[c] += 1
                    seen.add(rs)
    return (rows >= 700000 and 35000 <= sum(probes) <= 60000 and len(seen) >= 2500
            and all(counts[c] >= 20 and probes[c] >= 250 and hits[c] >= .30 * probes[c]
                    for c in range(1, 23)))


def _candidate(path):
    with ExitStack() as stack:
        f = _open(path, stack)
        start = f.read(8192)
        if not re.search(rb'(?m)^mf\d+\s+1\s+(11063|564936)\s', start):
            return None
        # These exports are about 20 MiB. Leave larger inputs to the regular reader.
        limit = 64 * 1024**2
        data = start + f.read(limit + 1 - len(start))
        if len(data) <= limit and _matches(io.BytesIO(data)):
            return data
    return None


def project(path, model=None):
    """Return (Result, inferred_grch37). Original input and cached files stay unchanged."""
    model = model or Projector()
    data = _candidate(path)
    if data is None:
        return model.project(path), False
    s, api = model._store, model._api
    api["clear"](s)
    try:
        ptr, size = api["address"](s, 3), api["length"](s, 3)
        def feed(part):
            api["memory"].write(s, part, ptr)
            api["feed"](s, len(part))
        feed(b"# GRCh37\n")
        for start in range(0, len(data), size):
            feed(data[start:start+size])
        code = api["finish"](s)
        def values(slot, n):
            addr = api["address"](s, slot)
            return struct.unpack(f"<{n}d", api["memory"].read(s, addr, addr+8*n))
        rows, matched, native, k, _, alt, *_ = map(int, values(5, 10))
        if code:
            raise ValueError(f"{model._data['errors'][code]} ({native:,} core SNPs)")
        profiles = model._data["profiles"]
        item = profiles[k]
        return Result(values(4, 25), item["name"], profiles[alt]["name"] if alt else None,
                      rows, matched, native, item.get("benchmark")), True
    finally:
        api["clear"](s)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file")
    parser.add_argument("--scale", choices=["scaled", "unscaled"], default="scaled")
    args = parser.parse_args()
    try:
        result, inferred = project(args.file)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    if inferred:
        print("GRCh37 inferred from marker positions on all 22 autosomes.", file=sys.stderr)
    print(result.csv(scale=args.scale))
