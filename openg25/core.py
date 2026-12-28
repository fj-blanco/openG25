"""Local OpenG25 projection. Requires the assets directory next to this package."""
import gzip
import json
import struct
from contextlib import ExitStack
from dataclasses import dataclass
from pathlib import Path

from ._io import LIMIT, _open

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT.parent / "assets"


@dataclass(frozen=True)
class Result:
    coordinates: tuple[float, ...]
    profile: str
    other_match: str | None
    autosomal_rows: int
    matched: int
    native: int
    benchmark: dict | None

    @property
    def unscaled(self):
        """Unscaled PC values. The stored coordinates remain scaled."""
        factors = json.loads((ASSETS / "scale.json").read_text())
        return tuple(x / f for x, f in zip(self.coordinates, factors, strict=True))

    def csv(self, scale="scaled"):
        if scale == "scaled":
            return "OpenG25_scaled," + ",".join(f"{x:.7f}" for x in self.coordinates)
        if scale == "unscaled":
            return "OpenG25_unscaled," + ",".join(f"{x:.8f}" for x in self.unscaled)
        raise ValueError("Choose scaled or unscaled")


class Projector:
    """Load once for a batch. Use one instance per thread."""

    def __init__(self):
        import wasmtime as wasm

        self._data = json.loads((ASSETS / "benchmarks.json").read_text())
        self._store = s = wasm.Store()
        module = wasm.Module.from_file(s.engine, str(ROOT / "project.wasm"))
        self._api = api = wasm.Instance(s, module, []).exports(s)
        # Indices 3, 4 and 5 hold the input, coordinates and file statistics.
        for index, name in zip((0, 1, 2, 6, 7), self._data["files"], strict=True):
            address = api["address"](s, index)
            length = api["length"](s, index)
            opener = gzip.open if name.endswith(".gz") else open
            n = 0
            with opener(ASSETS / name, "rb") as f:
                while data := f.read(1024**2):
                    n += len(data)
                    if n > length:
                        raise ValueError("Unexpected model length")
                    api["memory"].write(s, data, address)
                    address += len(data)
            if n != length:
                raise ValueError("Incomplete model")
        if not api["start"](s):
            raise ValueError("Incompatible model")

    def project(self, path):
        s, api = self._store, self._api

        def values(i, n):
            start = api["address"](s, i)
            return struct.unpack(f"<{n}d", api["memory"].read(s, start, start + 8*n))

        api["clear"](s)
        try:
            total = 0
            ptr = api["address"](s, 3)
            with ExitStack() as stack:
                f = _open(path, stack)
                while chunk := f.read(api["length"](s, 3)):
                    total += len(chunk)
                    if total > LIMIT:
                        raise ValueError("The uncompressed file exceeds 512 MiB.")
                    api["memory"].write(s, chunk, ptr)
                    api["feed"](s, len(chunk))
            error = api["finish"](s)
            rows, matched, native, k, _, alt, *_ = map(int, values(5, 10))
            if error:
                raise ValueError(f"{self._data['errors'][error]} ({native:,} core SNPs)")
            profiles = self._data["profiles"]
            item = profiles[k]
            return Result(values(4, 25), item["name"], profiles[alt]["name"] if alt else None,
                          rows, matched, native, item.get("benchmark"))
        finally:
            api["clear"](s)


def project(path):
    """Read one raw genotype file and return its scaled estimate."""
    return Projector().project(path)
