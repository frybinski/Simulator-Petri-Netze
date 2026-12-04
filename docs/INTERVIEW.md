# Interview guide (draft, not built)

Status: proposal after HANDOVER H147. Nothing here is built.

**Input.** The Petri net of the as-is process is given (assumption of the method), and an interview adds what the net
does not say. **Output.** Proposals for the three files that simulation and domain view run on:

- the JSON net: the given net with data, resources, durations and rules,
- the scenario: load, environment, key figures and variants,
- language and mapping: the domain view.

Every value carries the answer it comes from (H102: no value without a source) and whether it is an estimate
(`estimated`, as in the enrichment of H138). A person confirms a proposal as a whole before it changes anything.

Answers are of four kinds: number with unit, choice, yes/no, and text. A structured answer becomes a value
directly. A text answer is kept as it is; the copilot of the LLM stage (H120) reads it later and proposes values
with the words they come from.

The guide is not tied to production. The examples come from the print shop; another case (an office, a
service, logistics) has other influences and other key figures, or none. Questions 1.5, 3.3 and 3.4 start with
a yes/no ("Does anything from outside affect the process?", "Does a chosen key figure need values of its
own?", "Are there variants to compare?") and are skipped on a no. A question that does not fit the case can be
skipped; nothing is filled then, and the run works without it.

## Part 1: Context

| #   | Question                                                                                       | Answer                                   | Fills                                                           |
| --- | ---------------------------------------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------- |
| 1.1 | What does the business do, and what is the process for?                                        | text                                     | language: domain name, glossary (H102)                          |
| 1.2 | Where does the process take place: rooms, halls, stations?                                     | text                                     | language: decor of the hall                                     |
| 1.3 | Which roles, machines and things take part?                                                    | list of names                            | language: types and pictures                                    |
| 1.4 | In which unit of time do you think about the process: minutes, hours, days?                    | choice                                   | unit of time of the scenario (today unnamed, H145 Festlegung 6) |
| 1.5 | What from outside affects the process (daylight, shifts, opening hours, deliveries), and when? | per influence: name, from, until, period | `providers` and environment places (H145)                       |

## Part 2: As-is process

Part 2 walks through the given net, element by element; the tool shows the element it asks about.

| #   | Question                                                                                                       | Answer                       | Fills                                                    |
| --- | -------------------------------------------------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------- |
| 2.1 | Is a step, a branch or a way back missing in the net?                                                          | text per gap                 | proposed change to the net, checked before it is offered |
| 2.2 | Per place that holds cases: what waits there, and which data does it carry (e.g. order, part, print time)?     | list of fields with type     | schema of the place, documents of the JSON net           |
| 2.3 | Per transition: who or what does it (from 1.3), and how many of them are there?                                | choice, number               | `resources` of the enrichment                            |
| 2.4 | Per transition: how long does it take? Is the number estimated? Does it depend on the data (a field from 2.2)? | number with unit, or a field | `durations`, or a delay expression of the JSON net       |
| 2.5 | Per branch: when does a case take which way?                                                                   | rule or share                | guard of the JSON net, or policy weights                 |
| 2.6 | How many cases are in the process at the start?                                                                | number                       | `cases`                                                  |

## Part 3: Desired simulation

| #   | Question                                                                                                 | Answer                                    | Fills                                          |
| --- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------- |
| 3.1 | What should the simulation answer: throughput, cycle time, waiting, utilisation, energy, something else? | several choices, text                     | which key figures are shown first, `metrics`   |
| 3.2 | How many cases come, how often, regular or at random, and for how long?                                  | number per period, choice                 | arrivals as a rate (H143)                      |
| 3.3 | Which values does a chosen key figure need, e.g. the power of a machine?                                 | number with unit per transition           | `metrics` (energy: watts per transition, H146) |
| 3.4 | Which variants should be compared (one more printer, a longer day, another mix of orders)?               | text, then per variant the changed values | `variants` (still reserved, FA-31)             |
| 3.5 | Which answers are uncertain and should be varied?                                                        | choice from the answers above             | `estimated`, later several seeds or variants   |

The domain view comes from parts 1 and 2 together: the language from the context, the mapping of places and
transitions from the walk through the net.

## Where it lives in the tool (proposal)

A page of its own, "Interview", reached from the header once a net is loaded. On the left the three parts as
steps, in the middle the questions, on the right the net, with the element of the current question marked.
Answers are kept in the browser while typing and can be saved and loaded as a file `*.interview.json`, bound to
the hash of the net like a mapping. Nothing leaves the machine (R-3).

"Make a proposal" turns the structured answers into an enrichment and opens the existing proposal with confirm
and discard (H138). That works without an LLM for resources, durations, cases, arrivals, and, where they
were asked, environment and the values of key figures.

The copilot comes once the LLM stage is built (H120: cloud with consent per call, or local). Its main place is
a sidebar on the simulation page, next to assumptions and key figures: there a person says a change in words
("a third printer", "sunset at 22") and gets a proposal, confirmed or discarded as a whole like any other. On
the interview page it helps at two points: it reads text answers and proposes values with their source, and it
asks follow-up questions where an answer is missing or contradicts the net.
