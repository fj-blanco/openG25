import argparse
from . import project

parser = argparse.ArgumentParser(description="Print one row of OpenG25 coordinates")
parser.add_argument("file")
parser.add_argument("--scale", choices=["scaled", "unscaled"], default="scaled")
args = parser.parse_args()
try:
    print(project(args.file).csv(scale=args.scale))
except (ValueError, OSError) as exc:
    parser.error(str(exc))
