# Interview guide

Status: the guide is a proposal after HANDOVER H147; the page and the proposal from the structured answers are
built (H148, see the end). The copilot is not.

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

| #   | Question                                                                                                 | Answer                                 | Fills                                          |
| --- | -------------------------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------------------------------- |
| 3.1 | What should the simulation answer: throughput, cycle time, waiting, utilisation, energy, something else? | several choices, text                  | which key figures are shown first, `metrics`   |
| 3.2 | How many cases come, how often, regular or at random, and for how long?                                  | number per period, choice              | arrivals as a rate (H143)                      |
| 3.3 | Which values does a chosen key figure need, e.g. the power of a machine?                                 | number with unit per transition        | `metrics` (energy: watts per transition, H146) |
| 3.4 | Which variants should be compared (one more printer, a longer day, another mix of orders)?               | yes/no; on yes 3.4a: up to 5 scenarios | `variants` of the scenario (FA-31, H170)       |
| 3.5 | Which answers are uncertain and should be varied?                                                        | choice from the answers above          | `estimated`, later several seeds or variants   |

The domain view comes from parts 1 and 2 together: the language from the context, the mapping of places and
transitions from the walk through the net.

## Where it lives in the tool

Built (H148, `packages/commands/src/interview.ts`, `packages/web/src/interview.tsx`):

- A header button "Interview" opens a page in place of the views and the column, in the basic and the expert
  mode. While another net is open, the page offers B1 as the example of an as-is process (H149). On the left the three parts as steps, in the middle the questions of the part, on the right the net
  view, read-only. In part 2 the questions of each element stand in a group named after the element, and the
  element is marked in the net view while a field of its group has the focus. On a narrow screen the steps
  are tabs and the net view is left out.
- Questions 1.5, 2.1, 3.3 and 3.4 start with yes/no; the follow-up shows on yes. What the net says already
  (a resource, a delay) is shown as "In the net: ..." and not asked. A duration is labelled with the unit of
  1.4; nothing is converted. Every structured answer has a small field for the person's own words.
- The answers are kept in the application state (`interview.set`), in a draft in the browser per net hash, and
  can be saved as `<net>.interview.json` (format in `docs/FORMATS.md`) and loaded like a mapping.
- "Make a proposal" turns the structured answers into an enrichment (`enrichmentFromInterview`) and proposes it
  with `change.propose`, as a loaded enrichment file is: it is confirmed or discarded as a whole (H138).
  Values: resources (2.3), durations (2.4), cases (2.6), arrivals (3.2), an influence from outside (1.5) and
  the power of steps (3.3). For a JSON net only resources, durations and the power; its cases and arrivals
  are set in the assumptions, its influence is a place of its own.
- "Make a JSON net" (H171), next to "Make a proposal", proposes the conversion of a simple net into a JSON net
  with the enrichment of the current answers (a plain conversion if there are none) and returns to the
  simulation page; it needs no language model. It is disabled for a JSON net, with the reason in its title. The
  proposal column first says in two sentences what happens, then the values as for an enrichment. Resources
  become places of empty documents like every token; named documents, data per case and guards are not built.
- Question 1.5 is structured (H153). Its follow-up has a name, from, until, a period (whole numbers, in the
  unit of 1.4, not converted) and the steps that depend on it, chosen from the steps of the net. It becomes a
  provider `daylight` and a new place `u_<name>` that the named steps read. Deviation from FC-50: the place
  is not left without arcs, because the structure analysis then finds no path from start to end and the
  domain view is lost; each named step reads it with an arc in and an arc out (a self-loop), and the place
  holds one token, so the structure takes it for a capacity. The provider sets the real marking in the run.
  An influence without a step is not proposed. One influence per interview.
- Question 3.3 is structured: its follow-up is the power in watts per step, in a group per step as in
  part 2. It becomes the metric `energy`; if an influence is proposed, its place is the supply.
- What the scenario says already is shown ("In the scenario: ...") and not asked: a provider for 1.5, a
  metric for 3.3.
- Question 3.4 stays yes/no. Its follow-up 3.4a is structured: a list of scenarios (at most five), each with a
  name, the person's words and a list of changes. A change is an assumption chosen from a select, with its
  value now beside it, and its new value. The assumptions offered are those the net will have after "Vorschlag
  erzeugen" (the same ids the column shows once it is confirmed). They become `variants` of the proposal
  with the words as source (else `Interview 3.4`). A change whose assumption is gone (because another answer
  changed) is shown as such and left out; so is a scenario without a name or without a valid change.
- Answers that no file takes yet (text answers, 1.4 beyond the label, 2.1, 2.5, 3.1, 3.5) are
  only stored, for the copilot. Texts in `1.5a` and `3.3a` of older drafts are ignored.

Not built: key figures other than energy, several influences, scenarios that change the net, the schema of 2.2, any LLM.

The copilot comes once the LLM stage is built (H120: cloud with consent per call, or local). Its main place is
a sidebar on the simulation page, next to assumptions and key figures: there a person says a change in words
("a third printer", "sunset at 22") and gets a proposal, confirmed or discarded as a whole like any other. On
the interview page it helps at two points: it reads text answers and proposes values with their source, and it
asks follow-up questions where an answer is missing or contradicts the net.
