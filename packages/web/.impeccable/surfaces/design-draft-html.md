---

version: 1
slug: "design-draft-html"
primary_target: "design/draft.html"
related_targets: []
---

# Workspace of the simulator (design draft, UI-13)

Scope: the one page of the web application: header, domain view, net view, run bar, collapsible tabs.
Visitor mode: Operate.

Audience and job: the researcher steps through a run at a desk; domain experts follow the same run on a
projector. Task: load a net, run it, see where objects wait and move, compare with the net.
Content: example B1 (print production) with real labels; every number on screen comes from a run.
Constraints: UI-01 to UI-12 of the order; no external fonts or scripts; usable at 400 px.

Unresolved: name of the tool; whether Fabian accepts accent and typeface (E-5).

## Direction contract

THESIS: One run, two readings, one marker colour. The accent is the "Markierung": it touches only what is
marked (objects and tokens in motion, enabled transitions, the selection, the one primary action).
Refused: the developer-tool arrangement of panels in boxes with a toolbar of equal buttons.

OWN-WORLD: A hall seen from above, drawn like the legend of a plant layout. Faintly violet neutral paper,
a ground around the net, belts on which objects queue, stations as outlined blocks with their label and
fields inside, lanes around the branches of a choice, a deep magenta marker (light #af0f6f, dark #f272b0). Atkinson Hyperlegible Next for the interface, its Mono for ids and data.
Hairlines and spacing separate regions; there are no shadows and no cards.

STORY: The viewer sees objects wait and move through stations, understands that the picture is the net,
and steps, plays or fires by hand.

FIRST VIEWPORT: Header 44 px. The domain view of B1 fills the workspace, centred, drawn large enough to
read from the back row; the net view docks to its right at 42 % when switched on. Run bar 48 px below
with the play button as the only filled control. Tab row collapsed at the bottom.

FORM: plan legend with a transport bar. seed: none (pinned) "neutrale Flächen, eine Akzentfarbe für
Auswahl und Hervorhebung", "Trennung über Abstand und dezente Linien statt über Kästen und Schatten",
"Akzentfarbe, Schrift und Standarddarstellung je Idiom: Vorschlag des Agenten im Gestaltungsentwurf".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
