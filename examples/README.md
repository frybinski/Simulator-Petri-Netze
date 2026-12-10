# Examples

The example nets of the acceptance (section 9 of the order). Licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The page offers and opens `druckerei-daten.json` alone. With `?examples=all` at the end of its address
its menu offers all of them, and it opens with `druckerei.json`. The interview page offers B1 without its
scenario and enrichment, the as-is process before the interview (H149).

| No. | File                    | Content                                                                                                    |
| --- | ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| B1  | `druckfertigung.wfn`    | Print production with a loop for misprints; `druckfertigung.scenario.json` adds three cases and an arrival |
| B2  | `folge.wfn`             | Sequence of two steps                                                                                      |
| B3  | `verzweigung.wfn`       | Choice with merge                                                                                          |
| B4  | `nebenlaeufigkeit.wfn`  | Split into two concurrent branches with join                                                               |
| B5  | `verklemmung.wfn`       | Not sound: deadlock                                                                                        |
| B6  | `doppelte-endmarke.wfn` | Not sound: two tokens in the end place                                                                     |
| B7  | `ressourcen.pnml`       | Resources: circulating pallets and a machine as capacity                                                   |
| B8  | `zwanzig-zweige.wfn`    | Split into 20 concurrent branches with two stations each: soundness is not decided within the limits       |
| B9  | `reklamation.pnml`      | Handling of complaints: two concurrent checks, a choice of three ways, a way back. For trying the upload   |

`druckfertigung.language.json` and `druckfertigung.mapping.json` are a language and a mapping for B1, written by
hand. They put a picture of faces on every footprint (an order desk, a 3D printer, a robot arm, a measuring
portal, a bin, cartons on a pallet) and give the objects two looks: an order until it is printed, a part
after that. The page opens B1 with them.

`druckfertigung.enrichment.json` is what an interview adds to B1, written by hand: four resources with
their number, how long the five steps take, four orders in the morning and two more at noon, each value
with the sentence of the interview it comes from or marked as an estimate. The menu entry "Vorschlag aus
dem Interview zu B1" loads B1 and proposes it. The format is described in `docs/FORMATS.md`.

`druckfertigung.interview.json` (C1) holds the answers of an interview for B1, written by hand: the same
resources and durations as the enrichment, the arrivals as a rate, the sun from 6 to 20 of every 24 hours
for the printing step, and 250 W for it, and two scenarios to test: "Dritter Drucker" (3 printers) and
"Doppelte Last" (8 cases at the start); all sentences are invented, the scenarios and their words too. Load it,
open the interview and make a proposal.

`druckerei.json` is B1 with one more place per resource, each with one token per server: "Annahme frei"
(1), "Drucker frei" (2), "Roboter frei" (1) and "Prüfstation frei" (1, for both results of the check). A
firing takes a token and gives it back with its delay, so two orders are printed at once and the others
wait. Every step has a delay in the net: accepting 2 units of time, printing 8, removing 3, the check 2.
So several stations work at the same time. `druckerei.mapping.json` uses the language of
B1. The page opens with this example. `sortierung.scenario.json` gives the sorting hall delays and
parcels that arrive over time, and one variant, "Dritter Scanplatz" (3 scan places instead of 2; invented).

`lieferung.json`, `substruktur-entfernen.json`, `substruktur-einfuegen.json` and `druckerei-daten.json` are
JSON nets, the examples J1 to J3 of the order for stage B. `lieferung.json` is the net of figures 8.9 and
8.10 of Fritsch, A.: Nachhaltiges Geschäftsprozessmanagement mit JSON-Netzen, 2025 (DOI
10.5445/IR/1000178542, CC BY-SA 4.0), with the readings of the order; its schemas are added here. The two
small nets remove a part from a token and insert one into a token. `druckerei-daten.json` is the print
shop with data: an order says how long its part prints and how often it fails, and the check decides by
that; `druckerei-daten.mapping.json` gives it the names and pictures of the print shop. Each has a scenario; `druckerei-daten.scenario.json` lets two more orders arrive at time 6, as
documents. It also has a sun, an environment place filled by the provider `daylight` (from 6 until 20 of
every 24, read as hours): a print starts only while the sun shines. Its scenario also says that a print uses 250 W (an assumption of ours), so the key figures show the energy and how much of it is grid power, used while the sun does not shine.

`sortierung.json` is not part of the acceptance: a sorting hall with a scanner of two places and a choice of
three lanes, each with a buffer and a gate. `sortierung.language.json` brings a parcel as an emoji and four
pictures of faces: a scan arch, a sorter, a gate with a roller shutter (one type for the three gates) and
the back of a lorry at the ramp. `sortierung.mapping.json` names the lanes and adds scenery: shelves, a
walkway, a scale.
