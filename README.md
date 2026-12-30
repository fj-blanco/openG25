# openG25

openG25 estimates 25 genetic coordinates from a raw autosomal DNA file. The coordinates approximate Global25, a coordinate system developed by Davidski. You can use them to compare samples, plot them together or measure distances to population averages.

openG25 is an independent open-source project. It is not affiliated with or endorsed by Davidski or Eurogenes. Global25 coordinates were used as training and evaluation targets. All openG25 coordinates are independently computed estimates.

[Try openG25 in your browser](https://fj-blanco.github.io/openG25/). Choose **Try an example** to explore the plots without a DNA file. For your own data, drop a text file, a gzip file or a ZIP containing one raw file. Select **Scaled** or **Unscaled** before you copy the row or save a CSV.

The browser downloads the same model for everyone, about 151 MiB on first use. Choose **Load model first** to prepare it before opening a file. The browser can save verified model blocks to resume an interrupted download. Your DNA file, its name and your coordinates stay on your device. Treat saved coordinates as private data too.

## Version 1.0.0

This first stable release uses the same model, reader and reference tables as [beta 8](https://github.com/fj-blanco/openG25/tree/4f401690aacd45e5096adbf4be235709517825ab). You can keep your beta 8 coordinates. For reproducible comparisons, record the version, reference panel and scale.

### Changes from beta 7 to beta 8

Beta 8 adjusts the dense result for differences in marker coverage. In nine development studies, 314 of 446 estimates moved closer to published Global25 coordinates than in beta 7. The median distance fell from 0.01033 to 0.01028. The change is small and varies by study. [Results and limitations](METHOD.md#beta-8).

The update also applies to 23andMe v3, AncestryDNA v1, FamilyTreeDNA v2 and MyHeritage v1 files that cover at least 90% of the core markers. Other chip profiles keep the beta 6 calculation.

We refreshed the reference averages, individual coordinates and plots, so a nearby population can change rank even if your own coordinates stay the same. Use the same version for both sides of a comparison. [Beta 7 files](https://github.com/fj-blanco/openG25/tree/327e861).

## Reading the plot

Click **Spanish** to see regions such as Galicia and the Valencian Community. Click the Valencian Community to see Alicante, Castellón and Valencia. You can also search by name. Zooming leaves the distance ranking unchanged.

## Population averages

The panel includes 7,839 samples. In **Population distances**, choose the level of detail you want.

| View | Averages | Download |
| --- | ---: | --- |
| Regional (default) | 507 | [Scaled](assets/regional_scaled.csv) · [Unscaled](assets/regional_unscaled.csv) · [Counts and coordinates](assets/regional.csv) |
| Detailed | 536 | [Scaled](assets/modern_scaled.csv) · [Unscaled](assets/modern_unscaled.csv) · [Counts and coordinates](assets/populations.csv) |

For example, Regional gives Catalonia one entry. Detailed gives its ten sample groups ten chances to rank near the top. Both use the same 25 coordinates for your sample. For comparisons in another tool, use the same reference file and scale for both samples.

To compare against your own references, select **References…** and choose the scale of your file. Use one name and 25 comma-separated values per line, without a header. Your rows replace the built-in panel until you restore it, clear the sample or reload the page.

A small difference can change which group comes first. Check the distances to several neighbors, especially for small groups. See [methods and benchmarks](METHOD.md) for details.

## Individual samples

[samples.csv](assets/samples.csv) has coordinates for 10,418 people from the [Allen Ancient DNA Resource](https://doi.org/10.7910/DVN/FFIDCW) (AADR), 6,804 ancient and 3,614 present-day. Each row gives the AADR ID and group, country, date, source study and marker coverage. [samples_scaled.csv](assets/samples_scaled.csv) has the same people as `Group:ID` and 25 scaled values, ready to paste into Vahaduo. [Unscaled rows](assets/samples_unscaled.csv) use the same names and order.

We left out records with low coverage, AADR quality warnings, repeated people and results that contradict published coordinates. See [filters and counts](METHOD.md#individual-samples).

## Python

From a local copy of this repository, use Python 3.10 or later.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m openg25 /path/to/raw.zip
python -m openg25 --scale unscaled /path/to/raw.zip
```

```python
from openg25 import project

result = project("/path/to/raw.zip")
print(result.profile, result.native)
print(result.csv())
print(result.csv(scale="unscaled"))
```

Use `result.coordinates` and `result.unscaled` for the two numeric tuples. For a batch, create one `openg25.Projector()` and call its `project(path)` method for each file.

## Run the site offline

From the repository root, run

```sh
python3 -m http.server 8625 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8625/). Keep DNA files outside the directory you serve.

Python and the browser run the same WebAssembly binary. Run `python tests/smoke.py` to check the reader with artificial data and `python tests/references.py` to check the reference tables. To rebuild the binary, run `./build.sh` with Zig 0.13.0.

## License

The [MIT license](LICENSE) covers openG25’s original code, documentation and model weights. You may use these in commercial products and websites. Include the copyright and permission notices in copies or substantial portions. A link to [openG25](https://github.com/fj-blanco/openG25) is appreciated.

The inference files in `assets/` are `map.gz`, `kits.gz`, `gaps.gz`, `dense.gz`, `refine.gz`, `blocks.json`, `benchmarks.json` and `scale.json`. The grant covers the project’s own contributions to those files.

Reference tables, individual sample coordinates and plot data are outside this grant. Third-party material retains its own terms. See [sources and credits](METHOD.md#credits).
