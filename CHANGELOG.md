# Changelog

## 0.2.1 2026-12-12

- The microglia route now runs in the order of the lab's 2024 preprint, at Gil's call: pathologic α-synuclein binds NOD2, NOD2 recruits RIPK2, RIPK2 switches the microglia on, and activated microglia release TNF-α, IL-1α and C1q. In 0.2.0 NOD2 and RIPK2 came after microglia activation, as the diagram draws them, so the NOD2 text and the drawing disagreed.
- The microglia activation, pathologic α-synuclein and TNF-α, IL-1α, C1q texts follow the new order.
- 67 arrows; 12 crossings in either flow, down from 14.

## 0.2.0 2026-12-12

The pathway now follows Gil Chen's updated diagram, "Pathways of neurodegeneration in Parkinson's disease and therapeutics".

- New boxes: pathologic α-synuclein, which aggregation makes and which seeds more of it (a dashed loop), and passes through Lag3 to microglia; NOD2 and RIPK2 between microglia activation and TNF-α, IL-1α and C1q; and the reactive astrocytes' route to cell death through released lysosomal contents, lower pH and Asic1 activation.
- New treatments: NOD2 inhibitors, RIPK2 inhibitors and an Asic1 inhibitor. α-Syn reduction now acts on α-synuclein and pathologic α-syn immunotherapy on pathologic α-synuclein.
- α-Synuclein now leads to aggregation, so nothing ends at α-synuclein any more. Lag3 leads to microglia activation instead of back to α-synuclein.
- Dropped, as in the new diagram: nitrative oxidative stress → PARP-1, and the Parkin or PINK1 activators treatment.
- The lab's preprints are listed as lab papers, each marked "preprint, not yet peer reviewed": the 2024 NOD2–RIPK2 microglia preprint, the 2026 reactive-astrocyte acidification preprint and the 2023 histone H1.2 preprint on how PAR leaves the nucleus, linked to their DOIs, since PubMed doesn't list them; and three that PubMed does list (neuronal and microglial Lag3, and α-synuclein strains in PD dementia).
- 49 more of the lab's papers, found by searching PubMed for every Ted M. and Valina L. Dawson paper since 1990 and checked against PubMed title by title, placed on 33 boxes: among them the LRRK2 kinase papers on autosomal dominant PD, the 2025 air-pollution Lewy body dementia paper, the 1991 nitric oxide and 1997 PARP-1 neurotoxicity papers, Iduna, PINK1 priming of PARIS, and the pY39 α-synuclein assay. Boxes now list up to 8 lab papers, and five link to the lab's own post about them.
- A content check against the preprints' abstracts and PubMed tightened 18 box texts: claims now say only what their source says (NOD2 variants raise the risk of Crohn disease rather than cause it; RIPK2 is active, not raised, in PD microglia; the astrocyte preprint names no drug), the newest findings say they come from a preprint, and spelling is American throughout.
- A box's kind line (protein, molecule, process, treatment) now follows what the box is, not only its shape, so a protein drawn as a plain step still says protein.
- 50 boxes, 19 treatments in 18 red tables, 66 arrows; 14 crossings in either flow.

## 0.1.0 2026-12-12

The first version, built from the Flow Graph applet and mood board A (detail sheet beside the drawing).

- Sheet M-124, pathways of neurodegeneration in Parkinson disease, drawn from Fig. 4 of Park, Kam, Dawson and Dawson, Nat Rev Neurol 2025, checked arrow by arrow against the figure: 60 arrows and 17 treatments. Compared with the applet's data, it adds Nitrative oxidative stress → PARP-1, c-Abl → phosphorylated α-synuclein and the Parkin or PINK1 activators treatment, and turns the arrow between α-synuclein aggregation and α-synuclein round, as the figure draws it.
- Hover a box for a note; click to trace its path, with the rest faded in grey that still reads. The path prints the same way. Every T-bar stands a little clear of the box it blocks, so it reads as a T.
- A detail sheet with each box's description, its place in the flow, its protein turning live (Molecule Studio's engine, in its Molecule of the Month style) and up to 5 of the lab's papers. Draw the protein as atoms or as a smooth surface; a structure in more than one colour gets a colour key, one row per protein with a swatch per chain.
- Find a box by name, full name, or a lab paper's PMID or author.
- Light and blueprint looks; keyboard navigation along the flow; a phone bottom sheet.
- Prints on US Letter or A4: the sheet and its title block, then the chosen box's detail.
- Sits in a Squarespace page: it reports its height, a plain scroll scrolls the page, and printing opens a new tab.
- If the RCSB PDB or the molecule engine can't be reached, the sheet says so and offers Try again or Reload; the drawing keeps working.
- Box texts are a draft, marked on the sheet, until the lab approves them. A second content check against PubMed corrected the TSC2, cGAS-inhibitor and PARP-inhibitor texts and brought four treatments up to date with 2026 trials (c-Abl inhibitors, prasinezumab, exenatide's expression of concern, rapamycin's limits). A third check made the cGAS-inhibitor and c-Abl-inhibitor texts match their trials more closely, and treatments now say "Acts on" and "Treated by" instead of "Blocks" (an activator doesn't block).
