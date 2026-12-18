# Reading the results

The model estimates a point on 25 scaled axes. It matches autosomal markers by rsID, checks both strands and uses positions for some build 37 records. It solves a masked projection on 299,820 core markers. For selected arrays, the model uses nearby correlated variants to estimate part of the missing signal.

The reader accepts 23andMe, FamilyTreeDNA, MyHeritage and AncestryDNA layouts. It suggests a chip version from the marker list. Several companies use closely related arrays, so the version can be ambiguous.

The reader needs at least 50,000 matching core markers. Use a single diploid sample with explicit calls. Four-column files give the rsID, chromosome, position and allele pair. Five-column files give each allele in a separate field. Single-sample VCF files need GT calls at reference and variant sites. A variants-only export can bias the result. The uncompressed file limit is 512 MiB.

## Benchmarks

We measured Euclidean distance to published scaled Global25 coordinates across all 25 axes. A smaller value means closer agreement. P95 gives the distance at the 95th percentile.

| Input | People | Median | P95 |
| --- | ---: | ---: | ---: |
| Dense, available markers | 446 | 0.01047 | 0.01343 |
| 23andMe v5, simulated | 446 | 0.01552 | 0.02163 |
| GSA, measured against genome targets | 66 | 0.01340 | 0.01877 |

The nine studies include 219 people from northern Lebanon. The 66 Ukrainian arrays repeat people from the larger comparison. Chip simulations remove markers from existing files. Each study stays outside the fit of its kit correction factors. These development results describe groups. They cannot give an error bar for your file.

The kit estimate targets a dense genome. Against published chip coordinates for a separate 89 Manchu samples, the median was 0.01120 and P95 was 0.01335. On that comparison the correction raised median error from 0.00990.

## Population averages

We used openG25 to project modern genotypes, then averaged the estimates within each named group. The panel covers 459 groups, including 120 in the Europe views. The CSV files contain these estimates. Some samples also contributed to model development.

We include groups with at least three samples. Galicia, Cantabria and Castilla y León each have three. A single additional sample could move any of these averages appreciably. German Tartu refers to the German samples in one collection. The panel lacks an Irish group.

An individual who helped define an axis can project too far along it. For historical samples used in model development and matching donor records, we estimate a correction from marker coverage and genetic similarity. We fit the correction on other population groups. It applies only when we build the reference panel. It leaves the coordinates of new users unchanged.

The scaled and unscaled files use the same labels in the same order. To convert a scaled row to unscaled values, divide each coordinate by its corresponding factor in [scale.json](assets/scale.json). The choice of export format leaves the plots and distances unchanged.

## Plots and neighbors

Europe · Classic projects the estimates onto two fixed axes fitted to a published European panel of 994 rows. The site stores the center and directions for this projection. The original rows stay out of the distribution.

The other views use principal components of the scaled openG25 averages in each view. Groups have equal weight when fitting the axes. We orient the European views consistently across panel updates. Your sample projects onto fixed axes.

The overview weights each regional point by its sample count. Basque references have a separate point at every scale. Zoom in to see the individual groups that appear in the distance table.

Ellipses show the spread of projected individuals in groups of five or more. Each radius measures one standard deviation along a principal direction within the group. The ellipses can overlap. They have no geographic boundaries or membership cutoffs.

You can replace the built-in panel with a local CSV. All rows appear on the existing axes of the selected view. The app has no group sizes or within-group observations for these rows, so it leaves out the ellipses. It converts unscaled inputs before computing distances.

The plot shows two dimensions. Distances use all 25 scaled dimensions. Two groups that look close on screen can rank far apart. Neither a rank nor a distance establishes ancestry percentages.

## Credits

The projection draws on public population genetics data, including the 1000 Genomes Project, the Human Genome Diversity Project and the Allen Ancient DNA Resource. Other panel sources include the Estonian Biocentre collections and the Dutch controls from [GSE22965](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE22965). Davidski created Global25. This repository contains the inference code, fitted model and aggregate comparison panel.

The [1000 Genomes population codes](https://www.internationalgenome.org/cell-lines-and-dna-coriell/) identify particular sampling panels. GBR covers England and Scotland, IBS covers populations in Spain, FIN refers to samples from Finland and TSI refers to Tuscany. The corresponding averages here use screened subsets. A sample collected in one city may represent only part of a larger population.
