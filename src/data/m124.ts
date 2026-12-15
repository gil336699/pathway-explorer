// Sheet M-124: pathways of neurodegeneration in Parkinson's disease and therapeutics.
// Transcribed from Gil Chen's updated pathway diagram (12 Dec 2026), which redraws and extends Fig. 4 in Park H,
// Kam TI, Dawson VL, Dawson TM, Nat Rev Neurol 21, 32-47 (2025). Against that figure it adds pathologic
// alpha-synuclein (made by aggregation, seeding more of it, and passed on through LAG3 to microglia), the
// NOD2 -> RIPK2 step in microglia, and the reactive astrocytes' route to cell death through released lysosomal
// contents, low pH and Asic1. Pathologic alpha-synuclein -> NOD2 -> RIPK2 -> microglia activation runs in the
// order of the lab's 2024 preprint (doi 10.1101/2024.02.19.580982), not after microglia activation as the
// diagram draws it (Gil, 12 Dec 2026); alpha-synuclein now leads to aggregation; it drops the Parkin or PINK1
// activators treatment (Gil, 12 Dec 2026). Nitrative stress -> PARP-1, dropped on 12 Dec, is back (Gil, 15 Dec 2026).
// Mitochondrial dysfunction and nitrative oxidative stress, drawn twice in the figure, are one node each here, so
// the loops close.
// Format: see src/graph/parse.ts.

export const SHEET = {
  id: "M-124",
  title: "Pathways of neurodegeneration in Parkinson's disease and therapeutics",
  source: "After Gilbert Chen's updated diagram of Fig. 4 in Park, Kam, Dawson and Dawson, Nat Rev Neurol 2025",
  sourceUrl: "https://doi.org/10.1038/s41582-024-01043-w",
} as const

export const M124 = `# M-124 Pathways of neurodegeneration in Parkinson's disease and therapeutics
# After Gil Chen's updated pathway diagram (12 Dec 2026), itself after Fig. 4 in Park H, Kam TI, Dawson VL, Dawson TM, Nat. Rev. Neurol. 21, 32-47 (2025)

# Causes
Autosomal dominant PD [text, g=cause]
α-Syn mutations [text, g=cause]
Sporadic PD [text, g=cause]
Age [text, g=cause]
GBA mutations [text, g=cause]
α-Syn~p [mol, sub=p-Y39, g=cause]
α-Syn [mol, g=cause]
α-Syn aggregation [hub, g=shared]
Pathologic α-Syn [text, g=cause]
Lag3 [mol, sub=cell-to-cell transmission, g=cause]
Cell death [hub, g=shared]

Autosomal dominant PD -> α-Syn mutations
α-Syn mutations -> α-Syn aggregation
Sporadic PD -> α-Syn
Age -> α-Syn
GBA mutations -> α-Syn
α-Syn~p -> α-Syn
α-Syn~p -> α-Syn aggregation
α-Syn -> α-Syn aggregation
α-Syn aggregation -> Pathologic α-Syn
Pathologic α-Syn -> α-Syn aggregation [loop]
Pathologic α-Syn -> Lag3

# Shared steps, merged into one node each (the figure draws each one twice)
Nitrative oxidative stress [text, g=shared]
Mitochondrial dysfunction [text, g=neuron]

α-Syn aggregation -> Nitrative oxidative stress
α-Syn aggregation -> Mitochondrial dysfunction
Mitochondrial dysfunction -> Nitrative oxidative stress
Nitrative oxidative stress -> α-Syn [loop]
Nitrative oxidative stress -> α-Syn aggregation [loop]
Nitrative oxidative stress -> c-Abl
Nitrative oxidative stress -> PARP-1
PAR -> Mitochondrial dysfunction [loop]
NRF-1 -> Mitochondrial dysfunction [loop]
Mitochondrial dysfunction -> AIMP2
Mitochondrial dysfunction -> Inflammasome activation~n

# Glia and immune routes
Immune system activation [text, g=glia]
Microglia activation [text, g=glia]
NOD2 [mol, g=glia]
RIPK2 [mol, up, g=glia]
TNF-α, IL-1α, C1q [mol, up, g=glia]
Neurotoxic reactive astrocytes [text, g=glia]
Release lysosomal contents [text, g=glia]
pH [text, down, g=glia]
Asic1 activation [text, g=neuron]
cGAS [mol, up, g=glia]
STING [mol, up, g=glia]
Interferon response [text, up, g=glia]
NLRP3~g [mol, up, g=glia]
Inflammasome activation~g [text, g=glia]
ASC~g [mol, up, g=glia]
Caspase-1~g [mol, up, g=glia]
IL-1β [mol, up, g=glia]

α-Syn aggregation -> Immune system activation
α-Syn aggregation -> Microglia activation
Lag3 -> Microglia activation
α-Syn aggregation -> cGAS
α-Syn aggregation -> NLRP3~g
Pathologic α-Syn -> NOD2
NOD2 -> RIPK2
RIPK2 -> Microglia activation
Microglia activation -> TNF-α, IL-1α, C1q
TNF-α, IL-1α, C1q -> Neurotoxic reactive astrocytes
Neurotoxic reactive astrocytes -> Release lysosomal contents
Release lysosomal contents -> pH
pH -> Asic1 activation
Asic1 activation -> Cell death
cGAS -> STING
STING -> Interferon response
Interferon response -> Cell death
NLRP3~g -> Inflammasome activation~g
Inflammasome activation~g -> ASC~g
ASC~g -> Caspase-1~g
Caspase-1~g -> IL-1β
IL-1β -> Cell death

# Neuronal routes: mTORC1
TSC1 + TSC2 [mol, g=neuron]
TSC2 [mol, down, g=neuron]
mTORC1 [mol, up, g=neuron]
Endolysosomal dysfunction [text, g=neuron]
Abnormal protein translation [text, g=neuron]

α-Syn aggregation -> TSC1 + TSC2
TSC1 + TSC2 -> TSC2
TSC2 -> mTORC1
mTORC1 -> Endolysosomal dysfunction
mTORC1 -> Abnormal protein translation
Endolysosomal dysfunction -> Cell death
Abnormal protein translation -> Cell death

# Neuronal routes: c-Abl, Parkin and parthanatos
c-Abl [mol, up, g=neuron]
Parkin~p [mol, up, sub=p-Y143, g=neuron]
Parkin [mol, down, g=neuron]
AIMP2 [mol, up, g=neuron]
PARP-1 [mol, up, g=neuron]
PAR [mol, g=neuron]
AIF [mol, g=neuron]
MIF [mol, g=neuron]
PARIS [mol, up, g=neuron]
PGC-1α [mol, down, g=neuron]
NRF-1 [mol, down, g=neuron]
NLRP3~n [mol, up, g=neuron]
Inflammasome activation~n [text, g=neuron]
ASC~n [mol, up, g=neuron]
Caspase-1~n [mol, up, g=neuron]

c-Abl -> Parkin~p
c-Abl -> α-Syn~p [loop]
Parkin~p -> Parkin
Parkin -> AIMP2
Parkin -> PARIS
Parkin -> NLRP3~n
AIMP2 -> PARP-1
PARP-1 -> PAR
PAR -> AIF
AIF -> MIF
MIF -> Cell death
PARIS -> PGC-1α
PGC-1α -> NRF-1
NLRP3~n -> Inflammasome activation~n
Inflammasome activation~n -> ASC~n
ASC~n -> Caspase-1~n
Caspase-1~n -> Cell death

# Drugs: each blocks one step (red T-bars in the figure)
α-Syn reduction [drug]
Pathologic α-Syn immunotherapy [drug]
α-Syn aggregation inhibitors [drug]
Lag3 inhibitors [drug]
GBA modulators [drug]
Inhibitors of microglia activation [drug]
GLP-1 receptor agonists [drug]
NOD2 inhibitors [drug]
RIPK2 inhibitors [drug]
Asic1 inhibitor [drug]
cGAS inhibitors [drug]
NLRP3 inhibitors~g [drug]
mTORC1 inhibitors [drug]
Irisin [drug]
c-Abl inhibitors [drug]
PARP inhibitors [drug]
MIF nuclease inhibitors [drug]
PARIS inhibitors [drug]
NLRP3 inhibitors~n [drug]

α-Syn reduction -| α-Syn
Pathologic α-Syn immunotherapy -| Pathologic α-Syn
α-Syn aggregation inhibitors -| α-Syn aggregation
Lag3 inhibitors -| Lag3
GBA modulators -| GBA mutations
Inhibitors of microglia activation -| Microglia activation
GLP-1 receptor agonists -| Microglia activation
NOD2 inhibitors -| NOD2
RIPK2 inhibitors -| RIPK2
Asic1 inhibitor -| Asic1 activation
cGAS inhibitors -| cGAS
NLRP3 inhibitors~g -| NLRP3~g
mTORC1 inhibitors -| mTORC1
Irisin -| Endolysosomal dysfunction
c-Abl inhibitors -| c-Abl
PARP inhibitors -| PARP-1
MIF nuclease inhibitors -| MIF
PARIS inhibitors -| PARIS
NLRP3 inhibitors~n -| NLRP3~n
`
