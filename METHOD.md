# Reading the results

The model estimates a point on 25 scaled axes. It matches autosomal markers by rsID, checks both strands and uses positions for some build 37 records. It solves a masked projection on 299,820 core markers, then adds a correction from the calls that projection fails to explain. For chips that lack many core markers, it also uses the other markers of the chip to estimate the missing signal.

The reader accepts 23andMe, FamilyTreeDNA, MyHeritage, AncestryDNA, WeGene and 23MoFang layouts. It suggests a chip version from the marker list. Several companies use closely related arrays, so the version can be ambiguous.

The reader needs at least 50,000 matching core markers. Use a single diploid sample with explicit calls. Four-column files give the rsID, chromosome, position and allele pair. Five-column files give each allele in a separate field. Single-sample VCF files need GT calls at reference and variant sites. A variants-only export can bias the result. The uncompressed file limit is 512 MiB.

## Benchmarks

Version 1.1.0 keeps the dense projection and reference tables from v1.0.0. For 23andMe v5, FamilyTreeDNA v1 and v3, MyHeritage v2 and v3, Living DNA v1 and GSA, a shared linear map with an intercept adjusts the 25 coordinates. We fitted it on masked genomes to approximate their dense results. The adjustment preserves the length of the coordinate vector and uses no population labels.

On 66 paired GSA and genome files, median distance to the same person’s dense estimate fell from 0.00643 to 0.00601. Using the original 490 reference groups, the nearest match agreed with the genome for 57 people, down from 58. Agreement with published Global25 rose from 51 to 52. The website uses a larger reference panel for live searches. The six original figures describe v1.0.0. The table below uses v1.1.0.

For the 16 simulated kits, 31 of the 44 people also appeared in the original reference averages. We recomputed all 490 averages after excluding the overlapping samples from the 109 genomes set aside for chip development. This changes some rankings but leaves the distances between paired estimates unchanged. The separate WeGene and 23MoFang results retain their original rankings with overlap.

We measured Euclidean distance to published scaled Global25 coordinates across all 25 axes. A smaller value means closer agreement. P95 gives the distance at the 95th percentile.

| Input | People | Median | P95 |
| --- | ---: | ---: | ---: |
| Dense, available markers | 446 | 0.01028 | 0.01302 |
| GSA, measured against genome targets | 66 | 0.01018 | 0.01393 |

The nine studies include 219 people from northern Lebanon. The 66 Ukrainian arrays repeat people from the larger comparison. These development results describe groups. They cannot give an error bar for your file.

### Chinese chip exports

We tested the four-column raw file layout with synthetic genotypes. Use the original autosomal chip file with marker ID, chromosome, position and allele pair. We recommend retaining the reference build in the header. The web app checks for provider names in header comments. A manual selection supplies a label when the source is missing. The label has no effect on the projection.

**WeGene.** The [public marker list from March 2016](https://mirror.wegene.com/question/374?sort=ASC&sort_key=add_time) contains 556,750 autosomal rows. We could supply calls for 440,843 sites from the same 44 genomes used for the other simulations. We left the rest missing. The engine found 212,530 core calls and used the existing 23andMe v4 calculation because of marker overlap. In the browser, only a match to the ordered IDs and positions of the 2016 list with that calculation qualifies for the WeGene simulation label.

The distance to the same person's dense openG25 result had a median of 0.00481 and P95 of 0.00646. Across 490 regional averages, 42 of 44 retained their first match and 44 of 44 ranked it first or second. These results describe the simulated marker set. They do not measure error against published Global25 or validate current WeGene products.

**23MoFang.** The [v1](https://static.23mofang.com/paper/23MoFangWhitePaper1-1.pdf#page=14) and [v2 white papers](https://static.23mofang.com/paper/23MoFangWhitePaper-Chipsv2-180621.pdf#page=14) describe a four-column GRCh37 export. An unlabelled file that starts with the eleven positions in their example is shown as a possible match only. The chip revision is unknown.

We found 770,723 autosomal markers common to 26 exports, matching on ID, chromosome and position. Only those three fields determined the simulated marker set. The same 44 genomes supplied calls for 320,105 markers. We left the rest missing. The distances below compare each simulated result with that person’s dense openG25 result, using the same 490 regional averages as above.

| 23MoFang simulation | Core markers | Median | P95 | Same nearest | Within top two |
| --- | ---: | ---: | ---: | ---: | ---: |
| GRCh37 | 179,296 | 0.00709 | 0.00934 | 41/44 | 44/44 |
| Header removed, detection off | 155,385 | 0.00823 | 0.01131 | 39/44 | 43/44 |

Knowing the build reduced the distance for 40 of 44 genomes. Files that already specify GRCh37 already used these markers. This comparison does not measure customer accuracy against Global25.

**Build detection.** Some exports have internal `mf` probe IDs. For an ordered four-column export with no build declaration, the reader checks a fixed sample of rsIDs against the GRCh37 map in the model. At least 2,500 distinct anchors must agree, with at least 20 on every autosome and no sampled conflicts. Each autosome must also have at least 250 internal probes and at least 30% of their positions in the map. The check is limited to the observed opening patterns and similar list sizes. A successful check lets the reader match internal probes by position. The web app reports the inference. The provider selector cannot trigger it. In Python, use `python -m openg25.detect` for this check.

**Earlier community list.**

We used the [Mothdna conversion table](https://github.com/Mothdna/Admix-container/tree/534bdcf11591739dab962967bbc6eb22b797a8c8) as a proxy. It includes 10 of the 11 example positions. The table could combine revisions. Of 771,330 autosomal positions we could simulate 320,369, including 179,335 core markers. Using internal probe IDs and GRCh37 positions, the median distance to dense openG25 was 0.00705 and P95 was 0.00927. The closest match stayed first for 41 of 44 people and among the first two for 44 of 44.

Some exports use internal IDs beginning with a lowercase a. If too few markers match, the browser can retry a file that lacks a build using GRCh37. This requires an exact match to the full ordered list of internal IDs and positions. Selecting the provider alone never triggers this. For this older probe format Python still needs an explicit GRCh37 header.

### Comparing your own rows

The local comparison uses Euclidean distance across 25 scaled axes and the 507 current regional averages. The published figures used 490 averages after excluding the development samples. The nearest group can change with the reference panel. Pasting your own coordinates never adds them to these benchmarks.

### Beta 8

For files with calls at 269,838 or more of the 299,820 core markers, we added a correction trained on 2,724 samples outside the nine studies below. The reader compares the observed calls with those expected from the initial projection. It uses two marker coverage patterns to estimate which parts of the correction might be sensitive to missing data and removes those components. The same calculation runs locally for everyone. It uses aggregate weights and needs no ancestry label.

| Development samples | People | Beta 7 median | Beta 8 median | Beta 7 P95 | Beta 8 P95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Nine studies | 446 | 0.01033 | 0.01028 | 0.01311 | 0.01302 |
| Original seven studies | 150 | 0.00698 | 0.00697 | 0.01318 | 0.01318 |
| Six of those studies without Madagascar | 90 | 0.00535 | 0.00533 | 0.00948 | 0.00961 |
| Madagascar | 60 | 0.01133 | 0.01119 | 0.01376 | 0.01367 |
| Ukraine | 77 | 0.00949 | 0.00945 | 0.01259 | 0.01261 |
| Northern Lebanon | 219 | 0.01091 | 0.01086 | 0.01313 | 0.01311 |

These rows overlap. Of the 446 estimates, 314 moved closer to published coordinates and 132 moved farther away. Total squared error fell by 1.34%. We resampled whole studies 2,000 times with both versions paired. The middle 95% of changes in squared error ranged from −2.41% to −0.80%. The intervals for the changes in median and P95 both included zero. We have used these studies throughout development, so the results may differ for new samples.

We also restricted the same 446 files to the markers on four chips. Compared with beta 7, total squared error fell by 1.24% for 23andMe v3, 1.37% for AncestryDNA v1, 1.30% for FamilyTreeDNA v2 and 1.36% for MyHeritage v1. These are simulated masks. Chips that need imputation, including 23andMe v5, keep their previous calculation. Their distances to a dense openG25 estimate can change because the dense estimate itself has changed.

For the nearest-population check we excluded the development collection from the averages and required at least three remaining samples per group. Regional agreement stayed at 427 of 446. Detailed agreement fell from 388 to 387. Using the same 490 regional averages, we checked the rank of the nearest beta 8 group when distances were calculated from published Global25 coordinates. It ranked first for 427 people, second for 14, third for four and fourth for one. A smaller coordinate error can still change the order of near ties.

### Beta 7

If the reader selects Dense, the file has calls at 90% or more of the 299,820 core markers. For these files, beta 7 combines two estimates of the correction from individual markers. It also makes a small adjustment based on the position of the initial estimate. The model stores this adjustment at 128 group centers. It needs no individual reference genotypes or ancestry label at run time.

We set the two correction strengths using four collections outside the nine studies below. We then used the same settings for every dense file. The studies have informed earlier versions and our choice of method, so these results describe development data.

| Development samples | People | Beta 6 median | Beta 7 median | Beta 6 P95 | Beta 7 P95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Nine studies | 446 | 0.01038 | 0.01033 | 0.01321 | 0.01311 |
| Original seven studies | 150 | 0.00697 | 0.00698 | 0.01331 | 0.01318 |
| Six of those studies without Madagascar | 90 | 0.00574 | 0.00535 | 0.00977 | 0.00948 |
| Madagascar | 60 | 0.01148 | 0.01133 | 0.01377 | 0.01376 |
| Ukraine | 77 | 0.00962 | 0.00949 | 0.01258 | 0.01259 |
| Northern Lebanon | 219 | 0.01105 | 0.01091 | 0.01316 | 0.01313 |

These rows overlap. The original seven studies include Madagascar. Adding Ukraine and northern Lebanon gives the full set of nine. Across the 446 people, 295 moved closer and 151 moved farther away. The median rose slightly in the seven original studies.

Across the nine studies, total squared error fell by 1.92%. We resampled whole studies 2,000 times, keeping the same people together for both versions. The middle 95% of changes in squared error ran from −5.12% to −1.48%. The intervals for the changes in median and P95 both included zero. Nine studies give limited information about performance in a new population.

For the nearest-population check, we removed the development collection from the averages and required at least three remaining samples per group. We compared the first match for each person's openG25 and published coordinates. Using each version with its own averages, the regional match stayed at 427 of 446. The detailed match went from 386 to 388. With the beta 6 averages held fixed, both versions matched 386 times at the detailed level. A close ranking can change when either the sample or the averages move.

Four chip profiles use the dense calculation when at least 269,838 core markers have calls. They are 23andMe v3, AncestryDNA v1, FamilyTreeDNA v2 and MyHeritage v1. The same calls on the core markers now give the same coordinates whether or not the reader recognizes one of these four chips. Files below the threshold and chips that use local imputation keep the beta 6 calculation.

We restricted the 446 genomes to the core markers on each of the four chips and compared both versions to the same published targets. Total squared error fell by 1.7% to 1.9% across the four masks. These are simulations on the development samples.

The website also compares each simulated chip with the same person’s dense openG25 result in beta 7. That comparison can change when only the dense result changes. For example, on 44 simulated 23andMe v5 files, the median distance to the dense result rose from 0.00678 to 0.00702. The chip coordinates stayed the same.

### Beta 6

A projection can point in the right direction yet fall short on the later axes. Beta 6 checks how the point moves during the calculation. It adjusts the contributions of the refinement, the size correction and the final shift separately for axes 6–15 and 16–25. The first five coordinates stay unchanged.

For files covering more than 85% of the core, a second check looks for opposing changes on the last ten axes. When the net movement is inward, the program can restore up to 7% of the length on those axes, capped at 0.005. The adjustment varies continuously with the evidence. It needs no reference genotypes or estimate of your ancestry at run time.

| Development samples | People | Beta 5 median | Beta 6 median | Beta 6 P95 |
| --- | ---: | ---: | ---: | ---: |
| Nine studies | 446 | 0.01042 | 0.01038 | 0.01321 |
| Original seven studies | 150 | 0.00819 | 0.00697 | 0.01331 |
| Greenland | 18 | 0.00782 | 0.00631 | 0.01009 |
| Igorot | 7 | 0.00887 | 0.00723 | 0.00844 |
| Other participants in the nine studies | 421 | 0.01052 | 0.01050 | 0.01325 |

The rows overlap. Greenland and Igorot prompted the change. Among the other 421 people, 255 moved closer and the 95th percentile rose slightly. We used these studies during development. A new sample can move farther from its published coordinates.

Does a smaller error preserve the nearest population? We removed development samples from the reference panel and compared the first match using openG25 and published coordinates for the same 446 people. With the beta 6 panel held fixed, the revised projection matched 386 times at the detailed level, up from 385. Using each version with its own panel, agreement went from 390 to 386 at the detailed level and stayed at 427 at the regional level. Averages can move enough to change a close ranking.

Chips that use the missing-marker tables keep the beta 5 calculation. The site compares simulated chips to the updated dense result for the same person. That distance can change even when the chip result stays the same. The table below describes the earlier release.

### Beta 5

A typical recent chip reads about 650,000 markers but only about 80,000 of the 299,820 core ones. Each missing core marker is now predicted from up to 80 nearby markers of the chip, including those outside the core. The weights are linear and come from correlations within populations in the [1000 Genomes Project](https://www.internationalgenome.org/) phase 3. The coordinates and the missing calls are solved together. No published coordinates enter this fit.

Eight tables cover the chips we recognize. FamilyTreeDNA v3 shares one with MyHeritage v2 and v3, and Living DNA v1 uses the GSA one. FamilyTreeDNA v2, MyHeritage v1, AncestryDNA v1 and 23andMe v3 miss few core markers and need no table. The browser downloads all eight for everyone, so the request does not reveal your chip.

We set aside 35 of the 66 Ukrainians with physical GSA files before fitting and scored them once.

| Real chips against published coordinates | People | Beta 4 median | Beta 5 median | Squared error | Closer |
| --- | ---: | ---: | ---: | ---: | ---: |
| Set aside | 35 | 0.0134 | 0.0100 | −47% | 35 |
| All | 66 | 0.0134 | 0.0102 | −43% | 66 |

The complete genomes of those 35 people give 0.0088. We chose the usable markers of the GSA table from the call rates and allele frequencies of all 66 files, without looking at their coordinates.

We have real files with genome targets for GSA only. For the other chips we simulated files for 44 people from the 1000 Genomes Project left out of the fit, 19 of them European. The table shows the distance to the result from the genome of the same person. It leaves out the error of the dense projection.

| Chip | Beta 4 median | Beta 5 median | Beta 5 P95 |
| --- | ---: | ---: | ---: |
| 23andMe v5 | 0.0131 | 0.0070 | 0.0128 |
| Living DNA v1 | 0.0129 | 0.0069 | 0.0114 |
| FamilyTreeDNA v1 | 0.0120 | 0.0078 | 0.0125 |
| FamilyTreeDNA v3 | 0.0097 | 0.0057 | 0.0103 |
| MyHeritage v2 and v3 | 0.0095 | 0.0056 | 0.0100 |
| Living DNA v2 | 0.0058 | 0.0030 | 0.0055 |
| FamilyTreeDNA v4 | 0.0040 | 0.0023 | 0.0052 |
| 23andMe v4 | 0.0032 | 0.0019 | 0.0028 |
| AncestryDNA v2a/b | 0.0025 | 0.0014 | 0.0030 |
| AncestryDNA v2c/d | 0.0021 | 0.0020 | 0.0035 |
| AncestryDNA v2e | 0.0027 | 0.0027 | 0.0042 |

Published coordinates made from a chip carry the error of its missing markers. The closer an estimate gets to the genome, the farther it can land from such a row. For 89 Manchu samples with targets of that kind, the median rose from 0.0113 to 0.0122 and squared error by 18%. We had only part of the markers on their chip.

### Beta 4

The first projection comes from beta 3. From it we predict each core call and average the differences between observed and predicted calls. A fitted table of 299,820 markers by 25 axes turns that average into a shift. We fitted the table on public samples with published coordinates, holding out whole studies to choose its settings. We then lowered one setting because the value those tests preferred raised squared error in Greenlanders by 80%. Beta 4 also applies the size correction once, where beta 3 repeated it until it settled. Files covering less than 20% of the core markers keep the repeated version.

Before the final comparison we wrote down what would count as an improvement. We then scored 47 people from 18 populations once.

| Final comparison | People | Beta 3 median | Beta 4 median | Squared error | Closer |
| --- | ---: | ---: | ---: | ---: | ---: |
| All | 47 | 0.0074 | 0.0068 | −7% | 36 |
| Europeans | 12 | 0.0054 | 0.0051 | −10% | 10 |
| Not used to fit beta 3 | 16 | 0.0070 | 0.0069 | −3% | 11 |

The sample is small. Resampling populations gives a range of −15% to +4% for the overall change in squared error. Beta 3 had seen 31 of the 47 during fitting, and 13 more belonged to groups we had already used to follow progress. The other three entered the final table by mistake, so we scored them with a version fitted without their study.

Known losses, in squared error over people with published coordinates

* 18 Greenlanders, +32%. The median goes from 0.0068 to 0.0078.
* 3 Surui, +40%. The median goes from 0.0092 to 0.0110.
* 7 Igorot, +3%.
* 89 Manchu on GSA, with the chip correction of beta 4, +5%.

Across the 150 people in the seven original studies, squared error fell 2% but the median rose from 0.0073 to 0.0082. In simulations of 14 consumer arrays on the 446 people, squared error fell between 1.3% and 2.4%.

## Population averages

The row previously named `Moldovan` is now `Moldova_Caplani`. [Jeong et al. (2019)](https://doi.org/10.1038/s41559-019-0878-2) report these ten participants as Moldavian, sampled in Căplani, Ștefan Vodă, Moldova. We use the locality because this collection covers one village. The name describes where the samples were collected. The coordinates are unchanged.


We reprojected the modern genotypes with beta 8, kept the same people and panel corrections, and averaged their coordinates within each group. The panel covers 536 detailed groups, including 127 in the Europe view. The CSV files contain these estimates. Some samples also contributed to model development.

We include groups with at least three samples. Ireland has seven, Galicia eight and Castilla-La Mancha six. One person can move a small average appreciably. These are sample means. A nearby point cannot establish where your family lived.

We used the collection localities in the [Allen Ancient DNA Resource](https://doi.org/10.7910/DVN/FFIDCW) for 1000 Genomes samples. The seven remaining IBS records have no regional label. The Balearic samples share one label because the sources disagree about individual islands. A collection site can differ from a participant’s family origins.

An individual who helped define an axis can project too far along it. For historical samples used in model development and matching donor records, we estimate a correction from marker coverage and genetic similarity. We fit the correction on other population groups. For the additional Phase 3, Busby, Tartu and Platt collections we also measure each matched donor’s own fitted contribution along the projection divided by the axis eigenvalues. We use its positive component as a lower bound on the adjustment strength, capped at 1.1. This estimate can be uncertain for small collections. For beta 4 we fitted the correction again on the historical samples and matching donor records. The additional collections keep the strength measured with beta 3. All six people behind the Brahmin average for eastern Uttar Pradesh, and one of the 18 Mandenka, also show their own pull in the published rows. We measured their strength one by one, which moved the two averages by 0.021 and 0.002. The adjustment applies only when we build the reference panel. It leaves the coordinates of new users unchanged.

The scaled and unscaled files use the same labels in the same order. To convert a scaled row to unscaled values, divide each coordinate by its corresponding factor in [scale.json](assets/scale.json). The choice of export format leaves the plots and distances unchanged.

## Individual samples

[samples.csv](assets/samples.csv) covers the AADR genotypes we hold on the 1240K marker set. Labels, dates and quality flags come from AADR v66. The `aadr` column says whether the genotype is from v66 or v54.1. A date of 0 means present-day. Beta 8 reprojects the same people with the same panel weights. We selected them in beta 4 by checking the 23,089 records in the v66 list in this order.

| Reason to leave a record out | Records |
| --- | ---: |
| Ape, archaic human or reference genome | 22 |
| AADR marks it questionable or critical, or notes a wrong file, a control or contamination | 1,522 |
| No 1240K genotype in our copy | 6,958 |
| Less than 40% of the core markers | 3,666 |
| More than 0.020 from the published Global25 row with the same ID | 62 |
| Second record of a person already in the table | 433 |
| Present-day person far from their group, by more than 0.05 and five times the typical distance | 8 |
| **Kept** | **10,418** |

The distance rule for present-day groups is the one used for the averages. Here it needs at least five people, so smaller groups went unchecked. We did not apply it to ancient groups, where an outlier may be a migrant. Close relatives stay in the table.

`pca_weight` estimates how much each person contributed to the original axes, from 0 to 1. Contributors project too far along those axes, so we subtracted that share. In beta 4, for the 28 Japanese samples it brought the group mean from 0.059 to 0.007 of the published one. The averages use a similar adjustment with a different estimate of its strength, and they draw on more sources. In the beta 4 comparison of 22 groups with at least five people in both, the two means are a median of 0.008 apart, and 0.030 in Mayans. Groups of three or four can differ more. The three Even here sit 0.084 from our Even average.

Twelve ancient genomes, among them NE1, Bar8 and Stuttgart, show their own pull in the published row. For them we measured the share against a prediction made without that person. Five of the twelve sit more than 0.020 from their published row because of that pull, so the distance filter does not apply to them.

In the beta 4 check, of the people kept, 5,184 have a published row. The median distance to it is 0.0098. Many of them helped fit the model, so this checks the table and says little about new samples. The five Surui among them come out slightly worse than in beta 3, with a median of 0.0119 against 0.0095.

AADR is released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Cite AADR and the study in each row. Samples from our other sources appear only in the averages, because their terms do not clearly cover coordinates for individuals.

## Plots and neighbors

The Europe view projects the estimates onto two fixed axes fitted to a published European panel of 994 rows. The site stores the center and directions for this projection. The original rows stay out of the distribution.

The other views use principal components of the scaled openG25 averages in each view. Groups have equal weight when fitting the axes. We orient the European views consistently across panel updates. Your sample projects onto fixed axes.

The South Europe axes come from regional averages. Catalonia therefore counts once, although the panel has ten Catalan groups.

### Averages in beta 4

The model changed and we removed 30 samples. For the 462 groups that also have published individuals, the median distance between our average and the published one went from 0.0061 to 0.0054, and total squared error fell 16%. In the 109 European groups the median went from 0.0052 to 0.0051 and squared error fell 11%. Many of these samples helped fit the model, so this checks consistency and says little about new people.

Most averages move by about 0.001. Apart from groups that lost a sample, Luo, Hadza, Mlabri, Mari, Htin Mal, Surui and Ket move by more than 0.010, all toward the published values. Averages for Yukagir, Koryak, Nganasan, Greenlanders, Scottish and Norwegian end up slightly farther away. The nearest neighbor changes for 53 of the 536 groups.

### Samples we removed

Sixteen people in 13 groups sat far from the rest of their group. One such person can move a small average and stretch its ellipse across the plot. We removed anyone more than 0.05 from the group median on the 25 axes and more than five times as far as the typical member. The same rule ran on every group.

| Group | Removed |
| --- | ---: |
| Armenian | 3 |
| Tunisian (Douz) | 2 |
| Chuvash, Georgian, Lebanese Maronite (Zgharta), Romanian, Selkup, Sudan Bataheen, Sudan Copt, Sudan Hadendowa, Sudan Shaigia, Tunisian Berber (Matmata), Ukrainian (Zhytomyr) | 1 each |

These people may well have mixed or different ancestry. The published coordinates for the Lebanese, Ukrainian and Tunisian samples sit in the same unusual places, so the projection is not the cause.

We also dropped the German (Tartu) collection of 14 samples. About half fall among eastern Europeans, and their average described neither half.

Groups such as Greenlanders, Emiratis, Khomani, Kababish and Mexicans from Los Angeles keep wide ellipses because their members vary a lot in ancestry.

### Ancient genomes

The 50 averages on the plots come from published genomes in the Allen Ancient DNA Resource (v54.1 genotypes, v66 dates and quality flags). We projected the same groups again with beta 8 and placed them on the updated modern axes. The selection criteria below were applied in beta 4. We kept genomes with at least 40% of the core markers whose estimate fell within 0.020 of the published Global25 row, which screens out wrong genotype links. The Stuttgart farmer missed that limit because it helped define the original axes, so we kept it and subtracted its own pull. Genomes that AADR marks as questionable or critical were removed, along with one of each pair of close relatives. Groups need at least three genomes and a mean that moves by no more than 0.010 when any one of them is removed.

The Ancient tab adds two distance-only averages from the individual table. France Grand Est IA2 and France Mesolithic each use the exact AADR group and equal weights. For both new panels, we omit people outside the unrelated subset when an exact Akbari ID is available. We checked for reported relatives within each of the two French groups and the same 0.010 leave-one-out limit.

The **AADR averages** list is separate. We take equal means of published openG25 individuals with a positive date in years before 1950 and the same AADR group ID. We omit people with family annotations, flagged group labels and groups spanning several countries. At least five samples must remain. Their central dates must span at most 800 years. Dropping any one person must move the average by at most 0.010. Family annotations are incomplete. These filters cannot guarantee that everyone is unrelated. The date range is the span of sample date estimates, rounded to decades. It does not describe the duration of a culture. See [members](assets/aadr_members.csv).

The **Akbari** filter matches 5,105 genetic version IDs in [Supplementary Table 1](https://static-content.springer.com/esm/art%3A10.1038%2Fs41586-026-10358-1/MediaObjects/41586_2026_10358_MOESM3_ESM.xlsx) of [Akbari et al. (2026)](https://doi.org/10.1038/s41586-026-10358-1). The paper analyzed 15,836 ancient individuals. Our subset covers previously published people, including 351 for whom the study reports additional data in [ENA project PRJEB106907](https://www.ebi.ac.uk/ena/browser/view/PRJEB106907). All coordinates use AADR genotypes. They do not include the new measurements. An ID match alone does not imply identical genotype calls. The individual archive includes relatives.

The six period colors follow the archaeological label of each group, so the same period starts at different dates in different regions. Foragers include late hunter-gatherers such as the Jomon. Roman era and later groups everything from the first century CE on, except groups with an Iron Age label.

The axes describe variation among living Europeans, so an ancient group can land beside a modern one it hardly resembles. Yamnaya plots 0.013 from the eastern Finnish average, but the distance is 0.129 on all 25 axes. Corded Ware and Sintashta are 0.063 and 0.055 from their nearest modern average, Norwegian.

Most of these genomes also helped train the model. Treat their positions as a description of the panel, not as a test of accuracy. Partial coverage adds noise, so small gaps between ancient groups mean little.

The plot starts with broad labels. Zooming shows regions and then local groups. Basque references stay separate from the Spanish and French overview points.

The Regional distance table combines selected localities and collections, weighting each by sample count. Each person contributes once. For example, the 83 samples from ten Catalan groups form one average and the 36 samples from three Valencian groups form another. [Group membership](assets/regional.json) appears under World. The regional view also combines five Lebanese Christian collections whose averages lie close together. Use Detailed to see each one. Detailed ranks all 536 averages separately. Local CSV files always use the rows you supply. Neither built-in view balances the number of participants across countries.

Regional changes which averages compete. It leaves the distance formula and your coordinates unchanged. In a panel with many nearby averages, a small change in the input can change their order.

Ellipses show the spread of projected individuals in groups of five or more. Each radius measures one standard deviation along a principal direction within the group. The ellipses can overlap. They have no geographic boundaries or membership cutoffs.

You can replace the built-in panel with a local CSV. All rows appear on the existing axes of the selected view. The app has no group sizes or within-group observations for these rows, so it leaves out the ellipses. It converts unscaled inputs before computing distances.

The plot shows two dimensions. Distances use all 25 scaled dimensions. Two groups that look close on screen can rank far apart. Neither a rank nor a distance establishes ancestry percentages.

## Credits

Chip marker positions come from the file templates of [WGS Extract](https://github.com/WGSExtract/wgsextract-cli).

The projection draws on public population genetics data, including the 1000 Genomes Project, the Human Genome Diversity Project and the Allen Ancient DNA Resource. Other panel sources include the Estonian Biocentre collections and the Dutch controls from [GSE22965](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE22965). Davidski created Global25. This repository contains the inference code, fitted model and aggregate comparison panel.

We computed additional averages from [George Busby’s worldwide collection](https://doi.org/10.17632/ckz9mtgrjj.1) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), screened and projected here), [Hollfelder et al.](https://doi.org/10.5061/dryad.bs06h), [E-MTAB-8434](https://www.ebi.ac.uk/biostudies/arrayexpress/studies/E-MTAB-8434) and [E-MTAB-8450](https://www.ebi.ac.uk/biostudies/arrayexpress/studies/E-MTAB-8450). The Sudan collection includes people sampled in Sudan and South Sudan.

The [1000 Genomes population codes](https://www.internationalgenome.org/cell-lines-and-dna-coriell/) identify particular sampling panels. GBR covers England and Scotland, IBS covers populations in Spain, FIN refers to samples from Finland and TSI refers to Tuscany. The corresponding averages here use screened subsets. A sample collected in one city may represent only part of a larger population.

### Beta 3 sources

We calculated group averages and plot summaries from two additions. Beta 4 projects them again and leaves out six Estonian Biocentre samples. The source data retain their own terms. See the [license scope](README.md#license).

* **Estonian Biocentre, 623 samples.** We used the [academic research collections](https://evolbio.ut.ee/) from [Behar et al. (2010)](https://doi.org/10.1038/nature09103), [Yunusbayev et al. (2012)](https://doi.org/10.1093/molbev/msr221), [Behar et al. (2013)](https://digitalcommons.wayne.edu/humbiol_preprints/41/), [Kovacevic et al. (2014)](https://doi.org/10.1371/journal.pone.0105090), [Kushniarevich et al. (2015)](https://doi.org/10.1371/journal.pone.0135820), [Yunusbayev et al. (2015)](https://doi.org/10.1371/journal.pgen.1005068) and [Tambets et al. (2018)](https://doi.org/10.1186/s13059-018-1522-1). Tartu identifies a collection. The 12 Spanish samples from this source have no province assigned and contribute to the regional group for Spain with unspecified origin.
* **Mount Lebanon study, 393 samples.** We used [Platt et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC8182888/) from the [European Variation Archive](https://www.ebi.ac.uk/ena/browser/view/PRJEB39630) ([ERZ1468073](https://www.ebi.ac.uk/ena/browser/view/ERZ1468073)). The Beirut group (OLC) was sampled in the Greek Orthodox community. NLMM refers to North Lebanese Mountain Maronites.

We screened for coverage, duplicates and close relatives. We excluded new groups with fewer than three retained samples or where removing one person moved the average by more than 0.010. We also withheld additions that differed from an existing average under the same name by more than 0.030.

For 112 of the Estonian Biocentre samples, the labels below are readings of collection codes. These codes give less precise information than a documented sampling location.

| Collection | Codes and panel labels |
| --- | --- |
| Behar et al. (2013) | GreeceCentr (Central Greece), GreeceThessaly (Thessaly), KurdJew (Kurdish Jewish), Russia_Smol (Smolensk) |
| Kushniarevich et al. (2015) | GreecePelop (Peloponnese), Slovakia (Slovakian), Slovenian (Slovenian) |
| Yunusbayev et al. (2015) | bashkir (Bashkir), Gagauz or gagauz (Gagauz), komi (Komi), Russia_Kostr (Kostroma), Russia_Tver (Tver) |
