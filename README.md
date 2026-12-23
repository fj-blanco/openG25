# openG25

openG25 estimates 25 genetic coordinates from a raw autosomal DNA file. The coordinates approximate Global25, a coordinate system developed by Davidski. You can use them to compare samples, plot them together or measure distances to population averages.

[Try openG25 in your browser](https://fj-blanco.github.io/openG25/). Choose **Try an example** to explore the plots without a DNA file. For your own data, drop a text file, a gzip file or a ZIP containing one raw file. Select **Scaled** or **Unscaled** before you copy the row or save a CSV.

The browser downloads the same model for everyone, about 204 MiB on first use. Choose **Load model first** to prepare it before opening a file. The browser can save verified model blocks to resume an interrupted download. Your DNA file, its name and your coordinates stay on your device. Treat saved coordinates as private data too.

## What changed in beta 4

Beta 4 adds a second estimate to the projection, fitted on public samples from groups the first model covers poorly. On 47 people set aside before the final comparison, 36 moved closer to their published coordinates. Ten of the twelve Europeans did. Total squared error fell 7% overall and 10% in Europeans.

It gets worse for some groups. Squared error rose 32% in 18 Greenlanders and 40% in three Surui. In both cases the typical distance stays below 0.012. [Full figures and limits](METHOD.md#beta-4).

The population averages and plots also use beta 4, without 30 samples that sat far from their groups. [What we removed](METHOD.md#samples-we-removed). To go back to beta 3, use commit [9313aa3](https://github.com/fj-blanco/openG25/tree/9313aa35159024812484fbf513bd0320c7c53f51).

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

[samples.csv](assets/samples.csv) has beta 4 coordinates for 10,413 people from the [Allen Ancient DNA Resource](https://doi.org/10.7910/DVN/FFIDCW) (AADR), 6,799 ancient and 3,614 present-day. Each row gives the AADR ID and group, country, date, source study and marker coverage. [samples_scaled.csv](assets/samples_scaled.csv) has the same people as `Group:ID` and 25 scaled values, ready to paste into Vahaduo.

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

Python and the browser run the same WebAssembly binary. Run `python tests/smoke.py` to check the reader with artificial data. To rebuild the binary, run `./build.sh` with Zig 0.13.0.

## License

The [MIT license](LICENSE) covers the original code and documentation. The model weights, reference tables and other data in `assets/` are outside this grant.
