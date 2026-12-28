"""Generate artificial marker calls. No individual genotypes are distributed."""
from pathlib import Path
import gzip
import random
import struct
import sys
import tempfile
import zipfile

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from openg25 import Projector
from openg25.core import ASSETS

def write(path, kit=10, style="four", core_only=False):
    rng = random.Random(186)
    with gzip.open(ASSETS / "map.gz") as data, open(path, "w") as f:
        _, length, _, _ = struct.unpack("<4I", data.read(16))
        data.read(600)
        if style == "vcf":
            f.write("##fileformat=VCFv4.2\n##reference=GRCh37\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tSample\n")
        else:
            f.write("# build 37\n")
        for _ in range(length):
            rs,pos,flags,mean,_ = struct.unpack("<IIIff",data.read(20))
            if not flags & (1<<kit):
                continue
            c = flags >> 16 & 31
            a,b = ("ACGT"[flags >> i & 3] for i in [21,23])
            x,y = int(rng.random() < mean/2),int(rng.random() < mean/2)
            if core_only and not flags & (1<<15):
                continue
            r = f"rs{rs}" if rs else "."
            if style == "vcf":
                f.write(f"{c}\t{pos}\t{r}\t{a}\t{b}\t.\tPASS\t.\tGT\t{x}/{y}\n")
            elif style == "five":
                f.write(f"{r}\t{c}\t{pos}\t{(a,b)[x]}\t{(a,b)[y]}\n")
            else:
                f.write(f'"{r}","{c}","{pos}","{(a,b)[x]}{(a,b)[y]}"\n')

def test():
    model=Projector()
    with tempfile.TemporaryDirectory() as td:
        raw = Path(td)/"test.txt"
        write(raw)
        first = model.project(raw)
        assert first.profile == "23andMe v5" and first.native == 80455
        assert len(first.coordinates)==25
        assert first.csv().startswith("OpenG25_scaled,")
        assert first.csv("unscaled").startswith("OpenG25_unscaled,")
        import json
        factors = json.loads((ASSETS/"scale.json").read_text())
        assert len(first.unscaled)==len(factors)==25
        for num, factor, answer in zip(first.unscaled, factors, first.coordinates):
            assert abs(num*factor-answer)<1e-14
        for scaled, unscaled in zip(*[(ASSETS/("modern_"+s+".csv")).read_text().splitlines()
                                       for s in ["scaled","unscaled"]],strict=True):
            tag,*a=scaled.split(",")
            label,*b=unscaled.split(",")
            assert tag==label and len(a)==len(b)==25
            assert all(abs(float(x)-float(y)*f)<6e-8 for x,y,f in zip(a,b,factors))
        with zipfile.ZipFile(raw.with_suffix(".zip"),"w",zipfile.ZIP_DEFLATED) as z:
            z.write(raw,raw.name)
        assert first == model.project(raw.with_suffix(".zip"))
        write(raw,style="five")
        with gzip.open(raw.with_suffix(".gz"),"wb") as stream:
            stream.write(raw.read_bytes())
        assert first == model.project(raw.with_suffix(".gz"))
        write(raw,style="vcf")
        assert first == model.project(raw)
        # Flag 15 is the dense core in the marker map. Exercise both paths
        # on one engine and check that the earlier sample leaves no state.
        write(raw, kit=15)
        dense = model.project(raw)
        assert dense.profile == "Dense" and dense.native == 299820
        assert dense != first
        assert dense.csv().startswith("OpenG25_scaled,-0.0654377,-0.0802066,-0.0016123")
        assert dense.csv().endswith("0.0029291,-0.0030443,-0.0018867")
        write(raw, kit=15, style="vcf")
        assert dense == model.project(raw)
        # Omitting sites outside the core changes the detected profile but
        # must leave all 25 coordinates alone for a chip without imputation.
        write(raw, kit=8)
        direct = model.project(raw)
        write(raw, kit=8, core_only=True)
        same = model.project(raw)
        assert direct.profile == "23andMe v3" and same.profile == "Dense"
        assert same.native == direct.native and same.native >= 269838
        assert same.coordinates == direct.coordinates
        write(raw)
        assert first == model.project(raw)
        raw.write_text("rs1 1 101 AA\n")
        try:
            model.project(raw)
        except ValueError as exc:
            assert "Too few" in str(exc)
        else:
            raise AssertionError("Insufficient data accepted")
        print("Raw, ZIP, GZIP, VCF and short-file checks passed.")

if __name__=="__main__":
    test()
