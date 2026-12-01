# Examples

The example nets of the acceptance (section 9 of the order). Licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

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

`druckfertigung.language.json` and `druckfertigung.mapping.json` are a language and a mapping for B1, written by
hand. They put a picture of faces on every footprint (an order desk, a 3D printer, a robot arm, a measuring
portal, a bin, cartons on a pallet) and give the objects two looks: an order until it is printed, a part
after that. The page opens B1 with them.

`druckfertigung.dauer.scenario.json` is the same scenario with durations: the run counts time, printing
takes 8 units, and firings overlap. The page opens B1 with it. `sortierung.scenario.json` does the same
for the sorting hall, with parcels that arrive over time.

`sortierung.json` is not part of the acceptance: a sorting hall with a scanner of two places and a choice of
three lanes, each with a buffer and a gate. `sortierung.language.json` brings a parcel as an emoji and four
pictures of faces: a scan arch, a sorter, a gate with a roller shutter (one type for the three gates) and
the back of a lorry at the ramp. `sortierung.mapping.json` names the lanes and adds scenery: shelves, a
walkway, a scale.
