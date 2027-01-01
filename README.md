# openG25

openG25 estimates 25 genetic coordinates from a raw autosomal DNA file. The coordinates approximate Global25, a coordinate system developed by Davidski. You can use them to compare samples, plot them together or measure distances to population averages.

openG25 is an independent open-source project. It is not affiliated with or endorsed by Davidski or Eurogenes. Global25 coordinates were used as training and evaluation targets. All openG25 coordinates are independently computed estimates.

[Try openG25 in your browser](https://fj-blanco.github.io/openG25/). Choose **Try an example** to explore the plots without a DNA file. For your own data, drop a text file, a gzip file or a ZIP containing one raw file. Select **Scaled** or **Unscaled** before you copy the row or save a CSV.

The browser downloads the same model for everyone, about 151 MiB on first use. Choose **Load model first** to prepare it before opening a file. The browser can save verified model blocks to resume an interrupted download. Your DNA file, its name and your coordinates stay on your device. Treat saved coordinates as private data too.

## Version 1.0.3

Projection version 1.0.0. If your 23MoFang export lacks a genome build, try opening it again. The browser can now recognize GRCh37 from marker positions and use more of your file. The projection model and reference tables are unchanged.

For reproducible comparisons, record the version, panel and scale. The middle number changes when the projection changes. The last number covers the site, catalog and documentation. Incompatible changes start a new major version.

### Benchmarks and chip files

[See the six figures and chip results](https://fj-blanco.github.io/openG25/#benchmarks). The figures retain the beta 8 labels. Version 1.0.0 uses the same projection. To compare a result with your own Global25 coordinates, open a raw file or paste an openG25 row. Choose **Compare with Global25…** and paste the other row in the correct scale. Both rows stay on your device.

The web app supports the four-column autosomal chip exports from **WeGene (微基因)** and **23MoFang (23魔方)**. Use the original text file. Leave **Chip source** on Auto detect if the company is in the header. You can also select it manually. This labels the file without changing the calculation.

The [WeGene simulation](METHOD.md#chinese-chip-exports) uses one list from March 2016. The 23MoFang simulation uses markers shared by 26 exports. Its median distance to dense openG25 was 0.00709 with GRCh37 and 0.00823 without build detection. Neither simulation measures accuracy on real customer files.

### Changes from beta 7 to beta 8

Beta 8 adjusts the dense result for differences in marker coverage. In nine development studies, 314 of 446 estimates moved closer to published Global25 coordinates than in beta 7. The median distance fell from 0.01033 to 0.01028. The change is small and varies by study. [Results and limitations](METHOD.md#beta-8).

The update also applies to 23andMe v3, AncestryDNA v1, FamilyTreeDNA v2 and MyHeritage v1 files that cover at least 90% of the core markers. Other chip profiles keep the beta 6 calculation.

We refreshed the reference averages, individual coordinates and plots, so a nearby population can change rank even if your own coordinates stay the same. Use the same version for both sides of a comparison. [Beta 7 files](https://github.com/fj-blanco/openG25/tree/327e861).

## Reading the plot

Click **Spanish** to see regions such as Galicia and the Valencian Community. Click the Valencian Community to see Alicante, Castellón and Valencia. You can also search by name. Zooming leaves the distance ranking unchanged.

## Population averages

The modern averages use 7,839 people. In **Modern**, choose the level of detail you want.

| View | Averages | Download |
| --- | ---: | --- |
| Regional (default) | 507 | [Scaled](assets/regional_scaled.csv) · [Unscaled](assets/regional_unscaled.csv) · [Counts and coordinates](assets/regional.csv) |
| Detailed | 536 | [Scaled](assets/modern_scaled.csv) · [Unscaled](assets/modern_unscaled.csv) · [Counts and coordinates](assets/populations.csv) |

For example, Regional gives Catalonia one entry. Detailed gives its ten sample groups ten chances to rank near the top. Both use the same 25 coordinates for your sample. For comparisons in another tool, use the same reference file and scale for both samples.

To compare against your own references, select **References…** and choose the scale of your file. Use one name and 25 comma-separated values per line, without a header. Your rows replace the built-in panel until you restore it, clear the sample or reload the page.

A small difference can change which group comes first. Check the distances to several neighbors, especially for small groups. See [methods and benchmarks](METHOD.md) for details.

## Coordinate downloads

| Reference set | Rows | CSV without headers |
|---|---:|---|
| Modern averages, detailed | 536 | [Scaled](assets/modern_scaled.csv) · [Unscaled](assets/modern_unscaled.csv) |
| Modern averages, regional | 507 | [Scaled](assets/regional_scaled.csv) · [Unscaled](assets/regional_unscaled.csv) |
| Ancient averages, curated | 52 | [Scaled](assets/ancient_scaled.csv) · [Unscaled](assets/ancient_unscaled.csv) |
| Ancient averages by AADR group | 185 | [Scaled](assets/aadr_groups_scaled.csv) · [Unscaled](assets/aadr_groups_unscaled.csv) |
| Modern individuals | 3,614 | [Scaled](assets/modern_individuals_scaled.csv) · [Unscaled](assets/modern_individuals_unscaled.csv) |
| Ancient individuals | 6,804 | [Scaled](assets/ancient_individuals_scaled.csv) · [Unscaled](assets/ancient_individuals_unscaled.csv) |
| Akbari et al. · subset | 5,105 | [Scaled](assets/akbari_scaled.csv) · [Unscaled](assets/akbari_unscaled.csv) |

Use **Ancient** to rank groups or individuals by Euclidean distance across the 25 scaled axes. The two sets of ancient averages overlap. Choose one at a time. [Curated groups](assets/ancient.csv) have period labels and dates. [AADR groups](assets/aadr_groups.csv) use the original group IDs. Their [membership file](assets/aadr_members.csv) lists every sample in each mean. See the [selection rules](METHOD.md#ancient-genomes).

## Individual samples

[samples.csv](assets/samples.csv) has coordinates for 10,418 people from the [Allen Ancient DNA Resource](https://doi.org/10.7910/DVN/FFIDCW) (AADR), 6,804 ancient and 3,614 present-day. Each row gives the AADR ID and group, country, date, source study and marker coverage. [samples_scaled.csv](assets/samples_scaled.csv) has the same people as `Group:ID` and 25 scaled values, ready to paste into Vahaduo. [Unscaled rows](assets/samples_unscaled.csv) use the same names and order.

The downloadable individuals and the larger modern panel have different sources and selection rules. Averaging the public individuals alone will not reproduce the modern panel.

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

For a four-column 23MoFang export with internal `mf` IDs, use `python -m openg25.detect sample.txt` to check for GRCh37 automatically. In Python, `from openg25.detect import project` gives you `result, inferred = project(path)`. The original API and command keep their previous behavior. Keep the header if present.

Python reports the internal marker profile used for the calculation. For example, a WeGene file can use the 23andMe v4 profile. The website checks the provider separately.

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
