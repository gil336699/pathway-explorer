# Pathway Explorer

An interactive drawing of the pathways of neurodegeneration in Parkinson's disease and their therapeutics, after Gilbert Chen's updated diagram (December 2026) of Fig. 4 in Park, Kam, Dawson and Dawson, *Nat Rev Neurol* 2025 ([doi:10.1038/s41582-024-01043-w](https://doi.org/10.1038/s41582-024-01043-w)). Hover a box for a one-line note. Click it to trace its path: what leads to it and what follows stay dark, and the rest fades. The detail sheet beside the drawing says what the box does, turns its protein live in the style of David Goodsell's illustrations, and lists The Dawson Lab's publications about it, newest first. The sheet prints on US Letter or A4.

Made for [The BRAIN Lab](https://www.thedawsonlab.org) at Johns Hopkins. Research The BRAIN Lab · Design Gilbert Chen · Code Claude.

**Live:** [gil336699.github.io/pathway-explorer](https://gil336699.github.io/pathway-explorer/), and on the lab's site. Every box text was approved on 15 Dec 2026.

## Run

```bash
git clone --recurse-submodules https://github.com/gil336699/pathway-explorer.git
cd pathway-explorer
npm install
npm run dev
```

Node 22 or newer. If you cloned without `--recurse-submodules`, run `git submodule update --init` first: the molecule engine comes from [Molecule Studio](https://github.com/gil336699/molecule-studio) as a git submodule in `vendor/molecule-studio`, so improvements there reach here.

## Publish

GitHub Pages builds and publishes on every push to `main` (`.github/workflows/pages.yml`). Turn Pages on once:

```bash
gh api -X POST repos/gil336699/pathway-explorer/pages -f build_type=workflow
```

### On the lab's Squarespace site

Paste this into a Code block on the page, with the published address in `SRC`. The explorer posts its height and the page sizes the frame to fit, so there is no scroll bar inside it. The page only listens to messages from the explorer's own address and its own frame. On a touch screen the explorer shows Explore, and the snippet fills the screen with the frame so one finger can move the drawing; Done puts it back. With an older snippet, Explore opens the explorer in its own tab instead. Scripts in Code blocks need the Core plan or higher (or a legacy Business or Commerce plan); without them the frame keeps its first height, 480 px, and scrolls inside, so the explorer still works on every plan.

```html
<iframe id="pathway-explorer" title="Pathway Explorer: pathways of neurodegeneration in Parkinson's disease"
  src="https://gil336699.github.io/pathway-explorer/" loading="lazy"
  style="display:block;width:100%;height:480px;border:0"></iframe>
<script>
(function () {
  var SRC = 'https://gil336699.github.io'
  var frame = document.getElementById('pathway-explorer')
  var full = false, height = 0, kept = [], engaged = false
  // Explore on a phone fills the screen with the frame. A transform, filter or z-index on a block around it would
  // trap a fixed frame inside that block, so those are lifted while it fills the screen and put back after.
  function lift(on) {
    if (!on) {
      kept.forEach(function (k) { k[1] === null ? k[0].removeAttribute('style') : k[0].setAttribute('style', k[1]) })
      kept = []
      return
    }
    kept.push([frame, frame.getAttribute('style')])
    for (var el = frame.parentElement; el && el !== document.body; el = el.parentElement) {
      var cs = getComputedStyle(el)
      if (cs.transform !== 'none' || cs.filter !== 'none' || cs.zIndex !== 'auto' || cs.contain !== 'none' || cs.willChange !== 'auto') {
        kept.push([el, el.getAttribute('style')])
        el.style.setProperty('transform', 'none', 'important')
        el.style.setProperty('filter', 'none', 'important')
        el.style.setProperty('contain', 'none', 'important')
        el.style.setProperty('will-change', 'auto', 'important')
        el.style.setProperty('z-index', '2147483000', 'important')
      }
    }
    frame.style.cssText = 'display:block;position:fixed;top:0;left:0;width:100vw;height:100vh;height:100dvh;border:0;z-index:2147483000;background:#fff'
  }
  // once the reader clicks in the drawing, scrolling over it zooms; a pointer move or a scroll out here hands
  // scrolling back to the page
  function away() {
    if (!engaged) return
    engaged = false
    frame.contentWindow.postMessage({ type: 'pathway-explorer:away' }, SRC)
  }
  document.addEventListener('pointermove', away, { passive: true })
  window.addEventListener('scroll', away, { passive: true })
  window.addEventListener('message', function (e) {
    if (e.origin !== SRC || e.source !== frame.contentWindow || !e.data) return
    var t = e.data.type
    if (t === 'pathway-explorer:engaged') engaged = true
    else if (t === 'pathway-explorer:height') {
      height = Math.max(360, Math.min(4000, e.data.height))
      if (!full) frame.style.height = height + 'px'
    } else if (t === 'pathway-explorer:hello') {
      frame.contentWindow.postMessage({ type: 'pathway-explorer:ready', expand: true }, SRC)
    } else if (t === 'pathway-explorer:expand' && !!e.data.on !== full) {
      full = !!e.data.on
      lift(full)
      document.documentElement.style.overflow = full ? 'hidden' : ''
      if (!full && height) frame.style.height = height + 'px'
    }
  })
})()
</script>
```

In the Fluid Engine editor (Squarespace 7.1):

1. Add a Code block where the explorer should go, paste the snippet and save it.
2. While editing, Squarespace doesn't run the script and shows a "Script Disabled" placeholder, so the block looks short. Drag the block's bottom edge up to the placeholder.
3. The section keeps its old height until you lower it: Edit Section, then Row Count, and step it down until the section ends just under the block. The block's last row is as low as it goes.
4. Save, and check the page logged out. On the live page the rows grow to fit the explorer.

Logged in, Squarespace shows the site on its own `*.squarespace.com` address, which is fine for this snippet because it checks the explorer's address, not the page's.

Checked live on an unlisted test page, logged out, 12 Dec 2026: the frame was 784 px tall at 1440 px wide, 684 at 1024, 1055 at 780 and 921 at 375 (phone), with no scroll bar inside and no sideways scroll.

## Layout

| Part | What it holds |
| --- | --- |
| Toolbar | Find, Flow (Auto, Right, Down), View (Fit, −, +), Path (Frame, Clear), Dark, Save as PDF, Help |
| Drawing | The pathway, with an overview map while part of it is off screen. It opens whole if it reads at that size; otherwise at a readable size, starting where the flow starts, with its side edges between boxes. The map takes the corner that hides least |
| Detail sheet | The chosen box: name, full name, description, what it comes from and leads to, structure, lab publications |
| Title block | Title, key, what is selected and credits; printed copies add the sheet number and a row with the source and version |

On a phone the detail sheet becomes a bottom sheet: its head shows the chosen box, and More opens it.

## Help in the app

- Every control has a tooltip with its shortcut. Unavailable controls say why ("Choose a box first").
- First visits get three numbered steps: in the empty detail sheet, and on a phone over the drawing until a box is chosen.
- **?** opens the help: how to read the drawing (arrows, dashed loops, red bars and tables, ↑ and ↓) and, on screens with a keyboard, the shortcuts.
- Gestures that do something other than you may have meant say so: on the lab's page, a scroll over the drawing before clicking it says "Click the drawing, then scroll to zoom"; a one-finger drag on a phone says to tap Explore.

## Workflow

1. Hover a box: its note shows beside it.
2. Click it, or find it by name, full name, or a lab paper's PMID ("PMID 30385548" works too), DOI, title words or author.
3. Read the detail sheet. Drag the molecule to turn it; Pause stops it.
4. Follow the links in the sheet ("Leads to", "Treated by", "Loops back to") to walk the pathway.
5. Save as PDF (or print): page 1 is the sheet with its title block, the pages after it the detail of the chosen box.

## Feature reference

| Feature | Notes |
| --- | --- |
| Tracing | What leads to the chosen box and what follows it stay dark and are drawn heavier; the rest fades to fixed grey that still reads (4.5:1) |
| Treatments | Each red table sits on the step its treatments block; choosing a treatment traces its target |
| Flow | Auto picks right or down, whichever draws larger in the window, and keeps the current flow unless the other is clearly better. On a landscape window it starts with the figure's own left-to-right reading unless down draws at least 20 % larger. A flip re-frames the drawing |
| Opening view | The whole drawing if its lettering reads; otherwise readable size, starting where the flow starts |
| Moving and zooming | Drag to move; scroll, or pinch on a trackpad, to zoom toward the pointer (a mouse notch is about 1.35 times). On the lab's page, scrolling over the drawing moves the page until you click or drag in the drawing, then zooms until the pointer leaves the explorer; a pinch zooms any time. On a phone the lab's page scrolls with one finger as usual: Explore fills the screen with the drawing, where one finger moves it and a pinch zooms, and Done (or Esc) puts it back; while it fills the screen, Tab goes round inside the explorer |
| Overview map | Shows while part of the drawing is off screen; press or drag on it to move there |
| Structure | The box's own protein only, from the entry's first biological assembly: no ligands, ions, water or partner proteins. A box for an assembly draws all of its proteins, one colour each (Inflammasome activation: ten NLRP3 and ten NEK7). A box that names several proteins has a switch above the molecule to show one at a time (TNF-α, IL-1α, C1q). A large entry on a slow link keeps loading as long as it keeps arriving (mTORC1, 2.7 MB, loads in 22 s at 1 Mbit/s); if rcsb.org doesn't start answering within 20 s, or a download stops for 15 s, the sheet says so and offers Try again. Leaving a box calls off its download. On a phone the structure loads when the sheet is opened. The colour key of a several-protein structure names its proteins as the caption does (NLRP3, NEK7) |
| Lab publications | Up to 10, newest first, each with PubMed and DOI links, and a link to the lab's own post where there is one; preprints carry a Preprint tag, say "not yet peer reviewed" and link to PubMed only if PubMed lists them; only papers with Ted M. or Valina L. Dawson as an author |
| Address | The chosen box, flow and theme live in the address (`#sel=MIF&flow=TB`), so a link opens the same view; editing the address in an open tab moves the view too. Each box chosen is a step the browser's Back and Forward buttons move through; Back first closes what is open over the drawing (the help, a phone's detail sheet, Explore), one thing at a time. A link may name a box loosely (`#sel=nlrp3` opens the first NLRP3) |
| Look | The lab site's look (thedawsonlab.org, look A): Lato, Heritage Blue lines and buttons, white and pale-blue bands; molecules sit on the pale band, processes on white; red only for treatments and the bars that block. Lato ships with the app (OFL); α and β come from the next sans, as on the site |
| Dark | White lines on Heritage Blue, like the site's footer; the molecule keeps its white mat |
| Print | Landscape, 10 mm margins, sized to fit both US Letter and A4; a traced path prints as on screen, in blue with the rest in grey |

## An experiment: Hold it back

Open the help (**?**) and press **Try it**. α-Syn has already aggregated, and the drawing's arrows run to Cell death by themselves. Press and hold a treatment and its step closes for as long as you hold it; let go, and it opens again. Hold the pads or the red tables with the mouse, the letters shown on the pads (several at once), or several fingers. With Tab, Enter keeps one held until you press Enter again. Done, Esc or Back puts the drawing back as it was.

- It follows the arrows of this one drawing (`src/lib/tide.ts`) and nothing else. It doesn't model the disease or say how well a treatment works, and it says so on screen.
- It starts after α-Syn aggregation, so the three treatments that act before or on that step are left out.
- NLRP3 inhibitors, drawn in glia and in neurons, are one treatment. While they are held, the arrow from mitochondrial dysfunction to the neuronal inflammasome closes too, because that inflammasome is built from NLRP3 ([Panicker et al. 2022](https://pubmed.ncbi.nlm.nih.gov/35654037/)).
- It is offered only on the explorer's own page, never inside another page's frame. Its code (about 4 KB) loads when it is opened.
- Close earlier work: [Kinesthetic Pathways](https://dl.acm.org/doi/abs/10.1145/2069618.2069624) (2011), a tabletop where a molecule's level stays changed only while you hold its dial.

## Controls

| Control | Does |
| --- | --- |
| Find a box or publication | Finds boxes by name (α, alpha or a all work; accents optional), full name, or a lab publication by PMID, DOI, words from its title, or author. A paper found by author or title is listed once, newest first, with its title and how many boxes list it; choosing it opens the first of them. A box found by a publication opens with that publication marked Found and in view |
| Auto · Right · Down | The direction of the flow |
| Fit · − · + | The whole drawing; zoom out; zoom in |
| Frame | Frames the chosen box's whole path, smaller than readable size if that's what it takes |
| Clear | Clears the path |
| Dark | Switches between blue lines on white and white lines on Heritage Blue |
| Save as PDF | Opens the browser's print dialog, where you choose Save as PDF (or a printer); inside the lab's page it opens the explorer in its own tab first, and where the browser needs a click (Safari), that tab offers a Save as PDF button |
| Open full page | Inside the lab's page only: the explorer in its own tab |

## Keyboard shortcuts

| Key | Does |
| --- | --- |
| `/` | Find a box or publication |
| `F` | Fit the whole drawing |
| `+` `−` | Zoom in and out |
| Arrow keys | Move between boxes: right follows the flow, left goes back, up and down move across (in a downward flow, down follows); dashed loop lines are skipped |
| `Enter` | Choose the focused box |
| `Esc` | Clear the path (first it closes the Save as PDF banner, or leaves Explore or Hold it back) |
| `?` | Help |

Tab reaches the drawing once, on the chosen box or the first box of the flow.

## How it works

- **Text in, drawing out.** The pathway is a short text (`src/data/m124.ts`): one line per box or arrow, `A -> B` leads to, `A -| B` blocks, `[loop]` for an arrow that runs back. `src/graph/parse.ts` reads it.
- **Layout** (`src/graph/layout.ts`) is a port of the Flow Graph applet's engine: layers along the flow, fewer crossings by reordering, then lines routed as smooth curves around the boxes. Treatments that block one step fold into a red table on that step. The engine takes a text-measuring function, so tests run without a browser and give the same layout every time.
- **The drawing** (`src/view/drawingView.ts`) is plain TypeScript writing SVG; React draws only the panels around it.
- **Molecules** come straight from the RCSB PDB as mmCIF when a box is chosen, and are drawn by Molecule Studio's engine (WebGL 2) in its Molecule of the Month style: Illustrate's graded black outlines, flat Goodsell colours and soft crevice shadows. **Atoms** draws every atom as a ball; **Smooth surface** draws Molecule Studio's smooth (Gaussian) surface, built in a worker the first time (0.1 to 6 s for these 25 structures; the slowest are the NLRP3 inflammasome disc and mTORC1) while the atoms stay on screen. The choice is kept from box to box. A structure in more than one colour gets a colour key under it, made by Molecule Studio's legend code: one row per protein, a swatch per chain. One drawing surface serves every box.
- **Honest limits.** The drawing follows the figure as drawn, including arrows a reader might question (see Known limits). Loop arrows are left out of a traced path so a path doesn't spread round a cycle; the detail sheet names where they go instead.

## Known limits

Measured on an M1 Max in Chrome, 12 Dec 2026.

| What | Measured |
| --- | --- |
| Layout of M-124 (50 boxes, 19 treatments, 68 arrows) | 3.0–3.6 ms (best and median of 12, headless Chrome) |
| Crossings in M-124 | 14, in either flow |
| Molecule ready after choosing a box | 0.2–1.9 s (first load of an entry; 5 ms when already loaded) |
| Turning | 60 frames per second |
| Drawing surfaces after 13 proteins | 1 |
| Download | 129 KB (gzip) for the explorer, box texts and paper lists included; 150 KB more for the molecule engine, loaded when a box has a structure, and 11 KB for the surface builder, loaded the first time a smooth surface is asked for |
| Smooth surface, first time for a protein | 0.1–5.9 s across the 25 structures (the NLRP3 inflammasome disc and mTORC1 take longest); the atoms stay on screen meanwhile, and the last 4 surfaces are kept, up to 96 MB in all |
| Print | 1 page (sheet), plus 1–2 pages of detail with a chosen box (MIF 2, PARP-1 3 in all), on Letter and A4 |

- The molecule needs WebGL 2 with float render targets; without it the sheet says so and links to rcsb.org.
- Printing a live molecule is checked in Chrome only. Safari fires `beforeprint` only in the outer page, so print from inside the lab's page opens a new tab. Safari also ignores `print()` that isn't straight after a click, so that tab asks for one click; Safari's own print dialog opening from that click is not tested by automation (Safari's automation window blocks printing).
- Checked in Safari on a simulated iPhone; not yet on real phones and tablets, or in Firefox.
- Arrows a content reviewer flagged as questionable, kept because the figure draws them: mitochondrial dysfunction → AIMP2, and the immune system activation box has no outgoing arrow.
- If the molecule engine's file fails to load (a dropped connection, or a tab left open across an update), the sheet asks for a reload; the rest of the explorer keeps working.

## Development

```bash
npm run dev        # local server
npm run lint       # ESLint, zero warnings
npm test           # Vitest
npm run build      # type-check and build into dist/
npm run preview    # serve dist/
```

| Folder | Holds |
| --- | --- |
| `src/graph/` | Parser, layout engine, text measuring (plain TypeScript, tested) |
| `src/view/` | The SVG drawing and its pointer and keyboard handling; flow facts |
| `src/molecule/` | The turntable controller, the chain lookup, what of an entry to draw (`load.ts`) and the colour key (`legend.ts`), over Molecule Studio's engine |
| `src/data/` | Sheet M-124 and its box content (`m124.content.json`) |
| `src/lib/` | Search, address state, the Back button's steps, embedding, and the running arrows of Hold it back |
| `src/components/` | Toolbar search, hover note, detail sheet, turntable, title block, help, tooltips, Hold it back |
| `vendor/molecule-studio/` | Molecule Studio, as a git submodule |
| `local/` | Scratch scripts and QA notes, not in git |

## License

MIT. See [LICENSE](LICENSE). Box texts and paper lists: The Dawson Lab. Molecular structures: RCSB PDB entries as named on each sheet. The Lato font (by Łukasz Dziedzic) is under the SIL Open Font License 1.1, in [public/fonts/OFL.txt](public/fonts/OFL.txt).
