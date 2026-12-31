# Changelog

## 0.10.0 2026-12-30

An experiment, and fixes from a round of user, developer, UI/UX and content reviews.

An experiment, only on the explorer's own page (the lab's page doesn't offer it):

- Hold it back. In the help (?), press Try it. α-Syn has already aggregated, and the arrows run to Cell death by themselves. Press and hold a treatment, with the mouse, a letter key or your fingers, and its step closes for as long as you hold it; let go, and it opens again. It counts how many of the seven arrows into Cell death still run. It follows the arrows of this one drawing and says so: it doesn't tell how well a treatment works in people. Done, Esc or Back puts the drawing back as it was.

Fixes:

- The browser's Back button closes what is open first, one thing at a time: the help, a phone's detail sheet, Explore on the lab's page. Before, Back went to another box, or left the page, with the help still open over it.
- On a phone turned on its side, the drawing fills the screen under the toolbar (329 of 390 px, up from 158), and the title block follows below it.
- On touch screens, the rows of the search list, the "Start with" boxes and the lab's link are 44 px high, up from 33 px or less.
- On touch screens, the detail sheet's labels (Comes from, Leads to, Treated by) sit level with their values. They were 12 px too high.
- Enter in the search opens the first match, also when the mouse rests where the list opens. Before, it opened the row under the mouse: typing cGAS could open cGAS inhibitors.
- Searching for a Greek letter finds only what has that letter. Before, β also listed MIF, PAR and others with a "b" in their full name.

## 0.9.0 2026-12-16

From the 3-QA round of 15 December (user, developer, UI/UX and content reviews).

- Save as PDF from a phone prints the molecule. The tab it opens now opens the detail sheet, says "Preparing the PDF…" while the structure loads, and prints after about 1 s with it drawn, on 2 pages as on a computer. Before, it waited about 7 s and printed an empty frame saying "Loading the drawing engine…", and the publications ran onto a third page.
- On a phone in Safari, the Save as PDF banner shows with a box chosen, at the top of the drawing. Before, it was hidden, so printing from the lab's page did nothing.
- Esc on the Save as PDF banner closes it and keeps the chosen box. Before, it cleared the box and left the banner open.
- Explore keeps the explorer's text as it was. Before, almost all of it turned grey and smaller while exploring.
- While Explore fills the screen, Tab goes round inside the explorer and Esc goes back to the page. Before, Tab moved to links hidden behind it and scrolled the page underneath.
- Explore gives the drawing more room: the quick start steps aside, and on a short screen so does the title block (it still prints). On a phone turned on its side the drawing gets 327 px of 390, up from 181; on a small phone (320 × 568), 405 px, up from 262.
- The detail sheet's room in Explore follows the screen, so Frame keeps the chosen box above the sheet.
- On a touch screen in the lab's page, the opening view starts just below the Explore button, so it no longer covers a box.
- The help and quick start say what one finger does where you are: on the lab's page it scrolls the page, and in Explore it moves the drawing.
- Searching an author or title words lists each paper once, with its title, year and how many boxes list it ("Kam TI" gives 11 papers). Before, it gave one row per box with no titles: 12 rows and "24 more".
- Start with suggests PARP-1, MIF, NLRP3 and Parkin, which each trace a clear path. α-Syn aggregation, the first suggestion before, connects to every box, so nothing faded.
- Outside the lab's page, "The BRAIN Lab" in the credits links to the lab's site.
- On touch screens, the detail sheet's labels (Comes from, Leads to, Treated by) line up with their values again.
- A link copied from a tab that Explore opened no longer carries back=1, so it doesn't show a Done button that can't close the tab.
- Structure notes: STING's says residues 1 to 344 of 379, and ASC's says only its pyrin domains are drawn. Both said "Full-length" before.

## 0.8.3 2026-12-15

- The Print or save PDF button is now called Save as PDF (just PDF on a phone), and so is the button in the tab it opens from the lab's page. It still opens the browser's print dialog, where you choose Save as PDF, or a printer.
- Two-part button labels (Save as PDF, Open full page) have a normal word space; before, the space between their parts was about twice as wide.

## 0.8.2 2026-12-15

- Print works from the lab's page in Safari. Safari opens a print dialog only straight after a click, so the tab that Print opens now shows "Ready to print" with a Print or save PDF button whenever the browser didn't start printing by itself. Chrome and Firefox still print straight away. Before, in Safari that tab just showed the drawing, with no print dialog.

## 0.8.1 2026-12-15

- Exploring on a phone gives the drawing more room: the title block keeps its title and key, and drops the Selected and Credits rows (the chosen box is on the bottom sheet; the credits stay on the page). The drawing gets about 580 of 844 px, up from 465.
- While exploring, the quick start says "drag to move", not "tap Explore to move".

## 0.8.0 2026-12-15

- Scroll to zoom, with no key held. The mouse wheel or a two-finger trackpad swipe zooms toward the pointer, like a map; drag still moves the drawing and a pinch still zooms. Before, a plain scroll moved the drawing and zooming needed ⌘ or Ctrl.
- On the lab's page, scrolling past the explorer still scrolls the page, so nobody gets caught in it. Click or drag in the drawing, and from then on scrolling zooms, until the pointer leaves the explorer. A pinch zooms any time. Before, zooming there needed ⌘ or Ctrl.
- On a phone, Explore fills the screen with the drawing: one finger moves it, a pinch zooms, and Done brings back the page where you were. Before, the drawing on the lab's page could only be moved with two fingers. (With an older embed snippet, Explore opens the explorer in its own tab, with Done to close it.)
- The embed snippet in the README answers the explorer's Explore and scrolling messages; the lab's page has the new one.

## 0.7.1 2026-12-15

- mTORC1 draws its whole complex again: two mTOR, two mLST8 and two Raptor chains, joined as one. Since 0.7.0 both mTOR chains were missing, so it showed as loose pieces, because the entry lists a "PDB" reference before mTOR's UniProt one and only the first was read. Every other structure was checked and was whole.

## 0.7.0 2026-12-15

From three QAs (user, developer, UI/UX) and a content expert's fact-check, with scientists, researchers, students and lab members in mind.

- The browser's Back button goes back one box. Before, it left the explorer (and the lab's page) after any number of boxes. Forward works too.
- Find a publication by its DOI (bare, `doi:` or a doi.org link) or by words from its title ("Iduna", "nitric oxide"). Author searches list the newest papers first and say the year. A box found by a publication opens with that paper marked Found and scrolled into view.
- Large structures load on slow connections. mTORC1 (2.7 MB) used to fail at 20 s on a 1 Mbit/s link; it now loads in 22 s, because only a download that stops is given up. Leaving a box calls off its download, so the box you want isn't slowed by the ones you passed.
- On a phone, a swipe up or down over the molecule scrolls the detail sheet; a sideways drag turns the molecule. The structure loads only once the sheet is opened, and More keeps the chosen box in sight above the sheet.
- Frame always shows the chosen box's whole path. Before, it did nothing when the path was too big to read at full size.
- Printing keeps the red "blocks" bars in the drawing; they were missing from every printout. The "Lab publications" heading stays with its first paper, the structure switch prints only the structure shown, and lab post links print their address.
- Faded treatment tables meet 3:1 contrast (and more with the high-contrast setting). On the lab's page, the page keeps scrolling once the detail sheet reaches its end.
- If the browser takes back the molecule's drawing surface, the sheet says so and Try again draws it afresh. Before, the mat went blank for good.
- Structure notes corrected against the RCSB entries: IL-1α is now 5UC6 (every atom, 2.1 Å) in place of 2ILA, which holds only the backbone and drew as loose beads. ASC shows its pyrin domain only (residues 1 to 91), STING is residues 1 to 344, NRF-1 is its DNA-binding domain, AIF's construct is residues 121 to 613, Lag3 carries one point mutation (M171I), and NLRP3 is isoform 2. Captions no longer name ligands that aren't drawn (FAD, the myristoyl group, a caspase inhibitor, cGAMP). The α-Syn boxes say they show a PD-brain filament because free α-synuclein has no structure of its own.
- The colour key names a several-protein structure's proteins as the caption does (NLRP3 and NEK7; C1QA, C1QB and C1QC), not the entry's long names.
- Smaller: hand-written links like `#sel=nlrp3` open the box; keys don't move the drawing behind Help; a second Esc in the search box keeps the path; the title block keeps its key full size on tablets; tooltips stay inside the window; the lab-page quick start says two fingers move the drawing; Help lists the arrow keys that turn a molecule; the box name lines up with the close button.

## 0.6.1 2026-12-15

- The credits read "Design Gilbert Chen" in place of "Drawing Gil Chen", and the printed source line says "After Gilbert Chen's updated diagram".
- The "Detail 1 · protein" line above the box's name is gone. On a computer the name now sits in the head row beside the close button; on a phone the head shows the name once, without "Detail" in front of it.
- Printed and saved PDF copies keep the molecule's shape. Before, it was stretched to fill the printed frame, so the inflammasome disc came out squashed into an oval.
- The page title, which some browsers print at the top of each page, says "Pathway Explorer · The BRAIN Lab" in place of "The Dawson Lab".

## 0.6.0 2026-12-15

- NLRP3 now shows a single NLRP3 (RCSB 6NPY, cryo-EM 3.8 Å): the inactive, ADP-bound sensor before it assembles. Before, it showed the assembled disc.
- Inflammasome activation now shows the assembled, active NLRP3 inflammasome disc (RCSB 8EJ4, cryo-EM 3.4 Å): ten NLRP3 and ten NEK7, one colour for each protein. Before, this box had no structure.
- TNF-α, IL-1α, C1q shows all three signals, with a switch above the molecule to pick one: TNF-α (1TNF), IL-1α (2ILA) and the globular head of C1q (1PK6). Before, it showed TNF-α only.
- The "Path" row ("14 boxes lead to it, 4 follow") is gone from the detail sheet, and the title block's Selected line shows only the box's name. The toolbar's Path buttons (Frame, Clear) stay.
- "Lab papers" is now "Lab publications", here and in the hover note and the help. The search box now says "Find a box or publication": the longer "Find a protein, step or publication" didn't fit it.

## 0.5.0 2026-12-15

Gil reviewed every box text, and the texts are now approved.

- The arrow from nitrative oxidative stress to PARP-1 is back. The first version drew it; it was left out when the drawing followed the updated diagram in 0.2.0. The nitrative oxidative stress sheet now lists PARP-1 under "Leads to", and the PARP-1 sheet lists nitrative oxidative stress under "Comes from". The drawing has 68 arrows; the new one crosses two lines, so there are 14 crossings in either flow, up from 12.
- The box texts use the drawing's names: Asic1 in place of ASIC1a, and GBA in place of GBA1. Paper titles keep PubMed's wording.
- The texts follow the new arrow: nitrative oxidative stress now says it damages DNA enough to overactivate PARP-1, and PARP-1 names nitrative DNA damage as one of its triggers. Asic1 activation's full name drops the "a", and the Asic1 inhibitor text says PcTx1 blocks the 1a form of Asic1, which is what it is selective for.
- Five more of the lab's papers, 191 in all: the 2010 LRRK2 kinase inhibitor paper (Nat Med) on autosomal dominant PD; the 1991 paper showing that nitric oxide synthase and NADPH diaphorase are the same enzyme (PNAS) and the 1996 paper on immunologic NO synthase in AIDS dementia (Science) on nitrative oxidative stress; the 2011 paper on Iduna, a PAR-dependent ubiquitin ligase (PNAS), on PAR; and the 2016 paper on cultured networks of human cortical neurons (Sci Transl Med) on PARP inhibitors.
- A box can now list up to 10 lab papers, up from 8. Nitrative oxidative stress lists 10 and autosomal dominant PD 9.
- Printed copies no longer say the texts are being reviewed with the lab. The source and the version still print under the title block.

## 0.4.1 2026-12-14

- The credits in the title block read "Research The BRAIN Lab", the name the lab site uses, in place of "Research The Dawson Lab".
- "About this drawing" is gone from the ? help. The source, version and review note now appear only on printed copies, in the row under the title block.

## 0.4.0 2026-12-14

The explorer now wears the lab site's look, so it sits on thedawsonlab.org as part of the site rather than as a drawing pinned to it.

- Lato, the site's typeface, everywhere, in place of the system font and the typewriter face. It ships with the explorer, so nothing loads from another server, and the drawing waits for it before laying out the boxes (up to 3 s, then it keeps the fallback face so the text still fits).
- The drawing's lines and box outlines are Heritage Blue, with near-black text. A traced path stays dark blue and heavier; the rest fades to blue-grey. The chosen box fills Heritage Blue with white text, like the site's buttons.
- Molecules sit on the site's pale blue, processes on white, so the kind of box shows without a second typeface.
- Red is kept only for what blocks a step: the treatment tables and their bars.
- Buttons are the site's: square, Heritage Blue, Lato bold; the hover fill slides in from the left. The selected button fills blue.
- The frame, toolbar and lists use the site's light hairlines instead of black rules; the title block is a pale-blue band; labels are in sentence case, not capitals; the sheet number is left to the printed sheet.
- "Blueprint" is now "Dark": white lines on Heritage Blue, like the site's footer.
- The source row under the drawing is gone from the screen. The source, the version and the review note ("The texts are being reviewed with the lab") are now under "About this drawing" in the ? help. Printed copies still carry the row, so a paper copy still credits the figure it is adapted from.

## 0.3.1 2026-12-14

The opening view, tried on the lab's staged Research page.

- When the drawing is too big to read whole, the opening view still zooms to a readable size, but now moves sideways (by up to a third of the drawing area) so its edges fall in the gaps between boxes. Before, at the lab page's 1440 px width, the edges cut through Lag3, the NLRP3 box and two red treatment tables; now one box, three quarters hidden, is cut at the bottom corner. Where no place cuts nothing, it cuts a box that is mostly hidden or mostly shown, not one sliced through its label.
- The overview map can sit in any of the four corners and takes the one that hides least of the boxes and treatment tables; before, it chose between the two bottom corners only and could cover two boxes. It stays in its corner while you move the drawing unless another is clearly better.

## 0.3.0 2026-12-12

Three reviews of the explorer (as a user, as a developer and as a UI/UX designer) and a content expert's check, with every fix they asked for; the explorer also tried live on the lab's Squarespace site.

Content
- 10 box texts rewritten where the expert found them loose or hard to read: microglia activation inhibitors act one step earlier; Lag3 inhibitors block Lag3, so cells take up less pathologic α-synuclein; sporadic PD adds to the α-synuclein pool, and the α-synuclein text says sporadic disease, age and GBA variants feed it; new texts for TNF-α, IL-1α and C1q, immune system activation and ASC; plainer words for RIPK2, TSC1 + TSC2 and the interferon response. Straight apostrophes are now curly.
- 7 papers taken off boxes they aren't about (among them a GLP-1 paper tested in a multiple sclerosis model, not PD; a negative stroke trial under PARP inhibitors; and two LRRK2 papers on autosomal dominant PD, whose drawn route runs through α-synuclein). 3 lab papers added: the 2002 A53T α-synuclein mouse and the 2005 screen of more than 1,900 patients on autosomal dominant PD, and the 2022 STING paper on cGAS inhibitors. 186 papers in all.
- A preprint now carries a Preprint tag under its year, as well as "not yet peer reviewed".

Reading the drawing
- Lettering a size larger: box sub-labels 12 px, treatments 13 px, the key 11 px.
- A faded treatment table keeps a pale red instead of turning grey, so it still reads as a treatment; a traced one gets a heavier frame.
- The hover note says what a click gives: "Click for its papers and structure", "its lab papers", "its structure" or "what it does".
- The empty detail sheet shows three numbered steps; on a phone the quick start stays over the drawing until a box is chosen.
- The arrow keys skip dashed loop lines, so → always moves on along the flow (NRF-1 no longer jumps back round a loop).
- The overview map is smaller and stays put while you drag on it.

Finding and moving
- Find takes "PMID 30385548" as well as the bare number, ignores accents, and no longer matches a single letter inside words.
- On a phone, tapping a result in Find no longer also taps the box underneath.
- A link that opens a box on a phone keeps the box above the bottom sheet.
- Closing the sheet (Esc or ×) puts keyboard focus back on the box you were on. The skip link moves focus to the sheet without changing the address.
- Links to other parts of a host page no longer reset the view.

Molecules
- TSC2 now shows TSC2 alone after TSC1 + TSC2, which share one PDB entry; before, the pair stayed on screen.
- If one structure can't build a smooth surface, the next box still draws a surface; before, the rest of the visit fell back to atoms.
- rcsb.org gets 20 s to answer; after that, or without a connection, the sheet says so in plain words and offers Try again. The last 4 structures are kept, so going back is quicker.

Layout, print and access
- On windows 1100 px and narrower the title block is one row (157 px tall at 768 px wide, down from 185). The credits no longer leave a hanging dot.
- At 400 % zoom, choosing a box scrolls the sheet head into view.
- Windows high contrast: boxes, lettering, sub-labels, the map and the quick-start numbers all stay visible.
- Print: a long paper list breaks between papers, not inside one, and the title block prints whole. MIF prints on 2 pages, PARP-1 on 3, on Letter and A4.

For the lab's Squarespace site
- The README's snippet starts the frame at 480 px, and gives the Fluid Engine steps: drag the Code block short, then lower the section's Row Count. Checked live on an unlisted test page: the frame fits the explorer at 1440, 1024, 780 and 375 px wide, with no scroll bar inside it.

Behind the scenes
- Lint fails on any warning, Pages runs lint and tests before it publishes, and CI runs with read-only permissions. 67 tests, up from 55.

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
