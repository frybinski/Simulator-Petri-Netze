# HANDOVER

Stand: 12.12.2026 · Aufträge: `Auftrag_Simulator_Ausbaustufe_A_2026-11-27.md`, `AUFTRAG_B.md`, `AUFTRAG_C.md`; Ziel im Entwurf mit MVP: `ZIEL.md` (H169) · Fertig: AP0 bis AP6, BP0 bis BP6, CP0, CP1, CP2, CP3, CP4; MVP Schritt 1: Szenarien mit Namen (H170); MVP Schritt 2: JSON-Netz aus einfachem Netz und Interview, ohne Sprachmodell (H171); MVP Schritt 3: Daten je Fall und Regeln aus dem Interview durch ein Sprachmodell, als Vorschlag mit Fundstellen (H173), mit Zusammenführen über die Nummer des Falls und Namen der Ressourcen (H174); Probelauf des ganzen Wegs ab PNML (H175); Startseite mit Hochladen und Leiste durch die vier Schritte (H176); eigene Seite „Ergebnis“ für den Vergleich der Szenarien und ein klares Ende des Interviews (H177); Auslastung in der Zeit, in der gearbeitet werden kann (H178); begonnene Arbeit ruht außerhalb eines Einflusses (H179); Simulationskonzept für JSON-Netze im Entwurf: `SIMULATIONSKONZEPT.md` (H180), Grundlagen für die Herleitung: `SIMULATIONSKONZEPT_GRUNDLAGEN.md`; Kern der Engpass-Anzeige: wo Objekte warten und warum (H181); bewegte Fachsicht im Werkzeug: Zeitleiste, Gründe des Wartens, ruhende Arbeit (H182), Bewegung beim Abspielen (H183), jeder Auftrag gleitet einzeln (H184); MVP Schritt 4: viele Läufe je Szenario mit Mittelwert und Spanne (H172) ·
Nächster Schritt: Stufe C weiterbauen mit CP5 (H151, Berichte: CP0 in H152 und H154, CP1 in H153, CP2 in H155, CP3 und CP4 in H162, Ergebnis erst am Ende in H163, als Band über den Sichten mit Vergleich der Läufe in H168, der Vergleich der Szenarien seit H177 auf eigener Seite; L-C6 entschieden in H154). Abnahme von Stufe B, der Leiste zur Auswahl (H133 bis H135), des Vorschlags zu den Annahmen (H136, mit der Berichtigung H137), der Anreicherung aus dem Interview (H138 und H139, Beispiel „Vorschlag aus dem Interview zu B1“), der Ankünfte als Annahme (H140), des Ergebnisses des Laufs mit Vergleich (H141), des Basis- und Expertenmodus (H142) der Ankünfte als Rate, auch im JSON-Netz (H143, ersetzt die Felder aus H140) der Seite mit nur einem Beispiel (H144) und der Sonne in der Druckerei mit Daten (H145) und der Energie dazu (H146) sowie des Vorschlags zum Interview (H147, `docs/INTERVIEW.md`) und der Seite dazu (H148) mit B1 als Beispiel dort (H149) durch Fabian, auf der Seite anzusehen. Berichte zu Stufe B: H127 (BP0), H131 (BP4), H132 (BP5 und BP6). Zu bestätigen: die eigene Ausgabe von Jsonnet aus H127 und die Lesart L-7 aus H128. Offen bleibt die Abnahme der Fachsicht im neuen Stil (H108 bis H114, Abschnitt 9) und der Regeln für Zeit und Dauer (H115 bis H123). Berichte: Abschnitte 5, 7 und 8.

## 1 Stand je Arbeitspaket

| AP                                                        | Stand  | Inhalt                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AP0 Gerüst                                                | fertig | Repository mit npm-Workspaces, Pakete nach H2, ein Prüflauf (`npm run check`), Schnittstelle des Kerns mit Vertragstest, Schemata unter `docs/schemas/`, `docs/ARCHITECTURE.md`, `docs/FORMATS.md`                                                                                                                                                                                                                       |
| AP1 Modell, Formate, Kern, Ablaufsteuerung, Kommandozeile | fertig | FA-01 bis FA-05, FA-10 bis FA-13, FA-20 bis FA-27, FA-30 bis FA-32, FA-40 bis FA-45, FA-60 bis FA-62, FA-64. `validate` (FA-60) läuft mit den Prüfungen, die es schon gibt: Wohlgeformtheit (FA-50) und Workflow-Netz (FA-51)                                                                                                                                                                                            |
| AP2 Prüfungen                                             | fertig | FA-50 bis FA-54 als Bausteine am Erweiterungspunkt „Prüfung“: `wellformed`, `workflow`, `soundness`, `boundedness`. Erreichbarkeitsgraph mit Grenzen als Optionen. Beispiel B8                                                                                                                                                                                                                                           |
| AP3 Befehle und Änderungssätze                            | fertig | FA-100 bis FA-105 ohne Oberfläche im Paket `commands`: Zustand der Anwendung, 20 Befehle als Daten mit Schema, Verzeichnis (`docs/schemas/commands.json`), Rückgängig und Wiederholen, Änderungssätze mit Vorschau                                                                                                                                                                                                       |
| AP4 Oberfläche mit Netzsicht                              | fertig | Entwurf nach UI-13 abgenommen (Abschnitt 6). Webanwendung mit React im Paket `web`: Arbeitsbereich, Netzsicht als Baustein am Erweiterungspunkt „Sicht“, Leiste für den Lauf, fünf Reiter, Meldungsleiste, Prüfungen in einem Worker, Texte in Deutsch und Englisch (UI-01 bis UI-12, FA-106, NF-02 bis NF-06). Bericht in Abschnitt 7                                                                                   |
| AP5 Strukturanalyse                                       | fertig | FA-70 bis FA-74 im Paket `structure`: Eingangsregel, Knotenarten mit Vermerken, Zerlegung, Idiome, Strukturbericht. `analyze`. Erwartete Berichte für B1 bis B7 unter `tests/golden/structure`                                                                                                                                                                                                                           |
| AP6 Fachsicht                                             | fertig | Im Paket `domainview`: Standardsprache, generische Abbildung, Sprache und Abbildung als Dateien mit Prüfung, Geometrie, Ansicht als Funktion, Animation als Bewegungen, Protokoll (FA-80 bis FA-85, FA-90 bis FA-92, FA-94, FA-95). Im Paket `web`: die Fachsicht als Sicht mit Zeichnung, Animation, Darstellungsmodi (FA-93), Auswahl in beiden Richtungen (FA-96) und Vorschau einer Änderung. Bericht in Abschnitt 8 |

## 2 Wie geprüft wurde

- `npm run check` läuft Stil (Biome), Typen (zweimal `tsc`, einmal nur die Kernpakete ohne DOM und Node)
  und Tests (Vitest) in einem Lauf. Stand: 922 Tests, alle grün.
- `npm run test:browser` baut Kern, Formate und Ablaufsteuerung zu einem Skript, lädt es in eine Seite und
  vergleicht die dort berechneten Ereignisströme per Prüfsumme mit `tests/golden/streams`. Stand: 63 bestanden, 2 übersprungen, grün in
  Chromium. Firefox und WebKit waren in der Arbeitsumgebung nicht installiert, der Test überspringt sie
  dann (H18).
- Gegenprobe: Eine von Hand geänderte erwartete Datei lässt den Browser-Test fehlschlagen.
- Derselbe Lauf prüft die Abnahme von AP4 und der Fachsicht aus AP6 an der gebauten Webanwendung in
  Chromium (`tests/browser/app.test.ts`, 24 Tests): öffnen, bedienen, eigene Dateien laden, Änderung mit
  Vorschau in beiden Sichten, Prüfungen im Worker mit Abbruch, 400 Pixel im dunklen Schema, Merken ohne
  Cookie, derselbe Lauf und die Auswahl in beiden Sichten, Sprache und Abbildung mit verworfenem Eintrag,
  besetzte Station bei getrenntem Start und Ende, Darstellungsmodi, Netz ohne Fachsicht, alle 15
  Beispiele ohne Fehler auf der Seite, und dass keine Anfrage an einen anderen Server geht.
- Angesehen: 83 Bildschirmfotos der gebauten Anwendung unter `docs/screens` (hell und dunkel, breit und
  schmal, Deutsch und Englisch). Neu erzeugen: `npm run build`, dann `node packages/web/shoot.ts`. Das
  Ansehen hat zwei Fehler gefunden, die kein Test gemeldet hatte (H91, H92).
- Die Tests fanden einen Fehler in der Ablaufsteuerung, der behoben ist: Beim Zurückgehen wurde der Zustand
  des Zufallsgenerators nach statt vor der Auswahl gesichert. Der Test „steps back any number of times“
  deckt das ab.
- Erwartete Ausgaben: 29 Ereignisströme (sieben Beispiele mal vier Schaltpolitiken, dazu das Szenario mit
  Zugang), sieben Strukturberichte, fünf Schemata und das Verzeichnis der Befehle. Sie ändern sich nur mit
  `npx vitest run -u` als bewusstem Schritt mit H-Punkt.

## 3 Bibliotheken

Geprüft an der npm-Registry am 27.11.2026. Laufzeitabhängigkeiten gibt es sieben: zwei im Kern, fünf in der Oberfläche.

| Bibliothek                                                        | Zweck                                                     | Lizenz     | Pflegezustand                     | Größe                                                                                                                   | Begründung                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------- | --------------------------------------------------------- | ---------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `typebox` 1.4.7                                                   | JSON-Schemata, daraus Typen und Prüfung                   | MIT        | aktiv, letzte Änderung 12.11.2026 | 1,5 MB entpackt, keine Abhängigkeiten                                                                                   | Eine Definition liefert Schema, TypeScript-Typ und Prüfung. Das vermeidet doppelte Pflege bei Netz, Szenario, Ereignisstrom und Optionen der Bausteine. Alternative Ajv: nur Prüfung, Typen wären getrennt zu pflegen                                        |
| `@xmldom/xmldom` 0.9.12                                           | XML für PNML                                              | MIT        | aktiv, letzte Änderung 23.08.2026 | 440 kB entpackt, keine Abhängigkeiten                                                                                   | Läuft ohne DOM und Node und liefert die Zeile je Element, die FA-05 verlangt. Alternativen: `saxes` (ISC, seit 2022 ohne Veröffentlichung), `fast-xml-parser` (MIT, 1,3 MB, sechs Abhängigkeiten, keine Zeilen)                                              |
| `react`, `react-dom` 19.3.1                                       | Oberfläche                                                | MIT        | aktiv, letzte Änderung 26.11.2026 | zusammen rund 8 MB entpackt, in der gebauten Seite rund 300 kB                                                          | Vorgabe des Auftrags (R-7, E-3)                                                                                                                                                                                                                              |
| `@dagrejs/dagre` 3.1.4                                            | Anordnung der Netzsicht in Schichten                      | MIT        | aktiv, letzte Änderung 24.11.2026 | 1,4 MB entpackt, eine Abhängigkeit (`@dagrejs/graphlib`, MIT), in der gebauten Seite rund 60 kB                         | Legt lange Kanten über Zwischenpunkte und hält Kreuzungen klein, ohne Zufall. 500 Knoten in rund 200 ms. Alternative `elkjs`: EPL-2.0, 8 MB. Eine eigene Schichtung wäre kürzer, führt lange Kanten aber durch Knoten                                        |
| `@fontsource-variable/atkinson-hyperlegible-next`, `…-mono` 5.3.0 | Schrift, mitgebaut                                        | OFL-1.1    | aktiv                             | 52 kB für die lateinischen Schnitte                                                                                     | siehe H49                                                                                                                                                                                                                                                    |
| `@anthropic-ai/sdk` 1.17.0                                        | Aufruf der Messages API für den Weg über die Cloud (H155) | Apache-2.0 | aktiv (Anbieter selbst)           | 19,9 MB entpackt; als eigener Teil der gebauten Seite 410 kB (89 kB gepackt), geladen erst beim ersten Aufruf der Cloud | Setzt den Kopf `anthropic-dangerous-direct-browser-access` mit `dangerouslyAllowBrowser`, bildet Fehler als Klassen ab und prüft die Parameter. Das Skript der Seite wächst durch CP2 nur um den eigenen Code (836 kB auf 853 kB, gepackt 251 kB auf 257 kB) |

Entwicklung: TypeScript 7.0.2 (Apache-2.0), Vite 8.4.0 (MIT), Vitest 5.1.2 (MIT), Biome 2.6.9 (MIT oder
Apache-2.0), Playwright 1.63.0 (Apache-2.0, nur für den Browser-Test), `@types/node` 22, `@types/react`
und `@types/react-dom` 19.

Größe der gebauten Webanwendung (`packages/web/dist`, 800 kB mit Schriften): ein Skript mit 627 kB (199 kB gepackt), der Worker für die Prüfungen mit 96 kB, das Stylesheet mit 17 kB. Einzeln gebaut messen React
rund 300 kB (76 kB gepackt), TypeBox 208 kB (42 kB), xmldom 104 kB (32 kB) und dagre 61 kB (18 kB); der
eigene Code ist der kleinste Teil. TypeBox ist damit nach React der größte Brocken. Kleiner ginge es mit
vorab übersetzten Prüfungen; das lohnt erst, wenn die Ladezeit stört (H81).

## 4 Annahmen und Abweichungen (H-Punkte)

Alle Punkte sind offen, bis Fabian sie bestätigt oder ändert.

**Gerüst**

- **H1 Name.** Das Repository heißt `Simulator-Petri-Netze` und nicht `petri-simulator` (E-1), weil es so
  angelegt war. Die Pakete heißen `@petri/…` und sind privat. Als Werkzeugkennung in PNML dient
  `petri-simulator`. Ein späterer Name ändert diese drei Stellen.
- **H2 Pakete.** Angelegt sind die acht Pakete, die AP0 und AP1 füllen: `model`, `formats`, `kernel-api`,
  `kernel-pt`, `scenario`, `engine`, `checks`, `cli`. `commands`, `structure`, `domainview` und `web`
  entstehen mit ihrem Arbeitspaket. Leere Pakete hätten nichts geprüft.
- **H3 Werkzeuge.** TypeScript 7 und Biome statt ESLint. `typescript-eslint` 8.74 unterstützt TypeScript
  nur unter 6.1. Biome prüft Stil und Format in einem Werkzeug. Biome kennt keine Regel für
  `Math.random`; diese Vorgabe aus R-4 prüft ein Test (`tests/docs.test.ts`). Uhr, DOM und Node hält die
  Typprüfung der Kernpakete und Biome fern.
- **H4 Fassung.** SHA-256 ist in `model` selbst geschrieben (rund 60 Zeilen, gegen Referenzwerte und
  gegen Node geprüft). Die Kernpakete dürfen Node nicht benutzen, und Web Crypto rechnet nur asynchron.
  Die Fassung eines Netzes umfasst Stellen, Transitionen und Kanten, nicht die Kennung des Netzes.
- **H25 Commits.** AP0 und AP1 liegen in einem Commit. Sie sind in einem Zug entstanden, und die Abnahme
  von AP0 (ein zweiter Kern fährt einen Lauf) braucht die Ablaufsteuerung aus AP1. Ab AP2 gibt es je
  abgeschlossenem Schritt einen Commit.
- **H19 Lizenz.** MIT für den Code mit Fabian Rybinski als Rechteinhaber, CC BY 4.0 für die Beispiele
  (E-2, Standard).

**Netzmodell und Knotenarten**

- **H5 Ressourcenstellen brauchen Anfangsmarken.** Nach dem Wortlaut von FA-71 wäre jede Stelle einer
  Folge ein Träger, denn ihr Vorbereich und Nachbereich sind nicht leer und disjunkt. Eine Stelle ohne
  ausdrückliche Knotenart gilt deshalb nur dann als Kapazität oder Träger, wenn sie Anfangsmarken trägt.
  Das folgt dem Satz „Eine Stelle mit Anfangsmarken, die weder Kapazität noch Träger ist, bleibt im
  Fallfluss“. Bitte bestätigen, die Strukturanalyse in AP5 baut darauf.
- **H6 „Im Fallfluss“.** Eine Transition liegt im Fallfluss, wenn sie eine Eingangs- und eine
  Ausgangsstelle hat, die keine Ressourcenstelle ist. Verlöre eine Transition sonst ihren einzigen
  Eingang oder Ausgang, bleiben die betroffenen Stellen im Fallfluss.
- **H7 Start und Ende.** Eine Stelle ohne ausdrückliche Knotenart ist Startstelle bei leerem Vorbereich
  und nicht leerem Nachbereich, Endstelle umgekehrt. Eine Stelle ganz ohne Kante ist keines von beiden.
- **H8 Reservierte Kennungen.** Kennungen wie `toString` oder `__proto__` sind ein Fehler der
  Wohlgeformtheit. Markierungen sind JSON-Objekte mit der Kennung als Schlüssel.
- **H9 Parallele Kanten.** Zwei Kanten derselben Richtung zwischen denselben Knoten sind ein Fehler der
  Wohlgeformtheit und werden nicht zu einem Gewicht addiert.

**Formate**

- **H10 wfn-Dialekt.** Beide Listen einer Transition sind nicht leer, eine Transition ohne Vorbereich
  kommt nur über PNML oder JSON. Ein leerer Text (`""`) bedeutet keine Beschriftung, bei einer Transition
  also eine stille Transition. Texte kennen keine Maskierung und können kein `"` enthalten. Das
  Schlüsselwort ist die ausdrückliche Knotenart der Stelle.
- **H15 PNML, Quellenlage.** Die Konvention für stille Transitionen ist am Quelltext von pm4py 2.7.23.15
  geprüft (`tool="ProM" version="6.4" activity="$invisible$"`). Der Quelltext von ProM und die Grammatik
  auf pnml.org waren aus der Arbeitsumgebung nicht erreichbar. Folgen: Der Schreiber erzeugt die Form von
  pm4py (Netztyp `pnmlcoremodel`, kein Namensraum) und nicht den Netztyp `ptnet`. Der Leser lässt nur zu,
  was belegt ist. Dateien aus ProM können Elemente enthalten, die er ablehnt (mit Element und Zeile).
  Abhilfe: pnml.org freigeben oder eine Datei aus ProM beilegen, dann ziehe ich das nach.
- **H16 PNML, bewusst übergangen.** `graphics`, `toolspecific` fremder Werkzeuge, `finalmarkings`, Namen
  und Typ des Netzes. Abgelehnt werden unter anderem `arctype`, `guard`, Referenzknoten und
  `toolspecific` von `StochasticPetriNet` (Zeit, Priorität, Gewicht). Liste in `docs/FORMATS.md`.
- **H17 JSON.** Eine abgelehnte JSON-Datei nennt den JSON-Pointer des Elements und keine Zeile. Der
  JSON-Leser der Plattform kennt keine Zeilen.

**Szenario und Lauf**

- **H11 Zahl der Fälle.** `cases` setzt die Marken der Startstelle, alle anderen Stellen behalten die
  Anfangsmarken des Netzes. So legt eine PNML-Datei aus pm4py, die schon eine Marke in der Startstelle
  hat, nicht zwei Fälle ein. `initialMarking` ist die vollständige Markierung. Ohne eindeutige
  Startstelle gilt als Standard die Markierung des Netzes.
- **H12 Pflichtfelder.** Eine Szenario-Datei nennt alle Felder aus FA-30. Nur `arrivals`, `providers`,
  `metrics` und `variants` dürfen fehlen. Der Standard aus FA-32 gilt ohne Szenario, nicht je Feld.
- **H13 Höchstzahl der Schritte.** `maxSteps` zählt Schaltungen, keine Zugänge. Der Lauf endet mit
  `maxSteps`, wenn die Zahl erreicht ist und noch eine Transition schalten könnte, auch wenn ein Zugang
  aussteht. Der Satz „Ein Lauf endet nicht, solange ein Zugang aussteht“ gilt damit für `completed` und
  `dead`. Sonst könnte ein später Zugang einen Lauf über die Grenze hinaus offen halten.
- **H14 Zeitpunkt eines Zugangs.** Ein Zugang kommt, sobald der Zeitpunkt des nächsten Bündels seinen
  Zeitpunkt erreicht. Ist nichts aktiviert, kommt er sofort. Sein Bündel trägt dann die laufende Nummer
  als Zeit (FA-25) und kann vor dem genannten Zeitpunkt liegen. Mit einer echten Uhr springt später die
  Uhr.
- **H20 Schalten von Hand.** `step(transition)` schaltet unabhängig von Schaltpolitik und `maxSteps`. Die
  Schaltpolitik `manual` wählt nie selbst; `run` und `batch` der Kommandozeile lehnen sie mit einer
  Meldung ab. Unter `completed` fällt auch B6 mit zwei Marken in der Endstelle, das ist der Wortlaut von
  FA-21. Dass B6 nicht sound ist, zeigt AP2.
- **H21 Marken.** Außerhalb des Kerns ist eine Marke undurchsichtig. FA-44 verlangt aber, Markierungen
  ohne Kern zu rechnen. Deshalb kennen genau drei Funktionen in `kernel-api` die Darstellung (`tokenCount`,
  `addTokens`, `removeTokens`); in dieser Ausbaustufe ist das eine Anzahl. Hat eine Transition später
  mehrere Belegungen, nimmt die Ablaufsteuerung bisher die erste.
- **H22 Startwert.** Ganze Zahl von 0 bis 2^32 − 1. `batch` zählt hoch und beginnt nach 2^32 − 1 bei 0.
- **H23 Meldungen.** Befunde tragen ihren Satz in beiden Sprachen. Fehlermeldungen beim Einlesen und aus
  der Ablaufsteuerung sind englisch. Wie die Oberfläche sie zeigt, entscheidet AP4.

**Fachsicht (Kern von AP6)**

- **H50 Eigene Bilder je Typ (Entscheidung Fabian, 27.11.2026).** Abweichend von FA-83 kommt das Bild
  eines Typs nicht aus einer festen Bibliothek. Die Form gibt das Idiom vor (die 15 Standardbilder), und ein
  Typ darf ein eigenes Bild als SVG mitbringen, das in dieser Form sitzt. So kann eine Sprache jede Domäne
  zeigen, und ein LLM füllt später dasselbe Feld. Anordnung, Verbindungen und Bewegung bleiben berechnet.
- **H51 Prüfung der Bilder.** Eine Sprachdatei kommt von außen, ihre Bilder werden in die Seite gezeichnet.
  Zugelassen ist nur eine Positivliste: Formen (`path`, `rect`, `circle`, `ellipse`, `line`, `polyline`,
  `polygon`, `g`) mit geometrischen Attributen. Skripte, Text, Stile, Verweise und fremde Adressen können
  nicht durchkommen. Farben sind `none` oder `currentColor`, damit ein Bild dem Farbschema folgt. Ein Bild
  hat höchstens 8192 Zeichen und braucht eine `viewBox`. Ein Typ mit unzulässigem Bild wird verworfen.
- **H52 Sprache und Abbildung.** Eine Datei falscher Form wird abgelehnt. Ein fehlerhafter Typ oder Eintrag
  wird verworfen und generisch ersetzt, mit Befund. Kennungen von Typen dürfen keine Idiomnamen sein, die
  sind den Standardtypen vorbehalten. Einträge gibt es für Elemente und Fragmente mit Bild. Kanten (Weg)
  haben keinen Schlüssel und zeigen immer das Standardbild.
- **H53 Geometrie.** Sie hängt nur vom Strukturbericht ab. Beschriftungen haben festen Platz (zwei Zeilen),
  damit Namen die Anordnung nicht ändern. Rückwege liegen in Korridoren unter der Folge und laufen von
  rechts nach links; jedes Bild kennt seine Flussrichtung (`flow`), auf einem Rückweg stehen die Objekte
  also am linken Ende eines Bands an. Nimmt ein Umlauf an mehreren Stationen Träger, steht der Vorrat an
  der ersten. Ein nicht reduzierbarer Bereich ordnet seine Elemente in Schichten nach dem Abstand vom
  Eingang; er wird auch auf einem Rückweg von links nach rechts gezeichnet (im Code als `shortcut:`
  vermerkt). Maße und Bildsprache stehen in H63 bis H66.
- **H54 Strukturbericht.** Belegung und Umlauf nennen jetzt ihre Anfangsmarken (`initialTokens`), die
  Geometrie braucht sie für die Zahl der Felder. Der erwartete Bericht für B7 hat sich dadurch geändert.
- **H55 Protokoll.** Je Ereignis ein Eintrag mit Bündel und Bild. Das Bild ist die Station; bei einem
  Durchgang und bei der Transition, die die Eingangsregel entfernt hat, die Stelle. Deren Schalten zeigt
  die Ansicht als Zugang am Eintritt.
- **H56 Reihenfolge.** Der Kern von AP6 ist vor AP4 entstanden, weil die Abnahme des Entwurfs ausstand und
  dieser Teil keine Oberfläche braucht.
- **H57 Eigenschaftstest.** 300 zufällig gewachsene Workflow-Netze mit Wahl, Nebenläufigkeit, Schleifen,
  nicht reduzierbaren Teilen, stillen Transitionen, Gewichten und Ressourcen. Geprüft je Netz: Die
  Fragmente stehen für genau die Kanten des Fallflusses, die generische Abbildung besteht die Prüfung,
  die Geometrie ist wiederholbar, kein Bild überlappt ein anderes, und ein Lauf erfüllt FA-95.
- **H59 Aussehen je Stufe (Entscheidung Fabian, 27.11.2026).** Der Eintrag einer Stelle des Fallflusses
  darf mit `shows` festlegen, als was die Objekte dort erscheinen: ein Typ über dem Idiom Objekt oder
  `object` für das Standardobjekt. Ein Objekt wechselt sein Aussehen am Ende einer Schaltung; in Arbeit an
  einer Station sieht es noch aus wie an der Stelle, von der es kam (bei mehreren Eingängen der ersten).
  Ohne Angabe gilt der Objekttyp der Sprache, wenn sie genau einen hat, sonst das Standardobjekt. Damit
  kann eine Sprache mehrere Objekttypen haben (Auftrag, Teil). Das entspricht „trägt“ in der Methode v2.
- **H60 Herkunft setzt das Werkzeug (Entscheidung Fabian, 27.11.2026).** `origin` ist in Sprache und
  Abbildung kein Pflichtfeld mehr. Was ohne Herkunft gelesen wird, erhält die Herkunft des Wegs, auf dem es
  kam: `user` für eine Datei. Eine genannte Herkunft bleibt erhalten, so behält eine vom Werkzeug
  geschriebene Datei ihre Angaben. Ein Vorschlag eines LLM wird später ohne dieses Feld gelesen und mit
  `llm` gestempelt, er kann sich also nicht selbst als Nutzer ausgeben. FA-83 und FA-84 nennen die Herkunft
  als Feld der Datei; das Feld gibt es weiter, es ist nur nicht mehr vom Autor zu füllen.
- **H61 Abgleich mit dem Petri Net Modeler (Auszug vom 27.11.2026).** R-9 bleibt: kein Code von dort.
  Übernommen sind zwei Begriffe (H59, H60). Zur Entscheidung offen: ein Emoji als Symbol eines Typs neben
  dem eigenen Bild (dort V12), und die Rolle der Mengenstelle mit Zählern. Ohne sie gilt eine Stelle, die
  nur zählt, als zweite Endstelle, und das Netz bekommt keine Fachsicht; sie ändert die verbindlichen
  Knotenarten des Auftrags. Als Vorgabe für spätere Ausbaustufen vermerkt: der Ablauf mit dem LLM (Prompt,
  Prompt-Hygiene, höchstens drei Anfragen, Hinweise, verbindliche Wahl, Übernahme als ein
  Rückgängig-Schritt), Marken- und Fallkennungen im Ereignisstrom, Szenerie und Maßstab. Nicht übernommen:
  Koordinaten in der Abbildung, das widerspräche FA-82.

**Befehle und Änderungssätze**

- **H37 Befehle über FA-100 hinaus.** `run.goto` springt zu einem Zustand (UI-06: Klick im Reiter
  „Ereignisse“), `events.load` lädt einen gespeicherten Ereignisstrom zum Abspielen (FA-45). „Lauf“ und
  „Pause“ setzen nur ein Merkmal; den Takt gibt die Oberfläche mit `run.step`.
- **H38 Gezeigte Position.** „Zurück“ verschiebt die gezeigte Position, die Bündel bleiben erhalten und
  „Schritt vor“ zeigt sie wieder. Erst Schalten von Hand oder ein eingelegter Fall aus einem früheren
  Zustand verwirft die späteren Bündel, über das Zurück der Ablaufsteuerung (FA-26). Ein geladener
  Ereignisstrom lässt sich nur ansehen; welche Transitionen dort aktiviert sind, sagt ein eigener Kern,
  der auf die Markierung gesetzt wird.
- **H39 Rückgängig und Wiederholen.** Zur Folge gehören die Befehle an Netz, Szenario, Änderungen, Sprache
  und Abbildung. Befehle des Laufs, die Auswahl und der Export gehören nicht dazu; für den Lauf gibt es
  „Zurück“. Rückgängig spielt die verbleibende Folge neu ab, der Lauf beginnt danach neu.
- **H40 Änderungssätze.** Ein fehlerhafter Änderungssatz wird beim Vorschlagen abgelehnt und nicht
  abgelegt. Beim Bestätigen wird er auf das Netz angewendet, wie es dann ist; scheitert das, bleibt er
  vorgeschlagen. Eine Änderung am Szenario enthält das vollständige neue Szenario. Kennungen sind `c1`,
  `c2` und so weiter. Die Vorschau nennt hinzugefügte, geänderte und entfernte Elemente; eine Transition
  gilt als geändert, wenn sich ihre Kanten ändern.
- **H41 Textfassung.** Änderungen arbeiten auf dem Text, den der Schreiber des wfn-Dialekts für das Netz
  erzeugt, auch wenn das Netz aus einer wfn-Datei kam. Kommentare der Datei gehören nicht zum Netz. Trägt
  der Dialekt das Netz nicht (B7), nennt die Meldung den Grund.
- **H42 Laden und Export.** `net.load` lehnt ein nicht wohlgeformtes Netz ab, der Kern kann es nicht
  ausführen. `language.load` prüft die Sprache beim Laden, `mapping.load` die Form der Abbildung; ihre
  Einträge prüft `domainOf` gegen das geladene Netz. Die Sprache bleibt beim Laden eines anderen Netzes
  erhalten, die Abbildung nicht.
  `export` liefert Netz, Szenario oder Ereignisstrom. Den Ereignisstrom gibt es nur von einem beendeten
  Lauf, weil das Format den Abschluss verlangt (FA-40).

**Strukturanalyse**

- **H31 Verfahren der Zerlegung (E-8).** Vollständige Reduktion von Folgen und Zweigen, wie es der Auftrag
  erlaubt. Ein Knoten mit einem Weg hinein und einem hinaus geht in eine Folge auf. Mehrere Wege zwischen
  denselben zwei Knoten werden ein Konflikt (zwischen Stellen), eine Aufteilung (zwischen Transitionen)
  oder, bei Wegen zurück zwischen Stellen, ein Konflikt mit Rückweg. Was übrig bleibt, wird ein Rest.
  Begründung: rund 150 Zeilen statt eines Baums über dreifach zusammenhängende Komponenten, und für B1
  bis B7 das erwartete Ergebnis. Grenze: Ein nicht reduzierbarer Teil wird als ein Rest zwischen seinen
  äußersten Knoten geführt, auch wenn nur ein kleiner Teil davon nicht reduzierbar ist. Der einzelne Weg
  hinein und hinaus bleibt in der Folge darum. Die Stelle im Code ist mit `shortcut:` markiert; die
  Verfeinerung über Dominatoren lohnt sich, sobald echte Netze solche Teile enthalten.
- **H32 Idiome ohne Zeile in Tabelle 1.** Ein Konflikt und eine Aufteilung tragen ein Muster, aber kein
  Idiom: Ihr Bild entsteht aus Eingang, Ausgang und Zweigen. Eine Kante mit Gewicht 1 außerhalb eines
  Bereichs hat kein Idiom. Marken (Objekt) zählen nicht in den Häufigkeiten, sie gehören nicht zur
  Struktur. „Jedes Fragment und jede Kante genau ein Idiom“ gilt also nur, wo Tabelle 1 eine Zeile hat.
- **H33 Schleife.** „Schleife“ ist das Muster des Zweigs, der zurückführt (Idiom Rückweg). Das Fragment um
  ihn bleibt ein Konflikt. Führt ein Weg von einer Stelle zu ihr selbst zurück, hängt der Konflikt mit
  seinem Rückweg an dieser Stelle. Von zwei Stellen, die in beide Richtungen verbunden sind, ist die dem
  Start nähere der Eingang.
- **H34 Gemischte Zweige.** Mehrere Wege zwischen einer Stelle und einer Transition (eine Wahl, die
  zusammenwartet, wie in B5; eine Aufteilung, die einmündet, wie in B6) sind ein Rest zwischen diesen
  beiden Knoten. Ebenso Wege zurück zwischen Transitionen.
- **H35 Ablehnung für die Fachsicht.** Abgelehnt wird jedes Netz, das nach der Eingangsregel kein
  Workflow-Netz ist, nicht nur eines mit mehreren Anfängen oder Enden. Die Zerlegung braucht einen
  Fallfluss von Start nach Ende. Die Gründe sind die Befunde der Prüfung „Workflow-Netz“.
- **H36 Form des Strukturberichts.** Ein Fragment nennt Muster, Idiom, Eingang, Ausgang und `content`:
  Elemente und Kindfragmente in der Reihenfolge des Flusses, bei Konflikt und Aufteilung die Zweige. Eingang
  und Ausgang gehören zum umgebenden Fragment, so liegt jedes Element in genau einem Fragment. Stille
  Transitionen und Kantengewichte stehen an Element (`kind`) und Kante (`group`), nicht am Fragment. Die
  entfernte Transition der Eingangsregel steht als Vermerk im Bericht und nicht unter den Elementen.
  Schalten in einem Lauf des ursprünglichen Netzes zeigt die Fachsicht später als Zugang (AP6).

**Prüfung**

- **H26 Anfangsmarkierung der Prüfungen.** Soundness und Beschränktheit rechnen ab der Markierung, mit der
  auch ein Lauf mit einem Fall beginnt (H11): eine Marke in der Startstelle, alle anderen Stellen mit
  ihren Anfangsmarken. Für übliche Netze ist das der Wortlaut von FA-52. Bei einem Netz ohne eindeutige
  Startstelle gilt die Markierung des Netzes.
- **H27 Endmarkierung.** Eine Endmarkierung hat genau eine Marke in der Endstelle und keine in den übrigen
  Stellen des Fallflusses. Ressourcenstellen sind nicht festgelegt, es kann also mehrere Endmarkierungen
  geben.
- **H28 Befunde der Soundness.** Je verletzter Bedingung ein Befund mit Markierung und Weg im Satz. Als
  Beleg dient bevorzugt eine Verklemmung und bei der Endstelle eine Markierung mit mehreren Marken. Ein
  soundes Netz erhält einen Hinweis `soundness/sound`, „nicht entschieden“ ist eine Warnung.
- **H29 Beschränktheit.** „Nein“ meldet die Prüfung nur mit Beleg: Die Markierung jenseits der Grenze
  überdeckt eine frühere auf ihrem Weg. Sonst lautet das Ergebnis „nicht entschieden“. Tote Transitionen
  nennt sie nur bei vollständigem Graphen. Für Workflow-Netze sagt sie nichts, dort gilt die Soundness.
- **H30 Grenzen.** Die Grenzen aus FA-53 sind Optionen der Bausteine. `validate` rechnet mit dem Standard;
  einen Schalter dafür gibt es nicht. B8 braucht bis zur Grenze rund 1,5 Sekunden.
- **H24 Schwere bei FA-51.** Ein Verstoß gegen die Workflow-Eigenschaft ist ein Fehler, ein Knoten ohne
  Kante eine Warnung (FA-50). `validate` endet mit dem Code 1, wenn ein Befund ein Fehler ist. Ein Netz,
  das bewusst kein Workflow-Netz ist, zeigt damit Fehler. Soll das eine Warnung sein, ist es eine Zeile.
- **H18 Browser.** Der Vergleich im Browser ist ein eigener Lauf (`npm run test:browser`), weil er
  installierte Browser braucht. Geprüft ist Chromium. Firefox und WebKit laufen mit, sobald sie über
  `npx playwright install` vorhanden sind.

**Oberfläche (AP4)**

- **H69 Abnahme des Entwurfs (Fabian, 27.11.2026).** „Ja das passt so“: Der Entwurf in der Bildsprache
  „Halle“ ist abgenommen, damit auch H62 (eine Akzentfarbe, Halle als Grundlage), H64 (Felder in der
  Station) und H65 (Zusammenführung als Punkt mit Band).
- **H70 Reihenfolge der Sichten.** AP4 hatte nur die Netzsicht angemeldet. Seit AP6 meldet sich die
  Fachsicht mit dem kleineren Rang an und ist ohne Änderung am Arbeitsbereich die erste Sicht; die
  Netzsicht ist zuschaltbar (UI-02). Hat ein Netz keine Fachsicht, zeigt der Grundzustand die Netzsicht.
- **H71 Anordnung der Netzsicht.** Schichten von links nach rechts mit dagre, jeder Knoten auf der Höhe
  dessen, was ihm folgt, damit eine Folge gerade läuft. Beschriftungen stehen unter Stellen und über
  Transitionen, höchstens zwei Zeilen, mit einem Rand in der Farbe des Grunds, weil eine Kante dahinter
  verlaufen kann. Zwei Kanten in Gegenrichtung zwischen denselben Knoten biegen auseinander. Rückwege
  laufen oberhalb statt wie im Entwurf unterhalb; der Entwurf war dort von Hand gesetzt.
- **H72 Animation.** Ein neues Bündel zeigt die Oberfläche zuerst in seiner Mitte (Schaltung begonnen,
  nichts erzeugt), mit den Marken unterwegs auf den Kanten, dann im Zustand danach. Ein Schritt dauert
  bei Tempo 1 700 ms, die Bewegung 420 ms; Tempo von 0,5 bis 8. Bei reduzierter Bewegung entfällt die
  Mitte. Zurück und Sprung zeigen den Zustand ohne Bewegung.
- **H73 Laden, Export, Rückgängig.** „Laden“ nimmt ein Netz (wfn, PNML, JSON), ein Szenario, einen
  Ereignisstrom (`.jsonl`), eine Sprache oder eine Abbildung und erkennt die Art an Endung und Feld
  `format`. Für Export sowie Rückgängig und Wiederholen gibt es die Befehle, aber kein Bedienelement:
  UI-01 bis UI-13 nennen keines. Export leistet die Kommandozeile.
- **H74 Meldungen (zu H23).** Die Leiste nennt in der Sprache der Oberfläche, was nicht ging, und dahinter
  den Grund, wie ihn das Werkzeug meldet, auf Englisch und mit Zeile oder Element.
- **H75 Reiter „Szenario“.** Felder für Netzkern, Fälle, Schaltpolitik, Startwert und Höchstzahl der
  Schritte. Optionen der Schaltpolitik, Zugänge und eine vollständige Anfangsmarkierung sind je ein Feld
  mit JSON. „Übernehmen“ setzt das Szenario, der Lauf beginnt neu.
- **H76 Prüfungen (NF-02).** Alle angemeldeten Prüfungen laufen je Netz in einem Worker; „Abbrechen“
  beendet ihn. Stapelläufe gibt es in der Oberfläche nicht (UI-04: „Nicht mehr“), sie bleiben bei der
  Kommandozeile.
- **H77 Vorschau einer Änderung (FA-105).** Gezeigt wird der jüngste vorgeschlagene Änderungssatz am
  Netz: das geänderte Netz samt dem, was entfällt, mit Zeichen `+`, `~` und `−` und gestrichelten
  Linien, dazu die Befunde auf dem geänderten Netz. Während der Vorschau schaltet ein Klick nicht. Eine
  Änderung am Szenario hat kein Textfeld; FA-106 nennt nur die Zeilen nach FA-104.
- **H78 Schmaler Bildschirm.** Abweichend vom Entwurf bleibt der Kopf der Sicht mit Zoom und Einpassen
  sichtbar, und der Grund für das Ende eines Laufs steht in einer eigenen Zeile der Leiste. Ein Bild,
  das beim Einpassen unter sechs Zehntel schrumpfen würde, erscheint in echter Größe am linken Rand.
- **H79 Zoomen und Verschieben.** Mausrad, Ziehen, Tasten (Pfeile, Plus, Minus, 0) und drei Knöpfe. Das
  Spreizen mit zwei Fingern ist nicht gebaut; auf einem Tastbildschirm zoomen die Knöpfe.
- **H80 Tastatur und Textalternative (NF-05).** Jede Stelle und jede Transition ist ein Knopf im Bild
  mit Namen und Zustand. Dazu trägt jede Sicht eine Liste ihrer Elemente mit Marken für Vorlesehilfen.
  Sichtbar ist die Liste nicht.
- **H81 Größe.** Zahlen in Abschnitt 3. Kein Aufteilen in mehrere Skripte: Die Seite hat einen Zustand
  und lädt einmal.
- **H82 Browser (zu H18).** Angesehen und geprüft in Chromium. Die Seite braucht aktuelle Browser
  (NF-04): Sie benutzt das Attribut `popover`, `offset-path`, `content-visibility`, `color-mix` und
  OKLCH. Firefox und Safari sind nicht geprüft.
- **H83 Beispiele im Menü.** B1 öffnet mit seinem Beispielszenario (drei Fälle, ein Zugang), die
  Sortierhalle mit ihrer Abbildung; die übrigen mit dem Standardszenario.

**Fachsicht in der Oberfläche (AP6)**

- **H84 Zeichnung.** `domainview.tsx` zeichnet, was `layout` und `view` berechnen, und setzt selbst
  nichts. Vorlage war der Zeichner des Entwurfs. Das Bild eines Typs entsteht aus seinen geprüften Formen
  (H51), nie aus dem Text der Sprachdatei. Die Dateien des Entwurfs unter `packages/web/design` bleiben als
  Beleg der Abnahme; maßgeblich ist ab jetzt die Anwendung.
- **H85 Animation (FA-92).** Ein Bündel erscheint zuerst in seiner Mitte: Die Station ist markiert, ihr
  Feld belegt, der Träger entnommen. Was sich bewegt, läuft entlang der Linien in zwei Hälften, erst zur
  Station, dann auf das Band dahinter. Eine Gruppe läuft zusammen (bis vier Objekte gezeichnet, darüber
  eines mit Zahl). Ein Durchgang wird ohne Halt durchlaufen. Ein Zugang erscheint am Eintritt. Ein Träger
  läuft auf seinem Weg zum Vorrat zurück. Liegen Start und Ende in verschiedenen Bündeln, ruht das Objekt
  dazwischen in der Station.
- **H86 Darstellungsmodi (FA-93, NF-03).** Tempo, reduzierte Bewegung nach der Einstellung des Systems,
  und der Sprung: Mit mehr als 200 Marken im Netz wird ein Bündel nicht mehr animiert. Alle Modi führen
  zum selben Bild (Test). Ein Band zeichnet höchstens fünf Objekte und sonst eine Zahl, die Zahl der
  gezeichneten Teile wächst also nicht mit den Marken. Eine Bildrate ist nicht gemessen.
- **H87 Auswahl (FA-96).** Ein Klick oder die Eingabetaste auf einem Bild wählt sein Netzelement: Band
  und Austritt die Stelle, Station die Transition, Felder die Kapazität, Vorrat den Träger. Beide Sichten
  markieren dieselbe Auswahl. Ein Durchgang, die entfernte Transition der Eingangsregel, Bahnen und
  Rahmen haben kein wählbares Bild. Geschaltet wird nur in der Netzsicht (UI-05).
- **H88 Vorschau in der Fachsicht (FA-105).** Sie zeigt die Fachsicht des geänderten Netzes, mit Zeichen
  an dem, was neu oder geändert ist. Was entfällt, steht in diesem Bild nicht mehr; es ist in der
  Netzsicht gestrichelt und im Reiter genannt. Hat das geänderte Netz keine Fachsicht, bleibt das Bild
  des geltenden Netzes stehen, und die Befunde im Reiter sagen, warum.
- **H89 Meldungen der Fachsicht (UI-10, FA-85).** Hat ein Netz keine Fachsicht, sagt die Leiste den
  Grund, und der Grundzustand zeigt die Netzsicht. Verwirft das Einlesen einen Typ oder einen Eintrag,
  nennt die Leiste den ersten Befund und die Zahl der weiteren; alle stehen im Reiter „Struktur“.
- **H90 Protokoll (FA-94).** `animate` liefert es je Bündel, im Kern geprüft (H55). Die Oberfläche zeigt
  es nicht an; UI-06 sieht dafür keinen Platz vor.
- **H91 Farben im Bau (gefunden beim Ansehen).** Der Bau hatte die OKLCH-Werte für ältere Browser
  umgeschrieben. Die daraus gemischten Farben (Grund, Bahn, Band) kamen rosa statt grauviolett heraus;
  das betraf auch die Fotos des Berichts nach AP4. Jetzt bleiben die Werte, wie sie entworfen sind
  (`cssTarget` in `vite.config.ts`), und der Grund hat denselben Farbwert wie im Entwurf.
- **H92 Mehrere Dateien laden (gefunden beim Ansehen).** Von mehreren gewählten Dateien wurde nur die
  erste geladen. Behoben; ein Test lädt Sprache und Abbildung zusammen.

**Veröffentlichung**

- **H93 GitHub Pages (Wunsch Fabian, 28.11.2026).** E-7 sah die Bereitstellung später vor. Jetzt baut
  `.github/workflows/pages.yml` bei jedem Push auf den Hauptzweig die Webanwendung und veröffentlicht
  `packages/web/dist` unter <https://frybinski.github.io/Simulator-Petri-Netze/>. Einmal von Hand nötig:
  in den Einstellungen des Repositorys unter „Pages“ als Quelle „GitHub Actions“ wählen; der Ablauf kann
  das mit seinem eigenen Zugang nicht selbst. Die Seite ist öffentlich, wie das Repository. R-3 gilt
  weiter: Netze und Ergebnisse bleiben im Browser; GitHub sieht als Anbieter nur den Abruf der Seite.
  Der Ablauf baut und veröffentlicht, er führt die Tests nicht aus. Die Versionen der Actions sind am
  28.11.2026 an ihren Veröffentlichungen geprüft (checkout 7, setup-node 7, configure-pages 6,
  upload-pages-artifact 5, deploy-pages 5).
  Stand: Fabian hat Pages eingeschaltet, der zweite Lauf des Ablaufs ist grün, die Seite ist erreichbar.

**Ausbau der Fachsicht (Entscheidung Fabian, 28.11.2026)**

Fabian fand die Fachsicht nach AP6 noch zu schlicht und wollte sie näher an sein anderes Werkzeug bringen.
Gewählt hat er alle vier vorgelegten Bausteine. R-9 gilt weiter: kein Code von dort; Vorlage waren sein
Bildschirmfoto der Sortierhalle und die dortige Definition.

- **H95 Reichere Bilder.** Die Halle hat eine Wand mit einem Tor am Eintritt und einem am Austritt. Ein
  Band zeigt seine Rollen, ein Objekt ist ein kleiner Karton mit Klebeband, der Punkt an Verzweigung und
  Zusammenführung ist eine Weiche. Der Austritt ist eine Rampe an der Wand; die Schwelle und die Pfeile am
  Band entfallen. Alles bleibt berechnet. Die Standardbilder bleiben neutral: Ein Lkw oder ein Zahnrad
  kommt nur über einen Typ der Sprache ins Bild. Das ändert die am 27.11. abgenommenen Bilder und steht in
  Abschnitt 9 zur Abnahme.
- **H96 Zustandsfarben (hebt UI-09 für die Fachsicht auf).** Neben der Markierfarbe gibt es dort drei
  Zustandsfarben, jede mit einem Zeichen in einer runden Marke, damit kein Zustand allein an der Farbe
  hängt. Grün: Eine Station arbeitet (eine Schaltung läuft). Gelb: Eine Station wartet, weil vor ihr
  Objekte liegen, ihr aber etwas fehlt (eine Ressource oder die anderen Zuläufe eines Zusammenwartens);
  oder ein Band hat einen Stau (ab sechs Objekten, der Grenze des Zählers). Rot: Der Lauf ist beendet,
  und hier liegen noch Objekte oder hierauf warten sie. Die Zustände berechnet der Kern aus Netz und
  Markierung (`Picture.state`), die Oberfläche färbt nur. Eine aktivierte Station hat keinen eigenen
  Zustand: Was vor ihr wartet, zeigt das Band. In der Netzsicht bleibt es bei einer Akzentfarbe.
- **H97 Symbole und Emoji (entscheidet H61 zum Teil, weicht von H50 nicht ab).** Ein Typ der Sprache darf
  statt eines eigenen Bildes ein mitgebautes Symbol nennen (`parcel`, `document`, `person`, `vehicle`,
  `gear`) oder genau ein Emoji, höchstens eines von dreien. Die Symbole sind eigene Zeichnungen und
  durchlaufen dieselbe Prüfung wie ein Bild aus einer Datei. Ein Emoji zeichnet das Gerät: Es sieht je
  System anders aus und folgt weder Farbschema noch Akzentfarbe. Die Mengenstelle aus H61 bleibt offen.
- **H98 Szenerie und Maßstab (Abweichung von FA-82, FA-84 und Abschnitt 10).** Eine Abbildung darf
  Szenerie tragen (`decor`): Zonen, Möbel, Beschriftungen und einen Maßstab, von ihrem Autor gesetzt, in
  den Koordinaten des berechneten Plans. Der Plan des Ablaufs selbst bleibt berechnet; die Szenerie
  ändert ihn nicht (Test), die Halle wächst nur um sie herum. Ein fehlerhaftes Stück wird mit Befund
  verworfen, ebenso ein Möbel, das auf einem Bild des Ablaufs stünde; eine Zone darf darunter liegen.
  Grenzen: Wände und Räume im Inneren gibt es nicht. Der Maßstab ist eine Angabe des Autors, die das
  Werkzeug nicht prüft, denn die Längen der Bänder sind berechnet und nicht maßstäblich. Wer Szenerie von
  Hand setzt, muss die Koordinaten des Plans kennen; eine Hilfe dafür gibt es nicht. Ändert sich das Netz,
  kann die Szenerie nicht mehr passen; die Warnung zur Fassung des Netzes zeigt das an.
- **H99 Beispiel und Entwurf.** Die Sortierhalle bringt jetzt eine Sprache mit (Paket als Emoji, Scanner
  mit Zahnrad, Rampe mit Lkw) und Szenerie in der Abbildung (Regale, Gehweg, Maßstab). Die Schemata von
  Sprache und Abbildung unter `docs/schemas` haben sich dadurch geändert, als bewusster Schritt. Der
  Entwurf unter `docs/design` und sein Code unter `packages/web/design` zeigen den Stand vom 27.11. und
  sind nicht nachgezogen.

**Regeln der Sprache nach Frank 2013 (Wunsch Fabian, 28.11.2026)**

- **H100 Drei Prüfungen an Sprache und Abbildung.** Grundlage ist U. Frank, „Domain-Specific Modeling
  Languages: Requirements Analysis and Design Guidelines“ (Springer 2013, S. 133–157), von Fabian
  vorgelegt und ganz gelesen. Der Auftrag kennt diese Prüfungen nicht; sie ergänzen FA-85. Neu: Zwei
  Typen mit demselben Bild (Symbol, Emoji oder Zeichnung, verglichen an den geprüften Formen) geben die
  Warnung `language/picture` (Richtlinien 3 und 6). Zwei Typen mit demselben Namen im Singular, ohne
  Rücksicht auf Groß- und Kleinschreibung, geben die Warnung `language/name` (Richtlinie 7). Ein Typ,
  den kein Eintrag der Abbildung nutzt, gibt den Hinweis `mapping/unused-type` (Relevanz, S. 146). Die
  Typen bleiben in allen drei Fällen erhalten. Meine Lesart, zu bestätigen: Beide Warnungen gelten über
  die ganze Sprache und nicht nur innerhalb eines Idioms. Richtlinie 7 meint bei Frank ein Konzept mit
  zwei Symbolen; ich lese zwei Typen gleichen Namens als diesen Fall. Zwei Typen ohne Bild geben keinen
  Befund. Die Zuordnung der Regeln zum Papier steht in `docs/ARCHITECTURE.md`. Angesehen in Chromium:
  Die Warnung steht in der Meldungsleiste, der Hinweis im Reiter „Struktur“.
- **H101 Offen aus dem Papier: Emoji und Zustandsfarben.** Richtlinie 5 trennt Form, Farbe und Text.
  Hier steht die Form für das Idiom, das Bild für den Typ, der Text für die Instanz und die Farbe für
  den Zustand (H96). Ein Emoji bringt eigene Farben mit (H97) und kann einer Zustandsfarbe gleichen.
  Nichts geändert. Zu entscheiden: Emoji behalten oder für Typen nur einfarbige Bilder zulassen.

**Stationen als Bilder (Rückmeldung Fabian, 01.12.2026: „immer noch etwas nah am Petri-Netz“)**

- **H103 Eine Station mit Bild ist dieses Bild (Abweichung vom abgenommenen Entwurf, H62 bis H68).**
  Bisher war jede Station ein Kasten mit Namen, das Bild ihres Typs ein kleines Zeichen in der Ecke.
  Jetzt: Hat der Typ ein Bild, steht es groß im Kasten (38 statt 18 Pixel), darunter im Kasten das,
  woran die Station arbeitet, und der Name unter dem Kasten. Der Name hat dort eine Zeile; ab 17 Zeichen
  wird er gekürzt, weil die Geometrie unter einer Station keinen Platz für mehr vorsieht. Sie bleibt
  unverändert und kennt weiterhin keine Namen. Ausnahme: Stehen Felder einer Belegung im Kasten oder der
  Vorrat eines Umlaufs darunter, ist das Bild kleiner (28 Pixel) und der Name bleibt im Kasten. Das Bild
  am Austritt ist ebenfalls größer. Stationen eines Standardtyps sehen aus wie zuvor.
- **H104 B1 öffnet mit Sprache und Abbildung.** Die Seite zeigte B1 bisher in den Standardbildern, also
  ohne ein einziges Bild eines Typs. Jetzt lädt das Beispiel `druckfertigung.language.json` und
  `druckfertigung.mapping.json` mit. Die Sprache hat fünf Typen mehr: Annahme, Entnahme, Freigabe und
  Fehler mit je einer eigenen Zeichnung, Versand mit dem Symbol Lkw. Jede Station von B1 hat damit ein
  Bild. Die Zeichnungen sind für dieses Beispiel neu gezeichnet (R-9). Die Tests arbeiten nicht mehr auf
  den Dateien des Beispiels, sondern auf einer Vorlage unter `tests/fixtures`, die nur Drucker, Ablage
  und zwei Objekte benennt; so darf sich das Vorzeigebeispiel ändern, ohne dass die Tests ihren Sinn
  verlieren. Die Standardbilder zeigen weiterhin B2 bis B8.
- **H105 Offen: Ein Netz ohne Sprache bleibt nah am Netz.** Dass „Drucken“ ein Drucker ist, steht nicht
  im Netz. Das Werkzeug rät es nicht: Ohne Sprache gilt die generische Abbildung (FA-81). Bilder kommen
  heute nur aus einer Sprache, die jemand von Hand schreibt, später aus dem Vorschlag eines LLM (H102).
  Zu entscheiden: ob das genügt, bis die Stufe mit LLM kommt.

**Entwurf: Bilder auf Standflächen (Wunsch Fabian, 01.12.2026, zur Abnahme)**

- **H106 Entwurf, an der Anwendung ist nichts geändert.** Fabian fand die Fachsicht auch nach H103 zu
  nah am Diagramm. Der Entwurf zeigt B1 in einem anderen Stil: `docs/design/10-bilder-hell.png` und
  `-dunkel.png` (das Blatt), `11-bilder-halle-*.png` (die Halle allein), Quelle `docs/design/bilder.html`
  (im Browser öffnen, `?dunkel` für das dunkle Schema). Was er vorschlägt: Ein Bild besteht aus Flächen
  in benannten Tönen (Stahl, Blau, Holz, Papier, Dunkel, je bis zu drei Stufen) statt aus Linien in einer
  Farbe. Eine Station steht auf einer Standfläche statt in einem Kasten; die Form der Standfläche gehört
  dem Idiom, an ihr sitzen Zustandsfarbe und Zeichen. Bänder sind Förderbänder, ein Rückweg ist eine
  Spur auf dem Boden, die Halle hat Rückwand, Tore und Pfeiler. Objekte tragen weiter die Markierfarbe.
  Lage und Reihenfolge sind die von heute. Die Bilder sind für den Entwurf gezeichnet (R-9).
  **Was eine Abnahme ändern würde:** die Geometrie (FA-82), weil eine Standfläche größer ist als der
  Kasten und Bilder nach oben über sie hinausragen, also je Typ eine Größe braucht; das Format der
  Bilder (FA-83, H50, H51), weil Flächen in benannten Tönen dazukommen; die Farbregel (UI-09, H96) und
  den abgenommenen Entwurf der Halle (H62 bis H68).
  **Was der Entwurf nicht zeigt:** Zweige mit Bahnen, Felder einer Belegung, den Vorrat eines Umlaufs,
  die Bewegung, schmale Bildschirme, die Standardbilder ohne Sprache und eine Bibliothek über die
  sieben gezeichneten Dinge hinaus.
- **H107 Probe: Sprache und Bilder aus Petri-Netz und Interview (Wunsch Fabian, 01.12.2026).** Frage:
  Lässt sich, was der Entwurf zeigt, aus Netz und Interview erzeugen? An der Anwendung ist nichts
  geändert, das Bildformat der Probe ist kein Format des Werkzeugs.
  **Aufbau.** `docs/design/probe/auftrag.md` enthält das Netz B1, seine Idiome, ein kurzes Interview und
  ein Bildformat aus Flächen: Quader, Fläche, Ellipse, Vieleck und Strich in benannten Tönen, höchstens
  40 Teile innerhalb der Standfläche. Zwei frische Agenten mit zwei anderen Modellen als dem der Sitzung
  bekamen nur diesen Auftrag, sahen ihr Ergebnis nicht und schrieben in einem Wurf. Ihre Antworten
  liegen unverändert in `antwort-a.json` und `antwort-b.json`. `pruefen.ts` prüft sie mit den Prüfungen
  des Werkzeugs (Sprache, Abbildung, H100) und mit zwei neuen: Jede Fundstelle eines Begriffs muss
  wörtlich im Netz oder im Interview stehen (H102), und ein Bild darf nur bekannte Teile in erlaubten
  Tönen innerhalb der Standfläche tragen. Das Blatt: `docs/design/12-probe-hell.png` und `-dunkel.png`.
  **Ergebnis.** Beide Antworten ohne einen Befund. A: 17 Begriffe, 7 Typen, 10 von 10 Einträgen, 43 von
  43 Teilen gezeichnet. B: 13 Begriffe, 6 Typen, 10 von 10 Einträge, 24 von 24 Teile. Die fünf Bilder
  des Entwurfs lassen sich im selben Format vollständig ausdrücken (62 von 62 Teilen). Die Bilder der
  Agenten sind erkennbar, aber schlichter als die des Entwurfs; das ist mein Urteil nach Ansehen. Die
  Antworten unterscheiden sich fachlich: A führt Auftrag und Teil als zwei Objekte, B nur den Auftrag.
  Derselbe Eingang gibt also nicht dieselbe Sprache; wiederholbar wird sie erst als gespeicherte Datei.
  **Grenzen.** Zwei Läufe, ein Netz, ein Interview. Das Interview habe ich in Kenntnis des Entwurfs
  geschrieben, und es beschreibt die Dinge konkret (Tür, Sichtfenster, Rolle, Messbrücke, Tonne). Ob
  ein Bild erkennbar ist, hat außer mir niemand beurteilt. Kein Lauf mit einem Netz ohne sprechende
  Beschriftungen und kein Lauf ohne Interview.
  **Vorfall.** Der erste Anlauf mit dem Modell der Sitzung wurde zweimal von einer Sperre des Anbieters
  abgebrochen (Angabe „reasoning_extraction“), bevor eine Antwort entstand; die Ursache ist nicht
  bekannt. Für die Stufe mit LLM heißt das: Ein Aufruf kann ausbleiben, und der Rückfall auf die
  Standardsprache muss vorgesehen sein.

**Der Entwurf in der Anwendung (Wunsch Fabian, 01.12.2026: „im Tool einmal so umsetzen“)**

- **H108 Lesart des Wunsches.** Umgesetzt ist der Stil des Entwurfs (H106) samt einem Bildformat, das ein
  LLM füllen kann (H107). Nicht umgesetzt ist der Aufruf eines LLM. Die beiden Antworten der Probe sind
  als Dateien ladbar (H112).
- **H109 Bildformat „Flächen“ (Abweichung von FA-83, ergänzt H50 und H51).** Ein Typ über `station`,
  `join`, `split` oder `exit` darf `faces` tragen: höchstens 40 Teile (Quader, Fläche, Ellipse, Vieleck,
  Strich) in zwölf benannten Tönen im Rahmen der Standfläche, dazu wahlweise der Platz des Objekts in
  Arbeit. Geprüft wird Teil für Teil: Ein Teil falscher Form oder außerhalb des Rahmens wird mit der
  Warnung `language/faces` verworfen, der Rest gezeichnet. Flächen an einem Typ über einem anderen Idiom
  verwerfen den Typ. Zwei Typen mit denselben Flächen geben die Warnung aus H100. Das Schema der Sprache
  unter `docs/schemas` ist neu erzeugt, als bewusster Schritt. Beschrieben in `docs/FORMATS.md`.
- **H110 Geometrie (Abweichung von FA-82).** Station und Austritt stehen auf einer Standfläche von 124
  mal 76; zuvor waren es Kästen von 104 mal 64 und 96 mal 64. Ein Band ist 26 tief und liegt 14 über dem
  Boden. Der Plan hängt nicht mehr allein vom Strukturbericht ab: Ragt das Bild eines Typs über seine
  Standfläche hinaus, hält der Plan darüber so viel Platz frei. Die Felder einer Belegung liegen vor der
  Standfläche statt im Kasten. Unter einer Standfläche ist Platz für den Namen in zwei Zeilen zu je 19
  Zeichen; das hebt die Kürzung auf eine Zeile aus H103 auf. Über allem ist Platz für die Rückwand.
  Folge: Von Hand gesetzte Szenerie kann nach dem Wechsel der Sprache nicht mehr passen, und keine
  Warnung sagt das, solange die Abbildung zur Sprache gehört.
- **H111 Zeichnung (hebt den abgenommenen Entwurf H62 bis H68 und H103 auf, erweitert H96).** Die Halle
  hat einen Boden, eine Rückwand mit Fenstern und dem Namen des Netzes, niedrige Wände an den Seiten und
  vorn, je ein Tor zwischen zwei Pfeilern am Eintritt und am Austritt. Ein Band ist ein Förderband auf
  Füßen, ein Weg zwischen Bildern eine Spur auf dem Boden, ein Punkt, an dem Wege sich trennen oder
  treffen, ein Drehteller. Auf der Standfläche steht das Flächenbild des Typs, sonst sein Strichbild,
  ohne Sprache eine Maschine wie jede andere. Die Standfläche trägt den Zustand, nie das Bild. Der
  Austritt ist eine Rampe mit Streifen und einer Zählmarke an der Ecke. Ein Objekt ohne eigenes Bild ist
  ein Kästchen mit heller Deckfläche. Möbel der Szenerie haben eine Höhe. Farben: 30 benannte Werte mehr
  in `tokens.css`, jeder mit hellem und dunklem Wert über `light-dark()`. Das setzt Chrome 123, Firefox
  120 und Safari 17.5 voraus und liegt innerhalb der Browser aus H91.
- **H112 Beispiele und Probe.** B1 trägt sechs Flächenbilder aus dem Entwurf: Annahme, Drucker, Entnahme,
  Prüfplatz, Ausschuss und Kartons auf einer Palette am Austritt. „Teil“ ist jetzt das Standardobjekt.
  Die Sortierhalle behält Symbol und Emoji, die nun auf Standflächen stehen; ihre Szenerie ist an den
  neuen Plan versetzt. Die Probe prüft jetzt mit der Prüfung des Werkzeugs, beide Antworten bleiben ohne
  Befund. Je Antwort schreibt sie eine Sprache und eine Abbildung
  (`docs/design/probe/antwort-a.language.json` und so weiter, Herkunft `llm`), die sich über „Laden“ auf
  B1 legen lassen. Aufnahmen davon: `docs/screens/16-llm-a-*.png` und `16-llm-b-*.png`.
- **H113 Nicht umgesetzt, offen.** Der Lkw vor dem Tor, weil es kein Format für ein Bild außerhalb der
  Halle gibt. Ein Tisch statt eines Bandes als Bild eines Warteplatzes. Größenklassen: Es gibt eine
  Standfläche und dazu den Überstand. Eine mitgebaute Bibliothek von Bildern. Flächen für Objekte. Der
  Aufruf eines LLM. Ungeprüft bleiben Firefox und Safari (H82).
- **H114 Sortierhalle mit Flächenbildern (Entscheidung Fabian, 01.12.2026).** Von den Beispielen hatte
  nur B1 Flächenbilder. Fabian wählte: die Sortierhalle von Hand nachziehen, B2 bis B8 bleiben ohne
  Sprache und zeigen, wie ein Netz ohne Sprache aussieht. Die Sprache der Sortierhalle hat jetzt vier
  Flächenbilder, für dieses Beispiel gezeichnet (R-9): Scanner als Scanbogen über einem Rollentisch,
  Sortierer mit Band, Weichenarm und Schaltschrank, Tor mit halb offenem Rolltor, Rampe als Heck eines
  Lkw mit Paketen. „Tor“ ist ein Typ für drei Instanzen. „Sortierer“ und „Tor“ sind neue Typen, die
  Abbildung nennt sie; zuvor standen dort Standardstationen. Das Paket bleibt ein Emoji (H101 offen).
  Weil die Bilder höher sind, ist der Plan von 604 auf 730 hoch gewachsen; die Szenerie ist erneut
  versetzt. Das ist die Folge aus H110, hier von Hand behoben.

**Zeit und Dauer (Entscheidung Fabian, 01.12.2026; Abschnitt 10 des Auftrags nahm sie aus)**

- **H115 Dauern im Szenario, Regeln des Laufs (Ort und Name der Dauer geändert mit H122).** Ein Szenario darf `durations` tragen: ganze
  Zeiteinheiten je Transition, eine nicht genannte Transition braucht keine. Mit dem Feld zählt der Lauf
  Zeit. Ohne es bleibt alles wie zuvor: ein Bündel je Schritt, die Zeit eines Bündels ist seine Nummer;
  die bisherigen erwarteten Läufe unter `tests/golden` sind unverändert. Meine Festlegungen, zu
  bestätigen: Eine Schaltung nimmt beim Start und gibt beim Ende. Schaltungen überlappen, auch dieselbe
  Transition mehrfach; eine Begrenzung kommt nur aus dem Netz, etwa aus einer Belegung. Zu jedem
  Zeitpunkt kommt zuerst, was fällig ist: das Ende einer Schaltung vor einem Zugang, gleichzeitige Enden
  in der Reihenfolge ihrer Starts. Dann startet die Schaltpolitik, was aktiviert ist, eine Schaltung je
  Bündel. Kann jetzt nichts geschehen, springt die Zeit zum nächsten Ende oder Zugang. Eine begonnene
  Schaltung endet auch, wenn die Höchstzahl der Schritte erreicht ist. Die Schnittstelle des Netzkerns
  ist unverändert: Der Kern schaltet sofort, die Ablaufsteuerung nimmt das Erzeugte bis zum Ende wieder
  heraus. Ein Schritt zurück nimmt auch die Zeit zurück.
- **H116 Ereignisstrom und erwartete Ausgaben.** Ein Start, dessen Schaltung dauert, nennt die Zeit
  seines Endes (`until`); sein Ende steht in einem späteren Bündel. Das Feld ist wahlweise, die Fassung
  des Formats bleibt 1, alte Ströme bleiben gültig; ein Leser der alten Fassung mit geschlossenem Schema
  weist einen Strom mit `until` aber ab. Neu erzeugt als bewusster Schritt: die Schemata von Szenario,
  Ereignisstrom und Befehlsverzeichnis unter `docs/schemas`. Neu unter `tests/golden/streams`:
  `druckerei.scenario.jsonl` (seit H121) und `sortierung.scenario.jsonl`; der Browser-Lauf rechnet beide
  nach.
- **H117 Balken und Abspielen nach Zeit (löst H94 ein; der Takt ist geändert mit H123).** Je laufender Schaltung mit Dauer ein Balken,
  mehrere nebeneinander, höchstens vier: in der Fachsicht liegend an der Vorderkante der Standfläche, in
  der Netzsicht stehend in der Transition. Der Füllstand ist der Anteil der vergangenen Zeit. Beim
  Abspielen wartet die Oberfläche so lange, wie die Zeit bis zum nächsten Bündel ist: eine Zeiteinheit
  dauert bei Tempo 1 eine halbe Sekunde, mindestens gilt der bisherige Takt. Währenddessen füllen sich
  die Balken. Dafür sieht die Oberfläche einen Schritt voraus (`nextTime`: Schritt und zurück, ohne
  Spur). Bei reduzierter Bewegung stehen die Balken auf dem Stand der gezeigten Zeit. Die Leiste zeigt
  die Zeit, wenn der Lauf Zeit zählt. Der Reiter „Szenario“ hat ein Feld für Dauern. Beim Bau bemerkt
  und behoben: Das Formular hätte Dauern beim Übernehmen sonst verworfen.
- **H118 Beispiele.** Die Seite öffnet mit der Druckerei (H121), deren Lauf Zeit zählt. Die Sortierhalle
  öffnet mit `sortierung.scenario.json`, Pakete kommen über die Zeit. B1 steht im Menü wie vor dieser
  Stufe: mit seiner Sprache und dem Szenario ohne Dauern.
- **H119 Nicht umgesetzt, offen.** Dauern sind fest, nicht aus einer Verteilung gezogen. Es gibt keine
  Zeit je Marke (seit H122 hängt die Zeit an den Marken) und keine Kennzahlen wie Wartezeit oder Durchlaufzeit; `metrics` bleibt reserviert. Die
  Zeiteinheit hat keinen Namen. Die Kommandozeile führt ein Szenario mit Dauern aus, zeigt aber nichts
  Eigenes dazu.

- **H121 Wie viele Schaltungen eine Transition zugleich bedient, sagt das Netz (Fabian, 01.12.2026).**
  In B1 mit Dauern druckte der Drucker bis zu fünf Aufträge zugleich, weil das Netz ihn nicht begrenzt.
  Ich hatte daraufhin gebaut, dass eine Transition nur eine Schaltung zur Zeit bedient (Commit
  `9b32fb7`). Das war falsch und ist zurückgenommen: Fabians Muster aus dem anderen Werkzeug begrenzt
  über eine Stelle „Drucker frei“ mit so vielen Marken, wie es Drucker gibt, und dort bedient eine
  Transition mehrere Marken zugleich. Nachgerechnet an diesem Muster mit zwei Druckern und vier
  Aufträgen: Mit meiner Regel endete der Lauf zur Zeit 32, weil nur ein Druck zugleich abschloss; ohne
  sie zur Zeit 16, zwei zugleich. Es gilt wieder: Eine Transition, die aktiviert ist, während sie
  schaltet, startet erneut; begrenzt wird nur durch Stellen des Netzes. Neues Beispiel dafür:
  `druckerei.json`, B1 mit der Stelle „Drucker frei“ (zwei Marken), die „Drucken“ beim Start nimmt und
  beim Ende zurückgibt. Die Strukturanalyse erkennt sie als Belegung; in der Fachsicht liegen zwei Felder
  vor dem Drucker, es laufen höchstens zwei Balken. Im Szenario dauert nur das Drucken, weil die anderen
  Schritte keine Stelle haben, die sie begrenzt. Das Szenario `druckfertigung.dauer.scenario.json` und
  sein erwarteter Lauf sind dafür entfernt, `druckerei.scenario.jsonl` ist neu; der erwartete Lauf der
  Sortierhalle steht wieder wie in H116. Folge für das Startbeispiel: Der Reiter „Änderungen“ schreibt
  im wfn-Dialekt, der keine Ressourcenstellen kennt, und lehnt Änderungen an der Druckerei deshalb ab,
  wie schon an der Sortierhalle.
- **H122 Die Zeit hängt an den Marken, das Schalten ist atomar (Entscheidung Fabian, 01.12.2026:
  Ausrichtung auf höhere Petri-Netze).** Festlegung: Eine Transition schaltet ohne Zeitverbrauch. Eine
  Dauer ist die Verzögerung, nach der das von einer Schaltung Erzeugte verfügbar ist. Der Zustand eines
  Laufs ist damit immer eine Markierung aus verfügbaren und wartenden Marken; in einer Transition liegt
  nichts. Das gilt unverändert, wenn Marken Daten tragen und eine Transition für viele steht. Eine Regel
  wie „eine Schaltung zur Zeit je Transition“ (in H121 zurückgenommen) hätte dort keine Bedeutung.
  Umgebaut:
  1. Die Dauer steht im Netz: `delay` an der Transition, ganze Zeiteinheiten ab 0. Nur das JSON-Format
     trägt sie. Die Schreiber für den wfn-Dialekt und für PNML lehnen ein Netz mit Verzögerung ab und
     sagen warum; der Dialekt wird nicht erweitert.
  2. Der Netzkern nennt die Verzögerung je Schaltung (`Firing.delay`), nicht mehr die Ablaufsteuerung
     aus einer Tabelle. Das ist die Nahtstelle für höhere Netze: Ein Kern mit Daten an Marken kann die
     Verzögerung aus der Bindung berechnen. Der Kern für einfache Netze gibt die Verzögerung der
     Transition zurück.
  3. Im Szenario heißt das Feld `delays` statt `durations` und ersetzt je Transition die Verzögerung des
     Netzes, für die Frage „was wäre, wenn“. Umbenannt ohne neue Fassung des Formats, weil das Feld erst
     seit H115 besteht und nicht abgenommen war. Ein Lauf zählt Zeit, wenn das Netz eine Verzögerung
     trägt oder das Szenario `delays` hat.
  4. Beispiele: In `druckerei.json` trägt „Drucken“ die Verzögerung 8, das Szenario nennt keine mehr. Die
     Sortierhalle bleibt ein Netz ohne Verzögerung, ihr Szenario setzt sie. Beide Wege sind so belegt.
  5. Im Reiter „Szenario“ zeigt das leere Feld als Platzhalter, was das Netz gibt.

  Das beobachtbare Verhalten ist gleich geblieben. Nachgerechnet: Die erwarteten Läufe der Druckerei und
  der Sortierhalle unterscheiden sich nur in der Kopfzeile (Hash von Netz und Szenario), kein Bündel hat
  sich geändert. Neu erzeugt als bewusster Schritt: die Schemata von Netz, Szenario und
  Befehlsverzeichnis unter `docs/schemas`, die Kopfzeilen der beiden Läufe unter `tests/golden/streams`
  und der Hash des Netzes in `druckerei.mapping.json`. Im Browser angesehen: Die Druckerei zählt Zeit
  ohne ein Wort des Szenarios (Zeit 8 nach zehn Schritten, zwei Balken), mit `{"t_druck": 3}` im Feld
  gilt 3, mit leerem Feld wieder 8.

  Meine Annahmen, zu bestätigen:
  1. Eine Verzögerung je Schaltung, an der Transition, nicht je ausgehender Kante. Grund: Der
     Ereignisstrom verbindet ein Ende mit einem Start. Verzögerungen je Kante bräuchten mehrere Enden je
     Start.
  2. Der Ereignisstrom bleibt in seiner Form. `start` ist die Schaltung mit dem Entnommenen und `until`,
     `end` ist der Zeitpunkt, an dem das Erzeugte verfügbar wird. Die Sichten zeichnen wartende Marken
     weiter als Arbeit an der Station (Balken, „in Arbeit“). Die Ablaufsteuerung hält die wartenden
     Marken selbst; der Kern kennt nur, was verfügbar ist.
  3. Im Werkzeug ändert man eine Dauer über das Szenario. Die Verzögerung im Netz selbst ändert man in
     der Datei. Die Netzsicht schreibt sie nicht an die Transition.
  4. Die Prüfungen rechnen weiter ohne Zeit. Ob ihre Aussagen für Läufe mit Zeit gelten, ist nicht
     nachgewiesen.
  5. Ob ein Lauf Zeit zählt, liest die Ablaufsteuerung aus dem Netz (im Code als `shortcut:` vermerkt).
     Ein Kern, der Verzögerungen berechnet, die das Netz nicht nennt, muss dafür gefragt werden.

  Nicht gebaut: ein Kern für höhere Netze, Verzögerungen aus Daten oder aus einer Verteilung. Nicht an
  der Quelle geprüft: Dass zeitbehaftete gefärbte Netze die Zeit als Zeitstempel an den Marken führen,
  steht hier aus dem Gedächtnis (Jensen und Kristensen 2009). Vor einer Verwendung im Text der
  Dissertation ist das nachzuschlagen. Wie JSON-Netze Zeit behandeln, habe ich nicht nachgesehen.
- **H123 Ein Takt je Zeitpunkt, Dauern an allen Schritten der Druckerei (Entscheidung Fabian,
  01.12.2026).** Anlass: Der Lauf wirkte wie eine Abfolge. Nachgerechnet an der Druckerei aus H122: Die
  ersten sechs Bündel (vier Annahmen, zwei Druckstarts) lagen alle zur Zeit 0, das Abspielen gab aber
  jedem Bündel 0,7 Sekunden. Der Lauf hatte 75 Bündel an nur 12 Zeitpunkten, weil nur das Drucken
  dauerte. Die Reihenfolge innerhalb eines Zeitpunkts zieht die Schaltpolitik; bei Startwert 1 fiel sie
  viermal auf die Annahme. Fabian hat beides gewählt, wie von mir empfohlen:
  1. **Abspielen.** Ein Takt ist ein Zeitpunkt: Was zur selben Zeit geschieht, bewegt sich zusammen. Die
     Oberfläche nimmt dazu beim Abspielen alle Schritte, deren Bündel dieselbe Zeit haben (`run.step` in
     Folge, Vorausschau mit `nextTime`); ein neuer Befehl war nicht nötig. In einem Lauf ohne Zeit hat
     jedes Bündel seine eigene Zeit, dort bleibt ein Takt ein Bündel. Der Knopf „Schritt vor“ nimmt
     weiter ein Bündel. In einem Takt bewegt sich zuerst, was verfügbar wird (Ende einer früheren
     Schaltung, Zugang), dann, was schaltet, dann, was eine Schaltung ohne Verzögerung erzeugt
     (`slots`). Der Zustand in der Mitte (`stateWithin`) gilt jetzt für den ganzen Takt.
  2. **Beispiel.** In `druckerei.json` haben alle Schritte eine Verzögerung und je eine Stelle mit einer
     Marke je Bediener, nach dem Muster von „Drucker frei“: Annahme 2 (eine Marke), Drucken 8 (zwei),
     Entnehmen 3 (eine), Prüfen 2 (eine, für beide Ausgänge der Prüfung). Der Lauf hat jetzt 79 Bündel an
     32 Zeitpunkten und endet zur Zeit 55. Zur Zeit 2 endet die erste Annahme, die zweite beginnt und der
     erste Druck startet. Neu erzeugt als bewusster Schritt: `druckerei.scenario.jsonl` unter
     `tests/golden/streams` und der Hash in `druckerei.mapping.json`. Der Lauf der Sortierhalle ist
     unverändert.

  Dabei gefunden und behoben, ein Fehler aus H115: In einem Lauf mit Zeit ging ein Zugang verloren,
  wenn sein Schritt zurückgenommen wurde. Die Vorausschau des Abspielens nimmt jeden Schritt und nimmt
  ihn zurück, deshalb kamen in der Druckerei die zwei Aufträge zur Zeit 6 beim Abspielen nie an. Die
  erwarteten Läufe waren davon nicht betroffen, weil sie ohne Schritt zurück rechnen. Ein Test nimmt
  jetzt jeden Schritt, nimmt ihn zurück und nimmt ihn erneut und vergleicht mit dem geraden Lauf.

  Geändertes Verhalten, zu bestätigen: In der Mitte eines Takts ist eine Station schon frei, wenn das
  von ihr Erzeugte noch unterwegs ist. Zuvor galt sie bis zum Ende des Bündels als in Arbeit. Im Browser
  angesehen: Schritt und Zeit springen beim Abspielen je Takt (1/0, 4/2, 7/4, 10/6, 12/8, 17/10), zur
  Zeit 15 arbeiten beide Drucker und der Roboter zugleich. Angesehen hell, dunkel, breit und schmal.

  Offen: Haben Schaltungen ohne Verzögerung zur selben Zeit eine Kette (eine erzeugt, was die nächste
  nimmt), bewegen sie sich im Takt gleichzeitig und nicht in ihrer Reihenfolge. Die Prüfstation gehört
  zu zwei Stationen; die Fachsicht zeichnet ihr Feld an beiden. Ein Takt dauert mindestens 0,7
  Sekunden, auch wenn bis zum nächsten Zeitpunkt nur eine Zeiteinheit (0,5 Sekunden) vergeht.

**Übergang zu Stufe B (Entscheidung Fabian, 01.12.2026)**

- **H124 Stufe B beginnt, der Auftrag dazu fehlt noch.** Fabian will auf Stufe B übergehen, weil die
  Simulation ohne JSON-Netze wenig trägt. Stufe A ist gebaut, aber nicht abgenommen. Festgelegt: Ich
  entwerfe den Auftrag für Stufe B nach dem Muster von A und nehme Zeit und Dauer (H115 bis H123)
  nachträglich darin auf. Die Definition der JSON-Netze soll aus dem Artikel kommen, den die README des
  Editors zitiert. Noch nichts ist gebaut und kein Auftrag ist entworfen, weil zwei Grundlagen fehlen:
  1. **Die Definition.** Gelesen ist nur die README von `kit-bis/json-nets`, kein Code (R-9). Sie sagt:
     Stellen tragen JSON Schema, Transitionen Jsonnet, Kanten JSONPath. Was eine Marke ist, wie
     geschaltet wird, wie die Datei aussieht und ob es Zeit gibt, steht dort nicht. Der Artikel
     (Springer, DOI 10.1007/978-3-031-34241-7_3) war nicht lesbar: Die Seite beantwortet einfache Abrufe
     mit einer Prüfseite gegen automatische Zugriffe, die ich nicht umgehe, und die PDF-Fassung leitet
     auf einen nicht freigegebenen Rechner um.
  2. **Der Plan.** Auftrag A nennt als Grundlage `Plan_Simulator_modular_Fassung2_2026-11-27.md`. Er
     legt die Stufen fest und liegt mir nicht vor.

  Ohne beides entwerfe ich nichts: Abschnitt 4 des Auftrags A verbietet, eigene Semantik abzuleiten.
  Außerhalb des Repositorys geändert, mit Fabians Zustimmung: `link.springer.com` steht in der
  Netzfreigabe der Umgebung „Simulator Petri Netze“. Die Freigabe hat nicht geholfen und kann wieder
  entfallen. Bestandsaufnahme im Code: Die Ablaufsteuerung rechnet mit Marken nur über `tokenCount`,
  `addTokens` und `removeTokens` im Paket `kernel-api`. Die Pakete `domainview` (5 Stellen) und `web`
  (7 Stellen) zählen Marken direkt und brauchen für Marken mit Daten eine Anpassung. In Stufe B an der
  Quelle zu prüfen: Bibliotheken für Jsonnet und JSONPath, die ohne Server im Browser und unter Node
  laufen (R-2, R-3) und deterministisch rechnen (R-4).

- **H125 Entwurf des Auftrags für Stufe B.** Fabian hat die Dissertation von Fritsch (2025, DOI
  10.5445/IR/1000178542) als Quelle für JSON-Netze gegeben. Gelesen: Kapitel 8 vollständig, dazu 9.2,
  9.4, 9.5, 11.2.3 und 12.4. Daraus ist `AUFTRAG_B.md` entstanden, nach dem Muster von Auftrag
  A, auf Deutsch wie diese Übergabe. Er ist ein Entwurf: Gebaut wird erst nach Fabians Freigabe. Was
  die Quelle für den Bau bedeutet:
  1. Eine Markierung ist je Stelle ein Array, Marken sind dessen Kinder. Kanten tragen ein Filtertupel
     und entfernen oder fügen Werte ein, auch Substrukturen einer Marke. Das ist mehr als „Marken mit
     Daten“: Eine Schaltung kann eine Marke ändern, ohne dass eine Marke wandert. Ereignisstrom und
     Fachsicht aus Stufe A setzen wandernde Marken voraus und brauchen dafür eine Regel (EB-7, FB-51).
  2. Die Definition beschriftet eine Transition mit einem logischen Ausdruck. Ausführbar ist erst die
     dreiteilige Form des Editors aus 9.4.4 (Vorspann, Ausdrücke für den Nachbereich, Wächter). Der
     Entwurf nimmt diese Form (EB-1).
  3. Die Quelle kennt keine Zeit. Verzögerungen an JSON-Netzen sind unsere Erweiterung aus H122. Für
     verzögertes Einfügen in bestehende Marken gibt es keine Regel; der Entwurf verbietet es vorerst
     (FB-45, EB-4).
  4. Die Quelle legt das Dateiformat des Editors nicht fest. Der Entwurf sieht ein eigenes Format vor
     (EB-5).
  5. Das Beispiel der Quelle (Abbildungen 8.9 bis 8.11) ist als Abnahmetest vorgesehen. An sechs
     Stellen stimmt die Quelle nicht mit sich überein oder lässt eine Deutung offen; sie stehen mit
     Standard in Abschnitt 12 des Entwurfs. Zwei davon habe ich am Bild der Seite nachgeprüft (Def.
     8.4.4 und Def. 8.5.2 (3)).

  Weiter nicht vorgelegen hat der Plan `Plan_Simulator_modular_Fassung2_2026-11-27.md`; der Zuschnitt
  der Stufe ist deshalb mein Vorschlag. Die Datei der Dissertation liegt nicht im Repository. Nicht
  geprüft: ob es geeignete Bibliotheken für Jsonnet und JSONPath gibt; das ist das erste Arbeitspaket
  des Entwurfs (BP0).

- **H126 Auftrag B freigegeben (Fabian, 01.12.2026).** Fabian hat den Entwurf ohne Änderung
  freigegeben („mach dich an die Umsetzung“). Die Datei heißt jetzt `AUFTRAG_B.md`. Es gelten die
  Standards aus den Abschnitten 11 und 12 des Auftrags; keine der Entscheidungen EB-1 bis EB-10 und
  keine der Lesarten L-1 bis L-6 ist ausdrücklich bestätigt.
- **H127 Bericht zu BP0: Wahl der Bibliotheken.** Geprüft an der Quelle: Angaben des npm-Registers
  (Lizenz, letzte Änderung, Größe), die mitgelieferten Beschreibungen und Typen, und ein Probelauf mit
  28 Beispielen der Dissertation (Auflistungen 8.3 bis 8.11, Abbildung 8.4, die Filterausdrücke und die
  Beschriftung der Abbildung 8.10). Abnahme erfüllt: Alle 28 ergeben das erwartete Ergebnis, und das
  Ergebnis in Chromium ist byteweise gleich dem unter Node.

  | Sprache     | Wahl                                                               | Lizenz                        | Stand               | Zuwachs                                   |
  | ----------- | ------------------------------------------------------------------ | ----------------------------- | ------------------- | ----------------------------------------- |
  | JSONPath    | `jsonpath-plus` 11.3.0, mit `eval: 'safe'` und Ergebnis als Zeiger | MIT                           | geändert 03.11.2026 | zusammen mit JSON Schema 54 kB (16 kB gz) |
  | JSON Schema | `@cfworker/json-schema` 4.1.7, Fassung 2020-12                     | MIT                           | geändert 28.11.2026 | siehe oben                                |
  | Jsonnet     | `go-jsonnet` v0.22.0, eigene Ausgabe als WebAssembly               | Apache-2.0, Go-Laufzeit BSD-3 | aktuelle Marke      | 7,3 MB (1,9 MB gz), nur für JSON-Netze    |

  Begründung und verworfene Kandidaten:
  1. **JSONPath.** `jsonpath-plus` liefert JSON-Pointer-Pfadausdrücke direkt, in der Reihenfolge des
     Dokuments, und wertet Filter mit einem eigenen Auswerter statt mit `eval` aus. Das zählt, weil
     Netze aus fremden Dateien kommen. Verworfen: `jsonpath` (die Bibliothek, auf die die README des
     Editors verweist) besteht die Beispiele auch, wertet Filter aber über `static-eval` aus. `json-p3`
     lehnt `$.hobbies.0` ab, das die Dissertation als Beispiel nennt.
  2. **JSON Schema.** `@cfworker/json-schema` deutet das Schema und erzeugt keinen Code. Verworfen:
     `ajv` besteht die Beispiele ebenfalls, erzeugt aber je Schema Code mit `new Function` und braucht
     für `format` ein zweites Paket.
  3. **Jsonnet.** Kein Paket im Register passt. `tplfa-jsonnet` und die Ausgabe im Repository von
     go-jsonnet (`cmd/wasm`) rechnen richtig, antworten aber nur über ein Promise; die Schnittstelle des
     Netzkerns ist synchron, und sie asynchron zu machen hieße, Ablaufsteuerung, Befehle und Oberfläche
     aus Stufe A umzubauen. `tsonnet` (0.0.2) scheitert an Feldnamen in Anführungszeichen und an `||`.
     `@primafuture/jsonnet-runtime` nennt kein Repository und verlangt ein Object als Ergebnis.
     `@arakoodev/jsonnet` nennt keine Lizenz. Deshalb eine eigene Ausgabe: das Paket `jsonnet` mit 22
     Zeilen Go (`go/main.go`), die die offizielle Bibliothek ohne Promise aufrufen, einem Bauskript
     (`build.sh`, gebaut mit go1.24.7) und der gebauten Datei `wasm/jsonnet.wasm` im Repository, damit
     Bauen und Prüfen des Werkzeugs kein Go braucht. Zweimal gebaut ergibt dieselben Bytes. Gemessen:
     Laden rund 70 ms, eine Auswertung rund 1 ms, unter Node wie in Chromium.

  Zu bestätigen (Fabian): die eigene Ausgabe von Jsonnet mit einer 7,3 MB großen gebauten Datei im
  Repository. Der Weg zurück ist klein, weil der Auswerter hinter einer Funktion liegt
  (`loadJsonnet`). Folgen und offene Punkte: Die Seite lädt die Datei erst, wenn ein JSON-Netz geöffnet
  wird (zu bauen in BP5). Die Go-Laufzeit liest für ihren eigenen Betrieb Uhr und Zufall des Rechners;
  das Ergebnis einer Auswertung hängt davon nicht ab (R-4, ein Test rechnet zweimal). Bei der Grenze von
  10 000 Belegungen (EB-6) dauert die Suche im schlechtesten Fall rund 10 Sekunden; das ist in BP3 zu
  messen. Der Vergleich im Browser lief als Probe außerhalb des Repositorys; ein bleibender Test im
  Browser kommt mit BP4. Der Dialekt von `jsonpath-plus` geht über den zugesagten Umfang hinaus (EB-8).

- **H128 BP1: JSON-Daten und Operationen.** Das Paket `json-data` setzt FB-01 bis FB-06 um:
  Pfadausdrücke mit `select`, `parent`, `key`, `env`, Konfliktfreiheit, Ordnung, `remove`, `insert`,
  `deepRemove`, `deepInsert`, Filterausdrücke über `jsonpath-plus`, Schemas über
  `@cfworker/json-schema`. Geprüft: 28 Tests aus den Beispielen der Quelle (Abbildungen 8.3 bis 8.8,
  Auflistungen 8.2 und 8.7 bis 8.11, die Beispiele zu Def. 8.4.1 und 8.4.2, die Filterausdrücke der
  Abbildung 8.10). Keine Operation ändert das Dokument, das sie bekommt. Dabei gefunden, im Auftrag als
  Lesarten nachgetragen:
  1. **L-7, wichtig.** Das durchgehende Beispiel der Quelle schaltet nach ihrer eigenen Definition
     nicht: Die Pfadausdrücke `/0/items/0` (entfernen) und `/0/items` (einfügen) stehen nach Def. 8.4.1
     in Konflikt, und Def. 8.5.2 (7) schließt die Aktivierung dann aus. Mein Standard: Verglichen wird
     mit dem Pfadausdruck des eingefügten Werts (Pfadausdruck und Schlüssel zusammen), und gleiche
     Pfadausdrücke sind kein Konflikt. Das ist eine Deutung von mir, damit das Beispiel der Quelle
     gilt; sie wirkt erst im Kern (BP3). Bitte bestätigen oder mit Andreas Fritsch klären.
  2. **L-8.** Der Text zu Def. 8.4.2 widerspricht Regel (3) der Definition. Es gilt die Definition.

  Meine Annahmen, wo die Quelle nichts sagt: Ein Index ist eine Ziffernfolge ohne führende Null, und
  `~1` und `~0` stehen für `/` und `~`; beides ist der Standard von JSON Pointer, auf den die Quelle
  verweist, hier aus dem Gedächtnis und am Verhalten von `jsonpath-plus` geprüft. `remove` auf einen
  einfachen Wert ist ein Fehler, weil Def. 8.4.3 nur Object und Array kennt. `deepRemove` und
  `deepInsert` melden einen Fehler, wenn der Pfad im Dokument fehlt. `deepRemove` mit dem leeren
  Pfadausdruck entfernt nach dem Wortlaut der Definition das letzte Element des Wurzel-Arrays.
  Abweichung von FB-05: Die Pfadausdrücke eines Filterausdrucks kommen in der Reihenfolge der
  Bibliothek, das ist die Reihenfolge im Dokument, bei einer Vereinigung wie `[1,0]` aber die der
  Vereinigung. Sie ist fest, nur nicht immer die des Dokuments. Geprüft ist auch: Ein Filter kann keinen
  Code der Seite ausführen und das Dokument nicht ändern. Offen für BP2: Ob ein Schema selbst gültig
  ist, prüft die Bibliothek nicht; dafür braucht es das Metaschema.

- **H129 BP2: Netzmodell, Format und Prüfung für JSON-Netze.** Umgesetzt sind FB-10 bis FB-15 und
  FB-60, dazu vorgezogen FB-61. Abnahme erfüllt: J1 bis J3 werden gelesen und geschrieben, und zu
  jedem Fall aus FB-14, den der Leser prüfen kann, gibt es ein abgelehntes Netz mit Meldung und Element.
  Geprüft: 30 neue Tests, `npm run check` (575 Tests), Bau der Anwendung, `npm run test:browser`.
  1. **Netzmodell.** Kein zweiter Netztyp: Stellen, Transitionen und Kanten des bestehenden Modells
     tragen die Beschriftungen als wahlweise Felder (Schema und Markierung, Beschriftung, Filtertupel).
     In einem JSON-Netz ist die Zahl der Anfangsmarken die Länge der Markierung, und jede Kante hat das
     Gewicht 1. So arbeiten Strukturanalyse, Sichten und Befehle aus Stufe A unverändert weiter.
  2. **Format `json-net`** mit Schema unter `docs/schemas` (neu, bewusster Schritt). Zwei Formate teilen
     die Endung `.json`; gelesen wird das Format, das die Datei im Feld `format` nennt (`formatFor`, an
     einer Stelle für Oberfläche, Kommandozeile und Tests). `convert --to json-net` schreibt ein
     einfaches Netz als JSON-Netz (FB-15). Die Formate für einfache Netze lehnen ein JSON-Netz ab. Das
     bisherige JSON-Format heißt in der Oberfläche jetzt „Netz als JSON (Format des Werkzeugs)“.
  3. **Prüfung `json-net`** (`checkJsonNet` im Paket `json-data`): dieselben Regeln als Befunde. Soundness
     und Beschränktheit melden für ein JSON-Netz nur, dass sie nicht geprüft werden (FB-61); sonst hätten
     sie das Netz wie eines mit ununterscheidbaren Marken beurteilt.
  4. **Beispiele.** `lieferung.json` (J1) ist das Netz der Abbildungen 8.9 und 8.10 mit den Lesarten L-1
     und L-2; die Schemas sind von mir, die Quelle nennt keine. `substruktur-entfernen.json` und
     `substruktur-einfuegen.json` (J2) sind eigene kleine Netze. `druckerei-daten.json` (J3): Ein Auftrag
     nennt die Druckzeit seines Teils und wie oft der Druck misslingt; „Teil in Ordnung“ und „Fehldruck“
     entscheiden danach, das Drucken zählt mit und merkt sich den Drucker. Alle Kanten bewegen dort ganze
     Marken.

  Abweichungen vom Auftrag und Annahmen:
  1. **Ungültiges Schema (FB-14).** Geprüft wird nur, dass das Schema ein Object oder ein Wahrheitswert
     ist. Eine Prüfung gegen das Metaschema fehlt, weil die Bibliothek es nicht mitbringt. Offen.
  2. **Unlesbarer Filterausdruck (FB-14).** Gelesen wird er an der Anfangsmarkierung seiner Stelle. Ein
     Fehler, der erst an späteren Daten auftritt, zählt dann als nicht aktiviert (BP3).
  3. **Nicht übersetzbarer Ausdruck (FB-14).** Nicht im Leser: Jsonnet wird asynchron geladen, der Leser
     ist synchron. Die Prüfung kommt mit dem Kern in BP3.
  4. **Variable ohne Wert (FB-14) und Voreinstellung (FB-11).** Abgelehnt wird eine benannte Schlüssel-
     oder Wertvariable des Nachbereichs ohne Ausdruck. Nennt eine Kante keine Variable, gilt die
     Voreinstellung (`"-"` und `{}`).
  5. **Zusätzlich abgelehnt**, im Auftrag nicht genannt: ein Name, der in Jsonnet keine Variable sein
     kann (die Liste der reservierten Wörter ist aus dem Gedächtnis; BP3 übersetzt ohnehin), und ein
     Ausdruck für eine Variable, die die Belegung schon festlegt.
  6. **FB-45** (Verzögerung nur bei ganzen Marken) wird schon hier beim Lesen geprüft.

  Zwischenstand, der mit BP3 und BP4 endet: Oberfläche und `run` können ein JSON-Netz laden, aber nicht
  ausführen. Das Standardszenario verlangt den Kern `json`, den es noch nicht gibt; die Meldung lautet
  „unknown kernel“. Die Beispiele J1 bis J3 stehen noch nicht im Menü der Seite. Nicht angesehen: die
  Oberfläche mit einem JSON-Netz, weil es dort noch nichts zu sehen gibt.

- **H130 BP3: Netzkern für JSON-Netze.** Das Paket `kernel-json` setzt FB-20 bis FB-26 um. Abnahme
  erfüllt: Der Kern besteht den Vertragstest des Erweiterungspunkts, und am Beispiel der Quelle (J1)
  findet er genau die drei Belegungen der Tabellen 8.2 und 8.3, in ihrer Reihenfolge und mit ihren
  Variablenwerten, und schaltet unter der ersten zur Markierung der Abbildung 8.11. Geprüft: 14 Tests
  des Kerns, `npm run check` (597 Tests), Bau der Anwendung, `npm run test:browser`. Weitere Tests:
  Lauf bis zum Stillstand (zwei Schaltungen), die Beschriftung wie gedruckt ergibt eine Belegung (L-1),
  ein strengeres Schema schließt Belegungen aus (Def. 8.5.2 (7)), Substrukturen entfernen und einfügen
  (J2), die Druckerei mit Daten (J3): Druckzeit und Drucker aus den Daten, „Teil in Ordnung“ und
  „Fehldruck“ nach den Daten des Teils.
  1. **Darstellung der Marken, Abweichung von FB-30.** Der Auftrag wollte Zählen, Hinzufügen und
     Entfernen in den Kern verlegen. Gebaut ist, was Stufe A vorgesehen hatte: Die Funktionen in
     `kernel-api` kennen jetzt zwei Darstellungen. Grund: Markierungen müssen allein aus dem
     Ereignisstrom folgen (FA-44), also ohne Kern. In einer Markierung steht je Stelle ihr Array; was
     eine Schaltung bewegt, ist ein Entfernen oder Einfügen von Werten an Pfadausdrücken. Als Marke
     zählt dabei nur ein ganzes Kind des Wurzel-Arrays.
  2. **Reihenfolge der Aufzeichnung.** Gemeldet wird immer „erst entfernen, dann einfügen“. Wo Def.
     8.5.3 erst einfügt, schreibt der Kern den Pfad des Einfügens so um, wie er nach dem Entfernen
     gilt, und lehnt die Belegung ab, falls das nicht dieselbe Markierung ergäbe.
  3. **L-7 ist so gebaut wie im Auftrag als Standard genannt.** Weiter unbestätigt.
  4. **Gleicher Name, gleicher Wert** (FB-12) heißt: gleiche JSON-Werte. Zwei gleiche Dokumente an
     verschiedenen Positionen sind dabei nicht zu unterscheiden.
  5. **Dokumentvariable einer Kante mit Filterausdruck `$`**: nach dem Wortlaut von Def. 8.5.2 (5) das
     ganze Array der Stelle.
  6. **Suche nach Belegungen.** Reihenfolge: Kanten im Vorbereich nach Stelle, dann Kanten im
     Nachbereich nach Stelle, die letzte läuft am schnellsten. Grenze 10 000 Kombinationen (EB-6); wird
     sie erreicht, nennt der Kern das (`failures()`). Die Beschriftungen aller Kombinationen einer
     Transition wertet ein einziger Aufruf von Jsonnet aus; scheitert er, wird einzeln ausgewertet,
     damit eine scheiternde Belegung für sich zählt (FB-25). Gemessen: 10 000 Kombinationen in 0,6
     Sekunden (einzeln ausgewertet waren es 5,5), die Beispiele in wenigen Millisekunden. Neu berechnet
     wird eine Transition nur, wenn sich eine ihrer Stellen geändert hat.
  7. **Nicht übersetzbarer Ausdruck (FB-14)**: Der Kern lehnt das Netz beim Anlegen ab und nennt die
     Transition (`checkInscriptions`). Als Prüfung in der Oberfläche fehlt das noch, weil Jsonnet dort
     erst geladen werden muss (BP5).
  8. **Jsonnet wird vor dem Anlegen eines Kerns geladen** (`prepareJsonKernel`). Ohne das meldet der
     Kern einen Fehler.

  Offen: NB-02 (50 Knoten, 200 Marken je Stelle, kein spürbares Warten) ist nicht an einem solchen Netz
  gemessen. Ein Einfügen zurückzunehmen ist nur für ganze Marken definiert; mehr braucht die
  Ablaufsteuerung nach FB-45 nicht. Oberfläche und `run` führen ein JSON-Netz weiter nicht aus (BP4).

- **H131 Bericht zu BP4: Ablaufsteuerung, Szenario, Zeit, Ereignisstrom, Kommandozeile.** Umgesetzt
  sind FB-30 bis FB-53 und FB-62 (FB-61 schon in BP2). Abnahme, Punkt für Punkt:
  1. **Erwartete Läufe für J1 bis J3** liegen unter `tests/golden/streams` (vier neue Dateien, bewusster
     Schritt): `lieferung`, `substruktur-entfernen`, `substruktur-einfuegen`, `druckerei-daten`. Erfüllt.
  2. **Die Markierung nach jedem Bündel folgt aus dem Strom allein.** Der Test rechnet jedes Szenario
     Schritt für Schritt und vergleicht mit der Markierung des Kerns, auch während Marken auf ihre
     Verzögerung warten. Erfüllt, für die JSON-Netze und für die Läufe mit Zeit aus Stufe A.
  3. **Die erwarteten Läufe von B1 bis B8, der Druckerei und der Sortierhalle sind byteweise
     unverändert.** Erfüllt: Keine dieser Dateien hat sich geändert. Eine Transition mit nur einer
     Belegung zieht keine Zahl aus dem Generator.
  4. **Gleiche Bytes im Browser** (aus H127 nachgeholt): `npm run test:browser` lädt Jsonnet in die Seite
     und rechnet alle erwarteten Läufe nach, auch die vier neuen. Erfüllt in Chromium.

  Geprüft: `npm run check` (613 Tests), Bau, `npm run test:browser`, die gebaute Kommandozeile an J1 und
  J3 von Hand. Was gebaut ist:
  1. **Szenario.** `initialMarking` nimmt je Stelle eine Zahl oder das Array der Dokumente; ein Zugang
     nennt `count` oder `documents`. `cases` wird für ein JSON-Netz abgelehnt. Neu für alle Netze: Ohne
     `cases` und ohne `initialMarking` startet das Netz in seiner eigenen Anfangsmarkierung; bisher war
     genau eines von beiden Pflicht. Das Standardszenario eines JSON-Netzes nutzt das.
  2. **Wahl der Belegung (FB-31, EB-3).** Unter `random` und `weighted` zieht der Generator
     gleichverteilt, unter `priority` gilt die erste, von Hand nennt der Aufrufer den Index
     (`run.bindings`, `step(transition, index)`).
  3. **Ereignisstrom.** Für JSON-Netze steht im Kopf die Fassung 2. `start` nennt die Belegung, die
     bewegten Werte stehen als Entfernen und Einfügen mit Pfadausdruck. Gleitkommazahlen kommen vor
     (FB-53). Die Schlüssel eines Objects behalten die Reihenfolge des Dokuments; was Jsonnet berechnet
     hat, ist nach Schlüsseln sortiert. Geändert als bewusster Schritt: die Schemata von Szenario,
     Ereignisstrom und Befehlsverzeichnis unter `docs/schemas`.
  4. **Zeit (FB-44, FB-45).** Die Verzögerung kommt je Schaltung aus dem Kern, in J3 aus den Daten des
     Auftrags. Was eine Schaltung mit Verzögerung erzeugt, hält die Ablaufsteuerung wie bisher zurück;
     das geht, weil eine solche Schaltung nur ganze Marken einfügt. Ein `delays` im Szenario ersetzt
     auch einen Ausdruck.
  5. **Kommandozeile (FB-62).** `run`, `batch`, `validate` und `convert` arbeiten mit JSON-Netzen. Die
     Kommandozeile lädt Jsonnet vor jedem Aufruf aus der Datei im Repository (rund 0,1 Sekunde, auch
     für einfache Netze). `validate` prüft jetzt auch, ob sich die Beschriftungen übersetzen lassen
     (Prüfung `json-inscriptions`, FB-14).
  6. **Ein Zugang, den die Stelle nach ihrem Schema nicht nimmt**, wird abgelehnt; der Lauf bleibt, wie
     er war.

  Am Lauf von J3 abgelesen: Der Auftrag bestimmt die Druckzeit und wie oft der Druck misslingt. Über
  drei Startwerte gibt es in jedem Lauf dieselben vier Fehldrucke; nur die Reihenfolge der Aufträge und
  die Wahl des Druckers hängen vom Startwert ab. Der Lauf endet zur Zeit 40 mit sechs versandfertigen
  Aufträgen.

  Offen und nicht geprüft: Die Oberfläche führt ein JSON-Netz noch nicht aus (BP5): Sie lädt Jsonnet
  nicht und meldet „unknown kernel“. Firefox und WebKit sind in der Arbeitsumgebung nicht installiert.
  Die Kommandozeile findet Jsonnet nur im Repository, nicht als einzelne ausgelieferte Datei. NB-02 ist
  nicht an einem Netz mit 50 Knoten gemessen. Weiter unbestätigt: die eigene Ausgabe von Jsonnet (H127)
  und die Lesart L-7 (H128); beide tragen jetzt alle Läufe der JSON-Netze.

- **H132 Bericht zu BP5 und BP6: JSON-Netze in der Oberfläche.** Umgesetzt sind FB-70 bis FB-73 und
  FB-80 bis FB-83. Die Seite führt JSON-Netze aus; im Menü stehen J1, die beiden Netze zu J2 und J3.
  Abnahme:
  1. **BP5 im Browser an J1:** Belegung von Hand wählen, schalten, Markierung ansehen. Erfüllt, als
     Test im Browser: Der Reiter „Daten“ zeigt die drei Belegungen der Quelle, „Unter Belegung 2
     schalten“ nimmt eine Maus aus dem Lager, die Stelle zeigt danach zwei Marken.
  2. **BP6 im Browser an J3:** Erfüllt. Die Druckerei mit Daten spielt in der Fachsicht ab, mit den
     Bildern und Namen der Druckerei, mit Zeit und Balken.

  Geprüft: `npm run check` (615 Tests), `npm run test:browser` (17 bestanden, 2 übersprungen, darunter
  ein neuer Test für JSON-Netze und der Durchlauf aller 14 Beispiele des Menüs), Bildschirmfotos hell
  und dunkel, breit und schmal (`docs/screens/17` bis `19`), angesehen. Was gebaut ist:
  1. **Jsonnet wird erst geladen, wenn ein JSON-Netz geöffnet wird.** Die Datei gehört zur Seite (R-3)
     und wird einmal geholt; wer nur einfache Netze ansieht, lädt sie nie. Solange sie lädt, sagt die
     Seite, dass sie lädt. Der Worker der Prüfungen lädt Jsonnet für sich; so prüft die Seite auch, ob
     sich Beschriftungen übersetzen lassen (aus H130 nachgeholt).
  2. **Reiter „Daten“ (FB-70, FB-71, FB-83),** nur bei einem JSON-Netz: zur gewählten Stelle ihre Marken
     an der gezeigten Position und ihr Schema; zur gewählten Transition Vorspann, Ausdrücke, Wächter,
     Verzögerung, die Filtertupel ihrer Kanten und ihre Belegungen mit je einem Knopf zum Schalten. Die
     Auswahl ist die der Sichten: Ein Klick auf ein Bild der Fachsicht zeigt die Daten dahinter. Ohne
     Auswahl bietet der Reiter die Elemente an. Seit H134 steht das in der Leiste neben den Sichten; den
     Reiter gibt es nicht mehr.
  3. **Reiter „Ereignisse“ (FB-72):** Unter einer Schaltung stehen aufklappbar die Belegung und die
     entfernten und eingefügten Werte mit Pfadausdruck. In der Kurzform steht `~` an einer Stelle, deren
     Marken geändert wurden, ohne dass eine ging oder kam.
  4. **Fachsicht (FB-80 bis FB-82):** Die Strukturanalyse liest J3 wie die Druckerei; eine eigene
     Abbildung `druckerei-daten.mapping.json` gibt Namen und Bilder. Ändert eine Schaltung nur einen
     Teil einer Marke, wandert kein Objekt; die Station zeigt sich in Arbeit.
  5. **Befehle:** `run.fire` nimmt den Index einer Belegung; `bindingsOf` nennt die Belegungen an der
     gezeigten Position. Neu erzeugt als bewusster Schritt: das Befehlsverzeichnis unter `docs/schemas`.
  6. **Behoben beim Bau:** Eine Meldung der Seite über das geladene Netz (etwa „keine Fachsicht“) wurde
     nach dem Laden wieder gelöscht, weil das Laden jetzt warten kann. Sie bleibt nun stehen.

  Abweichungen und Annahmen:
  1. **FB-70** verlangt die Beschriftung bei der Auswahl eines Elements, auch einer Kante. Kanten sind
     nicht wählbar; ihre Filtertupel stehen bei ihrer Transition.
  2. **„Fall einlegen“** gibt es bei einem JSON-Netz nicht: Ein Fall ist dort ein Dokument und kommt mit
     dem Szenario.
  3. **Was der Kern zählt** (gescheiterte Ausdrücke, abgebrochene Suche, FB-25) zeigt die Oberfläche
     nicht.
  4. **J1 in der Fachsicht:** Die Strukturanalyse liest die Stelle „Auftrag“ als Belegung, weil die
     Transition aus ihr nimmt und in sie zurückgibt. Das ist die Lesart der Struktur, nicht die der
     Daten. `substruktur-entfernen.json` hat keine Endstelle und deshalb nur die Netzsicht.
  5. **Der Reiter „Änderungen“** lehnt ein JSON-Netz ab, weil er im wfn-Dialekt schreibt.
  6. **Im Test wird ein Bild der Fachsicht über die Tastatur gewählt:** Das Bild einer schaltbaren
     Station bewegt sich, und der Klick des Testwerkzeugs wartet auf Ruhe. Mit der Maus von Hand geht es.

  Offen: Firefox und WebKit sind nicht installiert. Das Laden von Jsonnet ist nur lokal gemessen; auf
  der veröffentlichten Seite sind es 1,9 MB über das Netz. NB-02 ist nicht an einem großen Netz
  gemessen. Unbestätigt bleiben die eigene Ausgabe von Jsonnet (H127), die Lesart L-7 (H128) und alle
  Standards aus den Abschnitten 11 und 12 des Auftrags.

**Nach Stufe B: Angaben zum Lauf (Wunsch Fabian, 03.12.2026)**

- **H133 Leiste zum gewählten Element.** Fabians Wunsch: nach dem Lauf eine Transition anklicken und
  rechts sehen, was mit ihr in der Simulation geschah. Das geht über Auftrag B hinaus, der Kennzahlen
  ausnimmt; Fabian hat es als nächsten Schritt gewählt. Gebaut ist die Spalte rechts neben den Sichten,
  für die Auftrag A den Platz vorsah (UI-07). Sie erscheint, sobald ein Element gewählt ist, und zeigt:
  1. **Transition:** Zahl der Schaltungen; in einem Lauf mit Zeit die Zeit in Arbeit (Summe der
     vergangenen Verzögerungen), wie viele Schaltungen im Mittel und höchstens zugleich in Arbeit waren,
     die Dauer im Mittel; dazu die Liste der Schaltungen mit Beginn und Ende. Ein Klick auf eine
     Schaltung springt zum Zustand danach. Bei einem JSON-Netz steht daneben in Kurzform, woran
     geschaltet wurde (die einfachen Felder des ersten Dokuments der Belegung).
  2. **Stelle:** Marken jetzt, Höchststand und Mittel über die Zeit, in einem Lauf ohne Zeit über die
     Schritte. Bei einer Ressource ist das Mittel, wie viele im Mittel frei waren.

  Die Angaben folgen allein aus dem Ereignisstrom, wie die Markierungen (`transitionFigures`,
  `placeFigures`); die Ablaufsteuerung ist nicht geändert. Geprüft: drei Tests der Berechnung am
  erwarteten Lauf der Druckerei (elf Drucke, 88 Zeiteinheiten, höchstens zwei zugleich; im Mittel 0,4
  von zwei Druckern frei, also 80 Prozent Auslastung, was zu 88 von 2 mal 55 passt), drei Tests der
  Spalte, ein Test im Browser, Bildschirmfotos hell und dunkel, breit und schmal (`docs/screens/20` und
  `21`), angesehen. `npm run check` (621 Tests) und `npm run test:browser` (18 bestanden, 2
  übersprungen) sind grün.

  Meine Festlegungen, zu bestätigen:
  1. Die Angaben blicken von der gezeigten Position zurück. Am Ende des Laufs sind es die des ganzen
     Laufs; beim Zurückspulen stimmen sie zum gezeigten Zustand. Die Spalte sagt das in einer Zeile.
  2. „Im Mittel in Arbeit“ ist die Zeit in Arbeit geteilt durch die vergangene Zeit, also die mittlere
     Zahl gleichzeitiger Schaltungen. Eine Auslastung in Prozent zeigt die Spalte nicht, weil die
     Transition nicht weiß, wie viele Bediener es gibt; das steht an der Stelle der Ressource.
  3. Auf einem schmalen Bildschirm liegt die Spalte unter den Sichten und nimmt höchstens ein Drittel
     der Höhe.

  Nicht gebaut: Wartezeit und Durchlaufzeit je Fall. In einfachen Netzen sind die Marken nicht zu
  unterscheiden; in JSON-Netzen ginge es über ein Feld des Dokuments und braucht die Festlegung, was
  ein Fall ist. Zu wissen: In der Netzsicht schaltet ein Klick auf eine aktivierte Transition sie, wie
  seit Stufe A; gewählt wird sie dort, wenn sie nicht aktiviert ist, in der Fachsicht immer.

- **H134 Leiste: Symbole, und die Daten eines JSON-Netzes mit Anpassen.** Fabians Wünsche vom
  03.12.2026: die Leiste ansprechender, mit Symbolen; und für die Netzsicht dasselbe mit den JSON-Daten
  des gewählten Elements, die sich auch anpassen lassen. Das zweite geht über Auftrag B hinaus („Kein
  Editor für JSON-Netze“); Fabian hat es beauftragt. Gebaut:
  1. **Aussehen.** Kopf mit einem Zeichen für Stelle oder Transition. Die Angaben zum Lauf sind Kacheln
     mit Symbol, Name und Zahl. Die Leiste hat zwei Teile, „Im Lauf“ und „Daten“, die sich auf- und
     zuklappen lassen.
  2. **Daten in der Leiste.** Was der Reiter „Daten“ zeigte (H132), steht jetzt in der Leiste; den
     Reiter gibt es nicht mehr. FB-70 und FB-71 verlangen die Anzeige, nicht den Ort. Zu einer Stelle:
     ihre Marken an der gezeigten Position, darunter ihr Eintrag aus der Netzdatei (Markierung zu Beginn
     vor dem Schema). Zu einer Transition: ihr Eintrag mit den Einträgen ihrer Kanten, darunter die
     Belegungen mit „Unter Belegung n schalten“. Die Liste der Elemente zum Anwählen ist entfallen;
     gewählt wird in den Sichten.
  3. **Anpassen.** Der Eintrag steht in einem Textfeld. „Übernehmen“ macht daraus einen Änderungssatz
     und bestätigt ihn sofort; der Lauf beginnt neu, der Änderungssatz steht im Reiter „Änderungen“.
     Dafür nimmt ein Änderungssatz an einem JSON-Netz jetzt einen Teil seiner Datei (Listen `places`,
     `transitions`, `arcs`): Jeder Eintrag ersetzt den mit demselben Schlüssel, das Ergebnis wird wie
     eine Datei gelesen und geprüft. Die Zeilen nach FA-104 trägt der wfn-Dialekt für JSON-Netze nicht.
     Der Reiter „Änderungen“ nimmt denselben Text und zeigt dann wie bisher die Vorschau.

  Abweichungen und Festlegungen, zu bestätigen:
  1. **UI-05 gilt für JSON-Netze nicht mehr.** In der Netzsicht wählt ein Klick auf eine Transition
     eines JSON-Netzes sie aus, auch wenn sie aktiviert ist. Sonst käme man an ihre Daten und ihre
     Belegungen nicht heran. Geschaltet wird in der Leiste unter einer Belegung oder über die
     Laufleiste. Bei einfachen Netzen schaltet der Klick wie bisher.
  2. **„Übernehmen“ überspringt die Vorschau** nach FA-105: Der Klick gilt als Bestätigung. Wer die
     Vorschau will, trägt den Text im Reiter „Änderungen“ ein.
  3. **Nur Ersetzen.** Stellen, Transitionen und Kanten lassen sich so ändern, nicht hinzufügen oder
     entfernen. Die Kennung bleibt.
  4. **Geändert wird das Netz, nicht der laufende Zustand.** Die Marken an der gezeigten Position sind
     nur Anzeige. Wer andere Marken will, ändert die Markierung zu Beginn; der Lauf beginnt dann neu.
     Setzt das Szenario eine eigene Anfangsmarkierung, gilt weiter die des Szenarios.
  5. Die Leiste ist mit Daten breiter (28 statt 22 rem), weil JSON Platz braucht.

  Am Rand geändert: `change.confirm` gibt die Kennung des bestätigten Änderungssatzes zurück, damit
  die Leiste eine Ablehnung erkennt und den Vorschlag dann verwirft. Die Schemata unter `docs/schemas`
  sind unverändert.

  Geprüft: `npm run check` (631 Tests), darunter neun neue für Änderungen an einem JSON-Netz (Ersetzen,
  Vorschau, acht fehlerhafte Änderungen mit Grund) und einer für die Daten in der Leiste;
  `npm run test:browser` (18 bestanden, 2 übersprungen), darin an J1: Marken einer Stelle, Transition
  wählen, unter Belegung 2 schalten, Wächter ändern und übernehmen, fehlerhaften Text ablehnen.
  Bildschirmfotos `docs/screens/17`, `18`, `20`, `21` und neu `22`, hell und dunkel, breit und schmal,
  angesehen.

  Nicht gebaut und bekannte Grenzen: kein Zurücksetzen des Textfelds außer über das Schließen der
  Leiste; keine Hervorhebung der JSON-Syntax; ein Fehler in einem Jsonnet-Ausdruck fällt erst im
  Reiter „Prüfungen“ auf, nicht beim Übernehmen; Kanten sind nicht einzeln wählbar, sie stehen bei
  ihrer Transition.

- **H135 Die Leiste unterscheidet die beiden Sichten.** Fabians Wunsch vom 03.12.2026: In der Fachsicht
  braucht er kein JSON, in der Netzsicht gegebenenfalls keine Angaben zum Lauf. Gebaut:
  1. In der Fachsicht gewählt: nur der Teil „Im Lauf“, keine Daten.
  2. In der Netzsicht eines JSON-Netzes gewählt: der Teil „Daten“; „Im Lauf“ steht zugeklappt darüber
     und ist mit einem Klick da. Das ist meine Lesart von „gegebenenfalls“; ganz weglassen wäre eine
     Zeile.
  3. In der Netzsicht eines einfachen Netzes gewählt: „Im Lauf“, weil es dort keine Daten gibt.
  4. Anders gewählt, etwa über einen Befund im Reiter „Prüfungen“: beide Teile.
  5. Ein gewähltes Element, das in der anderen Sicht angeklickt wird, bleibt gewählt und zeigt dann
     den Teil dieser Sicht. Vorher hob der zweite Klick die Auswahl auf.

  Die Oberfläche merkt sich, in welcher Sicht gewählt wurde; der Zustand der Anwendung und die
  Kommandos sind unverändert. Geprüft: `npm run check` (631 Tests, der Test der Leiste erweitert),
  `npm run test:browser` (18 bestanden, 2 übersprungen, an J1 beide Fälle und der Wechsel der Sicht),
  Bildschirmfoto `docs/screens/17` angesehen.

- **H136 Annahmen: Stellgrößen für den Fachanwender in der Fachsicht (Vorschlag, kein Auftrag).**
  Fabians Wunsch vom 03.12.2026: Ein Fachanwender soll Parameter anpassen können, ohne ins Netz und in
  JSON zu schauen, zum Beispiel mehr Drucker. Sein Mockup (Annahmen, Kennzahlen, Szenarien im Vergleich)
  war ausdrücklich nur Anregung. Für diesen Schritt gibt es keinen Auftrag und keine Anforderungsnummer;
  gebaut ist der kleinste Teil, der den Wunsch erfüllt, und er ist ein Vorschlag zur Abnahme.

  Gebaut:
  1. **Abgeleitet, nicht erklärt.** Die Annahmen kommen aus dem Netz und der Fachsicht, niemand muss sie
     anlegen: „Fälle zu Beginn“ (einfaches Netz mit Startstelle), „Anzahl“ je Kapazität und Träger
     (Drucker, Roboter, Paletten), „Dauer“ je Schritt mit Bild, wenn der Lauf Zeit zählt. Sie tragen die
     Namen der Fachsicht und stehen in der Reihenfolge des Bildes, von links nach rechts. Das setzt
     voraus, dass das Netz Ressourcenstellen und Dauern schon enthält; siehe H137.
  2. **Sie landen im Szenario, das Netz bleibt.** Jede Änderung ist ein `scenario.set`: Der Lauf beginnt
     neu, der Schritt lässt sich rückgängig machen, die Abbildung passt weiter zum Netz, und das
     Szenario lässt sich wie bisher speichern. Kein neues Kommando, kein neues Feld im Szenario.
  3. **Wo:** Der Knopf „Annahmen“ im Kopf zeigt alle in der Leiste. Wer in der Fachsicht eine Station
     wählt, sieht ihre Annahmen über dem Teil „Im Lauf“ (bei „Drucken“: Anzahl Drucker, Dauer Drucken).
     In der Netzsicht gewählt, zeigt die Leiste keine Annahmen (H135). Eine ganze Zahl gilt sofort beim
     Tippen. Eine geänderte Zahl ist markiert und hat einen Knopf zurück auf den Ausgangswert.
  4. **Die Fachsicht zeichnet, was der Lauf annimmt.** Bisher nahm sie die Zahl der Felder einer
     Kapazität aus dem Netz. Jetzt nimmt sie sie aus der Anfangsmarkierung des Laufs. Das gilt auch für
     ein Szenario aus einer Datei, das eine andere Zahl nennt als das Netz; dort stimmte das Bild vorher
     nicht.

  Annahmen und Abweichungen:
  1. **Wechsel von `cases` zu `initialMarking`.** Eine Anzahl von Marken lässt sich im Szenario nur
     über die vollständige Anfangsmarkierung sagen, und `cases` und `initialMarking` schließen sich aus.
     Die erste geänderte Anzahl schreibt deshalb die Anfangsmarkierung des Laufs vollständig ins
     Szenario; die Fälle stehen dann dort als Marken der Startstelle. Der Lauf ist derselbe.
  2. **Mehr Dokumente in einem JSON-Netz.** Ein Drucker mehr ist ein Dokument mehr. Regel: erst die
     Dokumente, die der Lauf hat, dann die des Netzes, dann Kopien des letzten; eine Zahl am Ende eines
     Textes zählt weiter („Drucker 2“ wird „Drucker 3“). Ein Dokument ohne solche Zahl wird unverändert
     kopiert. Das ist eine eigene Festlegung; unterscheiden sich die Dokumente fachlich (ein schnellerer
     Drucker), gehört das in die Netzsicht (H134).
  3. **Dauer aus den Daten.** Rechnet ein JSON-Netz die Dauer aus dem Dokument (Druckzeit des
     Auftrags), steht im Feld „aus den Daten“. Eine Zahl dort ersetzt die Rechnung für alle Fälle, so wie
     `delays` es schon tat.
  4. **„Fälle zu Beginn“ hat keinen Ausgangswert**, weil das Netz dazu nichts sagt. Zurück geht es dort
     über Rückgängig.
  5. **Keine Obergrenze** für eine Anzahl. Eine sehr große Zahl zeichnet entsprechend viele Felder.
  6. Keine Annahmen gibt es für einen geladenen Ereignisstrom (er wird nicht neu gerechnet) und für ein
     Netz ohne Fachsicht; dort bleibt der Reiter „Szenario“.

  Nicht gebaut, aus dem Mockup und dem Gespräch: erklärte Stellgrößen, die sich nicht aus dem Netz
  ergeben (Raten wie ein Anteil Fehldrucke, Regeln im Prozess zur Auswahl, die Umgebung über die Zeit),
  die Kennzeichnung „geschätzt“, Ankünfte im Lauf als Annahme, Varianten gegen eine Basis mit
  Kennzahlen und Vergleich, viele Läufe mit Verteilung. Die Felder `variants` und `metrics` des
  Szenarios bleiben leer. Das wäre ein eigener Auftrag.

  Geprüft: `npm run check` (638 Tests; fünf neue für die Ableitung und das Setzen an der Druckerei und
  an der Druckerei mit Daten, zwei für die Leiste), `npm run test:browser` (19 bestanden, 2
  übersprungen; neu der Weg über Knopf, Feld, Lauf, Station und zurück), Bildschirmfotos
  `docs/screens/23` bis `26` in hell und dunkel, breit und schmal angesehen.

- **H137 Berichtigung zu H136: Die Eingabe ist ein einfaches Petri-Netz plus Interview (Fabian,
  03.12.2026).** In meinem Bericht zu H136 stand, Anzahl, Dauer und Fälle ergäben sich aus dem Netz und
  bräuchten kein Interview. Das stimmt nur für die von Hand angereicherten Beispiele (`druckerei.json`,
  `druckerei-daten.json`, `ressourcen.pnml`), die Ressourcenstellen mit Marken und Dauern enthalten.
  Die vorgesehene Eingabe hat das nicht: Ein einfaches Petri-Netz wie B1 (`druckfertigung.wfn`) kennt
  keine Ressourcenstellen und keine Dauern. Die Leiste zeigt dort nur „Fälle zu Beginn“.

  Folge: Anzahl je Ressource, Dauer je Schritt und Last (Fälle, Ankünfte) kommen aus dem Interview.
  H136 baut den Ort, an dem diese Werte danach stehen und sich ändern lassen, nicht ihre Herkunft. Der
  Schritt dazwischen fehlt:
  1. Dauern und Last brauchen keine Änderung am Netz; sie können ins Szenario (`delays`, `cases`,
     `arrivals`). Die Leiste bietet „Dauer“ aber erst an, wenn der Lauf schon Zeit zählt.
  2. Eine Ressource braucht eine Stelle mit Marken und Kanten, also eine Änderung am Netz. Der Dialekt
     der Änderungen für einfache Netze (wfn) kennt keine Ressourcenstellen.

  Nicht gebaut, Entscheidung offen: ob dieser Schritt von Hand in der Fachsicht geschieht, als Vorschlag
  der LLM-Stufe (H120, mit Fundstelle im Interview nach H102) oder beides.

- **H138 Anreicherung: Was das Interview einem einfachen Petri-Netz hinzufügt, als Vorschlag (Fabian,
  03.12.2026: „dann mach mal weiter“; kein Auftrag).** Der fehlende Schritt aus H137 ist gebaut, in der
  engsten Lesart: Die Angaben aus dem Interview stehen in einer Datei, die von Hand geschrieben ist. Die
  LLM-Stufe (H120) würde dieselbe Datei erzeugen; sie ist nicht gebaut.

  Was gebaut ist:
  1. **Format `enrichment`, Version 1** (`packages/commands/src/enrichment.ts`, beschrieben in
     `docs/FORMATS.md`): Ressourcen (Id, Name, Anzahl, an welchen Transitionen belegt und wo
     freigegeben), Dauern je Transition, Fälle zu Beginn, Ankünfte. Jede Angabe kann `source` tragen
     (der Satz aus dem Interview) und `estimated` (der Wert ist geschätzt). Neu erzeugt, als bewusster
     Schritt: `docs/schemas/enrichment.schema.json`. Das Befehlsverzeichnis ist unverändert.
  2. **Als Änderungssatz, kein neuer Befehl.** Die Datei wird mit `change.propose` vorgeschlagen. Die
     Sichten zeigen wie bei jeder Änderung die Vorschau des Netzes, das sich ergäbe. `change.confirm`
     wendet Netz und Szenario in einem Schritt an, `undo` nimmt beides zurück. Eine Ressource wird eine
     Stelle mit Marken und Kanten, eine Dauer die `delay` der Transition, Fälle und Ankünfte stehen im
     Szenario an der Startstelle.
  3. **Spalte „Vorschlag“.** Solange eine Anreicherung vorgeschlagen und nichts ausgewählt ist, zeigt
     die Spalte neben den Sichten sie zum Lesen: jede Angabe mit Wert, Satz aus dem Interview oder
     Kennzeichen „geschätzt“, darunter „Bestätigen“ und „Verwerfen“. Geändert wird dort nichts.
  4. **Herkunft bei den Annahmen (zu H136).** Nach dem Bestätigen stehen dieselben Werte in der Liste
     „Annahmen“ und lassen sich ändern. Unter jedem Feld steht weiter der Satz oder „geschätzt“. „Fälle
     zu Beginn“ hat jetzt einen Ausgangswert, den des Interviews.
  5. **Beispiel.** `examples/druckfertigung.enrichment.json` zu B1, im Menü als „Vorschlag aus dem
     Interview zu B1“: vier Ressourcen, fünf Dauern (drei davon geschätzt), vier Aufträge am Morgen,
     zwei weitere zur Zeit 6. Die Sätze des Interviews darin sind erfunden.

  Eigene Festlegungen und Abweichungen, zu bestätigen:
  1. **Die Abbildung folgt dem Netz (zu FA-85).** Eine Abbildung ist an den Hash des Netzes gebunden.
     Die Anreicherung ändert den Hash, lässt aber alle Ids stehen. Gehörte die Abbildung zum Netz davor,
     setzt `change.confirm` ihren Hash auf das angereicherte Netz; sonst stünde nach jedem Bestätigen
     die Warnung „andere Fassung des Netzes“. Für andere Änderungen am Netz gilt das nicht.
  2. **Nur einfache Netze.** Bei einem JSON-Netz sind Marken Dokumente seiner Datei; die Anreicherung
     lehnt es mit Begründung ab. **Ersetzt durch H139.**
  3. **Eine Ressource muss als solche erkennbar sein.** Die neue Stelle bekommt keine erklärte Art. Die
     Strukturanalyse muss sie als Belegung oder Träger einordnen, sonst wird die Datei abgelehnt.
     Anzahl mindestens 1.
  4. **Ankünfte** stehen im Vorschlag, sind danach aber keine änderbare Annahme (wie in H136 offen).
  5. **Die Herkunft steht im Änderungssatz, nicht im Netz.** Wird das angereicherte Netz exportiert und
     neu geladen, sind Sätze und Kennzeichen weg. Der Export als wfn oder PNML lehnt ein Netz mit Dauer
     wie bisher ab; das eigene Format `json` trägt es.
  6. **Feld `net` der Datei** nennt nur, wofür sie geschrieben wurde. Geprüft wird über die Ids: Eine
     Transition, die das Netz nicht hat, führt zur Ablehnung.
  7. **Vorschau.** Die Vorschau zeigt das Netz des Vorschlags mit der Markierung des laufenden Laufs.
     Fälle und Ankünfte des Vorschlags sind im Bild erst nach dem Bestätigen zu sehen. Bei schmalem
     Fenster stehen „Bestätigen“ und „Verwerfen“ am Ende der Liste.
  8. Die Abbildung von B1 nennt die Station des Druckens „Drucker“; die Liste zeigt deshalb „Dauer
     Drucker“ neben „Anzahl Drucker“.

  Nicht gebaut: das Erzeugen der Datei aus einem Interviewtext (LLM-Stufe, H120), das Anlegen einer
  Ressource von Hand in der Fachsicht, erklärte Stellgrößen (Raten, Regeln, Umgebung), Kennzahlen und
  Vergleich (siehe unten), eine Trennung in einfache und ausführliche Ansicht.

  Zwei Fragen von Fabian dazu, beantwortet im Bericht, nicht gebaut:
  - **Weitere Statistiken.** Empfehlung: ja, aber wenige Kennzahlen des ganzen Laufs statt mehr Zahlen
    je Element: Zeit, bis alle Fälle fertig sind, Durchsatz, Auslastung je Ressource, Warteschlange vor
    einer Station. Sie sind aus dem Ereignisstrom zu berechnen. Eine Durchlaufzeit je Fall gibt es im
    einfachen Netz nicht, weil Marken keine Identität haben; nur ein Mittelwert ist herleitbar. Ein
    einzelner Lauf mit Startwert ist ein Einzelfall. Der Nutzen entsteht im Vergleich zweier Stände
    (vor und nach einer Änderung einer Annahme), das berührt die Felder `metrics` und `variants`.
  - **Einfache und ausführliche Ansicht.** Empfehlung: als Einstellung, nicht als zweites Werkzeug.
    Einfach: Fachsicht, Annahmen, Laufleiste, Kennzahlen. Ausführlich zusätzlich: Netzsicht, die Reiter
    (Ereignisse, Prüfungen, Struktur, Szenario, Änderungen), Daten, Startwert. Bedienelemente
    auszublenden weicht von den Regeln zur Oberfläche in Auftrag A ab und braucht eine Entscheidung.

  Geprüft: `npm run check` (651 Tests; neu elf für Vorschlag, Vorschau, Bestätigen, Zurücknehmen,
  Herkunft, eine gehaltene Ressource, sieben fehlerhafte Dateien und die Grenzen, einer für die Spalte,
  einer für das Schema),
  `npm run test:browser` (20 bestanden, 2 übersprungen; neu der Weg vom Beispiel über „Bestätigen“ bis
  zum Ende des Laufs mit sechs Aufträgen), Bildschirmfotos `docs/screens/27` bis `29` in hell und
  dunkel, breit und schmal angesehen; nach dem Bestätigen steht keine Warnung zur Abbildung.

- **H139 Anreicherung lehnt JSON-Netze nicht grundsätzlich ab (Fabian, 03.12.2026, zu H138 Punkt 2).**
  Festlegung: Ein JSON-Netz wird nicht grundsätzlich abgelehnt, ist aber nicht die Eingabe, von der
  ausgegangen wird. Umgesetzt in der engsten Lesart: Format, Beispiel, Menü und Texte bleiben beim
  einfachen Petri-Netz. Ein JSON-Netz nimmt aus derselben Datei an, was dort eine Bedeutung hat, und
  lehnt nur den Rest ab, jeweils mit Begründung.
  1. **Ressource:** eine Stelle, deren Marken Dokumente mit Namen sind (`{"name": "Ablage 1"}`,
     `{"name": "Ablage 2"}`), mit dem Schema der Ressourcenstellen aus `druckerei-daten.json`. Jede
     Transition aus `takenAt` nimmt ein Dokument und legt es zurück. Die Variable der beiden Kanten ist
     die Id der Ressource.
  2. **Dauer:** eine ganze Zahl. Sie ersetzt einen Ausdruck, den die Transition als Dauer hatte.
  3. **Geprüft wie eine Datei:** Das Ergebnis wird über das Format `json-net` neu gelesen. Was eine
     Datei nicht darf, darf die Anreicherung auch nicht, etwa eine Dauer an einer Transition, die in
     eine bestehende Marke einfügt (J1).

  Eigene Festlegungen, zu bestätigen:
  1. **`cases` und `arrivals` werden bei einem JSON-Netz abgelehnt.** Sie nennen eine Zahl; die Fälle
     eines JSON-Netzes sind Dokumente und kommen mit dem Szenario. Dokumente aus einer Zahl zu erfinden
     habe ich nicht gebaut.
  2. **`returnedAt` wird bei einem JSON-Netz abgelehnt.** Ein Dokument, das über mehrere Schritte
     gehalten wird, müsste mit dem Fall mitwandern; die Datei sagt nicht, wie. Eine Ressource wird dort
     freigegeben, wo sie belegt wird.
  3. **Die Id der Ressource muss als Variablenname taugen und an der Transition frei sein.** Ein Name,
     den die Transition schon verwendet, würde an dieselbe Variable binden und das Schalten still
     ändern. Geprüft wird streng: Kommt die Id als Wort irgendwo in der Transition oder ihren Kanten
     vor, wird die Datei abgelehnt, auch wenn es nur eine Beschriftung ist.
  4. **Namen der Dokumente** sind der Name der Ressource mit laufender Nummer, auch bei Anzahl 1. So
     zählt „Anzahl“ in den Annahmen (H136) weiter.

  Nicht gebaut: ein Beispiel im Menü für ein JSON-Netz mit Anreicherung, Fälle und Ankünfte als
  Dokumente in der Datei, eine gehaltene Ressource im JSON-Netz.

  Geprüft: `npm run check` (658 Tests; neu sieben: ein JSON-Netz mit Ressource, Dauer, Herkunft,
  Zurücknehmen und vollständiger Markierung bis zum Ende des Laufs, sechs Ablehnungen mit Grund). Im
  Browser als Probe außerhalb des Repositorys an J3 angesehen: Vorschlag mit Vorschau, Bestätigen,
  zwölf Schritte, Ablehnung einer Datei mit `cases` in der Meldungsleiste. Kein neuer Test im Browser,
  weil die Oberfläche unverändert ist.

- **H140 Ankünfte im Lauf als Annahme: Anzahl, bis wann, gleichmäßig oder zufällig (Fabian,
  03.12.2026: „irgendwo müsste ich in dem Druckerbeispiel doch auch steuern, wie viele Aufträge
  reinkommen, wie viele pro Stunde, oder zufällig“; kein Auftrag).** Bisher ließ sich nur „Fälle zu
  Beginn“ stellen; Ankünfte standen fest im Szenario. Gebaut in der engsten Lesart, ohne neue Semantik
  im Lauf:
  1. **Drei Annahmen an der Startstelle**, wo der Lauf Zeit zählt und das Netz ein einfaches mit genau
     einer Startstelle ist: „Ankünfte im Lauf“ (Anzahl), „verteilt bis Zeit“, „zufällig verteilt“
     (Häkchen). Unter der Anzahl stehen die Zeiten, zu denen die Fälle ankommen (die ersten zwölf).
     Anzahl und Zeit zusammen sind die Rate: 6 bis Zeit 24 ist einer alle vier Zeiteinheiten, 48 bis
     Zeit 24 sind zwei je Zeiteinheit.
  2. **Kein Geber.** `withAssumption` rechnet die Zeiten aus und schreibt sie als `arrivals` ins
     Szenario. Das Szenario nennt weiter jede Ankunft einzeln, Ablaufsteuerung, Formate, Schemata und
     erwartete Läufe sind unverändert. Das Feld `providers` bleibt leer.
  3. **Startwert.** Zufällige Zeiten hängen am Startwert des Szenarios. Das Feld „Startwert“ der
     Laufleiste zieht sie neu (`withSeed`), sodass ein Startwert für einen ganzen Lauf steht.
  4. **Zurück zum Interview.** Nach einer bestätigten Anreicherung (H138) haben Anzahl und Zeit einen
     Ausgangswert; der Weg zurück stellt die Ankünfte des Interviews Zeit für Zeit wieder her.

  Eigene Festlegungen, zu bestätigen (Abschnitt 4 von Auftrag A verlangt, keine eigene Semantik
  abzuleiten; diese Regeln betreffen nur, welche Liste von Ankünften die Oberfläche ins Szenario
  schreibt):
  1. **Gleichmäßig:** Fall i von n kommt zur Zeit ceil(i · T / n). Der letzte kommt zur Zeit T.
  2. **Zufällig:** Der letzte Fall kommt zur Zeit T, die übrigen zu Zeiten, die gleichverteilt aus 1
     bis T − 1 gezogen sind. Die Zahl der Fälle steht also fest, nur die Zeiten streuen. Keine
     Verteilung der Abstände (etwa exponentiell), keine schwankende Anzahl.
  3. **Eigene Folge von Zufallszahlen:** Die Zeiten werden aus dem Startwert gezogen, aber nicht aus
     derselben Folge wie die Entscheidungen der Schaltpolitik.
  4. **Die Art steht nicht im Szenario, sie wird aus den Zeiten gelesen.** Stimmen die Zeiten mit den
     gezogenen überein und nicht mit den gleichmäßigen, gilt „zufällig“. Eine von Hand geschriebene
     Liste, die zufällig genau so aussieht, gälte ebenfalls als gezogen und würde bei einem neuen
     Startwert neu gezogen. Bei den Beispielen kommt das nicht vor; im Code als `shortcut:` vermerkt.
     Der Reiter „Szenario“ setzt den Startwert wörtlich und lässt die Ankünfte stehen.
  5. **Ohne Zeit bisher:** Die ersten Ankünfte kommen eine je Zeiteinheit, bis eine Zeit genannt ist.
  6. **Grenze:** höchstens 10 000 Ankünfte über diese Annahme; jede hat eine eigene Zeit.
  7. **Nur wo der Lauf Zeit zählt.** In einem Lauf ohne Zeit (B1 ohne Anreicherung) bleibt „Fall
     einlegen“. Bei einem JSON-Netz sind Ankünfte Dokumente (H139) und bleiben im Szenario.
  8. Ankünfte an anderen Stellen bleiben unberührt.

  Nicht gebaut: eine Rate als Kommazahl je Zeiteinheit, Abstände aus einer Verteilung, Ankünfte ohne
  Ende (der Lauf endet, wenn alle Fälle am Ende sind), ein Geber nach Abschnitt 8 von Auftrag A.

  Geprüft: `npm run check` (660 Tests; neu zwei im Befehlspaket: Anzahl, Zeit, Zufall, gleiche Zeiten
  bei gleichem Startwert, anderer Startwert, Lauf bis zum Ende mit zehn Aufträgen, Grenze, zurück zum
  Interview; die Spalte in `tests/web.test.ts` erweitert), `npm run test:browser` (21 bestanden, 2
  übersprungen; neu der Weg über die drei Felder, den Startwert und den Lauf), Bildschirmfotos
  `docs/screens/30` und `31` in hell und dunkel, breit und schmal angesehen.

- **H141 Ergebnis des Laufs mit Vergleich vor und nach einer geänderten Annahme (Fabian, 03.12.2026:
  „dann machen wir 1 und 2“, hier Punkt 1; kein Auftrag).** Wer eine Annahme stellt, sah bisher erst
  nach dem Abspielen, was sie bewirkt, und musste sich den Stand davor merken. Jetzt steht in der
  Spalte „Annahmen“ unter der Liste der Teil „Ergebnis des Laufs“:
  1. **Kennzahlen des ganzen Laufs**, vorausgerechnet bis zum Ende, unabhängig von der Stelle im Lauf:
     fertige Fälle („6 von 6“), Zeit bis zum Ende, und wo der Lauf Zeit zählt die Durchlaufzeit im
     Mittel, fertige Fälle je Zeiteinheit, die Auslastung je Ressource und die drei Stellen, an denen
     im Mittel am meisten wartet (Mittel und Höchststand). Ohne Zeit: fertige Fälle und Schritte.
     Endet der Lauf in einer Verklemmung oder an der Höchstzahl der Schritte, steht das darunter.
  2. **Vergleich.** Die erste Änderung einer Annahme in der Spalte merkt sich das Szenario davor. Neben
     jeder Kennzahl, die sich geändert hat, steht klein „vorher …“. „Diesen Stand als Vergleich merken“
     setzt den Vergleich auf den jetzigen Stand. Ein neues Netz vergisst ihn. Der Vergleich gehört
     der Oberfläche, nicht dem Zustand der Anwendung, und steht in keiner Datei.
  3. **Wie gerechnet wird.** `runFigures` (Paket `domainview`) rechnet aus dem Ereignisstrom allein,
     wie die Kennzahlen je Element (H133). `outcomeFor` (Paket `commands`) lässt dafür einen zweiten
     Lauf desselben Netzes unter demselben Szenario bis zum Ende laufen und merkt sich das Ergebnis je
     Szenario. Ablaufsteuerung, Befehle, Formate, Schemata und erwartete Läufe sind unverändert. Die
     Felder `metrics` und `variants` des Szenarios bleiben leer (FA-31). Ein geladener Ereignisstrom
     zeigt seine eigenen Kennzahlen, ohne Vergleich.

  Eigene Festlegungen, zu bestätigen (Abschnitt 4 von Auftrag A verlangt, keine eigene Semantik
  abzuleiten; die Regeln betreffen nur, was aus einem fertigen Ereignisstrom gezählt wird):
  1. **Fälle:** Eingetreten sind die Marken der Startstelle zu Beginn und ihre Ankünfte, fertig die
     Marken der Endstelle am Ende. Gezählt wird nur bei genau einer Start- und einer Endstelle und
     wenn die Endstelle zu Beginn leer ist. J1 bis J3 schreiben in Dokumente, die schon am Ende
     liegen; dort stehen keine Fälle. B6 zeigt „2 von 1“, das ist sein Fehler.
  2. **Durchlaufzeit im Mittel:** (Summe der Zeiten des Verlassens − Summe der Zeiten des Eintretens)
     / Zahl der Fälle. Das braucht keine Identität der Marken. Nur wenn alle Fälle fertig sind.
  3. **Auslastung:** 1 − mittlere freie Marken / Marken zu Beginn, je Kapazitäts- und Trägerstelle
     (Knotenarten aus AP5), über die Zeit bis zum Ende.
  4. **Wartend:** mittlere und höchste Zahl der Marken je Stelle, die keine Ressource und keine
     Endstelle ist. Das schließt Marken ein, die auf den nächsten Schritt warten, weil seine Ressource
     belegt ist; Marken in einer laufenden Schaltung liegen an keiner Stelle und zählen nicht.
  5. **Ein Lauf je Szenario.** Bei einer Schaltpolitik mit Zufall kann eine Kennzahl allein durch die
     Ziehung anders ausfallen: Im Beispiel „druckerei-daten“ endet der Lauf mit drei Druckern bei Zeit
     43 statt 40, weil andere Fehldrucke gezogen werden. Mittelwerte über mehrere Startwerte sind
     nicht gebaut (`batch` gäbe es dafür).
  6. **Grenzen:** kein Ergebnis bei „Auswahl von Hand“ (der Lauf hat kein Ende von allein);
     vorausgerechnet werden höchstens 20 000 Bündel; Eingriffe von Hand im gezeigten Lauf („Fall
     einlegen“, Schalten von Hand) gehen nicht ein. Ein JSON-Netz rechnet je Änderung etwa 0,2
     Sekunden (druckerei-daten), im Hauptfaden.

  Zu Fabians Hinweis vom 03.12.2026 „so etwas sollten wir mitdenken“ (zu H140). Meine Lesart, nicht
  sein Wortlaut: Was ein Fachanwender an Last und Zufall stellen will, wird bei den nächsten Schritten
  von Anfang an eingeplant. Dazu gehören die Reste aus H140 (Rate als Kommazahl, Abstände aus einer
  Verteilung, Ankünfte ohne Ende) und aus diesem Punkt die Mittelwerte über mehrere Startwerte. Nichts
  davon ist gebaut.

  Geprüft: `npm run check` (663 Tests; neu zwei im Befehlspaket: Kennzahlen der Druckerei von Hand
  nachgerechnet, dritter Drucker, geladener Ereignisstrom, Auswahl von Hand, Verklemmung, B6, J3,
  Grenze; einer für die Spalte in `tests/web.test.ts`), `npm run test:browser` (22 bestanden, 2
  übersprungen; neu: dritter Drucker zeigt „vorher“, Stand merken, nächste Änderung), Bildschirmfotos
  `docs/screens/32` und `33` in hell und dunkel, breit und schmal angesehen, dazu `23`, `26`, `30`.

- **H142 Basis- und Expertenmodus (Fabian, 03.12.2026: „vielleicht könnte man auch irgendwie einen
  detailed/expert mode und eine basis oder so unterscheiden“, dann „dann machen wir 1 und 2“, hier
  Punkt 2; kein Auftrag). Abweichung von UI-01, UI-02, UI-04 und UI-06 im Basismodus.** Ein Knopf „Experte“ im Kopf
  schaltet um. Die Wahl wird wie Sprache und Farbschema auf diesem Rechner gemerkt (NF-06).
  1. **Expertenmodus:** die Seite wie bisher, unverändert. Mit ihm öffnet die Seite.
  2. **Basismodus**, für den Fachanwender: Fachsicht, Laufleiste mit Tempo und „Fall einlegen“,
     „Laden“, „Beispiele“, die Spalte „Annahmen“ mit dem Ergebnis des Laufs (H141) und die Spalte zum
     gewählten Element mit seinen Annahmen und dem, was im Lauf geschah. Nicht da sind: die Netzsicht
     und ihr Knopf zum Einblenden (UI-02), der untere Bereich mit den Reitern Ereignisse, Prüfungen,
     Struktur, Szenario, Änderungen (UI-01, UI-06), das Feld „Startwert“ (UI-04) und die Daten eines
     Elements bei einem JSON-Netz.
  3. Hat ein Netz keine Fachsicht, zeigt auch der Basismodus die Netzsicht, mit der Meldung dazu.
  4. Es ist nur eine Frage der Anzeige: derselbe Zustand, dieselben Befehle. Die im Expertenmodus
     gewählten Sichten bleiben gemerkt und sind nach dem Zurückschalten wieder da.

  Eigene Festlegungen, zu bestätigen:
  1. **Grundeinstellung ist „Experte“**, damit die Seite ohne Zutun so öffnet, wie die Aufträge A und
     B sie beschreiben und wie sie zur Abnahme steht. Für den Fachanwender wäre „Basis“ die
     naheliegendere Grundeinstellung. Das ist eine Zeile (`readPrefs` in `store.ts`).
  2. **Der Startwert fehlt im Basismodus.** Zufällig verteilte Ankünfte (H140) lassen sich dort nicht
     neu ziehen; der Startwert des Szenarios gilt.
  3. **Meldungen bleiben**, auch die zu Befunden an Sprache und Abbildung. Ein Vorschlag aus dem
     Interview (H138) lässt sich im Basismodus lesen, bestätigen und verwerfen, weil er in der Spalte
     steht; der Reiter „Änderungen“ mit der Liste fehlt.
  4. Der Knopf zeigt das Zeichen der geschweiften Klammern und, wo Platz ist, das Wort „Experte“. Er
     ist gedrückt, solange der Expertenmodus gilt.

  Geprüft: `npm run check` (663 Tests, keiner neu, weil der Modus nur in `App.tsx` liegt),
  `npm run test:browser` (23 bestanden, 2 übersprungen; neu ein Test: umschalten, was fehlt, Lauf und
  Annahmen gehen weiter, JSON-Netz ohne Fachsicht ohne Daten, gemerkt nach dem Neuladen, zurück mit
  beiden Sichten), alle Bildschirmfotos neu aufgenommen, weil der Kopf einen Knopf mehr hat;
  `docs/screens/34` und `35` (Basismodus breit und schmal, hell und dunkel), `2` und `10` (Kopf im
  Expertenmodus breit und bei 400 Pixeln) angesehen.

- **H143 Ankünfte als Rate, und Fälle und Ankünfte auch im JSON-Netz (Fabian, 03.12.2026: „beim
  3D-Druck Beispiel Json Netz kann ich die eingehenden Aufträge nicht verändern … nicht direkt sage,
  es kommen 40 Aufträge rein, sondern im Schnitt 6 Aufträge am Tag, aber zufällig verteilt“; kein
  Auftrag). Ersetzt die Felder aus H140 Punkt 1 und hebt H139 für Fälle und Ankünfte in der Spalte auf.**
  1. **Vier Felder statt drei.** „Ankünfte je Zeitraum“, „Länge des Zeitraums“ (in Zeiteinheiten),
     „Zeiträume“ und „zufällig verteilt“. „6 am Tag, fünf Tage, zufällig“ heißt bei Stunden als
     Zeiteinheit: 6, 24, 5, Häkchen. Die Felder „Ankünfte im Lauf“ und „verteilt bis Zeit“ aus H140
     gibt es nicht mehr; unter der Rate steht die Gesamtzahl mit den ersten zwölf Zeiten („30 im Lauf,
     zur Zeit 4, 6, 11 …“).
  2. **Gerechnet wird wie in H140.** Rate mal Zeiträume ist die Anzahl, Länge mal Zeiträume die Zeit
     der letzten Ankunft. Die Regeln für gleichmäßig und zufällig (H140, Festlegungen 1 bis 4) gelten
     unverändert, es entsteht dieselbe Liste `arrivals`. Ablaufsteuerung, Formate, Schemata und
     erwartete Läufe sind unverändert, `providers` bleibt leer.
  3. **JSON-Netz.** Die Startstelle eines JSON-Netzes hat jetzt „Fälle zu Beginn“ und die vier Felder
     der Ankünfte, wenn es ein Dokument zum Kopieren gibt. Geprüft am Beispiel J3 (druckerei-daten):
     3 je Zeitraum von 24, zwei Zeiträume, zufällig, ergibt sechs Aufträge A-5 bis A-10; zehn
     verlassen den Ablauf.
  4. **Das Ergebnis des Laufs (H141) wartet beim JSON-Netz**, bis die Annahmen 0,4 Sekunden ruhen,
     und zeigt solange „Wird berechnet …“. Sonst würde jede getippte Ziffer einen ganzen Lauf rechnen.

  Eigene Festlegungen, zu bestätigen:
  1. **„Im Schnitt“ heißt: Die Gesamtzahl steht fest, die Zeiten sind gezogen.** 6 je Zeitraum über 5
     Zeiträume sind genau 30 Ankünfte; wie viele in einen einzelnen Zeitraum fallen, schwankt. Eine
     gezogene Gesamtzahl (Poisson) ist nicht gebaut.
  2. **Die Länge des Zeitraums steht nicht in der Szenariodatei.** Das Szenario nennt weiter jede
     Ankunft einzeln und hat kein Feld für eine Rate. Die Länge wird neben dem Szenario gemerkt und
     bleibt über andere Annahmen und über Rückgängig erhalten. Nach dem Laden einer Szenariodatei,
     nach einer Änderung im Reiter „Szenario“ und nach dem Neuladen der Seite stehen dieselben
     Ankünfte als ein Zeitraum da (30, Länge 120, 1 Zeitraum). Im Code als `shortcut:` vermerkt; die
     saubere Lösung ist ein Geber im Feld `providers` und braucht einen Auftrag.
  3. **Ganze Zahlen.** Eine Rate unter 1 je Zeitraum sagt man über einen längeren Zeitraum.
  4. **Weitere Fälle eines JSON-Netzes sind Kopien der Dokumente, die das Netz an der Startstelle hat,
     reihum, mit hochgezählter Nummer am Ende eines Textes** („A-7“ wie „A-3“, „A-8“ wie „A-4“). So
     bleibt die Mischung der Aufträge (Druckzeit, Fehldrucke) erhalten. Ressourcen bleiben bei der
     Regel aus H137 (Kopie des letzten). Dokumente, die das Szenario schon ankommen lässt, bleiben
     die ersten.
  5. **Nummern können doppelt vorkommen**, wenn erst Ankünfte gesetzt und danach die Fälle zu Beginn
     erhöht werden: Die Ankünfte werden nicht neu nummeriert.
  6. **Grenze der Rechenzeit.** Der Lauf eines JSON-Netzes für das Ergebnis blockiert die Seite,
     solange er rechnet: gemessen 0,6 Sekunden bei 34 Aufträgen, 1,7 bei 64, 4 bei 124. Im Code als
     `shortcut:` vermerkt; die Lösung wäre ein Worker wie bei den Prüfungen.

  Nicht gebaut: Abstände aus einer Verteilung, Ankünfte ohne Ende, Raten je Auftragsart.

  Geprüft: `npm run check` (664 Tests; neu einer im Befehlspaket für Fälle und Ankünfte eines
  JSON-Netzes als Dokumente, die Tests zu H140 auf die Rate umgestellt, dazu Zeitraum über andere
  Annahmen und Rückgängig, Szenario als Datei), `npm run test:browser` (23 bestanden, 2 übersprungen;
  der Test der Ankünfte um Zeiträume und das JSON-Netz J3 erweitert), Bildschirmfotos
  `docs/screens/26`, `30` und `31` in hell und dunkel, breit und schmal angesehen.

- **H144 Die Seite bietet nur noch das Beispiel „Druckerei mit Daten“ an (Fabian, 03.12.2026: „kannst
  du bitte noch alle Beispiele außer Druck Json Netz ausblenden“; kein Auftrag). Abweichung von der
  Abnahme, die die Beispiele B1 bis B8 und J1 bis J3 auf der Seite vorsieht.** Das Menü „Beispiele“
  hat einen Eintrag, J3 (`druckerei-daten.json`). Nichts ist gelöscht: Die anderen 14 Einträge stehen
  weiter in `EXAMPLES`, ihre Dateien unter `examples/`.
  1. **Die Seite öffnet jetzt mit J3** statt mit der Druckerei als einfachem Netz. Eigene Festlegung:
     Sonst öffnete die Seite mit einem Beispiel, das im Menü nicht steht. J3 ist ein JSON-Netz, also
     lädt die Seite beim Öffnen Jsonnet nach; bis dahin steht kurz „kein Netz“ da.
  2. **Der Weg zurück:** `?examples=all` am Ende der Adresse zeigt alle 15 Einträge und öffnet wie
     bisher mit der Druckerei. Die Browser-Tests und die Bildschirmfotos nutzen diese Adresse, damit
     die Abnahme der übrigen Beispiele weiter geprüft wird. Ganz zurück ist eine Zeile
     (`offeredExamples` in `packages/web/src/examples.ts`).

  Geprüft: `npm run check` (664 Tests), `npm run test:browser` (24 bestanden, 2 übersprungen; neu ein
  Test: Die Seite öffnet mit `druckerei-daten`, das Menü hat einen Eintrag, er lädt das Beispiel
  neu), Bildschirmfoto `docs/screens/36` in hell und dunkel angesehen.

- **H145 Die Sonne in der Druckerei mit Daten (Auftrag an den Agenten, 03.12.2026). Baut den Geber
  aus Auftrag A („Umgebung (Geber)“, Feld `providers`).** Geschichte zu J3: Die Drucker laufen mit
  Solarstrom, ein Druck beginnt nur, solange die Sonne scheint; was vor Sonnenuntergang beginnt, wird
  fertig. Gebaut:
  - **Szenario:** `providers` ist eine Liste von `{ name, place, … }` mit den Optionen des Gebers
    daneben (wie `policy`). `metrics` und `variants` bleiben gesperrt.
  - **Ablaufsteuerung:** neuer Erweiterungspunkt `providers` (`packages/engine/src/providers.ts`),
    Baustein `daylight` (Tageslauf) mit `period`, `from`, `until`; Vertrag `providerContract`. Der
    Lauf löst die Geber auf, leert die Stelle zur Zeit 0, wenn der Geber dann aus ist, schaltet die
    Stelle als eigenes Bündel um und lässt die Zeit auch zum nächsten Wechsel vergehen.
  - **Ereignisstrom:** neues Ereignis `departure` (Gegenstück zum `arrival`), in Schema, Serialisierung,
    `applyBundle`, Ansichten, Animation und Ereignisliste („Abgang“).
  - **Annahmen:** „Sonnenaufgang“ und „Sonnenuntergang“ an der Stelle und an der Station; die Sonne hat
    keine „Anzahl“, keine Auslastung und keinen Wartewert in den Kennzahlen.
  - **Fachsicht:** Fenster der Halle mit Sonne (Kreis mit Strahlen) am Tag, Mond in der Nacht, bei Nacht
    dunklere Fenster und eine etwas dunklere Halle. Die Sonne ist als Belegung „Sonne“ abgebildet; ihr
    Feld wird nicht gezeichnet und nimmt keine Objekte auf, sonst stünde nachts eine Lampe „belegt“ am
    Drucker.
  - **J3:** Stelle `u_sonne`, Kanten zu und von `t_druck`, Geber im Szenario, neuer Hash in der
    Zuordnung.

  Eigene Festlegungen, zu bestätigen:
  1. **Die Geberstelle wird beim Schalten nur gelesen.** Die Schaltung hält die Sonne nicht während der
     Dauer und verbraucht sie nicht; zwei Drucker drucken zugleich. Die Marke steht nicht in
     `consumed` und `produced`. Die Transition ist nur aktiviert, solange die Stelle Marken hat (das Tor).
  2. **Sonnenaufgang ist ein `arrival`, Sonnenuntergang das neue Ereignis `departure`** (die Umgebung
     nimmt Marken von außen weg). Ein `departure` hat keine Transition und zählt nicht als Schaltung.
  3. **Die Version des Kopfes bleibt unverändert** (1 und 2 sagen, was Marken sind, nicht, welche
     Ereignisse vorkommen). Ein älteres Werkzeug kennt `departure` nicht und lehnt den Strom ab.
  4. **Ende:** Geberstellen zählen weder als Fallstellen noch als Ressourcen. Liegen Marken in
     Fallstellen und nichts ist aktiviert, wartet der Lauf auf einen Wechsel, der innerhalb einer
     Periode (der größten) nach dem letzten Bündel kommt, das kein Wechsel war; sonst ist er `dead`.
     Sind die Fälle fertig, endet er `completed`, auch wenn die Sonne weitergeht.
  5. **Geber nur in Läufen mit Zeit.** Ohne Zeit wirft `createRun` einen Fehler.
  6. **Die Zeiteinheit von J3 ist Stunde** (Periode 24, Aufgang 6, Untergang 20). Das Szenario nennt
     keine Einheit; das ist eine Lesart.
  7. **Solardruck ist die Geschichte von J3**, ausgedacht, nicht aus der Quelle. Dauer und Ausgaben
     von `t_druck` sind unverändert.
  8. **FA-31 gilt nur noch für `metrics` und `variants`.**
  9. **Die Schemata und der erwartete Strom `druckerei-daten.scenario.jsonl` ändern sich mit Absicht**
     (Sonne bei 6, 30, … an, bei 20, 44, … ab; kein `t_druck` außerhalb von 6 bis 20 je Tag). Die
     Ausgabe wurde gelesen; die anderen erwarteten Dateien sind unverändert.
  10. **Annahmen für Aufgang und Untergang** werden auf 0 <= Aufgang < Untergang <= Periode begrenzt
      statt abgelehnt. Es gibt keinen Wert „zurück“: Der Wert steht nur im Szenario (`own` gleich `value`).
      Aufgang 0 und Untergang gleich der Periode ist ein Tag ohne Nacht: Der Geber wechselt dann nie
      (`next` ist unendlich); der Vertrag prüft auch diesen Fall.
  11. **Eine von Hand geschaltete Transition** (`step(choice)`) wartet nicht auf einen fälligen Wechsel,
      wie bei fälligen Ankünften. Zwischen dem Zeitpunkt des Untergangs und dem Bündel des Wechsels
      könnte sie so noch beginnen; ungeprüft, ob die Oberfläche diesen Weg vor dem Wechsel nimmt.
  12. **Ohne Szenario (geladener Strom)** zeigt die Fachsicht immer Tag. Im Code als `shortcut:` vermerkt.

  Geprüft: `npm run check` (675 Tests; neu: Vertrag des Gebers, Szenario, vier Läufe mit Geber
  (Start nur bei Sonne, zwei Drucke zugleich, Wiedergabe des Stroms, Rückschritt über Aufgang und Untergang,
  `dead` bei anderem Stillstand, drei Fehler), Annahmen und Kennzahlen), `npm run test:browser` (25
  bestanden, 2 übersprungen; neu: Tag und Nacht in der Halle, Aufgang und Untergang in den Annahmen),
  Bildschirmfotos `docs/screens/37` bis `40` in hell und dunkel, breit und schmal angesehen (Sonne und
  Mond waren zuerst zu klein und wurden größer gezeichnet).

- **H146 Die Energie der Druckerei mit Daten (Auftrag an den Agenten, 03.12.2026). Kennzahl „Energie“ mit
  „davon Netzstrom“ in den Kennzahlen des Laufs, Leistung als Annahme.** Gebaut:
  - **Szenario:** `metrics` ist keine Sperre mehr, `variants` bleibt gesperrt. Ein Eintrag ist ein
    geschlossenes Objekt `{ name: "energy", power: { Transition: Watt }, supply?: Stelle }`; jeder andere
    Name wird vom Schema abgelehnt. `createRun` prüft Transitionen und Stelle gegen das Netz. Die Ablaufsteuerung
    rechnet sonst nichts.
  - **Kennzahlen:** `RunFigures.energy = { total, grid? }` in Wattstunden (`runFigures` bekommt den Eintrag als
    vierten Parameter). `total` ist die Summe über die `start`-Ereignisse der genannten Transitionen mit
    `until`: Leistung mal (`until` minus Zeit des Bündels). `grid` gibt es nur mit `supply`: der Teil dieser
    Zeit, in der die Stelle aus der nachgespielten Markierung keine Marken hat.
  - **Annahme** `power` („Leistung Drucken (W)“) je Transition des Eintrags, an der Transition; `own` gleich
    `value`; `changed()` schreibt ganze Watt >= 0 (kleinere Werte werden auf 0 begrenzt).
  - **Kennzahlen-Leiste:** Kacheln „Energie“ und „davon Netzstrom“ in kWh mit einer Nachkommastelle, mit „vorher“
    wie die anderen; nach der Durchlaufzeit eingereiht, damit beide nebeneinander stehen. Symbol: das vorhandene
    Blitzsymbol (es steht auch bei den fertigen Fällen je Zeiteinheit).
  - **J3:** `"metrics": [{ "name": "energy", "power": { "t_druck": 250 }, "supply": "u_sonne" }]`.

  Eigene Festlegungen, zu bestätigen:
  1. **FA-31 gilt nur noch für `variants`.** Nur `energy` ist bekannt; es gibt noch keine Registratur. Im Code als
     `shortcut:` vermerkt (Registratur wie bei `providers`, sobald eine zweite Kennzahl kommt).
  2. **Die Leistung steht je Transition in Watt im Szenario,** nicht in den Daten des Netzes.
  3. **Energie ist Leistung mal Dauer einer Schaltung,** im Leerlauf nichts. Eine Schaltung ohne Dauer braucht nichts;
     ein Lauf ohne Zeit hat keine `until` und damit Energie 0 (`energy` bleibt gesetzt, wenn der Eintrag da ist).
  4. **Die Zeiteinheit wird als Stunde gelesen** (wie H145, Festlegung 6), also Watt mal Zeiteinheit gleich Wattstunden.
  5. **Netzstrom ist, was verbraucht wird, solange die Geberstelle leer ist.** Scheint die Sonne, deckt sie alles ab:
     keine Größe der Solaranlage, kein Speicher.
  6. **250 W in J3** sind eine eigene Annahme für einen 3D-Drucker.
  7. **Keine Kosten und kein CO₂.**
  8. **Der Strom `druckerei-daten.scenario.jsonl` ändert sich nur im `scenarioHash` des Kopfes** (mit `-u` erzeugt,
     der Unterschied gelesen); die Schemata in `docs/schemas` ändern sich mit Absicht.
  9. **Nur der erste Eintrag** von `metrics` zählt in Kennzahlen und Annahmen (es gibt nur `energy`).

  Werte von J3 (Standardlauf, 50 Stunden Druck bei 250 W): Energie 12,5 kWh, davon Netzstrom 0,75 kWh. Sonnenuntergang 16:
  12,5 kWh, Netz 1,25 kWh; Sonnenuntergang 23: 12,5 kWh, Netz 1,75 kWh. Die Gesamtenergie bleibt gleich, denn die Drucke
  sind dieselben; der Netzstrom folgt der Lage der Drucke zur Nacht, nicht der Länge des Tages. Druck für Druck
  nachgezählt: bei 20 laufen die Drucke von 16 bis 21 und von 17 bis 22 in die Nacht (3 Stunden), bei 23 die von
  21 bis 25 und von 22 bis 28 (7 Stunden), bei 16 die von 14 bis 17, 35 bis 41 und 39 bis 43 (5 Stunden).

  Zu Fabians Hinweis vom 04.12.2026: „das sind ja auch alles Parameter, die für unterschiedliche Szenarien
  genutzt werden könnten. Und das wäre auch meiner Meinung nach etwas, das man entweder im Interview
  herauskriegen könnte oder dann später über den Copilot anpassen lassen könnte.“ Stand: Leistung,
  Sonnenaufgang und Sonnenuntergang stehen im Szenario, nicht im Netz; jedes Szenario hat eigene Werte, und die
  Annahmen ändern sie. Die Anreicherung aus dem Interview (H138, `packages/commands/src/enrichment.ts`) trägt
  heute Fälle, Ankünfte, Ressourcen und Dauern mit Quelle und Schätzung, aber keine Werte für Geber und
  Kennzahlen. Meine Lesart, nicht sein Wortlaut: Die Werte der Umgebung und der Kennzahlen kommen auf demselben
  Weg wie die übrigen Annahmen, aus dem Interview mit Quelle oder später als Vorschlag des Copiloten, den der
  Mensch bestätigt (H120). Nichts davon ist gebaut.

  Geprüft: `npm run check` (679 Tests; neu: Energie auf einem Strom von Hand mit genauen Werten, Szenario, Fehler im
  Lauf, Annahme und Wirkung von Untergang und Leistung), `npm run test:browser` (26 bestanden, 2 übersprungen; neu:
  Kacheln in kWh mit „vorher“), Bildschirmfotos `docs/screens/41` und `42` in hell und dunkel, breit und schmal
  angesehen (die Kacheln standen zuerst nicht nebeneinander und auf dem schmalen Foto außerhalb des Bildes).

- **H147 Das Interview neu gedacht (Fabian, 04.12.2026). Nicht gebaut.** Anlass: Das Interview sei „noch etwas
  eng angelegt“. Erst wird der Kontext festgelegt, dann der aktuelle Prozess aufgenommen, dann die gewünschte
  Simulation; daraus entsteht das JSON-Netz für die Simulation und die Fachsicht für die Darstellung.
  Entscheidungen von Fabian:
  1. **Das Petri-Netz des Ist-Prozesses bleibt Teil der Eingabe.** Für die Dissertation wird angenommen, dass es
     vorliegt. Das bestätigt H137: Der Teil zum Ist-Prozess prüft und ergänzt das Netz, er baut es nicht neu.
  2. **Das Interview kommt ins Werkzeug.** Ob als eigene Seite oder im Copiloten, war offen; mein Vorschlag steht
     in `docs/INTERVIEW.md`.

  Vorschlag (zu bestätigen): ein Leitfaden in drei Teilen, Kontext, Ist-Prozess und gewünschte Simulation, je
  Frage mit Art der Antwort und der Datei, die sie füllt (JSON-Netz, Szenario, Sprache und Abbildung). Dazu eine
  eigene Seite „Interview“ mit den drei Teilen als Schritten, dem Netz daneben und dem Element der Frage
  markiert. Die Antworten werden als Datei `*.interview.json` gesichert. „Vorschlag erzeugen“ macht aus den
  festen Antworten eine Anreicherung nach H138, ohne LLM. Der Copilot kommt später an zwei Stellen auf dieselbe
  Seite: Er liest die Textantworten und fragt nach, wo etwas fehlt oder dem Netz widerspricht (H120). Gründe
  für die eigene Seite statt nur eines Chats: Sie geht ohne LLM. Die Antworten bleiben ein eigenes Dokument und
  damit die Eingabe des Verfahrens, getrennt vom Vorschlag des LLM, und lassen sich wiederholt auswerten.
  Nicht geklärt: welche Fragen ein Fachanwender in welcher Reihenfolge wirklich beantworten kann; der Leitfaden
  ist aus den Dateien des Werkzeugs abgeleitet, nicht an einem Interview erprobt.

  Fabian dazu am selben Tag:
  3. Sonne und Leistung „können eine Rolle spielen, muss ja aber im konkreten Anwendungsfall auch keine Rolle
  spielen, wenn jemand zum Beispiel etwas anderes als Produktion simulieren will“. Umgesetzt im Leitfaden: Er
  ist nicht an die Produktion gebunden. Die Fragen nach Einflüssen von außen, nach Werten für Kennzahlen und
  nach Varianten beginnen mit Ja oder Nein und entfallen bei Nein; jede unpassende Frage darf übersprungen
  werden, der Lauf geht ohne sie.
  4. „Copilot sehe ich auch eher auf der Simulationsseite in einer Sidebar, um Änderungen per Sprache zu
  formulieren und ähnlich.“ Meine Lesart: Der Hauptort des Copiloten ist eine Seitenleiste neben Annahmen
  und Kennzahlen. Dort sagt man eine Änderung in Worten und bekommt einen Vorschlag, der als Ganzes bestätigt
  oder verworfen wird (H120). Die zwei Hilfen auf der Seite des Interviews bleiben (Textantworten lesen,
  nachfragen). Im Leitfaden nachgetragen.

- **H148 Die Interviewseite (Auftrag an den Agenten, 04.12.2026). Baut den Vorschlag aus H147 ohne Copilot und ohne LLM.**
  Gebaut:
  1. **Kern** (`packages/commands/src/interview.ts`, ohne DOM): die Fragen als Daten (`QUESTIONS`), das Format
     `interview` Version 1 (TypeBox, `docs/schemas/interview.schema.json`, beschrieben in `docs/FORMATS.md`),
     `isInterview`, `elementsOf` (Fallstellen, Verzweigungen, was das Netz schon sagt) und die reine Funktion
     `enrichmentFromInterview(interview, net, szenario)`. `arrivalTimes` aus `assumptions.ts` ist dafür exportiert.
  2. **Zustand.** `state.interview` und der Befehl `interview.set { interview }` (prüft Form und Hash des Netzes,
     sonst Fehler). `net.load` löscht das Interview. `commandsFor` kennt `format: 'interview'`.
     `docs/schemas/commands.json` ist bewusst neu erzeugt.
  3. **Seite** (`packages/web/src/interview.tsx`, Stil in `app.css`, Texte in `texts.ts`): Knopf „Interview“ im Kopf
     (Basis- und Expertenmodus), Schritte links, Fragen in der Mitte, Netzsicht rechts (nur lesend), schmal Reiter
     ohne Netzsicht. Fragen 1.5, 2.1, 3.3, 3.4 mit Ja/Nein und Folgefrage nur bei Ja. Im Teil 2 eine Gruppe je
     Element; hat ein Feld der Gruppe den Fokus, wählt die Seite das Element mit `select`, und die Netzsicht
     markiert es. „Speichern“ lädt `<netz>.interview.json` herunter (Blob und Anker). „Vorschlag erzeugen“
     schickt `change.propose` wie bei einer geladenen Anreicherung und geht zur Simulation zurück.
  4. **Erkenntnis aus dem Ansehen.** In der Netzsicht der Interviewseite sah „aktiviert“ (rosa Füllung) aus wie
     „gewählt“. Dort ist die Füllung für aktivierte Transitionen aufgehoben und die Wahl stärker gezeichnet.

  Eigene Festlegungen, zu bestätigen:
  1. **Welche Antworten Werte werden.** Ressourcen (2.3), Dauern (2.4), Fälle (2.6) und Ankünfte (3.2). Alles
     andere (Text, Wahl, Ja/Nein, 3.1, 3.5, Einheit 1.4 über die Beschriftung hinaus) wird nur gespeichert; der
     Copilot liest es später.
  2. **Quelle.** Der `note` („Wortlaut“) der Antwort, sonst `Interview <Fragennummer>`. Bei einer gruppierten
     Ressource die verschiedenen Quellen, mit Leerzeichen verbunden.
  3. **Was das Netz sagt, wird nicht gefragt.** Liest eine Transition schon eine Kapazitäts- oder Trägerstelle,
     steht dort „Im Netz: Drucker, 2“ (Name aus der Fachsicht); hat sie eine Dauer, „Im Netz: 8“ oder „aus den
     Daten“. Dafür gibt es keine Ressource und keine Dauer im Vorschlag, auch nicht aus einer alten Antwort.
  4. **JSON-Netz:** nur Ressourcen und Dauern. Fälle und Ankünfte bleiben Antworten; die Annahmen setzen sie (H143).
  5. **Entwurf im Browser** je Hash des Netzes (`petri-simulator.interview.<hash>`, alles in try/catch), geschrieben
     bei jeder Änderung, gelesen beim Öffnen der Seite, wenn der Zustand kein Interview hat (Neuladen, Rückgängig).
     Entwürfe von Netzen, die nicht wieder geöffnet werden, bleiben (im Code als `shortcut:`).
  6. **Die Datei ist an den Hash des Netzes gebunden** wie eine Abbildung. Bestätigt jemand eine Anreicherung, folgt
     das Interview dem neuen Netz (wie die Abbildung, H138 Festlegung 1); sonst stünden die Antworten danach nicht mehr da.
  7. **`interview.set` ist nicht rückgängig zu machen.** Sonst füllte jede getippte Ziffer die Liste. Folge: Ein
     `undo` baut den Zustand ohne Interview neu auf, die Seite holt es aus dem Entwurf zurück.
  8. **Einheiten sind nur Beschriftung.** „Dauer in Stunden“ nach 1.4, ohne Umrechnung; ohne Antwort „Zeiteinheiten“.
  9. **Ressourcen werden nach Namen gruppiert:** `{ id: 'r_<name>', name, count, takenAt }`; bei verschiedenen
     Anzahlen zu einem Namen gilt die größte (Kommentar im Code). Fehlt die Anzahl, gilt 1. Id aus dem Namen
     (ä, ö, ü, ß umgeschrieben), bei Kollision mit einer Id des Netzes mit Zähler.
  10. **Kein Copilot,** kein LLM, kein Netzzugriff.
  11. **Abweichungen vom Auftrag:** (a) Frage 3.1 hat die Art `multi` (mehrere Optionen) statt `choice`, mit dem
      Text „Sonstiges“ im Feld `text`. (b) Die Rate aus 3.2 sind vier Antworten `3.2:arrivals|period|periods|random`,
      damit `Answer` klein bleibt; der Wortlaut hängt an `3.2:arrivals`. (c) Folgefragen haben eigene Ids
      (`1.5a`, `2.1a`, `3.3a`, `3.4a`). (d) Läufeleiste und Reiter unten sind auf der Interviewseite ausgeblendet.
      (e) Zahlen sind ganze Zahlen (wie H143, Festlegung 3). (f) Die Reihenfolge der Gruppen im Teil 2 folgt der
      Lage in der Fachsicht, sonst der Liste des Netzes. (g) Ein Klick auf eine aktivierte Transition in der
      Netzsicht der Interviewseite wählt sie, er schaltet nicht.

  Nicht gebaut: Umwelt und Kennzahlen aus 1.5, 3.1, 3.3, Varianten, das Schema aus 2.2, jede Hilfe durch ein LLM.

  Geprüft: `npm run check` (683 Tests; neu: Kern auf B1 mit Gruppierung, Schätzung, Quelle, Fällen und Ankünften
  wie in H143 mit Startwert, auf J3 ohne Ressource und Dauer, `interview.set` mit falschem Hash und falscher Form,
  der bestätigte Vorschlag gibt einen Lauf, der startet, `commandsFor`, Schema, Befehlsverzeichnis),
  `npm run test:browser` (28 bestanden, 2 übersprungen; neu: B1 beantworten, Fokus markiert das Element in der
  Netzsicht, Neuladen behält die Antworten, „Vorschlag erzeugen“ zeigt den Vorschlag mit den Werten und den Sätzen;
  J3 zeigt „Im Netz“ und fragt nicht), Bildschirmfotos `docs/screens/43` bis `47` in hell und dunkel angesehen
  (Teil 1, 2 mit markiertem Element, 3, der Vorschlag, Teil 2 schmal).

  Nach der Durchsicht geändert: Der Knopf „Interview“ hatte dasselbe Zeichen wie „Über“ (Kreis mit i, auf
  schmalen Bildschirmen zweimal nebeneinander); er hat jetzt eine Sprechblase. Die Gruppen in Teil 2 heißen
  „Schritt …“ statt „Transition …“, weil die Seite sich an Fachanwender richtet. Geprüft wie oben, Fotos neu.

- **H149 B1 als Beispiel auf der Interviewseite (Fabian, 04.12.2026).** Fabian: „J3 ist ja quasi schon ein
  Beispiel für nach dem Interview.“ Mein Vorschlag, B1 als „vor dem Interview“ neben J3 ins Menü der
  Beispiele zu stellen, beantwortete er mit „ja, aber das sehe ich nicht als einen Teil auf der Simulationsseite
  direkt“ und bestätigte die Lesart, dass B1 zum Interview gehört: „ja, also es macht ja auch Sinn, wenn man
  das Netz während dem Interview sehen würde“. Gebaut: Die Interviewseite bietet in der Spalte der Teile den
  Knopf „Beispiel: Ist-Prozess der Druckerei“, solange ein anderes Netz offen ist. Er lädt B1 mit Sprache und
  Abbildung der Druckfertigung, ohne Szenario und ohne die Anreicherung von Hand (`INTERVIEW_EXAMPLE` in
  `packages/web/src/examples.ts`); das Interview geht auf B1 weiter, das Netz steht daneben. Das Menü der
  Simulationsseite bleibt wie in H144 (nur J3).
  Eigene Festlegungen: (1) B1 kommt ohne sein Szenario, also mit den drei Fällen des Netzes und ohne Ankunft;
  was dazukommt, sagt das Interview. (2) Auf schmalen Bildschirmen zeigt die Interviewseite das Netz weiterhin
  nicht (H148); dort fehlt der Platz. Geklärt am selben Tag, Fabian: „die Handyansicht brauche ich aktuell
  eigentlich eh nicht, von daher braucht es auch das Petri-Netz dort nicht wirklich“. Es bleibt so; die
  schmale Ansicht wird gehalten, wie sie ist, aber nicht weiter ausgebaut.
  Geprüft: `npm run check` (683 Tests), `npm run test:browser` (29 bestanden, 2 übersprungen; neu: von J3 aus
  das Interview öffnen, B1 laden, Teil 2 fragt ohne „Im Netz“, der Knopf verschwindet), Bildschirmfoto
  `docs/screens/48` in hell und dunkel angesehen (der Name des Beispiels lief zuerst über den Knopf hinaus und
  bricht jetzt um).

- **H150 Entwurf des Auftrags für Stufe C (Fabian, 04.12.2026: „ja mach mal so weiter“).** Antwort auf meinen
  Vorschlag, vor dem Bau des Copiloten erst einen Auftrag zu entwerfen, wie bei Stufe B (H125). Daraus ist
  `AUFTRAG_C.md` entstanden, nach dem Muster von Auftrag B. Er ist ein Entwurf: Gebaut wird erst nach Fabians
  Freigabe. Er führt H120, H102, H107, H137 bis H139 und H145 bis H149 zusammen. Was er festlegt und Fabian
  prüfen sollte:
  1. **R-3 wird für die Cloud eingeschränkt** (RC-1): ein Aufruf nur nach Einwilligung für genau diesen Aufruf,
     mit dem vollständigen Text vor Augen. Der Schlüssel bleibt nur im Speicher der Seite (EC-2). Als lokal gilt
     nur `localhost` (EC-3).
  2. **Das LLM liefert Daten, keine Befehle** (RC-5): Inhalte der Formate, die das Werkzeug schon prüft. Jeder
     Wert braucht eine Fundstelle, die wörtlich in Netz, Interview oder Satz steht (FC-11, EC-5).
  3. **Vier Orte:** die Seitenleiste auf der Simulationsseite (5.3), zwei Hilfen und eingefügter Text auf der
     Interviewseite (5.4), das JSON-Netz aus Netz und Interview als ganzes Netz mit Probelauf (5.5), Sprache und
     Abbildung mit Glossar (5.7). Dazu ohne LLM: Umgebung und Energie aus den Fragen 1.5 und 3.3 (5.6).
  4. **Abnahme mit aufgezeichneten Antworten.** Ob ein LLM die Aufgaben löst, zeigen Proben wie H107, ohne
     Schwelle für Erfolg (Abschnitt 9). Für echte Aufrufe braucht der Agent einen Zugang von Fabian (EC-14).
  5. **Fünf Lesarten** seiner Festlegungen (L-C1 bis L-C5), darunter „per Sprache“ als geschriebene Worte und
     das eingefügte Interview aus H120 neben der Seite aus H147.

  Nicht geprüft: welche Anbieter eine statische Seite unter GitHub Pages aufrufen kann und wie sie ein lokales
  LLM erreicht. Das ist CP0. Der Standard „Cloud: Anthropic“ in EC-1 ist ein Vorschlag, keine geprüfte Wahl.

- **H151 Auftrag C freigegeben (Fabian, 04.12.2026).** „ok das passt so“: freigegeben ohne Änderung. Es gelten die
  Standards aus den Abschnitten 11 und 12 von `AUFTRAG_C.md`; ausdrücklich bestätigt ist keiner. Dazu Fabian: „Ich
  werde das Tool dann eh demnächst auf unserem Server hosten und dort dann an Ollama anschließen.“ Folgen:
  1. **EC-1, lokal: Ollama.** Für die Cloud bleibt der Standard (Anthropic), unbestätigt.
  2. **Neue Frage L-C6, zu entscheiden.** Ollama auf dem Server der Gruppe ist nicht `localhost`. Nach EC-3
     bräuchte jeder Aufruf dorthin eine Einwilligung. Mein Vorschlag: Eine Adresse derselben Herkunft wie die
     Seite (Ollama hinter dem Server, der die Seite ausliefert) gilt wie lokal, ohne Dialog, mit sichtbarem
     Hinweis, wohin der Aufruf geht; jede andere Adresse braucht die Einwilligung. Bis Fabian entscheidet, gilt
     EC-3 unverändert. Betroffen ist erst CP2.
  3. GitHub Pages bleibt, bis die Seite umzieht. Für Pages gilt der Weg zum Ollama auf dem eigenen Rechner.

- **H152 Bericht zu CP0: Wege zum LLM.** Geprüft am 04.12.2026 an der Dokumentation. `docs.ollama.com`,
  `developer.chrome.com`, `developer.mozilla.org` und `w3c.github.io` sind aus der Umgebung nicht erreichbar;
  gelesen sind deshalb die Quellen dieser Seiten auf GitHub (`ollama/ollama` `docs/faq.mdx`, `docs/api.md`,
  `docs/api/openai-compatibility.mdx`, `docs/capabilities/structured-outputs.mdx`; `mdn/content`, Seiten zu
  Mixed Content, Secure Contexts und Local Network Access; `WICG/local-network-access`, `explainer.md`) und
  `platform.claude.com/docs` (Authentication, Structured outputs).
  1. **Ollama.** Bindet `127.0.0.1:11434`, `OLLAMA_HOST` ändert das. Aufrufe aus anderen Ursprüngen erlaubt es
     ohne Einstellung nur von `127.0.0.1` und `0.0.0.0`; weitere nennt `OLLAMA_ORIGINS`. Für die Seite auf
     GitHub Pages hieße das `OLLAMA_ORIGINS=https://frybinski.github.io` beim Nutzer (aus dem Muster der
     Dokumentation abgeleitet, dort steht nur ein Beispiel für Erweiterungen). Ollama hat keine eigene
     Anmeldung; die Dokumentation nennt einen Proxy wie Nginx, um es im Netz freizugeben. Antwort nach Schema:
     `POST /api/chat` mit `format` als JSON Schema und `stream: false`. Die OpenAI-kompatible Schnittstelle
     `/v1/chat/completions` nennt `response_format`, aber nicht ausdrücklich `json_schema`; deshalb die native.
     Modelle listet `/v1/models` (und `/api/tags`, nur aus einer Zusammenfassung von `api.md`).
  2. **Browser.** Eine Seite unter `https` darf `http://localhost` und `http://127.0.0.1` aufrufen: Loopback gilt
     als vertrauenswürdig und ist kein gemischter Inhalt (MDN). Der Entwurf „Local Network Access“ stellt solche
     Aufrufe hinter eine Erlaubnis mit Dialog; der Explainer sagt „It has not been approved to ship in Chrome“.
     Ob Chrome heute fragt, war nicht zu klären. Zu Firefox und Safari sagen die gelesenen Seiten nichts.
  3. **Anthropic.** Aus dem Browser nur mit dem Kopf `anthropic-dangerous-direct-browser-access: true`. Die
     Dokumentation rät zu einem eigenen Backend, weil ein Schlüssel im Code einer Seite lesbar ist; hier gibt der
     Nutzer seinen eigenen Schlüssel ein (RC-2). Organisationen mit Zero Data Retention oder eigenem Schlüssel
     für die Verschlüsselung erhalten bei Aufrufen aus dem Browser 401. Antwort nach Schema: `output_config.format`
     mit `type: "json_schema"`. Das Schema darf weniger als die Schemata des Werkzeugs: Objekte brauchen
     `additionalProperties: false` und `required`, kein `oneOf`, keine Grenzen für Zahlen und Längen (aus einer
     Zusammenfassung der Seite, nicht wörtlich gelesen). Folge für CP3: Das Schema an das LLM ist schlichter,
     die volle Prüfung macht danach das Werkzeug (FC-10).
  4. **Bibliothek.** Keine nötig: Beide Schnittstellen sind HTTP mit JSON. Ob das SDK von Anthropic (es setzt den
     Kopf mit `dangerouslyAllowBrowser`) den Zuwachs wert ist, misst CP2 (NC-04).

  **Empfehlung zu EC-1:** lokal Ollama über `/api/chat` mit `format`, Cloud Anthropic über die Messages API mit
  `output_config.format`. Beide Wege gehen aus einer statischen Seite.
  **Für den Server der Gruppe (Vorschlag, nicht erprobt):** Seite und Ollama vom selben Server, Ollama bleibt auf
  `127.0.0.1`, der Proxy reicht einen Pfad wie `/ollama/` weiter; dann ruft die Seite ihren eigenen Ursprung auf.
  Nicht geprüft: ob Ollama den `Origin`-Kopf der eigenen Seite annimmt oder `OLLAMA_ORIGINS` gesetzt bzw. der
  Kopf im Proxy entfernt werden muss. Weil Ollama keine Anmeldung hat, sollte der Proxy den Zugang begrenzen
  (Netz der Universität, VPN oder Anmeldung). Nicht geprüft insgesamt: ein echter Aufruf (kein Zugang, EC-14).

- **H153 CP1: Umgebung und Energie aus dem Interview (Auftrag an den Agenten, 04.12.2026). FC-50 bis FC-52.**
  Die Fragen 1.5 (Einfluss von außen) und 3.3 (Werte einer Kennzahl) sind nicht mehr freier Text. „Vorschlag
  erzeugen“ macht daraus einen Geber `daylight` mit seiner Stelle und die Kennzahl `energy`, als Ganzes
  vorgeschlagen und bestätigt wie der Rest der Anreicherung. Kein LLM.
  **Gebaut.**
  1. `interview.ts`: neue Art `influence` mit `INFLUENCE_PARTS` (`1.5a:name`, `:from`, `:until`, `:period`,
     `:steps`); `3.3a` ist `number` je Transition (`3.3a:<transition>`, Watt). Format `interview` bleibt Version 1.
  2. `enrichment.ts`: zwei optionale Felder `providers` und `metrics` (Version 1 bleibt). `enrichNet` legt die
     Stelle des Gebers an und je Schritt zwei Kanten (Stelle zu Transition und zurück); `enrichScenario` hängt
     `{ name: 'daylight', place, period, from, until }` an `providers` und setzt `metrics`.
  3. `enrichmentFromInterview` erzeugt beides; die Seite zeigt es in Teil 1 und 3 und in der Spalte „Vorschlag“
     (Einfluss mit Name, von bis, Periode, Schritten; Leistung je Schritt; je Wert Quelle).
  4. Beispiel C1: `examples/druckfertigung.interview.json`, gebunden an den Hash von B1.
  5. `docs/schemas/enrichment.schema.json` bewusst neu erzeugt (`npx vitest run -u tests/docs.test.ts`).

  **Eigene Festlegungen und Abweichungen, zu bestätigen.**
  1. **Abweichung von FC-50 (beim Planen gefunden und an B1 geprüft):** Eine Stelle ohne Kanten lässt die
     Strukturanalyse scheitern („Not every node lies on a path from the start place to the end place“), B1
     verlöre die Fachsicht. Die Stelle des Einflusses wird deshalb von den genannten Schritten gelesen wie
     `u_sonne` in J3: je Schritt eine Kante Stelle zu Transition und eine zurück. Im einfachen Netz hat sie
     `initialTokens: 1`; `analyzeRoles` nennt sie dann `capacity`. Den wirklichen Stand setzt der Geber im Lauf.
     Folge: Ein genannter Schritt beginnt nur, solange der Einfluss an ist, wie das Drucken in J3. Ein Einfluss
     ohne Schritt wird nicht vorgeschlagen, er bleibt Antwort.
  2. Ein Einfluss je Interview (engste Lesart); im Code `// shortcut: one influence only`.
  3. 1.5 und 3.3 bleiben Ja/Nein. Von, bis und Periode sind ganze Zahlen in der Einheit von 1.4, ohne
     Umrechnung wie bei Dauern; es muss gelten `0 <= von < bis <= Periode`, sonst kein Vorschlag. Die Schritte
     wählt man aus den Schritten des Netzes, benannt wie die Gruppen in Teil 2. Alte Entwürfe mit Text in `1.5a`
     oder `3.3a` werden übergangen.
  4. Was das Szenario schon sagt, wird nicht gefragt (wie H148 Festlegung 3): Hat es einen Geber, zeigt 1.5
     „Im Szenario: Name der Stelle, von–bis“; hat es eine Kennzahl, zeigt 3.3 die Leistungen. Bei J3 wird nichts
     Neues gefragt und nichts vorgeschlagen.
  5. `providers` nur für einfache Netze (wie Fälle und Ankünfte, H148 Festlegung 4); ein JSON-Netz lehnt sie mit
     Grund ab. `metrics` für beide Arten (nur Szenario). Hat das Szenario schon Geber oder Kennzahl, lehnt
     `enrichScenario` mit Grund ab; das trifft nur Dateien von Hand. `supply` ist die Stelle des vorgeschlagenen
     Gebers, sonst fehlt sie. Die Id der Stelle ist `u_` und der Name als Kürzel (Zähler bei Kollision). Quelle
     ist der Wortlaut der Antwort, sonst `Interview 1.5` bzw. `Interview 3.3`.
  6. `enrichNet` prüft auch die Schritte und die Versorgung der Kennzahl und lehnt `von >= bis` ab.
  7. **C1** weicht in zwei Punkten von `druckfertigung.enrichment.json` ab: Die Ankünfte stehen als Rate (2 je
     6 Stunden), das ergibt je einen Fall bei 3 und 6 statt zwei bei 6. Die Prüfstation heißt aus dem Interview
     `r_pruefstation` statt `r_pruefung`. Alle Sätze in C1 sind erfunden (steht in `examples/README.md`).

  **Nachgerechnet von Hand** (C1 auf B1, bestätigt, Startwert 1, Zufallspolitik, 4 Fälle, Ankünfte bei 3 und 6).
  Aus dem Ereignisstrom: 14 Drucke zu je 8 Stunden mit 250 W, Starts 6, 6, 14, 14, 30, 30, 38, 38, 54, 54, 62, 78,
  91, 104, alle im Sonnenfenster. Die Sonne scheint 6–20, 30–44, 54–68, 78–92, 102–116. Außerhalb liegen: 14–22
  zweimal 2 Stunden, 38–46 zweimal 2, 62–70 2, 91–99 7, die übrigen 0. Netzstrom 17 Stunden · 250 W = 4250 Wh,
  gesamt 14 · 8 · 250 = 28000 Wh. Die Seite zeigt „28,0 kWh“ und „4,3 kWh“. Bei der Durchsicht von mir
  nachgezählt; der Test prüft die Starts aus dem Strom und beide Werte genau.

  **Geprüft.** Ein Lauf eines einfachen Netzes (Kern `pt`) hält den Geber ein; H145 musste nicht geändert werden.
  `npm run check`: 687 Tests (neu `tests/influence.test.ts`: C1 zu Geber und Kennzahl, J3 nichts, ohne Schritt
  kein Geber, JSON-Netz nur Kennzahl, `enrichNet` mit Strukturbericht und Ablehnungen, Lauf mit Handrechnung).
  `npm run test:browser`: 30 bestanden, 2 übersprungen (neu: C1 laden, vorschlagen, bestätigen, Kacheln
  „Energie“ und „davon Netzstrom“; der Test der Interviewseite füllt 1.5 und 3.3). Bildschirmfotos
  `docs/screens/49` und `50`, hell und dunkel, angesehen; ein Umbruch in der Spalte „Vorschlag“ war falsch und ist
  behoben (`.setting .what` mit Mindestbreite).

  **Nicht gebaut.** Mehrere Einflüsse, andere Kennzahlen als `energy`, `estimated` für Geber und Kennzahl in der
  Seite (das Feld gibt es im Format), Ausbau der schmalen Ansicht (H149).

- **H154 Anbindung über den Server der Gruppe, wie beim Petri Net Modeler (Fabian, 04.12.2026).** Fabian hat
  beschrieben, wie der Petri Net Modeler auf `aifb-bis-gpu01` an Ollama hängt: Der Browser ruft nur
  `/llm/v1/chat/completions` und `/llm/v1/models` auf dem eigenen Server auf. Ein Proxy dort setzt den Schlüssel
  eines Dienstkontos ein, lässt nur Modelle einer Liste zu (heute `gemma4:26b`), begrenzt auf zwei Anfragen
  zugleich und zehn in der Schlange (danach 429), bricht nach 180 Sekunden ab und protokolliert keine Prompts und
  Antworten. Dahinter liegen Open WebUI (OpenAI-kompatibel) und Ollama. Der Server ist nur aus dem Netz des KIT
  erreichbar. R-9 gilt: Übernommen wird die Beschreibung der Schnittstelle, kein Code.
  Folgen für Stufe C:
  1. **Ersetzt die Empfehlung aus H152 für lokal.** Ein Baustein „OpenAI-kompatibel“ (`POST <Adresse>/chat/completions`,
     `GET <Adresse>/models`) bedient beide Fälle: den Server (`/llm/v1`) und ein Ollama auf dem eigenen Rechner
     (`http://localhost:11434/v1`, mit `OLLAMA_ORIGINS`). Die native Schnittstelle von Ollama (`/api/chat`) ist
     hinter dem Proxy nicht erreichbar. Die Cloud bleibt ein eigener Baustein für Anthropic.
  2. **Antwort als JSON wie dort:** zuerst `response_format` mit `json_schema`, dann `json_object`, dann Text;
     was ging, merkt sich die Seite je Adresse und Modell. Geprüft wird die Antwort in jedem Fall nach FC-10.
  3. **Beim Server kein Schlüssel im Browser.** Den Schlüssel hält der Proxy; die Einstellung „Server“ hat kein
     Feld dafür. RC-2 bleibt für die übrigen Wege.
  4. **Der Proxy gehört nicht in dieses Repository** (Auftrag C, Abschnitt 10: kein Backend). Der Simulator
     spricht die Schnittstelle des Proxys. Liegt er unter derselben Adresse wie ein solcher Proxy, ruft er
     `/llm/v1` auf seinem eigenen Ursprung auf. Unter einer anderen Adresse müsste der Proxy Aufrufe von dort
     erlauben (CORS); das ist eine Frage der Bereitstellung.
  5. **Erkennen des Servers:** Die Einstellungen bieten „Server“ mit `/llm/v1` an und fragen beim Öffnen die
     Modellliste ab. Kommt keine, ist die Wahl nicht bedienbar und sagt warum. Das Merkmal der Seite des Modelers
     (`<meta name="pnm-server">`) braucht der Simulator nicht, weil er seine Seite selbst baut.
  6. **Grenzen des Proxys:** 429 und Abbruch nach 180 Sekunden nennt die Meldungsleiste (FC-06). EC-9 (300
     Sekunden) bleibt als Grenze der Seite.
  7. **L-C6 entschieden (Fabian, 04.12.2026):** „Eigener Server ohne Dialog“. Aufrufe an `/llm/v1` auf dem
     Ursprung der Seite brauchen keine Einwilligung; die Seite zeigt sichtbar, wohin der Aufruf geht. Jede andere
     Adresse außer `localhost`, `127.0.0.1` und `[::1]` braucht sie weiter je Aufruf (EC-3).
     Nicht geprüft: ob Open WebUI `response_format` mit `json_schema` an Ollama weitergibt (die Reihenfolge in 2
     fängt das auf), ob Open WebUI Anfragen über die Schnittstelle speichert (betrifft R-3), wie gut `gemma4:26b`
     die Aufgaben löst (Proben nach Abschnitt 9). Der Server ist aus dieser Umgebung nicht erreichbar.

- **H155 CP2: Anbindung an ein LLM (Auftrag an den Agenten, 04.12.2026). FC-01 bis FC-06, RC-1, RC-2.**
  Gebaut:
  1. **Paket `@petri/copilot`** (Kern, ohne DOM, Node und eigenes Netz): Typen für Anfrage und Ergebnis, die
     Gründe `unreachable`, `unauthorized`, `notFound`, `busy`, `timeout`, `aborted`, `refused`, `truncated`,
     `badResponse`, `httpError`, die Registratur `llms` (Erweiterungspunkt „LLM-Anbindung“), der Vertragstest
     `llmContract`, die Bausteine `recorded` (feste Antworten, für Tests) und `openai`. Die Typen für `fetch`
     und Signal sind im Paket als kleine Strukturtypen erklärt; `AbortController` und `setTimeout` dort wie
     bei Jsonnet erklärt. Ein Aufruf wirft nie, er liefert einen Grund.
  2. **`openai`** (Server der Gruppe unter `/llm/v1`, Ollama unter `http://localhost:11434/v1`):
     `POST <Adresse>/chat/completions` mit `stream: false` und `GET <Adresse>/models`; der Kopf
     `Authorization: Bearer` nur mit Schlüssel. Format der Antwort nach H154, Punkt 2: `json_schema` (strict),
     bei 400 oder 422 `json_object`, bei 400 oder 422 ohne `response_format`. `params` nennt das Format, das
     ging (`{ stream: false, response_format }`); `options.mode` lässt den nächsten Aufruf dort beginnen.
     401 und 403 sind `unauthorized`, 404 `notFound`, 429 `busy`, anderes außer 2xx `httpError` mit Status,
     `finish_reason: length` `truncated`, `content_filter` `refused`.
  3. **`anthropic`** im Paket `web` (`anthropic.ts`), mit dem SDK `@anthropic-ai/sdk` 1.17.0 (Abschnitt 3), das
     erst beim ersten Aufruf per `import()` geladen wird. `new Anthropic({ apiKey, baseURL, dangerouslyAllowBrowser:
     true, fetch, timeout, maxRetries: 0 })`; `messages.create` mit `model`, `max_tokens: 16000`, `system`,
     `messages` und `output_config: { format: { type: 'json_schema', schema } }`. Die Typen des SDK kennen
     `output_config` auf `messages.create`, es war nichts anderes nötig. Abgebildet: `stop_reason: refusal` auf
     `refused` (Detail `stop_details.category`), `max_tokens` auf `truncated`, die Fehlerklassen des SDK vom
     besonderen zum allgemeinen (`APIUserAbortError`, `APIConnectionTimeoutError`, `APIConnectionError`,
     `AuthenticationError` und `PermissionDeniedError`, `NotFoundError`, `RateLimitError`, `APIError`). Modelle:
     `client.models.list({ limit: 100 })`, also nur die erste Seite. Standardmodell `claude-opus-5-5`. Kein
     weiterer Parameter (EC-10); `params` nennt `max_tokens` und das Format.
  4. **Oberfläche:** Knopf „Copilot“ im Kopf (neues Zeichen), eine eigene Spalte rechts neben der Spalte für
     Auswahl und Vorschlag (EC-15), die nur auf der Simulationsseite steht. Drei Wege: „Server dieser Seite“
     (`/llm/v1` auf dem eigenen Ursprung, kein Schlüsselfeld; die Modellliste wird beim Öffnen der Spalte
     abgefragt, sonst ist der Weg nicht wählbar und die Spalte nennt den Grund), „Eigene Adresse
     (OpenAI-kompatibel)“ (Vorgabe `http://localhost:11434/v1`, Schlüssel nur wenn nötig, Hinweis auf
     `OLLAMA_ORIGINS`), „Anthropic (Cloud)“ (Schlüssel, Modell, Vorgabe `claude-opus-5-5`). Das Modell ist eine
     Auswahl, sobald eine Liste da ist, sonst ein Feld. „Verbindung prüfen“ listet die Modelle. Die Spalte zeigt
     immer „Aufrufe gehen an: …“ und ob die Seite vorher fragt.
  5. **Einwilligung (FC-04, EC-3):** Jede Adresse außer dem Ursprung der Seite, `localhost`, `127.0.0.1` und
     `[::1]` zeigt vor dem Aufruf einen Dialog mit Anbieter, Adresse, Modell, Länge und vollem Text, „Senden“
     und „Abbrechen“ (Esc gilt als Abbrechen). Das gilt auch für „Verbindung prüfen“ bei der Cloud; sein Text ist
     `GET https://api.anthropic.com/v1/models`, der Schlüssel steht nicht im Dialog. Kein „immer erlauben“.
  6. **Schlüssel (EC-2):** nur im Zustand der Seite, je Weg einer, damit der Schlüssel der Cloud nie an eine
     eingetippte Adresse geht. In `localStorage` stehen Weg, Adresse der eigenen Route und Modell je Weg (im
     Eintrag `petri-simulator`), erst wenn der Nutzer etwas ändert.
  7. **Aufruf (FC-05, FC-06):** läuft ohne die Seite zu sperren, „Abbrechen“ erscheint solange er läuft, Grenze
     300 Sekunden (EC-9). Jeder Grund hat eine Meldung (Deutsch, Englisch) in der Meldungsleiste, sonst ändert
     sich nichts.
     Eigene Entscheidungen und Abweichungen:
  - **Abweichung von FC-06 („kein zweiter Aufruf von selbst“):** Das Format der Antwort bei `openai` macht bis
    zu zwei weitere Aufrufe ohne Rückfrage, aber nur nach einem 400 oder 422, das das Format ablehnt, so wie die
    Gruppe es beim Petri Net Modeler macht (H154). Jeder andere Fehler, auch 500, löst keinen zweiten Aufruf
    aus. `anthropic` hat `maxRetries: 0`. Weil beim Server der Gruppe der Proxy die Aufrufe zählt (zwei zugleich,
    zehn in der Schlange), kostet ein abgelehntes Format Schlange.
  - Ohne Schema im Format (`json_object`, ohne) hängt `openai` das Schema als Text an die Nachricht des Nutzers,
    sonst wüsste das Modell es nicht. Das ist Inhalt, kein Parameter.
  - Das SDK sendet den Schlüssel in dieser Fassung als `Authorization: Bearer` (am Code des SDK gelesen, der
    Test prüft es), nicht als `x-api-key`.
  - Der Aufruf selbst (`call`) hat in CP2 keine Oberfläche: Die Spalte hat nur die Einstellungen und
    „Verbindung prüfen“. Das Merken des Formats je Adresse und Modell (`params`, `options.mode`) hat noch keinen
    Aufrufer und kommt mit dem ersten Aufruf in CP3 oder CP4.
  - Die Schaltflächen der Kopfzeile sind auf der schmalen Seite so breit wie ein Zeichenknopf, sonst läuft die
    Kopfzeile mit dem neuen Knopf bei 400 Pixeln über.
  - `shoot.ts` (`serve`) sendet für eine fehlende Datei jetzt ein 404; vorher warf es `ERR_HTTP_HEADERS_SENT`.
    Geprüft: `llmContract` für `recorded`, `openai` und `anthropic` mit gefälschtem `fetch`; `openai`: Form der
    Anfrage, Kopf mit und ohne Schlüssel, die Kette `json_schema`, `json_object`, ohne bei 400 und 422, kein
    Wechsel bei 500, 401, 403, 404, 429, `length`, Abbruch und Zeitgrenze; `anthropic`: `output_config.format` und
    kein `temperature`, Kopf `anthropic-dangerous-direct-browser-access: true`, Weigerung, abgeschnitten, die
    Fehlerklassen, ein Aufruf je Anfrage (`tests/llm.test.ts`). Im Browser (drei Tests, Antworten mit
    `page.route`): Modelle des Servers ohne Dialog und der Grund, wenn keiner da ist; Dialog mit Adresse und Text,
    „Abbrechen“ und Esc senden nichts (am Netzverkehr geprüft), „Senden“ genau eine Anfrage mit dem Schlüssel,
    401 in der Meldungsleiste; der Schlüssel steht nach dem Eingeben nicht in `localStorage`, `sessionStorage`,
    Cookies und nicht in der gespeicherten Interviewdatei und ist nach dem Neuladen weg. Der Test „keine Anfrage an
    einen anderen Server“ gilt weiter. Bildschirmfotos `docs/screens/51` und `52` hell und dunkel angesehen.
    Prüflauf: 713 Tests, im Browser 33 bestanden, 2 übersprungen. Das Skript der Seite: 836 kB vorher, 853 kB
    nachher (gepackt 251 kB, 257 kB); das SDK ist ein eigener Teil mit 410 kB (89 kB gepackt).
    **Nicht geprüft:** ein echter Aufruf. Der Server der Gruppe ist nur aus dem Netz des KIT erreichbar, für die
    Cloud gibt es hier keinen Schlüssel (EC-14). Ob `claude-opus-5-5` unter diesem Namen besteht und ob der
    Anbieter den Kopf für den Browser mit Bearer-Schlüssel annimmt, ist nur am Code des SDK gelesen. Ob Open WebUI
    `json_schema` weiterreicht, bleibt wie in H154 offen.
    **Nicht gebaut:** alles aus CP3 und später: keine Vorlagen, kein Vorschlag, kein Satzfeld, keine Prüfung der
    Antwort nach FC-10.
    **Nach der Durchsicht geändert:** Der Hinweis, warum „Server dieser Seite“ nicht wählbar ist, stand unter allen
    Wegen, auch wenn „Anthropic“ gewählt war, und hängte bei fehlendem Server einen Satz über ein unbekanntes Modell
    an. Er steht jetzt direkt unter dem Server und nennt nur den Grund. Nachgesehen im Code des SDK 1.17.0
    (`client.js`, `apiKeyAuth`): Es schickt den Schlüssel selbst als `Authorization: Bearer`. Geprüft wie oben, Foto
    52 neu.

- **H156 Spiegel auf GitLab am KIT (Wunsch Fabian, 04.12.2026).** Fabian: „einen Spiegel in ein Git Repo auf
  gitlab.kit einrichten, sodass ich dann einfach auf unserem Server deployen kann“. Gebaut:
  `.github/workflows/mirror.yml` schiebt bei jedem Push alle Zweige und Tags in ein Projekt auf GitLab. Es tut
  nichts, bis Fabian einmal einrichtet: das Projekt auf GitLab (leer), dort ein Zugangstoken des Projekts mit
  `write_repository`, auf GitHub unter Settings › Secrets and variables › Actions die Variable `GITLAB_REPO`
  (z. B. `gitlab.kit.edu/<gruppe>/<projekt>.git`) und das Secret `GITLAB_TOKEN`.
  Eigene Festlegungen: (1) Ohne `--force` und ohne Löschen. Ein auf GitHub umgeschriebener Zweig lässt den Lauf
  scheitern, statt GitLab zu überschreiben; ein gelöschter bleibt auf GitLab. (2) Der Zweig heißt auf GitLab wie
  hier (`claude/jolly-planck-s7dkhl`, derzeit der Standardzweig).
  Geprüft: die Refspecs an einem leeren Repository hier (der Zweig kommt an), das YAML. Nicht geprüft: ein Lauf
  gegen GitLab. `gitlab.kit.edu` und `docs.gitlab.com` sind aus dieser Umgebung nicht erreichbar; ob die Läufer von
  GitHub `gitlab.kit.edu` erreichen und ob die Instanz Zugangstoken für Projekte anbietet, ist offen. Sonst geht
  auch ein persönliches Token mit `write_repository` oder das Holen auf dem Server direkt von GitHub (das
  Repository ist öffentlich).
  Stand: Fabian hat den Spiegel eingerichtet („jo das hat funktioniert“); der von Hand gestartete Lauf vom
  04.12.2026 ist grün. Damit erreichen die Läufer von GitHub `gitlab.kit.edu`.

- **H157 Container für den Server der Gruppe (Wunsch Fabian, 04.12.2026).** Fabian: „auf unserem Server deployen,
  sodass auch meine Kollegen bspw über eine url darauf kommen“. Gebaut: `Dockerfile` (Bau mit `node:22-slim`,
  Auslieferung mit `nginx:1.29-alpine` auf Port 8080), `deploy/nginx.conf.template`, `deploy/compose.yml` (im
  Netz `ingress-nginx_ingress` wie die übrigen Dienste), `.dockerignore`, Anleitung `docs/DEPLOY.md`, ein Satz in
  der README. R-3 bleibt gewahrt: Der Container liefert nur Dateien aus, das Repository hat weiter kein Backend.
  Eigene Festlegungen: (1) `/llm/v1` reicht nginx unverändert an `LLM_UPSTREAM` weiter, einen Proxy mit dem
  Schlüssel wie den des Petri Net Modelers (H154); der Simulator hält keinen Schlüssel. Leer: 404, der Copilot
  sagt dann, dass es keinen Server gibt. Nicht erreichbar: 502 nur für `/llm/v1`, die Seite startet trotzdem (der
  Name wird erst beim Aufruf aufgelöst). (2) Dateien unter `assets/` tragen einen Hash und werden ein Jahr
  zwischengespeichert; Text und Skripte gehen gepackt hinaus (gzip).
  Geprüft hier mit Docker: Bau des Images (mit der Zertifikatskette dieser Umgebung nur für den Test, das
  `Dockerfile` selbst ist unverändert), drei Läufe ohne, mit nachgestelltem und mit nicht erreichbarem Proxy (404,
  der Pfad kommt unverändert an, 502), `Content-Type` für `wasm`, gzip, Cache; die Seite aus dem Container in
  Chromium ohne Fehler, J3 geladen, der Copilot findet das Modell des nachgestellten Proxys.
  Offen, braucht Angaben von Fabian: der Hostname, wie der Ingress einen Namen an den Container gibt, Name und
  Port des Proxys für `LLM_UPSTREAM`, und ob der Proxy des Modelers Aufrufe einer anderen Seite annimmt. Nicht
  geprüft: ein Lauf auf dem Server.

- **H158 Vorlage für den Ingress des Servers (Fabian, 07.12.2026).** Fabian hat die Vorlage des Petri Net Modelers
  gezeigt (`/opt/containers/ingress-nginx/nginx/templates/petri.http.conf.template`, Host `petri.…`, nur Netz des
  KIT, Adressen in Variablen, Neuladen ohne Neustart). Gebaut nach ihrem Muster:
  `deploy/ingress/simulator.http.conf.template` für `simulator.aifb-bis-gpu01.aifb.kit.edu`. `/` geht an den
  Container `petri-simulator:8080` (in `deploy/compose.yml` umbenannt, vorher `simulator`), `/llm/` direkt an
  `pnm:8080` mit denselben Einstellungen wie beim Modeler. Anleitung in `docs/DEPLOY.md` neu gefasst.
  Ersetzt den Weg aus H157 für diesen Server: Ginge `/llm/v1` über den Container des Simulators, käme der Aufruf
  bei pnm von dessen interner Adresse an, und die zweite Prüfung der Adresse dort (`PNM_ALLOWED_NETS`) lehnte ihn
  vermutlich ab. Über den Ingress sieht pnm dieselbe Kette `X-Forwarded-For` wie beim Modeler. `LLM_UPSTREAM` bleibt
  für einen Betrieb ohne diesen Ingress und ist hier leer.
  Geprüft hier mit Docker: ein nachgestellter Ingress (`nginx:1.29-alpine`, eigenes Zertifikat, `resolver` in
  einer Datei wie `tls_ssl.conf`) mit der Vorlage, dem Image des Simulators und einem nachgestellten pnm. Die Seite
  kommt über HTTP/2; `GET /llm/v1/models` und `POST /llm/v1/chat/completions` kommen bei pnm mit unverändertem Pfad,
  dem Host des Simulators und `X-Forwarded-For` an; der Befehl zum Neuladen läuft; ist pnm aus, bleibt die Seite
  erreichbar (`/llm/` 502), ist der Simulator aus, 502. Für den Test geändert, weil die Umgebung es nicht anders
  kann: `deny all` durch `allow all` ersetzt, `listen [::]:443` entfernt (hier kein IPv6).
  Nicht geprüft: ob der Name `simulator.…` im DNS steht und das Zertifikat aus `tls_ssl.conf` ihn deckt (bei
  `petri.…` und `ollama-webui.…` ist es so), ob pnm Aufrufe mit fremdem Host oder Origin annimmt, ein Lauf auf dem
  Server.

- **H159 Betrieb wie beim Petri Net Modeler: fertiges Image aus der Registry (Fabian, 07.12.2026).** Fabian: Auf dem
  Server liegt kein geklonter Code, nur ein Betriebsordner `/opt/containers/<projekt>/` mit `.env`, `compose.yaml`
  und `smoke-test.sh`; die beiden Dateien kommen per `curl` aus `deploy/` des Repositorys auf GitHub, das Image
  fertig gebaut aus der Registry von GitLab am KIT (`gitlab.kit.edu:5000`, Anmeldung mit Deploy-Token). Ersetzt
  den Weg mit `git clone` und `--build` aus H157 und H158. Gebaut:
  1. `.github/workflows/image.yml` baut das Image bei jedem Push auf den Standardzweig und schiebt es als `latest`
     in die Registry, ein Tag `v…` unter seinem Namen, beides auch unter dem kurzen Commit. Er tut nichts, bis
     `GITLAB_IMAGE`, `GITLAB_REGISTRY_USER` (Variablen) und `GITLAB_REGISTRY_TOKEN` (Secret) gesetzt sind.
  2. `deploy/compose.yaml` (umbenannt von `compose.yml`, wie beim Modeler) nimmt das Image aus `SIMULATOR_IMAGE`
     in `.env`, ohne `build`; `SIMULATOR_TAG` wählt eine Fassung, sonst `latest`.
  3. `deploy/smoke-test.sh` prüft von außen die Seite, ihr Skript und `/llm/v1/models` und endet mit 1, wenn eines
     nicht 200 ist.
  4. `docs/DEPLOY.md` neu gefasst.
     Eigene Festlegungen: (1) Ein Deploy-Token statt eines Zugangstokens des Projekts, weil dessen Benutzername
     feststeht (`gitlab+deploy-token-…`); zum Schieben braucht es `read_registry` und `write_registry`, zum Holen nur
     `read_registry` (GitLab-Dokumentation, Quellen auf gitlab.com gelesen). Zwei Token sind sparsamer: eins für
     GitHub, eins für den Server. (2) Die Anmeldung auf dem Server liegt im Betriebsordner (`DOCKER_CONFIG`), weil
     Docker je Registry nur eine Anmeldung kennt und der Modeler sich an derselben Adresse mit seinem eigenen Token
     anmeldet; sonst überschriebe die eine Anmeldung die andere.
     Geprüft hier mit Docker: die Zeilen des Ablaufs gegen eine lokale Registry (Tags `latest` und kurzer Commit; den
     Bau selbst ersetzt das vorher gebaute Image, weil `npm ci` im Container hier die Zertifikatskette dieser Umgebung
     braucht), dann aus einem Ordner wie auf dem Server `docker compose pull` und `up -d`, `smoke-test.sh` grün und
     mit Exit 1, sobald pnm fehlt. Nicht geprüft: ob die Läufer von GitHub `gitlab.kit.edu:5000` erreichen (der
     Spiegel erreicht `gitlab.kit.edu` über 443), ein Lauf auf dem Server.

- **H160 Bau des Images in GitLab, wie beim Petri Net Modeler (Fabian, 07.12.2026: „Bitte daran orientieren“).**
  Fabian hat die Einrichtung des Modelers beschrieben: GitLab am KIT spiegelt das Repository von GitHub, baut auf den
  Instance-Runnern des SCC (Kubernetes, kein Docker-Daemon, nicht privilegiert) das Image mit kaniko und legt es in
  die eigene Registry; veröffentlicht wird über Tags `v<major>.<minor>.<patch>`, der Server holt mit einem
  Deploy-Token (`read_registry`). Ersetzt den Bau auf GitHub aus H159: `.github/workflows/image.yml` ist entfernt,
  die Variablen und das Secret dafür auf GitHub entfallen. Gebaut:
  1. `.gitlab-ci.yml` mit `check` (jeder Zweig und Tag: `npm ci --ignore-scripts`, Biome, Typen, Tests eine Datei
     nach der anderen), `image-build` (Zweige: Bau ohne Veröffentlichen) und `image-publish` (Tags: Tag gleich
     Version in `package.json`, dann `:<version>`, `:<version>-<commit>`, `:latest`, Name in `image.txt`). Anmeldung
     mit dem Token des Jobs, kein Geheimnis in GitLab. `NODE_IMAGE`, `NGINX_IMAGE`, `KANIKO_IMAGE`
     (`gcr.io/kaniko-project/executor:v1.23.2-debug` wie beim Modeler) lassen sich unter CI/CD-Variablen
     überschreiben; das `Dockerfile` nimmt die Basis-Images dafür als Build-Argumente.
  2. `deploy/compose.yaml`: Fassung aus `SIMULATOR_VERSION` (wie `PNM_VERSION`), sonst `latest`.
  3. `docs/DEPLOY.md` neu gefasst, mit Ablauf eines Releases.
     Eigene Festlegungen und Abweichungen vom Modeler: (1) Der Spiegel bleibt ein Push von GitHub (H156) statt eines
     Pull-Spiegels in GitLab: Er läuft schon, bringt jeden Push und jedes Tag sofort, und das Problem „main has
     diverged“ entfällt. (2) Die Pipeline nimmt `npm`, nicht `pnpm`, wie das Repository. (3) Auf dem Server bleibt die
     Anmeldung im Betriebsordner (`DOCKER_CONFIG`, H159), weil der Modeler in `/root/.docker/config.json` an derselben
     Registry mit seinem eigenen Token angemeldet ist. Ein Deploy-Token der Gruppe für beide Projekte ginge auch.
     (4) Das erste Release ist `v0.1.0`, die Version in `package.json`; Fabian bat am 07.12.2026, das Tag anzulegen („ja, lege ein Tag an“). Aus dieser Umgebung kommt ein Tag nicht an (der Push des Zweigs geht, der des Tags bricht dreimal mit „remote end hung up“ ab); Fabian legt es als Release auf GitHub an. (5) Das GitLab-Projekt ist `kit/aifb/BIS/infrastruktur/petri-netz-simulator` (Fabian, 07.12.2026), in derselben
     Gruppe wie der Modeler. `deploy/compose.yaml` nennt das Image jetzt fest
     (`gitlab.kit.edu:5000/kit/aifb/bis/infrastruktur/petri-netz-simulator`, klein wie in der Registry); eine `.env`
     braucht der Server nur noch für eine feste Fassung.
     Geprüft hier mit Docker: der Job `check` in `node:22-slim` (Biome, Typen, 713 Tests, 35 Sekunden); der Job
     `image-publish` im Image von kaniko gegen eine lokale Registry: ein falsches Tag bricht mit Meldung ab, `v0.1.0`
     schiebt `0.1.0`, `0.1.0-<commit>` und `latest`, `image.txt` stimmt, das Image startet und liefert die Seite. Nur
     für den Test, weil diese Umgebung eine eigene Zertifikatskette hat: die Kette für `npm` im Bau und für kaniko,
     Basis-Images über `mirror.gcr.io`, `--insecure` für die lokale Registry. Ein einziger Test misst Zeit (Layout mit
     500 Knoten unter 3 Sekunden, gebraucht rund 0,2). Nicht geprüft: ein Lauf auf den Runnern des KIT.

- **H161 Der Simulator läuft auf dem Server der Gruppe (Fabian, 07.12.2026).** Release `v0.1.0` auf GitHub, Image
  aus der Pipeline in GitLab, Betriebsordner `/opt/containers/petri-simulator`, Vorlage im Ingress. Zwei Stolpersteine:
  (1) Nach dem Kopieren der Vorlage fehlte das Neuladen des Ingress; `conf.d` hatte keine `simulator.http.conf`, und
  sein Standardserver antwortete auf alles mit 404. (2) Danach war der Smoke-Test für `/` und das Skript grün, aber
  `/llm/v1/models` gab 421 („Misdirected Request“). Meine Deutung: pnm antwortet nur für seinen eigenen Hostnamen und
  bekam `simulator.…`. Geändert: Die Vorlage schickt für `/llm/` den Kopf `Host: petri.aifb-bis-gpu01.aifb.kit.edu`.
  Die Prüfung der Adresse bei pnm bleibt, sie liest `X-Forwarded-For`. Die andere Lösung wäre, `simulator.…` in pnm
  zuzulassen; dessen Einstellungen kenne ich nicht (R-9). Offen: Ob pnm auch den Kopf `Origin` prüft, den der Browser
  bei `POST /llm/v1/chat/completions` mitschickt, zeigt sich erst mit CP3, wenn der Copilot zum ersten Mal fragt.
  Stand: Fabian hat bestätigt, dass pnm unter `petri.…` mit 200 antwortet; nach der geänderten Vorlage ist der
  Smoke-Test grün, und der Simulator ist im Netz des KIT erreichbar („Ok jetzt funktioniert es“). Seine Frage nach
  dem fehlenden Eingabefeld: Das Feld kommt mit CP4, die Prüfung der Antwort mit CP3; CP2 hat nur die Einstellungen.
  Die Auswahl des Modells gibt es seit CP2; der Proxy von pnm lässt nur die Modelle aus `PNM_LLM_MODELS` durch,
  heute nur `gemma4:26b`. Danach auf Fabians Frage: Nach der Anleitung des Modelers ist `PNM_LLM_MODELS` nur eine
  zusätzliche Grenze („the account is the stronger fence“); die Auswahl trifft die Gruppe des Kontos `petri-net-tool`
  in Open WebUI. Vorgeschlagen und von Fabian ausgeführt („hat jetzt funktioniert“, nach einer Störung von sudo):
  die Zeile in der `.env` des Modelers auskommentiert, den Container neu erzeugt. Damit zeigen Modeler und Simulator
  dieselbe Liste, nämlich die Modelle, die das Konto sehen darf.

- **H162 CP3 und CP4: Vorschläge des Copiloten (Auftrag an den Agenten, 07.12.2026). FC-10 bis FC-15, FC-20 bis FC-24,
  FC-70, FC-71, RC-6, RC-7.**
  **Umfang (Fabian):** Ein Satz in der Spalte ändert nur Annahmen (die Liste von `assumptionsOf`: Fälle, Ankünfte,
  Zeitraum, Zeiträume, zufällig, Anzahl, Dauer, Sonnenaufgang, Sonnenuntergang, Leistung). Änderungen am Aufbau des
  Netzes durch einen Satz (Änderungszeilen, Anreicherung) sind nicht gebaut; ein Satz, der eine braucht, bekommt eine
  Rückfrage, die das sagt (FC-22 teilweise, Abweichung). Das LLM handelt nie: Seine Antwort wird ein Änderungssatz, den
  der Mensch als Ganzes bestätigt oder verwirft (H120, L-C3).
  Gebaut:
  1. **Vorlage `sidebar`, Fassung 1** (`packages/copilot/src/sidebar.ts`, englisch, `TEMPLATE`): reine Funktion
     `sidebarRequest` aus Klartext (Satz, Sprache, Annahmen mit Kennung `<Art>:<Element>`, Name und Wert, Netz mit
     Beschriftungen, Interview, vorherige Rückfrage, Modell). Der Systemtext ist der von Fabian vorgegebene.
  2. **Schema der Antwort** `Answer` (TypeBox): `kind`, `note`, `question`, `values[]` mit `assumption`, `value`,
     `quote`, `from`, `estimated`; alle Objekte geschlossen, alles Pflicht, Auswahl als `{ type: 'string', enum }`
     (`Type.Enum` lässt `type` weg, deshalb `Type.Unsafe`). Ein Test geht durch das Schema und scheitert an `oneOf`,
     Grenzen, `pattern` und offenen Objekten.
  3. **Lesen** (`parseAnswer`): reines JSON, JSON im Zaun ``` oder der erste `{…}`-Block; dann Prüfung gegen das
     Schema, sonst `badResponse` mit dem Pfad. Eine Rückfrage ohne Text gilt auch als `badResponse`.
  4. **Prüfen** (`checkValues`): Eine Kennung außerhalb der Liste lehnt die ganze Antwort ab (neuer Grund
     `unknownAssumption`, in `REASONS` und `llmReasons`); eine Fundstelle, die nach Zusammenfassen von Leerraum nicht
     in der genannten Quelle (Satz, Netz mit Kennungen, Interview) steht, verwirft den Wert mit Grund `quote`, auch eine
     leere; ein Wert, der keine endliche ganze Zahl ab 0 ist, mit Grund `value`. `ask` fasst Anfrage, Aufruf, Lesen und
     Prüfen zusammen und liefert Fehler, Rückfrage oder Vorschlag mit `kept` und `discarded`.
  5. **Herkunft** (RC-6): `Provenance` und optionales `llm` in `ChangeSet` (`packages/model/src/changeset.ts`);
     `change.propose` nimmt `llm` an und setzt dann `origin: 'llm'`, sonst `user`. `at` setzt die Oberfläche
     (`new Date().toISOString()` in `copilot.tsx`), kein Kernpaket. `docs/schemas/commands.json` ändert sich mit Absicht.
  6. **Vorschlagsdatei** (FC-15): Format `copilot-proposal`, Fassung 1 (`ProposalFile`, neu
     `docs/schemas/copilot-proposal.schema.json`, `docs/FORMATS.md`). „Speichern“ an der Karte lädt
     `<Netz>.proposal.json`. „Laden“ erkennt das Format (`isProposalFile`; `commandsFor` gibt dafür `[]` zurück, weil
     die Spalte es durch ihre Pipeline führt): ein anderer Hash wird mit Meldung abgelehnt, sonst läuft die Antwort aus
     der Datei durch den Baustein `recorded`, ohne Aufruf, zur selben Karte und zum selben Änderungssatz (mit der
     Herkunft aus der Datei).
  7. **Spalte** (`copilot.tsx`): Einstellungen in einem aufklappbaren Teil, der nach der ersten Antwort einklappt;
     Verlauf der Sitzung (nicht gespeichert); Feld mit „Senden“ (Enter sendet, Umschalt+Enter Zeilenumbruch), ohne
     Netz oder ohne funktionierenden Weg gesperrt mit Hinweis (FC-71). Anfrage aus dem lebenden Zustand
     (`copilotContext` in `@petri/commands`, auch für den Test), Sprache der Oberfläche, Einwilligung mit dem vollständigen
     Text (Kopf, System, Nutzer, Schema), Abbrechen, 300 s. Das Format der Antwort (`json_schema`, `json_object`, ohne)
     wird je Adresse und Modell in `localStorage` gemerkt (`petri-simulator.mode.<Adresse>|<Modell>`, try/catch).
     Rückfrage-Karte; Vorschlag-Karte mit Name, alt → neu, Fundstelle in „…“, Quelle, „geschätzt“, Verworfenen mit Grund,
     Satz, Kennzeichen „LLM · Modell“, „Bestätigen“, „Verwerfen“, „Speichern“; danach der Status. Ohne behaltenen Wert
     eine Karte „nichts vorgeschlagen“ ohne Änderungssatz. Fehler: Meldungsleiste wie in CP2 und eine Zeile im Verlauf.
     Der Reiter „Änderungen“ nennt bei `llm` „Vom Copilot (Modell)“ (FC-70).
     Eigene Entscheidungen und Abweichungen:
  - **`withAssumptions`** (neu, `assumptions.ts`) wendet mehrere Werte nacheinander an und erneuert dazwischen den Lauf,
    sonst ginge bei zwei Zahlen in einem Satz die erste verloren (`withAssumption` liest die Startmarkierung aus dem Lauf).
  - **Neuer Grund `unknownAssumption`** in `REASONS`; der Vertragstest bleibt gültig.
  - **Einstellungen klappen erst nach der ersten erfolgreichen Antwort ein**, nicht schon nach „Verbindung prüfen“; so
    bleiben die Tests aus CP2 gültig und „funktioniert“ heißt: es kam eine geprüfte Antwort.
  - **Quelle `net`** meint Beschriftungen und Kennungen des Netzes; eine Fundstelle in der vorherigen Rückfrage gilt nicht.
  - Bei „Bestätigen“ aus der Karte wird der Stand nicht als „vorher“ für den Vergleich gemerkt (das tut nur die
    Leiste der Annahmen bei `scenario.set`).
  - Eine verworfene Fundstelle zeigt in der Karte die Kennung der Annahme, nicht deren Namen.
  - Schlägt `change.propose` fehl, steht der Grund in der Meldungsleiste und es gibt keine Karte.
    Geprüft: `npm run check` 735 Tests (713 vorher, 22 neu in `tests/copilot.test.ts`, dazu je ein Satz in
    `tests/docs.test.ts` und `tests/web.test.ts`). Die aufgezeichneten Antworten sind **von Hand geschrieben** (EC-14).
    C2 an J3: „ein dritter Drucker“ (`count:r_drucker` 3), „Sonnenuntergang um 22 Uhr“ (`sunset:u_sonne` 20 → 22),
    „jeder Druck braucht 300 Watt“ (`power:t_druck` 250 → 300); jeder ändert genau diese Annahme, und nach dem Bestätigen
    rechnet der Lauf damit. **Energie von Hand:** J3 druckt 50 Stunden, 3 davon außerhalb der Sonne; bei 250 W 12,5 kWh
    gesamt und 0,75 kWh Netz (Test: 12 500 und 750 Wh), bei 300 W 50 h · 300 W = 15 kWh und 3 h · 300 W = 0,9 kWh
    (Test: `{ total: 15000, grid: 900 }` Wh). C6: kein JSON, falsches Schema (Pfad), Fundstelle nicht im Satz (Wert
    verworfen, Rest bleibt), unbekannte Kennung (alles abgelehnt), negativer Wert (verworfen); der Zustand bleibt in jedem
    Fall dasselbe Objekt. Rückfrage, dann Satz mit der Rückfrage in der Anfrage. Vorschlagsdatei: Speichern, Laden,
    gleicher Inhalt des Änderungssatzes, `recorded` mit einem `fetch`, das den Test scheitern ließe. Im Browser (6 neue
    Tests, `page.route` für `/llm/v1/models` und `/llm/v1/chat/completions`; jetzt 39 bestanden, 2 übersprungen): Karte
    „20 → 22“ mit Fundstelle, Bestätigen, die Annahme zeigt 22, Reiter „Änderungen“ nennt Modell; Verwerfen und die
    Karte ohne Wert; Rückfrage und Folgesatz; Fehler; Speichern und Laden ohne zweiten Aufruf, anderes Netz abgelehnt;
    Cloud fragt vorher, der Dialog enthält den Satz, „Abbrechen“ sendet nichts. Der Test „keine Anfrage an einen anderen
    Server“ gilt weiter. Bildschirmfotos `docs/screens/53` (Karte auf J3, mit einem verworfenen Wert) und `54`
    (Rückfrage), hell und dunkel, angesehen. Das Skript der Seite: 867 kB (vorher 853 kB).
    **Nicht gebaut:** Änderungen am Netz durch einen Satz (Änderungszeilen, Anreicherung, JSON-Netz); Proben mit einem
    echten LLM (kein Zugang hier, EC-14), deshalb ist offen, wie gut `gemma4:26b` die Vorlage befolgt und ob Open WebUI
    `json_schema` weiterreicht (die Kette der Formate fängt es ab); ob der Proxy der Gruppe den Kopf `Origin` des
    Browsers bei `POST /llm/v1/chat/completions` annimmt (H161), zeigt erst der erste echte Aufruf.
    **Nach der Durchsicht geändert:** Ein verworfener Wert zeigte die Kennung (`power:t_druck`) statt des Namens. Er
    zeigt jetzt Art und Name wie die übernommenen („Leistung · Drucken“); eine unbekannte Kennung lehnt ohnehin die
    ganze Antwort ab. Die Energie von J3 bei 300 W selbst nachgezählt: 50 Stunden Druck, davon 3 ohne Sonne (H146),
    also 15 000 Wh und 900 Wh aus dem Netz. Geprüft: `npm run check` (735), `npm run test:browser` (39 bestanden, 2
    übersprungen), Foto 53 neu.

- **H163 Das Ergebnis des Laufs erst am Ende (Fabian, 07.12.2026; ändert H141 Punkt 1).** Fabian fand es
  „komisch“, dass die Übersicht schon nach dem Ändern einer Annahme dasteht und nicht erst, wenn die Simulation
  gelaufen ist. Gewählt aus drei Möglichkeiten: „Erst am Ende, mit Sprungknopf“. Gebaut:
  1. Der Teil „Ergebnis des Laufs“ in der Spalte „Annahmen“ zeigt die Kennzahlen nur, wenn der gezeigte Lauf an
     seinem Ende steht (`endOf`). Davor steht „Das Ergebnis steht hier, sobald der Lauf zu Ende ist.“ und der Knopf
     „Bis zum Ende rechnen“. Beim Ändern einer Annahme beginnt der Lauf neu, das Ergebnis verschwindet also wieder.
  2. Neuer Befehl `run.finish`: Der Lauf geht ohne Animation bis zu seinem Ende, höchstens `OUTCOME_LIMIT` Bündel
     weit wie das Vorausrechnen (H141), und die Ansicht steht danach dort. Bei einem geladenen Ereignisstrom springt
     er nur ans Ende. `docs/schemas/commands.json` bewusst neu erzeugt.
  3. Die Zahlen rechnet weiter `outcomeOf`, je Szenario einmal; „vorher“ bleibt, wie es war. Bei „Auswahl von Hand“
     bleibt der Hinweis, dass ein solcher Lauf kein Ergebnis hat; ein Knopf hätte dort nichts zu tun.
  4. Die Texte sagen nicht mehr „vorausgerechnet“, sondern „Gezählt am Ende des Laufs“.
     Eigene Festlegung: Wer von Hand eingreift („Fall einlegen“, Schalten von Hand), sieht am Ende weiter die Zahlen des
     Laufs ohne die Eingriffe, wie in H141 Punkt 6; das sagt die Anzeige nicht eigens.
     Geprüft: `npm run check` (735 Tests; der Test der Spalte prüft zuerst den Hinweis und den Knopf, dann nach
     `run.finish` die Kennzahlen), `npm run test:browser` (39 bestanden, 2 übersprungen; die Tests mit Kennzahlen klicken
     jetzt „Bis zum Ende rechnen“), Bildschirmfotos 32, 41 und neu 55 (vor dem Ende) in hell und dunkel angesehen.

- **H164 Zeit mit Einheit und Uhrzeit (Fabian, 07.12.2026; ergänzt H115 bis H123, H133, H141, H148).**
  Fabian fand die Zeiten als bloße Zahlen unverständlich („Zeit 43“, „Dauer Drucken 8“). Er wählte:
  Einheit und Uhr. Gebaut:
  1. **Szenario.** Optionales Feld `unit`: `minutes`, `hours` oder `days`. Es ändert nichts am Lauf.
     **`scenarioHash` lässt `unit` weg** (reine Anzeige), damit eine Einheit in einem Beispielszenario den
     Kopf des Ereignisstroms und die erwarteten Läufe unter `tests/golden` nicht ändert; die Regel steht im
     Code-Kommentar. Das Schema `docs/schemas/scenario.schema.json` (und deshalb `commands.json`) ist
     bewusst neu erzeugt, `docs/FORMATS.md` beschreibt das Feld. Die Beispiele `druckfertigung`, `druckerei`
     und `druckerei-daten` haben `"unit": "hours"`; die Golden-Tests blieben unverändert grün.
  2. **Formatierung** in `packages/web/src/time.ts` (rein, Wörter aus `texts.ts`): Dauer (Stunden: `8 h`,
     ab 24 `1 Tag 19 h`, `2 Tage`; Minuten: `2 h 5 min`, `1 Tag 3 h 20 min`; Tage: `2,5 Tage`), Zeitpunkt
     (`Tag 2, 19:00`, englisch `Day 2, 19:00`; Zeit 0 ist Tag 1, 0:00), Uhrzeit für Sonnenauf- und
     -untergang (nur bei einer Periode von einem Tag, sonst als Dauer), die Einheit als Wort (`Stunde`) und
     kurz (`h`). Ohne Einheit bleibt jede Zahl, wie sie war.
  3. **Wo es erscheint.** Laufleiste („Zeit Tag 2, 19:00“); Spalte der Annahmen: oben die Auswahl
     „Zeiteinheit“ (keine, Minuten, Stunden, Tage; setzt `unit` mit `scenario.set` über `withUnit`),
     Dauern und Länge des Zeitraums mit der Kurzeinheit im Namen („Dauer Drucken (h)“), die Zeile der
     Ankunftszeiten als Zeitpunkte (durch Semikolon getrennt), unter Sonnenauf- und -untergang die Uhrzeit;
     Ergebnis des Laufs („Zeit bis zum Ende“ und „Durchlaufzeit im Mittel“ als Dauer, „Fertige Fälle je
     Stunde“); Spalte des gewählten Elements (Zeit in Arbeit, Dauer im Mittel, Zeiten der Schaltungen,
     „Stand: Schritt …, Zeit …“); Vorschlag aus dem Interview (Ankunftszeiten, Dauern, Einfluss von/bis).
     Die Fachsicht selbst zeigt keine Zeitangabe. Der Reiter „Ereignisse“ (Experte) und der Reiter
     „Szenario“ behalten die Rohzahlen des Stroms; ebenso die Interviewseite (eigene Einheit je Frage) und
     die Zahlen des Copilot.
  4. **Interview.** Die Antwort auf 1.4 geht in den Vorschlag: `Enrichment` hat ein optionales `unit` mit
     `value` und `source` (Schema `docs/schemas/enrichment.schema.json` bewusst neu erzeugt),
     `enrichScenario` setzt `scenario.unit`. Hat das Szenario schon eine Einheit, wird nichts vorgeschlagen
     und nichts überschrieben. Die Beispiel-Szenarien haben jetzt eine Einheit; das Beispiel C1 schlägt
     deshalb dort keine vor, wohl aber auf einem Szenario ohne (Test in `tests/influence.test.ts`, Browser-Test:
     Einheit „keine“ wählen, Vorschlag erzeugen, „Zeiteinheit Stunden, Interview 1.4“).
  5. Die Anfrage des Copilot (`packages/copilot/src/sidebar.ts`) ist unverändert, Vorlage Version 1.
     Eigene Entscheidungen: Die Stunde steht ohne führende Null (`0:00`, `6:00`, `19:00`), auch bei Minuten
     (die Aufgabe nannte dort `HH:MM`; so ist die Anzeige einheitlich mit „Tag 1, 0:00“). Gerundet wird auf
     ganze Minuten (Zeitpunkte, Dauern in Minuten) und auf eine Dezimalstelle (Stunden, Tage; „1 Tag 11,2 h“);
     ein Rest, der auf 24 h rundet, zählt als Tag mehr. Die Tage heißen im Singular nur bei genau 1. Eine
     Änderung der Einheit setzt den Lauf neu auf (wie jede Annahme, `scenario.set`); die Zeile im Menü zählt
     als Einstellung (`.setting`), die Zahl in den Browser-Tests stieg deshalb von 14 auf 15. „Fertige Fälle
     je Stunde“ ist der Wert wie vorher, nur anders benannt.
     Geprüft: `npm run check` (744 Tests; neu `tests/time.test.ts` mit 6 Fällen in beiden Sprachen, Hash mit
     und ohne Einheit, falsche Einheit abgelehnt, Anreicherung aus C1), Browser-Tests (41 bestanden, 2
     übersprungen; neu J3: „Tag 1, 0:00“ am Anfang, Ende als Tag und Uhrzeit, Ergebnis als Dauer, „keine“
     bringt die Zahlen zurück; Vorschlag der Einheit; bestehende Tests an die neuen Texte angepasst),
     Bildschirmfotos `docs/screens/20`, `23`, `25`, `26`, `27`, `29`, `30`, `32`, `41`, `50`, `55` neu und
     `56-zeit-einheit-ende` neu (J3 am Ende), hell und dunkel angesehen. Nicht gebaut: ein Start, der nicht
     Tag 1, 0:00 ist; Wochentage; Schichten.
     **Nach der Durchsicht:** `HANDOVER.md` war nicht nach Biome formatiert (`npm run check` scheiterte daran), jetzt
     ja. Angesehen zusätzlich: Bild 26 (Ankünfte als Tag und Uhrzeit, 8 Tage bis zum Ende) und Bild 50 (Vorschlag aus
     dem Interview: „Ankunft zur Zeit Tag 1, 6:00“, „Dauer Drucker 8 h“, „von 6:00 bis 20:00, Periode 1 Tag“).
     Geprüft: `npm run check` (744 Tests), `npm run test:browser` (41 bestanden, 2 übersprungen), `tests/golden`
     unverändert.

- **H165 Herkunft der Aufrufe an pnm (Fabian, 07.12.2026).** Auf dem Server meldete der Copilot nach dem Senden eines
  Satzes „Das Sprachmodell lehnt die Anmeldung ab: Schlüssel prüfen.“; Fabian las daraus, der Schlüssel sei nicht
  hinterlegt. Beim „Server dieser Seite“ gibt es im Browser keinen Schlüssel, und die Modellliste über denselben
  Proxy ging. Meine Deutung, nicht am Server geprüft: pnm lehnt Aufrufe mit fremdem Kopf `Origin` ab, den der Browser
  beim `POST` mitschickt (die offene Frage aus H161). Geändert:
  1. Die Vorlage des Ingress schreibt für `/llm/` den `Origin` der Seite des Simulators auf den von pnm um
     (`map $http_origin $simulator_llm_origin`). Jeder andere `Origin` geht unverändert durch, pnm lehnt Aufrufe
     fremder Seiten also weiter ab; ohne `Origin` kommt keiner an. Geprüft an einem nachgestellten Ingress mit
     nachgestelltem pnm, der den empfangenen Kopf zurückgibt.
  2. Die Meldung zu 401 und 403 sagt nicht mehr „Schlüssel prüfen“, sondern „Abgelehnt (401 oder 403): beim eigenen
     Server dessen Freigabe, sonst den Schlüssel prüfen.“ Sie kommt mit dem nächsten Release.
     Die andere Lösung wäre, die Herkunft des Simulators in pnm zuzulassen; dessen Einstellungen kenne ich nicht (R-9).

- **H166 Warten auf das Sprachmodell sichtbar (Fabian, 07.12.2026).** Nach H165 ging der Aufruf durch, und der Copilot
  zeigte nur „Wartet auf das Sprachmodell …“. Fabian: „Bei sowas ist es meiner Meinung nach immer gut, wenn da ein
  Fortschritt zu sehen wäre.“ Echter Fortschritt ist nicht bekannt: Die Antwort kommt in einem Stück am Ende
  (`stream: false`). Gebaut ist das Ehrliche: „Wartet auf das Sprachmodell: 0:03, höchstens 5:00. Wie weit die Antwort
  ist, meldet es nicht.“, jede Sekunde neu, und darunter ein Balken ohne Wert (`<progress>`), der nur zeigt, dass der
  Aufruf noch läuft. Die Uhr läuft in der Oberfläche, nicht in einem Kernpaket (R-4). Angesehen: Bild 57, hell und
  dunkel. Nicht gebaut: eine gestreamte Antwort, die mitzählt, wie viel schon da ist; das wäre echter Fortschritt, aber
  ein größerer Umbau beider Wege (OpenAI-kompatibel und Anthropic), und ein Modell, das erst nachdenkt, liefert auch
  dann eine Weile nichts.

- **H167 Der Copilot behält das Gespräch, Vorlage `sidebar` Version 2 (Fabian, 07.12.2026: „das überzeugt mich noch
  nicht“).** Fabians erstes echtes Gespräch mit `gemma4:26b` auf dem Server: „Bitte füge 2 neue Drucker ein. Außerdem
  soll die Entnahme nicht durch einen Roboter sondern durch einen Menschen geschehen“; darauf nur Rückfragen, nach
  „Ja bitte“, „nur eine“, „nein“ und „wenn du die Anpassungen umsetzt, bin ich zufrieden“ immer wieder „Welche Annahme
  möchten Sie ändern?“. Drei Ursachen, alle von uns, nicht vom Modell allein:
  1. **Kein Gedächtnis.** Nach EC-6 ging nur der neueste Satz und die letzte Rückfrage hinaus; bei „Ja bitte“ wusste
     das Modell nichts mehr von den Druckern. **Abweichung von EC-6:** Jetzt geht das Gespräch der Sitzung mit, die
     letzten 12 Züge (Satz der Person, Rückfrage, Vorschlag mit seinem Stand), älteste zuerst.
  2. **Die Vorlage lenkte auf Rückfragen.** Version 1 sagte: Braucht ein Satz eine Änderung am Aufbau, frage. Version 2:
     alles vorschlagen, was die Annahmen ausdrücken können, auch über mehrere Sätze; „2 neue“ auf den aktuellen Wert
     rechnen; was sie nicht ausdrücken können (neuer Schritt, neue Art Ressource, Mensch statt Maschine, Namen,
     Bilder), nicht erfragen, sondern in `note` sagen und trotzdem als Vorschlag antworten; fragen nur, wenn einer
     machbaren Änderung eine Zahl fehlt, und nie, was das Gespräch schon beantwortet hat; bei Zustimmung vorschlagen.
     Neue Fassung nach RC-7: `TEMPLATE` ist `{ id: 'sidebar', version: 2 }`.
  3. **Fundstellen nur im neuesten Satz.** Auch ein Vorschlag nach „Ja bitte“ wäre verworfen worden, weil „2 neue
     Drucker“ nicht in „Ja bitte“ steht. Jetzt zählt jeder Satz der Person im Gespräch als `sentence`; Worte des
     Copiloten zählen nicht.
     Die Datei eines gespeicherten Vorschlags trägt statt `previous` das Gespräch (`conversation`); Dateien mit `previous`
     werden weiter gelesen. Schema `docs/schemas/copilot-proposal.schema.json` bewusst neu erzeugt.
     Geprüft: `npm run check` (745 Tests; neu: Fabians Gespräch mit einer Antwort von Hand, „2 neue Drucker“ aus dem
     ersten Satz wird übernommen, ein Wert mit einer Fundstelle aus der Rückfrage des Copiloten verworfen),
     `npm run test:browser` (41 bestanden, 2 übersprungen). Nicht geprüft: ob `gemma4:26b` der neuen Vorlage folgt. Das
     zeigt erst ein Versuch auf dem Server; dafür braucht es ein neues Release. Der Wechsel vom Roboter zum Menschen
     bleibt ohne Wirkung, bis Sprache und Abbildung aus dem Copiloten kommen (CP7).

- **H168 Ergebnis des Laufs als Band über den Sichten, mit Vergleich der Läufe (Fabian, 07.12.2026: „Ich habe gerade
  einen Lauf durchlaufen lassen. Ich würde es gut finden, wenn am Ende des Laufes dann auch prominent die Zahlen für
  diesen Lauf angezeigt werden würden. Aktuell muss ich dafür ja in den Reiter Annahmen gehen. Hier finde ich es
  super, wenn sich das irgendwie an dem Mockup orientieren könnte. Es wäre ja zum Beispiel auch super, wenn ich
  Veränderungen zu einem anderen Szenario, das bspw vorher durchgelaufen ist, gleich anzeigen könnte.“; ersetzt den
  Teil „Ergebnis des Laufs“ aus H141 und H163).** Gebaut, im Basis- wie im Expertenmodus:
  1. **Band** (`packages/web/src/result.tsx`, Stil `.result`) über den Sichten, links der Spalte. Es erscheint, wenn der
     gezeigte Lauf an seinem Ende steht (`endOf`), vorher nicht; bei „Auswahl von Hand“ nie. Kacheln in einer Reihe, die
     umbricht: Name, Wert groß mit der Einheit klein, bei gewähltem Vergleich ein Chip mit Pfeil (↑ ↓) und Unterschied,
     darunter „Vergleich: …“. Kennzahlen und Reihenfolge wie vorher (fertige Fälle, Zeit bis zum Ende, Durchlaufzeit,
     Energie, davon Netzstrom, Fälle je Zeiteinheit, Auslastung je Ressource, Wartend an den drei Stellen mit dem
     meisten), Zeiten über `time.ts` (H164). Ein Lauf, der nicht „fertig“ endete, nennt den Grund unter den Kacheln.
     Das Band lässt sich zuklappen (Chevron, `aria-expanded`); die Wahl steht bei den Einstellungen (`resultFolded`).
  2. **Besser oder schlechter** (eigene Festlegung): mehr fertige Fälle, kürzere Zeit, kürzere Durchlaufzeit, weniger
     Energie, weniger Netzstrom, mehr Fälle je Zeiteinheit und weniger Wartende sind besser; die Auslastung ist neutral.
     Chip grün (`--working`) oder rot (`--error`), je zu 14 % in die Fläche gemischt, der Text zu 65 % mit `--ink`;
     keine neue Farbe. Pfeil und Zahl tragen die Bedeutung, ein verborgener Text sagt „besser“, „schlechter“ (neutral:
     „höher“, „niedriger“). Ohne Änderung (gleicher angezeigter Wert) gibt es keinen Chip, nur „Vergleich: …“.
  3. **Zahlen des gezeigten Laufs.** `outcomeOf` zählt jetzt aus dem Ereignisstrom des gezeigten Laufs, sobald er ein
     Ende hat (mit den Stellen der Anbieter und der Metrik des Szenarios); von Hand eingelegte Fälle und Schaltungen
     zählen also mit (ändert H141 Punkt 6 und den Schluss von H163). Entfallen: `outcomeFor`, das Warten, bis die
     Annahmen ruhen (`OUTCOME_REST_MS`), die Meldung „Wird berechnet …“, `base`/`setBase` und der Knopf „Diesen Stand als
     Vergleich merken“. `OUTCOME_LIMIT` bleibt für `run.finish`; ein Lauf, der länger ist, hat nach einem Druck noch kein
     Ende und kein Band, ein zweiter Druck geht weiter.
  4. **Beendete Läufe merkt sich die Oberfläche** für die Sitzung (`useFinished`, Zustand der Oberfläche, nicht im
     Anwendungszustand, in keiner Datei): `{ Schlüssel aus scenarioHash und Startwert, Nummer, Zahlen, Annahmen }`; derselbe
     Schlüssel ersetzt seinen Eintrag, ein neues Netz vergisst alle, höchstens 6, der älteste geht (`// shortcut:`).
     Ein geladener Ereignisstrom zeigt das Band, wird aber nicht gemerkt. **Name** eines Laufs: die Annahmen, die vom
     ersten gemerkten Lauf abweichen, z. B. „Anzahl Drucker 3 · Sonnenuntergang 22“ (höchstens zwei, dann „+n“); der
     erste und ein Lauf ohne Unterschied heißen „Lauf n“. Der Name der Annahme ist der, den die Spalte zeigt: in
     der Druckerei mit Daten „Anzahl Drucker 3“, im Beispiel `druckerei.json` „Anzahl Drucker frei 3“.
  5. **Vergleich:** vorgegeben der Lauf, der vor diesem endete; unter den Kacheln, ab zwei Läufen, die Tabelle „Läufe im
     Vergleich“ (echte `<table>` mit Überschrift, `scope`, Beschriftung; je Lauf ein Radioknopf „Vergleich“, der
     gezeigte Lauf ist als „dieser Lauf“ markiert und nicht wählbar; eine Spalte je Hauptkennzahl, nur die das Netz hat).
     Die Tabelle rollt in ihrem Kasten seitwärts und ist mit der Tastatur erreichbar.
  6. **Spalte „Annahmen“** verliert den Teil „Ergebnis des Laufs“; ihr Hinweis sagt, dass das Ergebnis über den Sichten
     steht. **Laufleiste:** neuer Knopf „Bis zum Ende rechnen“ (Symbol `toEnd`) neben „Schritt vor“, sendet
     `run.finish`; aus am Ende, bei geladenem Strom und bei „Auswahl von Hand“.
  7. Schmale Fenster: die Kacheln umbrechen, die Tabelle rollt im Kasten, das Band ist höchstens halb so hoch wie das
     Fenster und rollt; mehr nicht (H149).
     Geprüft: `npm run check` (747 Tests; neu: das Band in zwei Läufen mit Chips und Tabelle, Name, Wahl des
     Vergleichs, neues Netz, von Hand eingelegter Fall zählt, „Auswahl von Hand“ ohne Band), `npm run test:browser`
     (41 bestanden, 2 übersprungen; die Tests mit Kennzahlen lesen das Band und klicken den Knopf der Laufleiste; neu J3:
     zwei Läufe, „davon Netzstrom“ mit „schlechter“, Tabelle, anderen Lauf wählen, Zuklappen bleibt), alle Bildschirmfotos
     neu (die Laufleiste hat einen Knopf mehr), 32, 33, 41, 42, 55, 56, 26 angepasst, neu 58 (J3 nach dem ersten Lauf),
     59 und 60 (nach dem zweiten Lauf, breit und 400 Pixel) in hell und dunkel angesehen. Im Vergleich zum Mockup:
     ruhig und lesbar, Wert und Einheit unterscheiden sich in der Größe, der Chip ist auch im dunklen Schema lesbar.
     **Nicht aus dem Mockup gebaut:** mehrere Läufe je Szenario mit Streuung („Balken und Spannen“), Ziele wie „Ziel 90
     verfehlt“, Verläufe über den Tag, benannte Szenarien; `variants` bleibt vorbehalten (FA-31).
     **Nach der Durchsicht geändert:** (1) Mit 13 Kacheln und der Tabelle nahm das Band bei 900 Pixel Höhe die halbe
     Seite, und die Halle darunter war abgeschnitten. Die Kennzahlen je Ressource und je Stelle („Auslastung und
     Wartende“) stehen jetzt eingeklappt unter den sechs Hauptkacheln; so bleibt eine Reihe wie im Mockup, und die
     Halle ist wieder ganz zu sehen. (2) Bei 400 Pixel Breite lag der Kopf der Sicht über dem Knopf zum Schließen der
     Annahmen, weil der Inhalt aus dem neuen Rahmen `.stage` herauslief. Der Rahmen schneidet jetzt ab, und das Band
     nimmt höchstens die Hälfte des Platzes der Sichten (vorher die halbe Fensterhöhe). Geprüft: `npm run check`
     (747), `npm run test:browser` (41 bestanden, 2 übersprungen), Bilder 58 bis 60 neu und angesehen.
     **Offen:** `run.finish` hält an `OUTCOME_LIMIT` (20 000 Bündel); ein längerer Lauf braucht einen zweiten Druck auf
     „Bis zum Ende rechnen“, bevor das Band erscheint. Gemerkte Läufe überstehen kein Neuladen der Seite.

- **H169 Entwurf „Was heißt vollständig?“ (Fabian, 07.12.2026).** Fabians Frage, wie wir zu einem vollständigen
  Simulator kommen und ob mehr Agenten helfen, die sich gegenseitig hinterfragen; dazu seine Sorge: „dass der Simulator
  zu sehr auf das eine Beispiel zugeschnitten wird“. Vereinbart: zuerst eine Seite, die sagt, woran sich „fertig“
  misst. Entstanden ist `ZIEL.md`, ein Entwurf zur Freigabe: der durchgehende Weg der Methode in acht Schritten mit
  dem Stand je Schritt, Regeln gegen den Zuschnitt auf ein Beispiel (Z-1 bis Z-6, darunter ein zurückgehaltenes
  Prüfbeispiel, das kein Agent beim Bauen sieht), was dazugehört und was nicht, die Abnahme und vier Fragen.
  Der Befund zum Zuschnitt ist am Code gezählt: Der Kern kennt kein Beispiel. Zugeschnitten ist, was nach Stufe B
  kam: der Geber heißt `daylight` mit den Annahmen „Sonnenaufgang“ und „Sonnenuntergang“ (`assumptions.ts`,
  `enrichment.ts`, `interview.ts`, `texts.ts`), die einzige Kennzahl ist `energy`, Interview und Anreicherung gibt es
  nur für die Druckerei, und die Tests der neueren Funktionen nennen die Druckerei in 68 Zeilen, alle anderen Beispiele
  in 8. Beim Schreiben aufgefallen: Für Netz, Szenario und Fachsicht gibt es in der Oberfläche keinen Knopf zum
  Sichern (H73); ein bestätigter Vorschlag lässt sich also nicht als Datei mitnehmen. An der Anwendung ist nichts
  geändert. Zum Einsatz mehrerer Agenten vorgeschlagen, nicht begonnen: eine Sichtung der offenen H-Punkte und je
  Arbeitspaket ein Gegenspieler vor dem Bau und ein unabhängiger Prüfer danach.
  Fabians Antworten vom selben Tag: (Q-1) Das Beispiel mit dem 3D-Druck findet er „recht charmant, da es recht viele
  Dinge abdeckt, zB. auch in Richtung Nachhaltigkeit“; als Alternative überlegt er etwas aus dem Smart Office. Meine
  Lesart: Die Druckerei bleibt das Leitbeispiel, das Prüfbeispiel ist offen. (Q-2) „ja“: Viele Läufe je Szenario mit
  Mittelwert und Spanne gehören dazu. (Q-3) und (Q-4) waren unklar gestellt („ich weiß noch nicht ganz, was unter
  Zielwerten und Verlaufsdiagrammen gemeint ist“; „Ist hier gemeint, dass lokale Modelle auf unserem Server genutzt
  werden sollen?“); in `ZIEL.md` neu gefasst, beide offen.
  Danach zu (Q-4), Fabian: Das Sprachmodell werde für verschiedene Dinge eingesetzt, „die Fachsicht, die Modellierung
  des höheren Petri Netzes usw. Von daher muss man da dann auch testen, was sich hier am besten eignet. Sowohl als
  Sprachmodell, aber auch als Eingabe und Ausgabeformat“. In `ZIEL.md` als Abschnitt 7 aufgenommen: je Aufgabe werden
  Sprachmodell, Eingabeform und Ausgabeform verglichen; gemessen wird mit den Prüfungen des Werkzeugs; dafür fehlen
  Vorlagen in mehreren Formen (T-1), ein Lauf ohne Oberfläche über eine Liste von Verbindungen (T-2) und eine
  Auswertung (T-3). Folge für die Reihenfolge, vorgeschlagen: T-2 und T-3 vor CP6 und CP7, damit deren Vorlagen am
  Test entstehen und nicht geraten werden. Nichts davon ist gebaut.
  Dazu Fabian: „das geht ja dann wieder in Richtung DSL von Forell erweitern. Aber hierfür finde ich gut, wenn wir das
  wirklich einmal testen“: einmal Tests für die Eingabe von Petri-Netzen in verschiedenen Formen, „inkl. DSL Forell“,
  und dasselbe für die Modellierung von JSON-Netzen, mit der Erweiterung der DSL. In `ZIEL.md`, Abschnitt 7, als
  Reihen R1 und R2 eingetragen. Die DSL von Forell steht in keiner Datei des Repositorys; Auftrag A nennt nur den
  „wfn-Dialekt“ ohne Quelle. Gesucht: M. Forell, S. Schüler, „Modeling meets Large Language Models“, Modellierung 2024
  Satellite Events (DOI 10.18420/modellierung2024-ws-003); die Seiten `dl.gi.de` und
  `publikationen.bibliothek.kit.edu` sind aus dieser Umgebung nicht erreichbar, gelesen ist der Text also nicht. Ob er
  die DSL definiert, ist deshalb offen; nichts dazu ist aus dem Gedächtnis übernommen.
  Fabian dazu: „diese Teile sind aber out of scope dieser aktuellen Sitzung“. Die Testreihen R1 und R2, die DSL von
  Forell, ihre Erweiterung und die Bausteine T-1 bis T-4 werden in dieser Sitzung nicht gebaut; `ZIEL.md` sagt das
  jetzt am Anfang von Abschnitt 7 und in Abschnitt 4. Mein Vorschlag, den Testlauf vor CP6 und CP7 zu bauen, entfällt
  damit.
  Zu meinem Vorschlag, `daylight` in ein Zeitfenster mit eigenem Namen umzubenennen (Z-3), Fabian: „also auch hier,
  vielleicht spielt das in einem anderen Kontext ja auch gar keine Rolle?“ Gegenprobe an der Sortierhalle
  (`sortierung.json` mit Szenario, Sprache und Abbildung, über die Befehle der Anwendung): keine Annahme zu Sonne oder
  Leistung, 11 Annahmen (Fälle, Ankünfte, Scanplätze, fünf Dauern), der Lauf endet mit 8 von 8 Fällen zur Zeit 25, die
  Kennzahlen kommen ohne Energie. Z-3 neu gefasst: Zusätze eines Beispiels bleiben und erscheinen nur, wenn ein
  Szenario sie nennt; verallgemeinert wird erst, wenn ein zweites Beispiel etwas Ähnliches braucht. Die Umbenennung
  und der Test, der Wörter der Beispiele im Code sucht, entfallen.
  Fabian darauf: „also wir hatten das ja auch einmal als eine Möglichkeit von LLMs gesehen, dass solche
  Einflussfaktoren eben identifiziert und für einen gegebenen Kontext einbezogen werden können“ (vgl. seine Bemerkung
  in H146 und H147). Z-3 und W-3 in `ZIEL.md` deshalb noch einmal neu gefasst: Einflüsse und Kennzahlen sind Vorschläge
  des Sprachmodells für einen Kontext, mit Fundstelle und Bestätigung; das Werkzeug stellt allgemeine Bausteine mit
  frei wählbarem Namen bereit. Heute sind es zwei unter festen Namen (`daylight`, `energy`). Folge, nicht gebaut: Beide
  bekommen Namen und Einheit aus dem Szenario, damit ein Vorschlag sie für jeden Kontext füllen kann; was das
  Sprachmodell erkennt und das Werkzeug nicht ausdrücken kann, wird als solches genannt. Damit kehrt die Umbenennung
  zurück, mit anderem Grund als zuvor.
  **MVP (Fabian, 07.12.2026):** „Einlesen/Hochladen eines Petri-Netzes möglich (erstmal pnml). Geführtes Interview zur
  Erhebung zu testender Szenarien und weiterer Informationen über den Prozess. Dann Modellierung eines entsprechenden
  JSON Netzes, das die Simulation der definierten Szenarien ermöglicht und einen Vergleich und Analyse erlaubt.“ In
  `ZIEL.md` als Abschnitt 8 mit dem Stand je Schritt (M-1 bis M-6) und einem Vorschlag für die Reihenfolge. Es fehlen:
  Szenarien mit Namen aus dem Interview (M-3; `variants` ist reserviert, Frage 3.4 nur ein Textfeld), das JSON-Netz aus
  Netz und Interview in der Oberfläche (M-4; `convert` gibt es nur auf der Kommandozeile), der Vergleich benannter
  Szenarien und viele Läufe je Szenario (M-6). Meine Lesart, zu bestätigen: Sprache und Bilder der Fachsicht aus dem
  Sprachmodell (CP7) gehören nicht zum MVP.
  Fabian dazu: Die Fachsicht „würde ich hier erstmal entkoppeln“; ein Szenario ändert im MVP nur Annahmen, „die
  Erweiterung soll bitte dennoch schon mitgedacht werden“. In `ZIEL.md` festgehalten: Ein Szenario ist eine Basis plus
  eine benannte Liste von Änderungen, die später auch Änderungssätze am Netz aufnehmen kann; Vergleich und gemerkte
  Läufe gehen vom Paar aus Netz und Szenario aus. Auf seine Frage, wie ein JSON-Netz ohne Sprachmodell entsteht,
  erprobt (Probe wieder gelöscht): B1 über das Format `json-net` umgeschrieben (`fromSimple`, FB-15), mit
  `druckfertigung.enrichment.json` ohne Fälle und Ankünfte angereichert (H139), dazu vier Aufträge als Dokumente in der
  vollständigen Anfangsmarkierung: 56 Bündel, Ende zur Zeit 47, 4 von 4 Fällen, Auslastung je Ressource. Ohne Dokumente
  an der Startstelle hat der Lauf nichts zu tun; „Fälle zu Beginn“ bietet die Spalte der Annahmen bei einem JSON-Netz
  ohne Musterdokument nicht an (H143). Das ist die Lücke für Schritt 2 des MVP.

- **H170 Szenarien mit Namen: aus dem Interview, gerechnet und verglichen (MVP Schritt 1; Auftrag Fabian, 07.12.2026,
  `ZIEL.md` Abschnitt 8; M-3, M-5, M-6).** `variants` (FA-31) ist belegt. Gebaut:
  1. **Szenariodatei.** `variants: { name, note?, changes }[]`, Namen eindeutig und nicht leer (`checkScenario`). Eine
     Änderung `Change` ist eine Vereinigung mit einem Glied: `{ assumption: "<Art>:<Element>", value }`. `value` ist
     absolut (eigene Festlegung: „3 Drucker“ bleibt, was es sagt, auch wenn die Basis sich ändert). Das Schema
     (`docs/schemas/scenario.schema.json`, `enrichment`, `interview`, `commands.json`) ist bewusst neu erzeugt.
  2. **Zustand und Befehle.** `state.scenario` ist weiter das, was läuft. Neu `state.variant?: { name, base }`. Befehl
     `scenario.variant { name? }` (rückgängig zu machen): mit Namen die Basis mit den Werten der Änderungen, über
     `withAssumptions` (`withVariant` in `assumptions.ts`), Lauf neu, die Liste `variants` bleibt im Szenario; ohne Namen
     zurück zur selben Basis (dasselbe Objekt). Solange eine Variante gezeigt wird, lehnen `scenario.set` und
     `change.confirm` ab („… its values belong to it; return to the base first“); `change.propose` bleibt erlaubt (eigene
     Festlegung: Vorschlag stellen schadet nicht, nur das Bestätigen ändert). `net.load` vergisst die Variante (das Feld
     steht dort ausdrücklich auf `undefined`, `empty()` allein setzt es nicht zurück). Eine Variante, die eine Annahme
     nennt, die das Netz nicht hat, wird dort abgelehnt, wo sie angewandt wird (`scenario.variant`, Zahlen aller
     Szenarien), mit ihrem Namen und der Liste der vorhandenen. `scenario.set` prüft das nicht: Beispieldateien laden
     das Szenario vor Sprache und Abbildung.
  3. **Zahlen aller Szenarien.** `figuresOfScenarios(state)` in `outcome.ts`: Basis und jede Variante auf je einem
     eigenen Lauf bis zum Ende (höchstens `OUTCOME_LIMIT`), gezählt wie `outcomeOf`, der gezeigte Lauf bleibt
     unberührt; bei „Auswahl von Hand“ oder ohne Ende keine Zahlen. Druckerei `druckerei.json`: Basis Ende 55, drei
     Drucker 49 (wie H141); Sortierhalle: 25 und 23.
  4. **Interview.** 3.4 bleibt Ja/Nein, 3.4a ist gegliedert: bis zu fünf Szenarien (`// shortcut:` in `SCENARIOS_MAX`),
     Antworten `3.4a:1` bis `3.4a:5` mit `text` (Name), `note` (Wortlaut) und dem neuen Feld `changes` in `Answer`
     (Format bleibt Version 1). Angeboten werden die Annahmen, die das Netz nach „Vorschlag erzeugen“ hat
     (`assumptionsAfter`: Anreicherung und Szenario angewandt, wie `change.confirm` es täte, dann `assumptionsOf`),
     mit dem Wert dann daneben. `enrichmentFromInterview` nimmt dafür optional Sprache und Abbildung mit, damit die
     Namen stimmen; die Ids hängen nicht davon ab. Eine Änderung ohne Annahme (weil eine Antwort sich geändert hat)
     zeigt die Seite als „Nicht mehr vorhanden“ und lässt sie aus dem Vorschlag; ebenso ein Szenario ohne Namen, ohne
     gültige Änderung oder mit schon vergebenem Namen. `enrichScenario` schreibt die Szenarien nach `scenario.variants`
     (gleicher Name ersetzt, andere bleiben; `source` bleibt nur in der bestätigten Anreicherung). Die Spalte des
     Vorschlags listet jedes Szenario mit „Anzahl Drucker: 2 → 3“ und Quelle. Ein Vorschlag nur mit Szenarien ist ein
     Vorschlag (J3, Sortierhalle).
  5. **Simulationsseite.** Das Band erscheint auch, wenn das Szenario Varianten hat, schon vor dem Ende, dann ohne
     Kacheln: Tabelle „Szenarien im Vergleich“ mit „Basis“ und je einer Zeile je Variante, „–“ bis gerechnet.
     „Alle Szenarien rechnen“ rechnet alle (die Läufe werden wie beendete Läufe gemerkt) und führt den gezeigten Lauf
     mit `run.finish` zu Ende. Je Zeile „Zeigen“ (Name mit Szenario), die gezeigte Zeile „wird gezeigt“, das Radio
     „Vergleich“ wie bisher; Läufe, die weder Basis noch Variante sind, folgen darunter. Gemerkte Läufe: Schlüssel
     aus Hash des Netzes, Hash des Szenarios und Startwert; benannt nach der Variante („Basis“). Das Gedächtnis hält
     jetzt 12 statt 6 (Basis und fünf Szenarien). Spalte „Annahmen“: oben „Szenario: Name“ mit „Zur Basis“, die Felder
     gesperrt (`disabled`), der Grund steht als Text. Der Copilot: eine Karte zeigt bei gezeigter Variante, dass
     Bestätigen nicht geht (Text und Meldung des Befehls, `variantShown`), der Knopf ist gesperrt; ebenso im Vorschlag.
  6. **Beispiele.** C1 hat zwei Szenarien („Dritter Drucker“: `count:r_drucker` 3, „Doppelte Last“: `cases:p_eingang` 8),
     `sortierung.scenario.json` eines („Dritter Scanplatz“: `count:r_scanner` 3); alle Wörter sind erfunden
     (`examples/README.md`).
     **Hash.** `scenarioHash` lässt `variants` weg wie `unit` (ein Lauf ist derselbe, ob Varianten dastehen oder nicht).
     Eine **leere** Liste bleibt im Hash: `druckfertigung.scenario.json` hat `"variants": []`, und die erwarteten Läufe
     tragen diesen Hash. Sonst hätte sich ein Strom unter `tests/golden` geändert; `git status --short tests/golden` ist leer.
     **Erweiterung auf Änderungen am Netz, vorbereitet, nicht gebaut.** `Change` ist eine Vereinigung (Kommentar im Code und
     in `docs/FORMATS.md`): ein zweites Glied mit dem Inhalt eines Änderungssatzes (FA-103, FA-104) kommt dazu; angewandt
     würde es in `withVariant` vor dem Setzen der Annahmen; Vergleich und gemerkte Läufe gehen schon vom Paar aus Netz und
     Szenario aus. Nicht gebaut: das Glied selbst, die Anwendung auf das Netz, eine Oberfläche dafür.
     **Geprüft.** `npm run check` (768 Tests; neu `tests/variants.test.ts` mit 19: Druckerei und Sortierhalle, Anwenden,
     zurück zur selben Basis, Rückgängig, Ablehnung von `scenario.set` und `change.confirm`, unbekannte Annahme mit Namen,
     `net.load`, Zahlen aller Szenarien ohne Eingriff in den gezeigten Lauf; Interview C1, veraltete Änderung, J3 und
     Sortierhalle nur mit Szenarien; dazu Schema, Hash, Band und Spalte), `npm run test:browser` (43 bestanden, 2
     übersprungen; neu: B1, C1, Vorschlag, Bestätigen, „Alle Szenarien rechnen“, „Zeigen“, „Zur Basis“; Sortierhalle),
     `npm run build`. Bildschirmfotos 61 bis 64 (Interview Teil 3 mit zwei Szenarien, Spalte des Vorschlags, Band
     „Szenarien im Vergleich“, Spalte bei gezeigter Variante) hell und dunkel angesehen; bei 1440 × 900 bleibt die Halle
     unter dem Band ganz sichtbar. Nach der Durchsicht geändert: der Grund für die gesperrten Felder steht jetzt unter
     der Zeile „Szenario“ statt am Ende der Spalte, gesperrte Felder haben einen eigenen Hintergrund, der Knopf „Szenario
     entfernen“ hat einen kurzen Text (der Name steht im Namen für Hilfsmittel).
     **Nicht gebaut:** Szenarien auf der Simulationsseite oder durch den Copiloten anlegen; mehrere Läufe je Szenario mit
     Spanne (Schritt 4 des Vorschlags in `ZIEL.md`); Änderungen am Netz in einem Szenario. Varianten entstehen nur über
     die Szenariodatei und das Interview.
     Der Copilot schlägt bei gezeigter Variante auf deren Werten vor; nach der Rückkehr zur Basis wäre der Vorschlag mit
     den Werten der Variante zu bestätigen.
     **Nach der Durchsicht geändert:** (1) In der Spalte der Annahmen stand der Satz zu den Ankünften doppelt, weil
     jede Ankunft denselben Satz trägt; er steht jetzt einmal. (2) Im Interview war das Feld „Wortlaut“ eines Szenarios
     so schmal, dass der Satz abgeschnitten war; es nimmt jetzt den Rest der Zeile. Geprüft: `npm run check` (768),
     `npm run test:browser` (43 bestanden, 2 übersprungen), `tests/golden` unverändert, Bilder 61 bis 64 in hell und
     dunkel angesehen, 60 (schmal) neu aufgenommen.
     **Zur Regel des Hashs, offen:** Eine leere Liste `variants: []` zählt weiter zum Hash, weil erwartete Läufe ihn so
     tragen; eine gefüllte Liste zählt nicht. Ein Szenario, das die leere Liste ausdrücklich nennt, bekommt deshalb
     einen anderen Hash, sobald Szenarien dazukommen. Sauber wäre, `variants` nie zu zählen; das änderte die Köpfe
     erwarteter Läufe und wäre ein bewusster Schritt.

- **H171 JSON-Netz aus einfachem Netz und Interview, ohne Sprachmodell (MVP Schritt 2; Auftrag Fabian, 07.12.2026,
  `ZIEL.md` Abschnitt 8; M-4, erster Teil).** Aus einem einfachen Netz und den festen Antworten des Interviews entsteht in
  der Oberfläche ein JSON-Netz, das läuft, als Vorschlag mit Vorschau. Gebaut:
  1. **Kern, `packages/commands/src/conversion.ts`.** `Conversion = { format: 'conversion', to: 'json-net', enrichment? }`
     mit Schema und `isConversion`; `convertNet(net, content)` und `convert(net, scenario, content)` (rein). Erst die
     Anreicherung, falls vorhanden, genau wie heute am einfachen Netz (`enrichNet`, `enrichScenario`), dann Umschreibung:
     das Netz über `formats.get('json-net').write` und `read` (`fromSimple`, FB-15; eine Quelle für die Regel). Ein Netz mit
     Kantengewicht über 1 lehnt das Format ab, die Meldung kommt mit „conversion: “ davor. Das Szenario: Kern `json`;
     `cases`, Zahlen in `initialMarking` oder die Markierung des Netzes werden eine **vollständige** `initialMarking` aus
     `{}` (Stellen ohne Marken weggelassen, die Startstelle mit so vielen, wie Fälle da sind); eine Ankunft mit `count`
     wird eine mit so vielen `documents`; `delays`, `providers`, `metrics`, `unit`, `variants`, Politik, Startwert und
     Ende bleiben. Ein JSON-Netz wird abgelehnt („conversion: the net is a JSON net already“).
  2. **Änderungssatz.** `applyNetChange` kennt den Inhalt (`convertNet`); `change.propose` prüft, dass der Lauf aus Netz
     und Szenario der Umschreibung startet; `change.confirm` setzt beide in einem Schritt, Abbildung und Interview folgen
     dem Netz wie bei einer Anreicherung (die Ids ändern sich nicht), Rückgängig bringt einfaches Netz und Szenario
     zurück; bei gezeigter Variante lehnt es ab wie bisher (H170). `givenOf` und `assumptionsAfter` in `assumptions.ts`
     kennen die Umschreibung, damit die Quellen („geschätzt“, Wortlaut) in der Spalte der Annahmen stehen bleiben. Beschrieben
     in `docs/FORMATS.md` (Abschnitt „Conversion“), im Kommentar von `ChangeSet`, in `docs/INTERVIEW.md`. Kein Schema unter
     `docs/schemas` hat sich geändert (der Inhalt eines Änderungssatzes ist offen); `tests/golden` unverändert.
  3. **Oberfläche.** Fuß der Interviewseite: neben „Vorschlag erzeugen“ der Knopf „JSON-Netz bilden“ / „Make a JSON net“; bei
     einem JSON-Netz gesperrt, der Grund steht im `title`. Er schlägt die Umschreibung mit der Anreicherung aus den
     aktuellen Antworten vor (`enrichmentFromInterview`; ohne verwertbare Antwort eine reine Umschreibung) und kehrt zur
     Simulationsseite zurück. **Jsonnet:** Die Seite lädt Jsonnet erst, wenn ein JSON-Netz geöffnet wird; der Vorschlag prüft
     aber schon den Lauf des JSON-Netzes. Der Knopf wartet deshalb auf `prepareJsonnet()` (`store.ts`) und stellt dann den
     Vorschlag (ohne das schlug er mit „the kernel 'json' needs Jsonnet“ fehl; der Browser-Test hat es gefunden). Spalte des
     Vorschlags: zuerst die zwei Sätze („Das Netz wird ein JSON-Netz: …“), dann die Werte der Anreicherung wie bisher, dann
     „Bestätigen“ / „Verwerfen“. Reiter „Änderungen“: „Umschreibung in ein JSON-Netz“. Alle Texte in `texts.ts`, deutsch und
     englisch.
  4. **Vorschau.** Es wird das Netz gezeigt, das entstünde. **Eigene Festlegung:** Markiert wird, was die Anreicherung
     hinzufügt oder ändert (neue Stellen, Dauern), nicht die Umschreibung selbst: Als Datei ändert sie jede Stelle (Schema,
     Marken), und alles als geändert zu markieren wäre Rauschen. Ohne Anreicherung ist nichts markiert (`previewChange`).
  5. **Annahmen und Anbieter am umgeschriebenen Netz geprüft.** Beides funktioniert ohne Änderung: Der Anbieter `daylight` auf
     `u_sonne` arbeitet wie in J3 (Netzstrom 4,3 kWh bis 1,5 kWh je nach Lauf, die Stelle ist an und aus), `assumptionsOf` bietet
     Fälle, Ankünfte, Perioden, Anzahlen, Dauern, Sonnenaufgang, Sonnenuntergang und Leistung wie am einfachen Netz, und alle
     `variants` von C1 gelten weiter (`cases:p_eingang` 8, `count:r_drucker` 3). Es musste nichts an `assumptions.ts` für die
     Sache selbst geändert werden.
     **Zahlen nebeneinander** (Politik `random`, Startwert 1, Zeit in Stunden):
     - B1 mit C1, Basis: einfaches Netz Ende 117, 6 von 6, Durchlauf 60,5, Energie 28,0 kWh (Netzstrom 4,3); JSON-Netz Ende 70,
       6 von 6, Durchlauf 39,8, Energie 18,0 kWh (Netzstrom 1,5).
  - „Dritter Drucker“: Ende 91, 6 von 6; JSON-Netz Ende 69, 6 von 6.
  - „Doppelte Last“: Ende 123, 10 von 10; JSON-Netz Ende 94, 10 von 10.
  - B7 (`ressourcen.pnml`), 1 Fall: Ende 3, 1 von 1; JSON-Netz Ende 3, 1 von 1.
  - B7, 3 Fälle: Ende 9, 3 von 3, Durchlauf 6,7; JSON-Netz Ende 9, 3 von 3, Durchlauf 6,3.
    Sie weichen ab, wo die Politik `random` zieht: Der Kern für JSON-Netze bietet je Transition eine Belegung je Marke an, der
    Zufallsgenerator wird anders verbraucht, und die Reihenfolge der Schaltungen ändert sich. Das ist keine andere Semantik:
    Mit der festen Rangfolge (`priority`) sind die Zahlen beider Netze in allen Szenarien gleich (Test). Dass alle Fälle
    fertig werden, ändert sich nirgends.
    **Eigene Festlegungen:** Eine Ressource ist ein Platz aus `{}` wie jede Marke, ohne Namen (anders als bei einer Anreicherung
    eines JSON-Netzes, wo sie `{ name }` trägt). Die Zahlen „Fälle zu Beginn“ stehen nach der Umschreibung als Dokumente in der
    `initialMarking`; mehr Fälle sind Kopien des Musters (H143). Die Periode, in der Ankünfte gesagt wurden (`periodOf`, `shortcut`
    in `assumptions.ts`), geht wie bei jeder Anreicherung beim Neuaufbau des Szenarios verloren. Der Titel einer Zeile im Reiter
    „Änderungen“ zeigt bei Anreicherungen weiter „[object Object]“ als Hinweis (schon vorher so, nicht angefasst).
    **Geprüft.** `npm run check` (783 Tests; neu `tests/conversion.test.ts` mit 15 auf zwei Beispielen aus verschiedenen Bereichen:
    B1 mit C1 und `ressourcen.pnml` ohne Interview: JSON-Netz besteht FB-60, Lauf endet mit allen Fällen, Anbieter, Energie und
    alle Szenarien bei C1 („Doppelte Last“ 10 von 10), Ids bleiben, Rückgängig, Ablehnung für JSON-Netz, bei gezeigter Variante
    und bei Gewicht 2), `npm run test:browser` (45 bestanden, 2 übersprungen; neu: B1 mit C1, „JSON-Netz bilden“, zwei Sätze und Werte,
    Bestätigen, Stelle „Drucker“ in der Netzsicht zeigt `{}` `{}`, „Alle Szenarien rechnen“; `ressourcen.pnml` ohne Antworten bis zum
    Ende, danach ist der Knopf gesperrt), `npm run build`, `git status --short tests/golden` leer. Bildschirmfotos 65 bis 67 (Fuß der
    Interviewseite mit beiden Knöpfen, Spalte der Umschreibung, umgeschriebenes Netz mit gewählter Stelle in der Netzsicht) hell und
    dunkel angesehen; nichts musste geändert werden.
    **Nicht gebaut:** benannte Dokumente für Ressourcen, Daten je Fall, Wächter, alles mit einem Sprachmodell (Schritt 3), ein Knopf
    auf der Simulationsseite.
    **Nach der Durchsicht geändert:** Im Reiter „Änderungen“ zeigte der Tooltip einer Anreicherung oder Umschreibung
    `[object Object]`; er erscheint jetzt nur noch bei Änderungszeilen. Geprüft: `npm run check` (783),
    `npm run test:browser` (45 bestanden, 2 übersprungen), `tests/golden` und `docs/schemas` unverändert, Bilder 66
    (dunkel) und 67 (hell) angesehen.
    **Zu den Zahlen:** Bei der Zufallspolitik weichen einfaches Netz und JSON-Netz deutlich ab (Basis: Ende 117 gegen
    70). Der Aufbau ist derselbe, unter `priority` sind die Zahlen gleich; der Kern für JSON-Netze zieht zusätzlich
    unter den Belegungen (FB-31), die Ziehungen laufen deshalb auseinander. Ein einzelner Lauf sagt also wenig; das
    spricht für viele Läufe je Szenario (Q-2 in `ZIEL.md`, Schritt 4 des MVP).

- **H172 Viele Läufe je Szenario mit Mittelwert und Spanne (MVP Schritt 4; Auftrag Fabian, 07.12.2026, `ZIEL.md` Abschnitt 8;
  Q-2 entschieden: ja).** Grund (H171): Mit der Zufallspolitik endet ein Lauf desselben Prozesses bei 117 Stunden im einfachen
  Netz und bei 70 im JSON-Netz, nur wegen anderer Ziehungen. Gebaut:
  1. **Kern, `packages/commands/src/outcome.ts`.** `figuresOfRuns(net, scenario, runs, onRun?)`: `runs` Läufe mit aufeinanderfolgenden
     Startwerten ab dem des Szenarios (Überlauf bei 2^32, wie `batch`), jeder bis zum Ende innerhalb `OUTCOME_LIMIT`; die Zahlen
     jedes Laufs, Läufe ohne Ende (Politik `manual`, Grenze erreicht) fehlen in der Liste. `onRun` meldet jeden fertigen Lauf (für
     den Fortschritt; die Schleife bleibt im Kern). `statOf`/`summarize(list)`: je Zahl (Fälle fertig, eingegangen, Zeit, Durchlaufzeit,
     Energie gesamt und Netz, Fertige je Zeiteinheit je Lauf gerechnet, Auslastung je Ressource, Wartende Mittel und Höchstwert je
     Stelle) `{ mean, low, high, of }`, dazu je Grund des Endes die Zahl der Läufe und `runs`. `meanFigures` macht aus der Zusammenfassung
     Zahlen „eines Laufs“, damit die Kacheln dieselbe Funktion nutzen. `figuresOfScenarios` ist `figuresOfRuns` mit 1 und bleibt.
  2. **Spanne, eigene Festlegung.** 10. und 90. Perzentil nach dem nächsten Rang: von den sortierten Werten der mit Rang
     ceil(p·n/100), von 1 gezählt (ganzzahlig gerechnet, `0,1·30` im Gleitkomma gäbe sonst Rang 4 statt 3). Bei weniger als 10 Läufen der
     kleinste und der größte Wert. Bei 10 Läufen sind das also der 1. und der 9. Wert. Ein Lauf: Mittel = Spanne = der Wert. Sind alle
     Werte gleich, ist das Mittel genau dieser Wert (keine Rundung der Summe). **Fehlt eine Zahl in manchen Läufen** (Durchlaufzeit, wenn
     nicht alle Fälle fertig sind), zählt sie über die Läufe, die sie haben; `of` sagt, über wie viele, und die Oberfläche schreibt
     „(bei 2 von 3 Läufen)“. Der Höchstwert in „höchstens N“ ist das 90. Perzentil der Höchstwerte.
  3. **Im Worker.** `scenarios.worker.ts` (Muster `checks.worker.ts`, Jsonnet für JSON-Netze) bekommt Netz, die schon angewandten
     Szenarien (Basis zuerst) und die Zahl der Läufe, meldet nach jedem Lauf `{ done, of }` und am Ende die Zahlen; `scenarioruns.ts`
     (`useScenarioRuns`) startet ihn, `cancel` beendet ihn und ändert nichts. Auch bei einem Lauf je Szenario rechnet „Alle Szenarien
     rechnen“ jetzt im Worker. Ein anderes Netz bricht eine laufende Rechnung ab. Nach dem Ende wird, wie bisher, der gezeigte Lauf ans Ende
     gebracht.
  4. **Oberfläche (`result.tsx`).** Auswahl „Läufe je Szenario“ 1, 10, 30, 100 neben dem Knopf, in den Einstellungen gemerkt (`runs`,
     Vorgabe 1: wer nicht wählt, sieht nichts Neues). Beim Rechnen ersetzen `<progress>`, „12 von 90 Läufen“ und „Abbrechen“ Auswahl und
     Knopf. Mit mehr als einem Lauf: Kopf „Mittel aus 30 Läufen“; Kachel mit Mittel groß, darunter „8 von 10 Läufen: a – b“ (unter 10
     Läufen „kleinster und größter Wert: a – b“, bei gleichen Werten „in allen Läufen gleich“), dazu ein dünner Balken (Strecke = Spanne,
     Strich = Mittel, Maßstab von 0 bis zum größten Wert der Kachel und des Vergleichs, darunter der Balken des Vergleichs; die Zahlen
     stehen als Text für Screenreader). Der Chip vergleicht die Mittel. „Fertige Fälle“: „6 von 6“, wenn alle Läufe gleich enden, sonst das
     Mittel mit einer Dezimale. Tabelle: Mittel und darunter klein die Spanne. Enden Läufe verschieden, steht darunter „28 von 30 Läufen: alle
     Fälle am Ende; 2: Höchstzahl der Schritte erreicht“. Eine Zeile sagt, dass die Sichten einen der Läufe (Startwert des Szenarios)
     zeigen. **Gemerkte Läufe:** Die Zahl der Läufe gehört zum Schlüssel (`…/seed` und `…/seedx30`), ein Eintrag mit mehreren Läufen
     heißt „Basis · 30 Läufe“ bzw. „Lauf 3 · 30 Läufe“. Vergleich ist bei mehreren Läufen vorgabemäßig die Zusammenfassung der Basis. Die
     Einträge zu einem Lauf desselben Szenarios bleiben in der Tabelle als eigene Zeilen („Lauf n“).
  5. **Zeiten auf dieser Maschine** (Node, ein Kern, Zufallspolitik, 30 Läufe): J3 (`druckerei-daten`, ein Szenario) 3,3 s; B1 mit C1 als
     JSON-Netz 8,7 s für alle drei Szenarien (je 2,9 s); dasselbe einfache Netz 0,13 s. 100 Läufe sind beim JSON-Netz also rund 10 s je
     Szenario, für die drei Szenarien von B1 rund 30 s: Deshalb Worker, Fortschritt und Abbrechen.
  6. **Geprüft.** `npm run check` (792; neu `tests/runs.test.ts` mit 8 auf zwei Beispielen aus verschiedenen Bereichen, Druckerei und
     Sortierhalle: gleiche Liste beim zweiten Aufruf, Startwerte laufen bei 2^32 um, `priority` gibt gleiche Läufe und Spanne = Mittel;
     Zusammenfassung von Hand gerechneter Zahlen für 3, 10 und 30 Läufe, einen Lauf und fehlende Zahlen; ein Test in `tests/web.test.ts`
     für Kacheln und Tabelle mit Spanne, ohne Spanne bei einem Lauf), `npm run test:browser` (47 bestanden, 2 übersprungen; neu: B1 mit C1
     als JSON-Netz, 100 Läufe starten, Fortschritt „von 300 Läufen“, Abbrechen lässt die Tabelle bei „–“, dann 10 Läufe mit Kopf, Spanne in
     Kachel und Tabelle; Sortierhalle mit 10 Läufen), `npm run build`, `tests/golden` und `docs/schemas` unverändert. Bildschirmfotos 68
     (Band mit 10 Läufen) und 69 (beim Rechnen) hell und dunkel angesehen. Bei 1440×900 bleibt die Fachsicht unter dem Band sichtbar (das
     Band ist wie zuvor auf die Hälfte begrenzt und scrollt, die Tabelle wird dabei angeschnitten).
     **Abweichung:** Im Browser-Test steht B1 mit C1 und „JSON-Netz bilden“ statt J3, denn J3 allein hat keine benannten Szenarien und damit
     keinen Knopf „Alle Szenarien rechnen“. **Nicht gebaut:** Verläufe über die Zeit, Ziele, Streuung der Annahmen selbst, die Zahl der Läufe
     in der Szenariodatei, etwas in der Kommandozeile.
     **Nach der Durchsicht geändert** (gilt vor Punkt 4 und 6): Der Satz zur Spanne steht einmal im Band („Unter jedem Mittel steht die
     Spanne, in der 8 von 10 Läufen liegen.“ bzw. „… stehen der kleinste und der größte Wert.“, zusammen mit dem Hinweis auf den gezeigten
     Lauf), Kacheln und Zellen tragen nur noch „a – b“. Vorher stand der Satz in jeder Kachel und jeder Zelle, das Band wurde so hoch, dass
     die Halle bei 1440×900 angeschnitten war. Die Spanne in der Tabelle steht in einer eigenen Zeile ohne Umbruch. Das Band ist auf 45 %
     der Höhe begrenzt statt auf die Hälfte; mit offener Spalte „Annahmen“ scrollt die Tabelle bei 900 px Höhe im Band. Die Zeit in Punkt 5
     war falsch gerechnet (100 Läufe sind rund 10 s je Szenario, nicht 30) und ist berichtigt. Bilder 59, 63 und 68 neu aufgenommen.
     Nicht angesehen: die schmale Ansicht der Tabelle mit Spanne.

- **H173 Daten je Fall und Regeln aus dem Interview durch ein Sprachmodell (MVP Schritt 3; CP6, FC-40 bis FC-46; Auftrag Fabian,
  07.12.2026).** Ein Sprachmodell schlägt aus den Textantworten des Interviews Daten je Fall und Regeln an den Verzweigungen vor,
  mit Fundstellen; das Werkzeug prüft sie und baut daraus das JSON-Netz. **Die Tests benutzen von Hand geschriebene aufgezeichnete
  Antworten. Ob ein echtes Sprachmodell die Aufgabe löst, ist nicht gezeigt; es wurde keines aufgerufen.**
  1. **Lesart von FC-42.** Das Sprachmodell antwortet mit einer kleinen Liste (Felder, Wächter, Änderungen, Dauern, Fehlendes), das
     Werkzeug baut das Netz. Es schreibt nie ein Netz. Ein Ausdruck mit `import`, `importstr` oder `importbin` wird verworfen
     (Prüfung und Kern, eine Regel in `@petri/json-data`: `loadsFromOutside`).
  2. **Inhaltsformat `case-data`** (`packages/commands/src/casedata.ts`, Version 1, `source` = Fundstelle, `estimated` wie bei der
     Anreicherung). `applyCaseData(net, scenario, content)` ist rein und wirft `case-data: …`. Je Fallstelle (nicht Kapazität oder
     Träger, Endstelle eingeschlossen) ein Schema für alle Felder; jedes Dokument bekommt die fehlenden Felder, das i-te Dokument des
     Szenarios (Anfangsmarkierung, dann Ankünfte in der Reihenfolge) `values[i % Anzahl]`, die Markierungen des Netzes zählen für sich
     ab 0; ein Feld, das ein Dokument schon hat, bleibt. Kanten: erste Eingangskante von einer Fallstelle `case`, weitere `case2`, …;
     Ausgangskanten zu Fallstellen `case`, bei Änderungen `next` mit `outputs.next = "case + { feld: (ausdruck), … }"`; Kanten der
     Ressourcen bleiben. Eine Dauer setzt `inscription.delay` und entfernt die feste Dauer im Netz und in `scenario.delays` (die Engine
     lässt sonst die Zahl des Szenarios vor dem Ausdruck gewinnen; der Kern liest zuerst die Beschriftung). Abgelehnt: unbekannte
     Transition, Feldname ohne Variablennamen oder doppelt, Wert nicht vom Typ, Änderung eines unbekannten Feldes (auch zweimal),
     zwei Wächter, Änderungen oder Dauern für eine Transition, `import…`, ein Schritt, der einen Fall erzeugt statt nimmt, ein Netz
     ohne JSON; am Ende `checkJsonNet`. **Bekannte Grenze (`shortcut:` im Code):** An einer Zusammenführung geht das erste
     Falldokument weiter, Fälle werden nicht über eine Kennung zugeordnet.
  3. **`Conversion.data`** (optional) und `change.propose`/`confirm`/`previewChange` nehmen auch `case-data` allein für ein JSON-Netz
     (`isReplacement`). Ein syntaktisch falscher Ausdruck wird schon von `change.propose` abgelehnt (der Lauf wird dort erzeugt,
     der Kern übersetzt die Ausdrücke; Test); es war keine neue Prüfung nötig. Die Vorschau markiert die Transitionen mit Wächter,
     Änderung oder Dauer.
  4. **Weitere Funktionen in `commands`:** `caseDataContext(state)` (Schritte, Verzweigungen, Fälle, Szenarien, Worte des Interviews für
     das Netz, das „JSON-Netz bilden“ ergäbe), `caseDataProposal`, `caseDataFrom` (Fundstelle wird `source`), `interviewConversion`
     (dieselbe Umschreibung wie der Knopf „JSON-Netz bilden“, der sie jetzt auch benutzt), `proposalReport` (Probelauf mit dem Startwert
     über `figuresOfRuns`: Endgrund, Fälle am Ende und insgesamt, gescheiterte Ausdrücke; `lost`: Änderungen von Szenarien, deren Annahme
     das neue Netz nicht mehr als Zahl bietet, zum Beispiel `delay:t_druck`; die Verzweigungen). Ein Probelauf lehnt nichts ab.
  5. **Vorlage `case-data` Version 1** (`packages/copilot/src/casedata.ts`): Systemtext wie vorgegeben (unverändert), Antwortschema
     geschlossen und ohne `oneOf`, Werte als Text. `checkCaseData`: eine unbekannte Transition lehnt die ganze Antwort ab (FC-12, Grund
     `unknownAssumption`); sonst bleibt jeder Eintrag oder wird mit Grund `quote`, `value`, `name`, `expression` oder `field` verworfen,
     samt dem, was auf einem verworfenen Feld beruht. **Festlegung:** Ein zweiter Wächter für dieselbe Transition (oder zweite Änderung
     desselben Feldes) zählt als `name` („zweimal“), damit `change.propose` nicht an einem Doppel scheitert. Fundstellen werden gegen
     die Worte des Interviews (je Antwort getrennt, nie über zwei Antworten) oder gegen Kennungen und Beschriftungen des Netzes
     geprüft. `askCaseData` wie `ask`; keine Rückfrage, kein Gespräch. Das Auslesen des JSON ist mit `parseAnswer` geteilt (`json.ts`).
  6. **Gesicherter Vorschlag (FC-15).** Die Datei bleibt `copilot-proposal` Version 1 ohne Schemaänderung (`docs/schemas` unverändert);
     `llm.template.id` sagt, welche Strecke gilt; `sentence` ist leer. Beim Laden wird die Eingabe aus dem aktuellen Zustand neu
     gebildet (wie bei der Seitenleiste); das Netz muss dasselbe sein, das Interview könnte sich seither geändert haben.
  7. **Oberfläche.** `useCopilot().proposeData()` (Rückgabe `'proposed' | 'nothing' | 'none'` statt Wahrheitswert, damit die
     Interviewseite weiß, ob sie zur Simulation geht oder zur Spalte mit der Karte): wartet auf Jsonnet, gleiche Einwilligung,
     Abbruch und Wartezeile wie `ask`, dann `change.propose` und eine Karte (behalten mit Fundstelle und „geschätzt“, verworfen mit
     Grund, Fehlendes, Speichern). Knopf „Daten und Regeln vorschlagen“ im Fuß der Interviewseite und in der Spalte „Copilot“, gesperrt
     ohne bereiten Weg, mit Hinweis im `title`; Einwilligung und Wartezeile erscheinen auch auf der Interviewseite. Die Vorschau (die
     bestehende `Proposal`-Spalte) zeigt Felder mit Werten und Fundstelle, je Verzweigung die Wächter oder den Satz, dass die
     Schaltpolitik weiter entscheidet, Änderungen, Dauern, den Probelauf (Ende, „6 von 6“, gescheiterte Ausdrücke) und die Szenarien mit
     verlorener Änderung. Bestätigen ersetzt das Netz (FC-46).
  8. **Abweichungen.** (a) FC-41: Ressourcen bleiben leere Dokumente ohne Namen wie in J3; ein Schema für alle Fallstellen statt eines je
     Stelle; keine Rückfragerunde. (b) Die Antwort enthält Ausdrücke in Jsonnet; was ihre Namen nicht belegen, merkt erst der Probelauf
     (gescheiterte Ausdrücke). (c) Für Rückgängig gab es bisher nur den Befehl (H73); seit der Durchsicht hat der Reiter „Änderungen“ den Knopf
     „Letzten Schritt rückgängig“, siehe unten. (d) `Run` und `Kernel` haben `failures()` (optional beim Kern), denn FB-25 war aus dem
     Lauf nicht lesbar; `figuresOfRuns` gibt den Lauf an `onRun` weiter. (e) `@petri/commands` und `@petri/copilot` hängen von
     `@petri/json-data` ab (Arbeitsbereich, keine neue Bibliothek).
  9. **Geprüft.** `npm run check` (836 Tests; neu `tests/casedata.test.ts` mit 40 auf zwei Beispielen: B1 mit C1 und Sortierhalle mit kurzem
     Interview: alle sechs Fälle in `p_gut`, `t_fehl` so oft wie die Summe der Fehldrucke (1), die Druckdauer folgt den Daten,
     Sortierhalle 4/2/2 Pakete an Tor 1, Tor 2, Express, alle 8 verladen, kopierte Fälle von „Doppelte Last“ mit Daten, `lost`,
     Ablehnungen und Verwerfungen, Anfragetext mit Prüfsumme, gesicherter Vorschlag ohne Aufruf; dazu 4 in `tests/web.test.ts`),
     `npm run test:browser` (50 bestanden, 2 übersprungen; neu: B1 mit C1, Vorschlag aus aufgezeichneter Antwort, Vorschau mit Fundstellen
     und Probelauf, gesicherte Datei erneut geladen ohne zweiten Aufruf, Bestätigen, Lauf bis „6 von 6“; Einwilligung auf der
     Interviewseite; gesperrter Knopf), `npm run build`, `tests/golden` und `docs/schemas` unverändert. Bilder 70 und 71 (hell und dunkel)
     angesehen; die Vorschau ist lang, Dauern und Probelauf liegen unter dem Sichtbereich der Spalte und werden gerollt.
     **Nicht gebaut:** Fallzuordnung an Zusammenführungen, Rückfragen, neue Schritte oder Ressourcen durch das Sprachmodell (es meldet sie als
     „fehlt“), ein Test mit einem echten Sprachmodell.
  10. **Nach der Durchsicht geändert** (gilt vor den Punkten 7 bis 9). (a) **Rückgängig in der Oberfläche (FC-46, Abnahme CP6):** Der
      Reiter „Änderungen“ zeigt unter der Liste den Knopf „Letzten Schritt rückgängig“, sobald es einen Schritt gibt (Befehl `undo`,
      H39). Der Browser-Test nimmt damit das Bestätigen zurück: Das einfache Netz ist wieder offen, der Vorschlag wartet wieder. Das
      ergänzt H73 („kein Bedienelement“). „Wiederholen“ hat weiter keinen Knopf. (b) **Probelauf zuerst:** In der Vorschau steht der
      Probelauf oben, vor Feldern und Regeln, denn er sagt, ob das Netz mit diesen Daten bis zum Ende läuft; vorher lag er unter dem
      Sichtbereich. Bild 70 neu aufgenommen. (c) **Netz mit eigenen Regeln:** `applyCaseData` lehnt ein JSON-Netz ab, dessen Kanten
      ihre Dokumente schon anders nennen (J3: `auftrag`, `teil`), mit dem Grund „names its documents already“; sonst hätte das
      Umbenennen der Kanten dessen Ausdrücke gebrochen und die Ablehnung wäre erst als Übersetzungsfehler gekommen. Zweimal dieselben
      Daten anwenden ändert nichts (Test). (d) Ankünfte an Stellen, die keine Fallstellen sind, bleiben unverändert (vorher konnte ein
      leeres `documents` entstehen). (e) Der Text zum Grund `unknownAssumption` nennt jetzt „eine Annahme oder einen Schritt“.
      Stand danach: `npm run check` 837 Tests (41 in `tests/casedata.test.ts`), `npm run test:browser` 50 bestanden, 2 übersprungen.
      **Offen, bekannt:** Ein Vorschlag, der nach dem Bestätigen eines anderen nicht mehr passt (das Netz ist dann schon ein
      JSON-Netz), bleibt als „vorgeschlagen“ in Spalte und Liste stehen und lässt sich nur verwerfen. Der Fuß der Interviewseite hat
      jetzt vier Knöpfe und bricht bei 1440 px in zwei Zeilen um. Die schmale Ansicht der Vorschau ist nicht angesehen.

- **H174 Zusammenführen über die Nummer des Falls, Namen der Ressourcen (Nachtrag zu H173; Auftrag Fabian, 08.12.2026).** Zwei der drei
  Punkte, die H173 als Abweichung nannte, sind gebaut; der dritte war keine Abweichung. Beides macht das Werkzeug selbst
  (`applyCaseData` in `packages/commands/src/casedata.ts`), ohne Sprachmodell.
  1. **Laufende Nummer `case_id`.** Jeder Fall bekommt das Feld `case_id` (ganze Zahl): 1, 2, … über die Anfangsmarkierung des Szenarios
     (gibt es keine, zählen die Marken des Netzes) und dann die Ankünfte in der Reihenfolge der Liste. Das Schema der Fallstellen verlangt
     es. Der Name gehört dem Werkzeug: Ein Feld dieses Namens in einer Antwort wird verworfen (Grund `name`), `applyCaseData` lehnt es
     ab; eine Regel darf `case.case_id` lesen. **Kopien:** Eine Annahme, die Fälle vermehrt („Doppelte Last“), kopiert Dokumente; die
     Kopien trügen die Nummer ihrer Vorlage. `withAssumption` zählt deshalb danach neu durch (`numberCases`). Ein Szenario ohne
     Dokument mit `case_id` bleibt dasselbe Objekt, die bisherigen Netze und Golden-Dateien sind nicht berührt.
  2. **Zusammenführung.** Eine Transition mit mehreren Eingangskanten von Fallstellen bindet `part1`, `part2`, …; ihr Wächter beginnt
     mit `part1.case_id == part2.case_id`, ein Wächter des Sprachmodells folgt in Klammern mit `&&`. Ihr Vorspann (`preface`) bildet
     daraus `case`, sodass Regeln wie überall `case.<feld>` lesen: `local case = part1 + { feld: part2.feld };`. **Regel für die
     Felder:** Ein Feld kommt aus dem Zweig, dessen Schritte es ändern. Ein Schritt gehört zu einem Zweig, wenn er eine Eingangsstelle
     der Zusammenführung entlang der Fallstellen erreicht, aber nicht jede (wer jede erreicht, liegt vor der Aufteilung). Ändern mehrere
     Zweige dasselbe Feld, gewinnt der erste in der Reihenfolge der Kanten. Alles Übrige kommt aus `part1`. Die Ausgangskante trägt `next`.
     Die Grenze aus H173, Punkt 2 („das erste Falldokument geht weiter“) entfällt damit.
  3. **Namen der Ressourcen (FC-41).** Eine Kapazität (dieselben Schritte nehmen und geben sie zurück) mit einer Kennung, die als
     Variable stehen kann: Jedes ihrer Dokumente bekommt `name`, „<Beschriftung> <n>“ („Drucker 1“, „Drucker 2“), im Netz und in der
     Anfangsmarkierung des Szenarios; ihre Kanten tragen das Dokument unter der Kennung der Stelle, es kommt also dasselbe zurück. Eine
     Regel eines Schritts, der die Ressource nutzt, liest `r_drucker.name`. Eine dritte Ressource aus einer Annahme heißt „Drucker 3“
     (die bestehende Regel für Kopien zählt eine Zahl am Ende weiter). **Abweichung von J3:** Auch eine einzelne Ressource trägt eine
     Zahl („Annahme 1“), sonst hieße ihre Kopie gleich. Träger (genommen von einem Schritt, zurück von einem anderen) bleiben ohne
     Namen. Eine Stelle, die ein Geber füllt (Sonne), bekommt Kante und Namen wie jede Kapazität, wird dem Sprachmodell aber nicht als
     Ressource genannt: Was der Geber später einlegt, hat keinen Namen.
  4. **Vorlage `case-data` Version 2** (die Vorlage entscheidet über Ergebnisse, deshalb neue Version): zwei Sätze mehr (jeder Fall hat
     `case_id` schon; ein Ausdruck eines Schritts darf `<ressource>.name` lesen) und in der Liste der Schritte die Spalte `resources`.
     Die Prüfung verwirft eine Regel, die eine Ressource an einem Schritt liest, der sie nicht nutzt (Grund `field`), sonst lehnte
     `change.propose` den ganzen Vorschlag ab. Mit Version 1 gab es keinen echten Aufruf; eine gesicherte Datei der Version 1 lässt sich
     weiter laden.
  5. **Berichtigung zu H173, Punkt 8 (a):** „Keine Rückfragerunde“ ist keine Abweichung von Auftrag C. Rückfragen verlangt der Auftrag für
     die Seitenleiste (FC-23, gebaut) und für die Hilfen auf der Interviewseite (FC-31, CP5, nicht gebaut), nicht für CP6.
  6. **Oberfläche.** Die Vorschau sagt unter den Feldern in einem Satz, dass jeder Fall eine laufende Nummer bekommt, dass sich an
     Zusammenführungen nur Teile desselben Falls treffen und dass Ressourcen Namen bekommen. Die Texte zu den Gründen `name` und `field`
     nennen die neuen Fälle. Bild 70 neu aufgenommen und angesehen.
  7. **Geprüft.** `npm run check` (849 Tests, 53 in `tests/casedata.test.ts`), `npm run build`, `npm run test:browser` (50 bestanden,
     2 übersprungen), `tests/golden` und `docs/schemas` unverändert. Zusammenführung an zwei Beispielen aus verschiedenen Bereichen: B4
     (`nebenlaeufigkeit.wfn`, Bestellung packen und Rechnung schreiben) und eine Klinik (Labor und Röntgen, im Test geschrieben): fünf
     Fälle unter der Zufallspolitik mit drei Startwerten, am Ende jede Nummer genau einmal, jedes Dokument mit den Werten seines
     Falls und den Änderungen beider Zweige; erster Zweig gewinnt bei gleichem Feld; Wächter des Sprachmodells bleibt; zweimal anwenden
     ändert nichts. Namen an Druckfertigung und Sortierhalle: Der Fall hält fest, welcher Drucker bzw. Scanplatz ihn bearbeitet hat,
     das Szenario mit der dritten Ressource zählt den Namen weiter. „Doppelte Last“: zehn Fälle mit den Nummern 1 bis 10.
     **Bekannte Grenzen:** (a) Für die Regel an der Zusammenführung zählen nur die Änderungen dieses Vorschlags; Regeln, die ein
     früherer Vorschlag ins Netz geschrieben hat, sieht sie nicht (`shortcut:` im Code). (b) „Fall einlegen“ lehnt der Kern für ein
     JSON-Netz ab (wie bisher), es entsteht also kein Fall ohne Nummer. (c) Weiter keine Rückfragen und keine neuen Schritte durch das
     Sprachmodell; kein Test mit einem echten Sprachmodell.

- **H175 Probelauf des ganzen Wegs mit einer PNML-Datei (Anlass: Fabian will mit einer PNML-Datei von vorne beginnen, 08.12.2026).**
  Der Weg ab PNML war bisher nicht als Ganzes geprüft; die Tests begannen mit einem vorbereiteten Interview.
  1. **Die Datei.** `tests/fixtures/reklamation.pnml`, von Hand in der Form geschrieben, die pm4py für ein entdecktes Netz schreibt (am
     Quelltext des Exporters von pm4py 2.7.23 geprüft): Kennungen der Transitionen sind UUIDs, Stellen heißen `source`, `p_1`, …,
     `sink`, ein stiller Schritt (`tau_split`, `$invisible$`), zwei nebenläufige Zweige, eine Auswahl aus drei Wegen, ein Rückweg,
     `finalmarkings`. Bereich: Bearbeitung von Reklamationen, keine echten Daten. Keines der bisherigen Beispiele ist ein entdecktes Netz.
  2. **In der Oberfläche durchgespielt** (gebaute Anwendung, Chromium, Eingaben getippt wie ein Nutzer): Datei laden, Interview in allen
     drei Teilen ausfüllen (Einheit, Ressourcen, Dauern, Text zur Verzweigung, Fälle, Ankünfte, ein Szenario „Zweite Teamleitung“),
     „JSON-Netz bilden“, Vorschau, Bestätigen, bis zum Ende rechnen (15 von 15), „Alle Szenarien rechnen“ mit 10 Läufen. Dann derselbe
     Weg mit „Daten und Regeln vorschlagen“ und einer von Hand geschriebenen Antwort anstelle eines Sprachmodells: Probelauf 15 von 15,
     kein gescheiterter Ausdruck, Bestätigen, Lauf 15 von 15. Keine Fehlermeldung, kein Fehler in der Konsole.
  3. **Geändert.** Das Interview fragte auch beim stillen Schritt nach Ressource und Dauer. `elementsOf` nennt jetzt nur Schritte mit
     Beschriftung (ein Schritt ohne Beschriftung ist nach dem Datenmodell still); hat ein Netz gar keine Beschriftung, bleiben alle. Das
     trifft auch die drei Weichen der Sortierhalle (`t_zu_a`, `t_zu_b`, `t_zu_x`). Die Annahme „Dauer tau_split“ gibt es weiter.
  4. **Als Tests festgehalten** (`tests/casedata.test.ts`, 3 neue; Antwort `RECLAIM` in `tests/data-answers.ts`): Schritte ohne den stillen;
     JSON-Netz allein aus den Antworten, beide Szenarien 15 von 15; Daten und Regeln mit den Kennungen eines entdeckten Netzes: jede
     Nummer 1 bis 15 einmal am Ende, nachgefragt so oft wie die Daten sagen (einmal), abgelehnt nur bei Warenwert ab 50 und Merkmal,
     entschieden von „Teamleitung 1“. Stand: `npm run check` 852 Tests, `npm run test:browser` 50 bestanden, 2 übersprungen.
  5. **Aufgefallen, nicht geändert.** (a) Der Knopf „Daten und Regeln vorschlagen“ im Interview ist erst frei, wenn die Spalte „Copilot“
     einmal geöffnet war (erst dann fragt die Seite den eigenen Server nach Modellen, NC-01). (b) Ein entdecktes Netz hat Stellen ohne
     sprechende Namen; das Interview fragt trotzdem zu jeder („Stelle p_2: Was wartet hier?“). (c) Der stille Schritt steht in der
     Fachsicht als Station „tau_split“. (d) Wer in der ersten Sekunde nach dem Öffnen der Seite eine Datei lädt, bevor Jsonnet da ist,
     dem ersetzt das Startbeispiel die Datei (`main.tsx` lädt es ohne Blick auf den Zustand). (e) Mit Daten rechnen 20 Läufe dieses
     Netzes rund 8 s. (f) Ohne Regeln entscheidet an der Verzweigung der Zufall, der Rückweg von 8 Stunden prägt dann das Ergebnis; das
     Szenario mit zweiter Teamleitung zeigt deshalb keinen Vorteil.

- **H176 Startseite mit Hochladen und Leiste durch die vier Schritte (Anlass: Fabian vermisst einen Ausgangspunkt zum Hochladen, 09.12.2026).**
  Die Seite öffnete mit einem fertigen Beispiel, „Laden“ war ein Knopf unter vielen. Die vier Schritte des Werkzeugs: 1 Netz laden,
  2 Interview, 3 JSON-Netz bilden (aus Netz und Antworten, auf Wunsch mit Daten und Regeln vom Sprachmodell; Vorschlag mit Vorschau,
  der bestätigt wird), 4 Simulieren und Szenarien vergleichen.
  1. **Kern.** `pathOf(state)` in `packages/commands/src/path.ts`: Schritt 1 ohne Netz; Schritt 3, wenn ein Änderungssatz mit Status
     `proposed` wartet, dessen Inhalt das Netz ersetzt (`isReplacement`); Schritt 4 bei einem JSON-Netz; sonst Schritt 2. Dazu `ended`
     (der gezeigte Lauf ist zu Ende, `endOf`). Aus dem Zustand abgeleitet, nichts wird gespeichert.
  2. **Startseite** (`startpage.tsx`), statt des Arbeitsbereichs, solange kein Netz geladen ist. Eine Spalte, links bündig: Überschrift,
     ein Satz, die vier Schritte als geordnete Liste. Schritt 1 hält die Fläche zum Hochladen (Knopf „PNML-Datei wählen“, die einzige
     Schaltfläche in der Akzentfarbe, `accept=".wfn,.pnml,.json,.jsonl"`, Zeile zu Formaten und Datenschutz) und darunter, als zweiter
     Weg, „Keine eigene Datei? Mit einem Beispiel beginnen:“ mit „Druckfertigung, vor dem Interview“ (`INTERVIEW_EXAMPLE`, „der ganze
     Weg zum Ausprobieren“) und „Druckerei mit Daten“ („fertig zum Rechnen“); mit `?examples=all` folgen die übrigen Beispiele mit den
     Namen des Menüs. Schritte 2 bis 4 sind je eine ruhige Zeile. Eine Datei geht durch das vorhandene `loadFiles`; eine Datei, die sich
     nicht lesen lässt, ergibt die vorhandene Meldung, die Startseite bleibt. Die Fläche nimmt auch eine hineingezogene Datei an und
     zeigt das mit Akzentrand und -tönung (Zusatz der Umsetzung, kein Wunsch von Fabian; gebaut und getestet, deshalb geblieben).
     Der Kopf bleibt; ohne Netz sind „Annahmen“, „Interview“ und „Copilot“ gesperrt, der Netzname fehlt.
  3. **Leiste** (`GuideStrip`), eine Zeile unter dem Kopf, auf Simulations- und Interviewseite, solange ein Netz da ist, im Basis-
     und im Expertenmodus (siehe Punkt 7). Die vier Schritte als Liste, der aktuelle mit `aria-current="step"` und fett, erledigte
     mit Haken, spätere ruhig. Rechts ein Hinweis und höchstens ein Knopf: Schritt 2, Simulationsseite: „Als Nächstes: das Interview.“
     - „Interview öffnen“; Schritt 2, Interviewseite: Hinweis ohne Knopf; Schritt 3, Simulationsseite: Hinweis ohne Knopf; Schritt 3,
       Interviewseite: „Ein Vorschlag wartet.“ + „Zum Vorschlag“; Schritt 4: „Das Netz ist bereit.“ + „Bis zum Ende rechnen“ (derselbe
       Befehl `run.finish` wie die Laufleiste, nicht bei Wiedergabe und bei Hand-Auswahl), nach dem Ende „Das Ergebnis steht oben.“,
       bei Varianten mit dem Hinweis auf „Alle Szenarien rechnen“.
  4. **Die Schritte sind Knöpfe (Fabian, nach dem ersten Entwurf).** Immer alle vier anklickbar. Schritt 1 öffnet den Dialog der
     Datei wie „Laden“ im Kopf. Schritt 2 öffnet die Interviewseite. Schritt 3: wartet ein ersetzender Vorschlag, die Simulationsseite
     (dort steht die Vorschau); bei einem einfachen Netz ohne Vorschlag die Interviewseite mit dem Fokus auf „JSON-Netz bilden“; ist das
     Netz schon ein JSON-Netz, die Simulationsseite. Schritt 4: Simulationsseite. Im schmalen Bild (720 Pixel) schrumpft die Liste auf
     den aktuellen Schritt („Schritt 2 von 4 · Interview“) und den Knopf: **die anderen Schritte sind dort aus der Leiste nicht
     erreichbar**, der Hinweis entfällt. Das schmale Bild ist nicht erweitert.
  5. **Entscheidungen.** Die Startseite ist die Anwendung ohne Netz; es gibt keinen eigenen Zustand dafür. Die Schritte kommen aus dem Zustand.
  6. **Abweichung von UI-02 und H144.** Die Seite öffnete mit dem ersten angebotenen Beispiel. Jetzt öffnet die bloße Adresse die
     Startseite; nur mit dem Parameter `examples` (Tests, Abnahme: `?examples=all`) öffnet sie wie bisher mit dem ersten Beispiel, und
     die Startseite erscheint nicht, solange es unterwegs ist (`opensWithExample`, `booting` in `main.tsx`). Das bekannte Problem H175
     5(d) (das Startbeispiel ersetzt eine früh geladene Datei) entsteht an der bloßen Adresse nicht mehr.
  7. **Nach der Durchsicht geändert: Die Leiste steht in beiden Modi.** Der Entwurf zeigte sie nur außerhalb des Expertenmodus. Die
     Grundeinstellung ist nach H142 aber „Experte“: Wer die Seite öffnet und eine Datei lädt, hätte die Leiste nie gesehen. Die
     Bedingung `prefs.basic` in `App.tsx` ist gestrichen. Folge für die Tests: „Bis zum Ende rechnen“ gibt es jetzt bei einem JSON-Netz
     zweimal (Laufleiste und Leiste). Der Helfer `button` der Browser-Tests meint deshalb die Bedienelemente der Seite ohne die Leiste
     (`:not(.guide *)`); wer die Leiste meint, greift sie über ihre Rolle (`navigation`); ebenso `own` in `shoot.ts`. Bild 73 zeigt
     die Seite, wie sie öffnet. **Platz:** Die Leiste nimmt eine Zeile. In der engsten Ansicht (Bild 68: zehn Läufe, Spalte „Annahmen“
     offen, 1440 mal 900) brach eine Spaltenüberschrift der Tabelle um und machte deren Kopf drei Zeilen hoch; die Überschriften stehen
     jetzt in einer Zeile (`.runs thead th`), damit ist dort mit Leiste die erste Zeile der Tabelle zu sehen, vorher ohne Leiste nur ihr
     Kopf. Die Tabelle scrollt dort weiter im Band. Alle Szenen von `shoot.ts` laufen mit Leiste durch; neu aufgenommen sind nur 59, 63,
     68 und 72 bis 75, die übrigen Bilder zeigen den Stand vor der Leiste.
  8. **Geprüft.** Kern: `tests/path.test.ts` (6): B1 und Reklamationsnetz je 2, nach Vorschlag 3, nach Bestätigen 4, nach `run.finish`
     beendet; abgelehnter Vorschlag zurück auf 2; leere Anwendung 1; J3 ist 4. `tests/web.test.ts` (3 neu): Startseite, Leiste mit
     vier Knöpfen und aktuellem Schritt, jede Lage mit Hinweis und Knopf. `tests/browser/app.test.ts` (4 neu): ganzer Weg ab
     `reklamation.pnml` durch die Startseite mit Klicks auf die Schritte (Schritt 3 landet auf der Interviewseite mit Fokus auf
     „JSON-Netz bilden“, Schritt 4 zurück, Schritt 1 öffnet den Dialog), Ablegen einer Datei, Beispiel von der Startseite, unlesbare
     Datei. Angepasst: die zwei Tests an der bloßen Adresse (bisher „öffnet mit Druckerei mit Daten“ und „Interview auf B1“): sie
     beginnen jetzt auf der Startseite und öffnen „Druckerei mit Daten“ von dort. Stand: `npm run check` 861 Tests,
     `npm run test:browser` 54 bestanden, 2 übersprungen. Bildschirmfotos 72 (Startseite), 73 (Leiste), 74 (schmal), 75 (Datei darüber
     gezogen), hell und dunkel. Gesehen: Kontrast, Fokusring am Knopf, Zustand beim Ziehen, 400 Pixel ohne Überlauf. Der Saal in 59, 63
     und 68 bei 1440 mal 900 ist mit der Leiste ganz zu sehen; der Deckel des Ergebnisbands
     blieb unverändert. In 68 ist die Tabelle der Szenarien schon ohne Leiste angeschnitten und scrollt im Band, mit Leiste etwas mehr.
  9. **Nicht gebaut.** In der Leiste ist im schmalen Bild nur der aktuelle Schritt
     zu sehen. Nicht in Firefox und WebKit geprüft. Mit sichtbarer Leiste tragen zwei Knöpfe denselben Namen (Schritt 3 und der
     Knopf im Interview „JSON-Netz bilden“; „Bis zum Ende rechnen“ in Leiste und Laufleiste), siehe Punkt 7.

  10. **Weg zurück zur Startseite (Fabian, 10.12.2026: nach „Beispiele“ kam er nicht mehr zurück).** Der Name „Petri-Netz-Simulator“ mit
      dem Zeichen oben links ist jetzt ein Knopf „Zur Startseite“. Die Startseite steht dann über dem geladenen Netz: Netz, Szenario,
      Lauf und Änderungen bleiben, wie sie sind (`atStart` in `App.tsx`, kein Befehl, nichts wird entladen). Sie zeigt oben den Knopf
      „Zurück zum Netz „…““. Solange sie steht, ruhen die Bedienelemente eines Netzes wie ohne Netz (Annahmen, Interview, Copilot
      gesperrt, keine Leiste, kein Netzname). Eine Datei oder ein Beispiel, das von dort oder aus dem Kopf geladen wird, ersetzt das Netz
      und schließt die Startseite. Geprüft: ein neuer Browser-Test (Beispiel laden, einen Schritt tun, zur Startseite, zurück: der Lauf
      steht noch bei Schritt 1; dann von der Startseite ein anderes Beispiel). Stand: `npm run check` 861 Tests, `npm run test:browser`
      55 bestanden, 2 übersprungen. Hell und dunkel angesehen. Kein eigenes Bild unter `docs/screens`.

- **H177 Eigene Seite für das Ergebnis und ein klares Ende des Interviews (Anlass: Fabian findet das Werkzeug unübersichtlich, es ist unklar, was wo getan und eingegeben wird, und die Ergebnisse am Ende sind schwer zu lesen; 10.12.2026, nach den Entwürfen, die er abgenommen hat).**
  Zwei Ursachen sind behoben. Erstens stand das Ergebnis als Band über der Halle, in der Höhe begrenzt, und seine Tabelle mischte Szenarien mit
  gemerkten Einzelläufen. Zweitens endete das Interview mit vier Knöpfen, und der hervorgehobene („Vorschlag erzeugen“) war nicht der, der weiterführt.
  1. **Seite „Ergebnis“** (`packages/web/src/comparison.tsx`, `ResultPage`). Wie die Interviewseite nimmt sie den Platz des Arbeitsbereichs ein (keine
     Halle, keine Spalten, keine Laufleiste, keine Reiter unten). Der Kopf bleibt; „Annahmen“ und „Copilot“ ruhen (gesperrt), „Interview“ öffnet die
     Interviewseite. Erreichbar über den Schritt 4 der Leiste und über deren Knopf „Zum Ergebnis“ (Hinweis „Das Netz ist bereit.“; er ersetzt „Bis zum
     Ende rechnen“ in der Leiste). Auf der Seite zeigt die Leiste weder Hinweis noch Knopf; der aktuelle Schritt bleibt der, auf dem der Zustand steht (bei einem einfachen Netz der zweite). Beim Öffnen rechnet die Seite die
     Basis und alle Szenarien (`scenariosOf`) im vorhandenen Worker mit Fortschritt („12 von 30 Läufen“) und „Abbrechen“. Das Ergebnis bleibt für
     dasselbe Netz, dieselben Szenarien und dieselbe Zahl der Läufe stehen (Schlüssel aus Hash des Netzes, Hashes der angewandten Szenarien und Zahl
     der Läufe, `comparisonKey`); wer über „Lauf ansehen“ oder die Leiste zurückkommt, wartet nicht. „Neu rechnen“ rechnet neu; die Auswahl der Läufe
     rechnet sofort neu. Nach „Abbrechen“ steht eine Zeile, die das sagt. Die Rechnung gehört der Oberfläche (`useComparison` in `App.tsx`), nicht
     der Seite, ein neues Netz beendet sie wie bisher. Jedes Szenario hat „Lauf ansehen“: `scenario.variant` (die Basis ohne Namen) und zurück auf die
     Simulationsseite.
  2. **Inhalt.** `h1` „Ergebnis“, darunter „Mittel aus 10 Läufen je Szenario. Unter jedem Wert steht die Spanne, in der 8 von 10 Läufen liegen.“ (unter 10
     Läufen „… stehen der kleinste und der größte Wert.“, bei einem Lauf „Ein Lauf je Szenario.“ und keine Spannen). Rechts „Läufe je Szenario“ (1, 10,
     30, 100) und „Neu rechnen“.
     **Ein Satz zum Befund, vom Werkzeug gebildet** (kein Sprachmodell; die Urteile in `packages/commands/src/findings.ts`, `findingsOf`, rein und getestet,
     der Wortlaut in `texts.ts`): Maß ist die mittlere Durchlaufzeit; hat ein Szenario keine, die Zeit bis zum Ende (ohne Zeit die Schritte). Das Szenario
     mit der größten Verkürzung von mindestens 3 % gegenüber der Basis steht vorn („X“ verkürzt die Durchlaufzeit im Mittel um 37 %, von 3 Tagen 11 h auf
     2 Tage 5 h.), bei gleicher Verkürzung das erste. Danach je anderes Szenario: unter 3 % in beide Richtungen „ändert sie nicht“, sonst „verkürzt sie um
     12 %“ oder „verlängert sie um 20 %“. Verkürzt keines um 3 %: „Kein Szenario verkürzt die Durchlaufzeit.“ und dieselben kurzen Sätze. Ein Szenario, dessen
     Läufe nicht endeten, fehlt im Satz; ohne Szenario (nur Basis) gibt es keinen Satz. Eine Basis von 0 kann nicht verkürzt werden.
     **Tabelle** (echte `<table>`, `scope` an den Köpfen): eine Spalte je Szenario, eine Zeile je Kennzahl, in Gruppen, die es nur mit Zeilen gibt. Spaltenkopf:
     Name, darunter was das Szenario ändert in den Worten des Vorschlags („Anzahl Lager 1 → 2“; die Basis „wie im Interview“, wenn der Zustand ein Interview
     hat), und „Lauf ansehen“. Gruppen: „Zeit“ (Durchlaufzeit im Mittel, Zeit bis zum Ende), „Durchsatz“ (Fertige Fälle je Einheit; „Fertige Fälle“ nur, wenn nicht
     jeder Lauf jedes Szenarios jeden Fall beendete), „Energie“ (nur mit der Metrik: insgesamt und davon Netzstrom), „Auslastung“ (eine Zeile je Ressource), „Wartende,
     höchstens“ (die bis zu drei Stellen mit dem größten Wert in der Basis, mindestens 2; „vor „Schritt““, wenn genau ein Schritt danach folgt, sonst der Name der Stelle).
     Zelle: das Mittel fett; bei Varianten ein Chip mit der Änderung gegen die Basis (in Prozent bei Kennzahlen mit Richtung, kürzer ist besser bei Zeiten und Wartenden,
     mehr bei Durchsatz; in „Pkt.“ und neutral bei der Auslastung; unter 3 % „gleich“ und neutral; Klassen `better`, `worse`, `neutral`), ein dünner Balken auf dem Maßstab der Zeile
     von 0 bis zum größten Wert (Spanne als neutrale Fläche, Mittel als Strich, in den Zellen der Varianten ein gestrichelter Strich beim Mittel der Basis; `aria-hidden`, die Zahlen stehen
     als Text) und darunter die Spanne klein, oder „kaum Streuung“, wenn beide Enden gleich lauten. Bei einem Lauf weder Spanne noch Spannentext. Ein Szenario ohne Ende zeigt „–“ und im Kopf den
     Grund (Hand-Auswahl: der vorhandene Text zum Ergebnis, sonst „Höchstzahl der Schritte erreicht“). Unter der Tabelle: „Alle Fälle wurden in allen Läufen fertig: 15 von 15 je Szenario.“ (ohne Zahlen, wenn die
     Szenarien verschieden viele Fälle haben) und, bei Varianten und mehr als einem Lauf, der Satz zum gestrichelten Strich; endeten Läufe nicht alle am Ende, je Szenario eine Zeile dazu. Breite
     etwa 72 rem, mittig; bei vielen Szenarien rollt die Tabelle im Kasten, die erste Spalte bleibt; im schmalen Bild rollt nichts außer dem Kasten.
  3. **Band der Simulationsseite.** Hat das Szenario Varianten, zeigt das Band die Kacheln des gezeigten Laufs und eine Zeile mit „Zum Ergebnis“; die Tabelle der Szenarien, die Auswahl der
     Läufe und „Alle Szenarien rechnen“ sind dort entfallen, auch die Tabelle „Läufe im Vergleich“ (der Vergleich steht an einer Stelle). Ohne Varianten bleibt das Band, wie es war. Mit dem Wegfall
     sind auch die Mittel und Spannen in den Kacheln, ihre Balken, die gemerkten Zusammenfassungen (`rememberAll`, `ScenarioRuns` im Band) und `viewsShowOne` entfallen: Das Band zeigt nur noch den
     gezeigten Lauf.
  4. **Ende des Interviews.** Für ein **einfaches Netz**: links „Speichern“ (umrandet); rechts ein Kästchen „Daten und Regeln vom Sprachmodell ergänzen“ mit dem Namen des Modells in leiser Schrift und der
     **eine Hauptknopf „JSON-Netz bilden“** (`iv-convert`, die Leiste setzt den Fokus dorthin). Mit Kreuz tut er, was „Daten und Regeln vorschlagen“ tat (`proposeData`, mit Einwilligung, Wartezeile und
     Fehlermeldung wie bisher), ohne Kreuz, was „JSON-Netz bilden“ tat. Das Kreuz ist gesetzt, wenn ein Weg zum Sprachmodell bereit ist, sonst aus, gesperrt, mit leisem Hinweis auf die Spalte „Copilot“. Die
     Wahl der Person gilt vor der Vorgabe und bleibt für die Sitzung (Zustand der Oberfläche, nicht in den Einstellungen). **„Vorschlag erzeugen“ ist für ein einfaches Netz aus der Fußleiste entfallen** (die
     Anreicherung eines einfachen Netzes, ohne es zum JSON-Netz zu machen); der Befehl, das Dateiformat und das Laden einer Anreicherungsdatei bleiben. Für ein **JSON-Netz** bleibt „Vorschlag erzeugen“
     umrandet, „Daten und Regeln vorschlagen“ ist der Hauptknopf (gesperrt ohne bereiten Weg, mit Hinweis); „JSON-Netz bilden“ gibt es dort nicht (der Hinweis „Das Netz ist schon ein JSON-Netz“ entfällt mit ihm).
     **„Wortlaut“:** Das Feld unter einer Frage steht nur, wenn es Text hat oder die Person es wollte; sonst ein leiser Textknopf „+ Wortlaut dazu“ (mit der Frage im Namen für Screenreader), der das Feld öffnet und
     in es springt. Überall gleich, auch bei den Szenarien.
  5. **Lesart von NC-01.** Die Prüfung des eigenen Servers der Seite (`/llm/v1/models`, es verlassen keine Daten die Seite) läuft jetzt auch beim Öffnen der Interviewseite, wie bisher beim Öffnen der Spalte
     „Copilot“ (`open: copilotOpen || interviewing` in `App.tsx`). Damit ist das Kästchen ohne Umweg bereit; vorher war „Daten und Regeln vorschlagen“ erst frei, wenn die Spalte einmal offen war
     (H175 Punkt 5 (a)). Ein Aufruf an ein Sprachmodell geschieht weiter nur auf den Druck des Knopfes und mit Einwilligung.
  6. **Entscheidungen.** Die Seite ist eine eigene Seite (nicht ein Reiter). Vorgabe dort 10 Läufe (`prefs.runs ?? 10`; 1, 10, 30, 100 sind wählbar und werden gemerkt; die Vorgabe der Simulationsseite „1“ gibt es nicht
     mehr, da das Band keine Läufe je Szenario mehr rechnet). Das Band gehört seit H177 nur dem gezeigten Lauf. Auslastung und „Wartende, höchstens“ stehen nur bei Läufen mit Zeit.
  7. **Was verschoben ist oder entfällt (ändert H168, H170, H172, H176, H171, H173).** Der Vergleich der Szenarien, die Auswahl „Läufe je Szenario“ und „Alle Szenarien rechnen“ stehen nicht mehr im Band, sondern auf der
     Seite „Ergebnis“ (H168 Punkte 5 und 6, H170, H172 Punkt 4). „Bis zum Ende rechnen“ in der Leiste ist durch „Zum Ergebnis“ ersetzt (H176 Punkt 3; die Laufleiste behält es). „Vorschlag erzeugen“ ist aus der
     Fußleiste eines einfachen Netzes entfallen und „Daten und Regeln vorschlagen“ dort in das Kästchen gewandert (H171, H173). Die Felder „Wortlaut“ sind eingeklappt. Die Texte `hintResult`, `hintResultCompare`, `computeAll`,
     `computeAllHint`, `scenariosHint`, `scenarioShow` und weitere sind entfallen.
  8. **Korrekturen an H176 aus einer Durchsicht** (sieben, auf Wunsch von Fabian in diesem Schritt mitgebaut, weil sie in denselben Dateien liegen).
     (a) _Veraltete Vorschläge hielten die Leiste bei Schritt 3._ Warten zwei Vorschläge, die das Netz ersetzen (zweimal „JSON-Netz bilden“, oder einer schlicht und einer mit Daten), und
     einer wird bestätigt, blieb der andere `proposed`, ließ sich nie bestätigen (das Netz ist schon ein JSON-Netz) und `pathOf` sagte weiter Schritt 3. `change.confirm` setzt jetzt im selben Befehl
     jeden anderen Änderungssatz, der `proposed` ist und das Netz ersetzt (`isReplacement`), auf `rejected`. Rückgängig bringt sie mit dem Netz zurück (der Verlauf wird neu abgespielt; geprüft).
     (b) _Eine Datei neben der Fläche zum Hochladen._ Der Browser öffnete die Datei, die Anwendung war weg. `App` hört auf `window` auf `dragover` und `drop` und ruft `preventDefault()`, für die ganze Anwendung;
     der Listener wird beim Entfernen abgemeldet; die Fläche der Startseite arbeitet weiter, ihre eigenen Handler laufen zuerst. (c) _Szenario, Interview oder gespeicherter Vorschlag auf der Startseite
     über einem geladenen Netz_ änderte nichts Sichtbares, weil die Startseite nur bei einem anderen Netz wich: `loadFiles` verlässt sie nach jeder Datei, die ohne Fehler geladen wurde.
     (d) _Ein laufender Lauf lief hinter der Startseite weiter:_ der Weg zur Startseite hält ihn zuerst an (`run.pause`). (e) `aria-current="step"` steht jetzt am Knopf in der Leiste, nicht am Listenpunkt
     (Selektor in `app.css`: `li:has([aria-current="step"])`). (f) Der Knopf oben links hat den Namen „Petri-Netz-Simulator: zur Startseite“ (englisch „Petri Net Simulator: to the start page“), der sichtbare
     Text ist Teil des Namens, das `title` bleibt; die Tests, die ihn anklicken, sind angepasst. (g) `GuideStrip` bekommt keinen Text mehr von außen und wechselt die Seite nur noch über `onStep`: die Knöpfe
     „Interview öffnen“, „Zum Vorschlag“ und „Zum Ergebnis“ rufen `onStep(2)`, `onStep(3)` und `onStep(4)`; die Eigenschaften `setInterviewing` und `toResult` sind entfallen.
     Tests: `tests/path.test.ts` (neu: zwei Vorschläge, einer bestätigt, der andere abgelehnt und Schritt 4, nach Rückgängig beide `proposed` und Schritt 3; auf B1 und dem Reklamationsnetz),
     `tests/browser/app.test.ts` (drei neu: Anhalten auf dem Weg zur Startseite, Szenario auf der Startseite, `drop` und `dragover` auf `document.body` auf Startseite und Simulationsseite).
  9. **Geprüft.** `npm run check`: 882 Tests, alle grün (neu `tests/findings.test.ts` mit 8: die Urteile hinter dem Satz auf Handzahlen, Grenze bei 3 % in beide Richtungen, kein Szenario verbessert, Gleichstand,
     Rückfall auf die Zeit bis zum Ende, Basis 0, und aus gerechneten Läufen auf zwei Beispielen aus verschiedenen Bereichen, Druckfertigung B1 mit C1 und die Reklamationen mit zwei Szenarien, dort
     „Zweiter Lagermitarbeiter“ verkürzt um mehr als 30 %, „Zweite Teamleitung“ ändert nichts; `tests/web.test.ts`: die Seite „Ergebnis“ mit Kopf, Satz, Spalten, Gruppen, Chips, Spannen, „kaum Streuung“, ein Lauf,
     ohne Varianten, ohne Zeit, ohne Ende, beim Rechnen und nach dem Abbrechen; das Band mit der einen Zeile; das Ende des Interviews für einfaches Netz und JSON-Netz; „+ Wortlaut dazu"). `npm run test:browser`: 60 bestanden, 2 übersprungen (neu u. a.: Weg ab `reklamation.pnml` bis zur Seite „Ergebnis“ mit Fortschritt, Satz, Tabelle, „Lauf ansehen“, Rückkehr ohne neu zu rechnen, „Abbrechen" bei 100 Läufen; Kästchen mit aufgezeichneter Antwort; Prüfung des Servers beim Öffnen der Interviewseite; die drei Tests zu den Korrekturen an H176). `npm run build` ohne Fehler, `tests/golden` und `docs/schemas` unverändert.
     Bei den Tests, die das Band benutzten, ist angepasst: der Vergleich der Szenarien (C1, M-4, Sortierhalle) läuft über die Seite „Ergebnis“; die Tests, die auf einem einfachen Netz „Vorschlag erzeugen“
     drückten, drücken „JSON-Netz bilden“ (die Werte stehen im Vorschlag der Umschreibung, Interview 2.3 usw.; Anreicherung eines einfachen Netzes geschieht weiter über den Befehl und die Datei
     `druckfertigung.enrichment.json`, ihr Test in `tests/web.test.ts` ist unverändert); der Test „Energie aus C1“ liest jetzt das JSON-Netz: 18,0 kWh und 1,5 kWh Netzstrom statt 28,0 und 4,3, weil der Lauf des
     JSON-Netzes die Fehldrucke anders zieht (H171). Die Antworten des Reklamationsnetzes für den Weg ab der Startseite kommen als Interview-Datei aus `tests/complaints.ts` (dieselbe Hilfe liefert die Bilder);
     die Antworten per Hand zu tippen prüfen die Interview-Tests weiter oben. Bilder: 76 (Seite „Ergebnis“, breit und 400 Pixel, hell und dunkel) und 77 (Ende des Interviews, mit Weg, ohne Weg, 400 Pixel) neu,
     63, 64, 68, 69 auf die neue Seite umgestellt, 59 und die Bilder mit der Fußleiste des Interviews (43 bis 50, 55, 61, 62, 65, 66, 70, 71) neu aufgenommen, alle hell und dunkel angesehen.
     **Gesehen:** Die Seite entspricht dem Entwurf (Kopf, Satz, Spalten mit Änderungszeile und „Lauf ansehen“, Gruppen, Chips, Balken mit gestricheltem Strich der Basis). Abweichungen: Zahlen und Satz sind die
     des echten Laufs (41 % statt 37 %); „Annahmen“ und „Copilot“ ruhen und sind ausgegraut (im Entwurf war „Annahmen“ gedrückt); die Spaltenköpfe brechen lange Namen um; in der Gruppe „Wartende“ stehen drei
     Zeilen. Bei 400 Pixel rollt die Tabelle im Kasten, die erste Spalte (7 rem) bleibt, die Seite rollt nicht seitwärts. Beim Ansehen fiel auf: die Fußleiste des Interviews brach in einer Spalte der Breite des Formulars
     in zwei Zeilen um; sie nimmt jetzt die Breite von Formular und Netzsicht ein (`grid-template-areas`), der Hinweis ohne Weg ist auf „Weg in der Spalte „Copilot“ wählen“ gekürzt. Nicht angesehen: der Fokusring der neuen
     Knöpfe auf der Seite „Ergebnis“ (nur über die Tests); die englische Seite.
  10. **Nicht gebaut / offen.** Bekannt und offen: Die Auslastung ist gegen die ganze Uhr gemessen. Mit Arbeitszeiten zeigt deshalb eine Ressource, die den Engpass bildet, einen niedrigen Wert; das wird in einem
      eigenen Schritt berichtigt. Nicht gebaut: ein Satz zu anderen Kennzahlen als der Durchlaufzeit, Ziele, Verläufe über die Zeit, ein Export der Tabelle, das Merken des Ergebnisses über ein Neuladen der Seite hinaus,
      die Prüfung in Firefox und WebKit.

  11. **Nach der Durchsicht geändert: Was innerhalb der Streuung liegt, heißt nicht besser oder schlechter.** Der Entwurf färbte jede
      Abweichung ab 3 % als besser oder schlechter. In Bild 76 stand so bei „Wartende vor Reklamation erfassen“ 7,5 gegen 7,8 eine rote
      Marke „+4 %“, obwohl beide Spannen 5 bis 9 sind: Rauschen. Regel jetzt (`inSpan` in `findings.ts`, eine Stelle für Satz und Marken):
      Liegt das Mittel eines Szenarios innerhalb der Spanne der Läufe der Basis, bleibt die Zahl stehen, die Marke ist aber neutral, und
      im Satz wird das Szenario nicht als Befund genannt, sondern mit dem Zusatz „Das liegt in der Streuung der Basis.“ Gibt es nur
      solche Verkürzungen: „Kein Szenario verkürzt die Durchlaufzeit über die Streuung der Basis hinaus.“ Bei einem Lauf je Szenario gibt
      es keine Spanne, dort gilt weiter die Grenze von 3 %. Die zwei gleichnamigen Grenzen (3 im Web, 0,03 im Kern) sind eine. **Das ist
      eine Faustregel und kein Test auf Signifikanz:** Ein Unterschied der Mittel kann echt sein und trotzdem in der Spanne von 8 von 10
      Läufen der Basis liegen; mehr Läufe machen die Mittel sicherer, die Spanne aber nicht enger. Tests: 1 in `tests/findings.test.ts`,
      2 in `tests/web.test.ts`. Stand: `npm run check` 885 Tests, `npm run test:browser` 60 bestanden, 2 übersprungen; Bilder 76 neu.
      Angesehen: Seite breit und bei 400 Pixeln, Zustand beim Rechnen (Bild 69), Ende des Interviews. **Aufgefallen, nicht geändert:**
      Beim ersten Rechnen ist die Seite unter dem Kopf leer, bis die Läufe fertig sind. Der Knopf „JSON-Netz bilden“ steht jetzt unten
      rechts unter der Netzsicht, nicht mehr unter dem Formular.

- **H178 Auslastung in der Zeit, in der gearbeitet werden kann (Auftrag Fabian, 10.12.2026; offen aus H177, Punkt 10).** Die Auslastung
  einer Ressource war ihr belegter Anteil über die ganze Laufzeit. Hängen ihre Schritte von einem Einfluss ab (Arbeitszeit 8 bis 17
  Uhr, Sonne), steht sie außerhalb dieser Zeit per Regel still: Der Engpass „Lager“ des Reklamations-Beispiels zeigte 42 %.
  1. **Regel** (`gatesOf` und `runFigures` in `packages/domainview/src/figures.ts`). Eine Ressource steht „hinter“ einer Stelle der
     Umgebung, wenn jeder Schritt, der die Ressource nimmt, auch diese Stelle liest. Ihre Auslastung zählt dann nur die Zeit, in der die
     Stelle eine Marke trägt: belegte Zeit in diesem Fenster geteilt durch verfügbare Zeit in diesem Fenster. Wann das Fenster offen ist,
     steht im Ereignisstrom (Ankunft und Abgang des Gebers), die Zahlen des Szenarios braucht es dafür nicht. Eine Ressource, deren
     Schritte nur zum Teil vom Einfluss abhängen, wird wie bisher über die ganze Laufzeit gemessen. Ohne Einfluss ändert sich nichts.
  2. **Was die Zahl nicht sagt.** Ein Schritt, der im Fenster beginnt, läuft im Prozessmodell auch nach dessen Ende weiter (H164: der
     Einfluss sperrt nur den Beginn). Diese Zeit zählt weder als belegt noch als verfügbar. Die Auslastung liegt damit zwischen 0 und
     100 %; die Arbeit nach 17 Uhr ist in ihr nicht zu sehen.
  3. **Oberfläche.** Die Ergebnisseite sagt unter der Tabelle, worauf sich die Zahl bezieht: „Auslastung von Lager, Sachbearbeitung,
     Teamleitung: Anteil der Zeit, in der „Arbeitszeit“ gilt.“ Die Zahl ist überall dieselbe (Ergebnisseite, Band, Kennzahlen der
     Läufe), denn sie kommt aus einer Funktion. Im Band der Simulationsseite steht der Hinweis nicht.
  4. **Geprüft.** `tests/influence.test.ts`, 2 neu, an zwei Beispielen aus verschiedenen Bereichen. Druckfertigung mit Sonne, von Hand
     gezählt: 14 Drucke, davon 95 Druckerstunden in der Sonnenzeit, bei zwei Druckern und fünf Tagen zu 14 Stunden 140 verfügbare
     Stunden, also 95/140 = 67,9 %; die Annahme hängt nicht an der Sonne und wird über die ganze Laufzeit gemessen. Reklamationen mit
     Arbeitszeit 8 bis 17 Uhr für alle Schritte: alle drei Ressourcen stehen hinter der Arbeitszeit, das Lager liegt über 90 % (über die
     ganze Uhr unter 60 %), mit einem zweiten Lagermitarbeiter darunter. Ein Test in `tests/web.test.ts` für den Hinweis (Druckerei mit
     Daten: ja; Sortierhalle: nein). Stand: `npm run check` 887 Tests, `npm run test:browser` 60 bestanden, 2 übersprungen, `tests/golden`
     und `docs/schemas` unverändert. Kein bestehender Test erwartete einen Wert, der sich geändert hat. Bilder 63 und 68 neu.
     **Nicht gebaut:** Arbeit, die außerhalb des Fensters ruht (das wäre eine Änderung am Lauf, nicht an der Kennzahl); der Hinweis im
     Band; Wochenenden.

- **H179 Begonnene Arbeit ruht, solange ein Einfluss nicht gilt (Auftrag Fabian, 11.12.2026: „die Lösung, die am wenigsten
  hingebastelt ist“).** Ein Einfluss von außen (Arbeitszeit, Sonne) sperrte bisher nur den Beginn eines Schritts: Was um 16 Uhr begann und
  vier Stunden braucht, lief bis 20 Uhr (H178, Punkt 2). Jetzt kann ein Einfluss sagen, dass begonnene Arbeit ruht.
  1. **Entscheidung für den Weg.** Drei Wege standen zur Wahl. (a) Im Netz in Scheiben schneiden (ein Schritt von vier Stunden wird vier
     Schritte): viele zusätzliche Schaltungen, nur auf die Scheibe genau. (b) Im JSON-Netz als Ausdruck für die Dauer über Daten der Stelle
     „Arbeitszeit“: braucht die Zeit des Laufs im Ausdruck, einen erzeugten Ausdruck an jedem betroffenen Schritt, gilt nur im
     JSON-Netz, **und die Dauer jedes betroffenen Schritts wäre keine Zahl mehr, also in Szenarien nicht mehr zu ändern** (H173, `lost`).
     (c) Im Lauf, als Eigenschaft des Einflusses im Szenario. Gebaut ist (c): eine Angabe, eine Funktion, dieselbe Stelle im Lauf, an der
     der Einfluss schon wirkt; gilt für einfache Netze und JSON-Netze; die Fenster stehen weiter nur an einer Stelle (beim Geber), und
     jede Annahme, die sie ändert, wirkt von selbst. Fabian hatte (b) angeregt; der Nachteil mit den Dauern zeigte sich erst beim
     Durchdenken.
  2. **Regel.** `scenario.providers[]` hat die Angabe `rests` (wahr oder fehlt). Liest eine Transition die Stelle eines Gebers mit
     `rests`, ist ihre Verzögerung Arbeit: Sie schreitet nur voran, solange der Geber an ist (`doneAfter` in
     `packages/engine/src/providers.ts`, aus `on` und `next` des Gebers, für jeden Geber gleich). Beginn 16 Uhr, vier Stunden, Fenster 8
     bis 17: eine Stunde, Pause, drei Stunden, fertig um 11 Uhr des nächsten Tags. Ohne `rests` bleibt alles wie bisher (der Druck läuft
     nach Sonnenuntergang weiter und zieht Netzstrom). Das Ereignis `start` trägt dann `rests` mit der Stelle des Gebers; `until` ist
     das wirkliche Ende.
  3. **Kennzahlen.** Energie: Eine ruhende Schaltung zählt nur die Zeit, in der sie arbeitet (`runFigures`: ihre Spanne ohne die Zeiten,
     in denen die Stelle leer ist), auch für den Anteil Netzstrom. Auslastung: unverändert nach H178; weil alle Arbeit im Fenster
     liegt, ist sie jetzt genau Arbeit durch verfügbare Zeit. Die Ressource bleibt über die Pause belegt.
  4. **Interview und Vorschlag.** Frage 1.5a hat ein Kästchen „Begonnene Arbeit ruht außerhalb dieser Zeit und geht danach weiter“
     (Schlüssel `1.5a:rests`, aus: wie bisher). Die Anreicherung trägt `rests` am Geber, `enrichScenario` schreibt es ins Szenario, die
     Vorschau sagt „begonnene Arbeit ruht außerhalb“. Die Umschreibung ins JSON-Netz nimmt es mit.
  5. **Formate, bewusst geändert:** `docs/schemas/scenario.schema.json` (`rests` am Geber), `event-stream-record.schema.json`
     (`rests` am `start`), `commands.json` und `enrichment.schema.json` (`rests` am Geber der Anreicherung); `docs/FORMATS.md` nachgezogen. `tests/golden` unverändert:
     Kein Beispiel setzt `rests`.
  6. **Geprüft** (`tests/influence.test.ts`, 5 neu). `doneAfter` an sechs von Hand gerechneten Fällen. Ein kleines Netz von Hand gezählt:
     eine Kraft, fünf Stunden je Fall, Fenster 0 bis 6 von 20, zweiter Fall um 22: Beginn 22, Ende 41 (vier Stunden, Pause, eine Stunde);
     Energie 1000 Wh ohne Netzstrom; Auslastung 10 von 13 Stunden; ohne `rests` Ende 27 und 100 Wh Netzstrom. Druckfertigung, wenn der
     Druck ohne Sonne ruhte: ein um 14 Uhr begonnener Druck endet um 32. Reklamationen mit Arbeitszeit 8 bis 17: jedes Ende liegt
     zwischen 8 und 17 Uhr, alle Fälle werden fertig, ohne `rests` endet etwas nachts. Dazu je ein Test in `tests/web.test.ts` und im
     Browser (Kästchen, Vorschau, Bestätigen). Stand: `npm run check` 892 Tests, `npm run test:browser` 61 bestanden, 2 übersprungen.
     Die Interviewseite mit dem Kästchen angesehen.
     **Nebenbei:** Der Browser-Test „Tag und Nacht in der Halle“ brauchte mit und ohne diese Änderung knapp fünf Sekunden und hatte als
     einer der wenigen keine eigene Zeitgrenze; er hat jetzt 30 Sekunden (gemessen: 4,6 bis 5,0 s, vor der Änderung ebenso).
     **Nicht gebaut:** die Angabe als Annahme in der Spalte „Annahmen“ oder in Szenarien; Wochenenden und mehrere Fenster je Tag (das
     wäre ein zweiter Geber-Baustein); der Fortschrittsbalken einer ruhenden Schaltung läuft in der Halle gleichmäßig weiter, auch nachts.
     Ein Einfluss ohne eine Dauer im Netz wird wie bisher abgelehnt („braucht einen Lauf, der Zeit zählt“).

- **H180 Simulationskonzept für JSON-Netze, Entwurf (Auftrag Fabian, 11.12.2026: „ein Simulationskonzept allgemein für die
  JSON-Netze“).** `SIMULATIONSKONZEPT.md` neben `ZIEL.md`, zur Freigabe. Kein Code geändert.
  1. **Inhalt.** Vier Begriffe (Netz, Szenario, Lauf, Experiment) und eine Zuordnungsregel, wohin etwas Neues gehört; Zustand und
     Reihenfolge eines Laufs; Dauer, Kalender, Arbeit ruht; vier Quellen des Zufalls; Fall, Ressource, Umwelt und Parameter als Daten;
     Kennzahlen aus dem Ereignisstrom; Experiment. Die Abschnitte 2 bis 8 nennen das Werkzeug nicht, Abschnitt 9 hält den Stand dagegen,
     Abschnitt 10 stellt acht Fragen an Fabian (S-1 bis S-8).
  2. **Der Stand in Abschnitt 9 ist am Code gelesen**, nicht aus dem Gedächtnis: `engine` (`run.ts`, `policies.ts`, `providers.ts`),
     `scenario`, `commands` (`assumptions.ts`, `casedata.ts`, `outcome.ts`, `findings.ts`), `domainview/figures.ts`.
  3. **Dabei gefunden, nicht geändert.** (a) Bei mehreren Läufen je Szenario ändert `figuresOfRuns` nur den Startwert. Zufällig gezogene
     Ankünfte stehen als Liste im Szenario und sind deshalb in allen Läufen gleich; `withSeed` zieht sie für den gezeigten Lauf neu, die
     Rechnung über viele Läufe nicht. (b) Ohne Wächter sind die Zweige einer Verzweigung gleich wahrscheinlich. Gewichte gibt es nur als
     Politik `weighted` in der Szenario-Datei, nicht als Annahme und nicht im Interview; kein Beispiel nutzt sie. (c) Dauern sind feste
     Zahlen oder Ausdrücke über Daten, die selbst reihum vergeben sind. **Folge:** Die Läufe eines Szenarios unterscheiden sich nur in
     der Auswahl. Die Spanne aus H172 ist enger als in der Wirklichkeit, und das Urteil aus H177 („außerhalb der Spanne“) fällt zu leicht.
  4. **Vorgeschlagen, nicht gebaut:** gezogene Dauern („mindestens, meist, höchstens“), Anteile an Verzweigungen und Feldwerten, ein
     Dokument der Parameter (behebt den Verlust aus H173), Kennzahlen je Fall mit Zielwerten, eine Zufallsfolge je Quelle, Kalender mit
     mehreren Fenstern, eine Regel „wer zuerst“.
  5. **Nicht geprüft:** die Belege zur Literatur (zeitbehaftete Petri-Netze, ereignisdiskrete Simulation). Im Dokument stehen sie als
     offen, ohne Quelle und Stelle.
  6. **Fassung 2 (Fabian, 11.12.2026: erst das Konzept verfeinern, dann das Werkzeug verbessern).** Drei Stellen ausgearbeitet, nichts
     gebaut. (a) Zufall als **Ziehung** mit Namen, Ort und Verteilung: am Fall (Feld im Dokument), am Schritt (Variable in den
     Ausdrücken), an Ankünften (je Lauf); zwei Verteilungen (Dreipunkt über ganze Zahlen, Anteile). Eine Verzweigung ist immer ein
     Wächter über Daten; Gewichte an Transitionen taugen nicht, weil ein Zweig mit belegter Ressource seltener gewinnt, als sein Anteil
     sagt. (b) **Vergleich in Paaren:** Lauf i der Basis gegen Lauf i der Variante, Urteil ab 9 von 10 Paaren und 3 %; das würde die
     Regel aus H177 ersetzen (S-4). (c) Neuer Abschnitt **Gültigkeit:** Herkunft, Abgleich der Basis mit Vergleichswerten aus dem
     Interview, Empfindlichkeit, gemessene Annahmen. Dazu ein Beispiel an der Druckfertigung und eine Reihenfolge fürs Bauen. Die Fragen
     sind jetzt S-1 bis S-9.
  7. **Übersicht mit Grafiken und Fassung 3 (Fabian, 11.12.2026).** Das Konzept gibt es als Seite mit sechs Grafiken, veröffentlicht als
     Artefakt (https://claude.ai/artifact/U2gQbV1bZCeY1DnfsGeoU6), nicht im Repository; der Text hier bleibt die Quelle, die Seite wird
     nachgezogen. Aus Fabians Anmerkungen an der Seite: (a) Abschnitt 11 ist jetzt eine **Liste der Fähigkeiten** statt der Tabelle zum
     Stand: 49 Zeilen in neun Gruppen, je mit Bedarf (Kern, Ausbau, denkbar), Stand (19 gebaut, 5 teilweise, 25 fehlen) und Vorschlag
     (11 umsetzen, 19 Future Work); S-10 fragt danach. Neu gegenüber der alten Tabelle sind unter anderem Varianten, die das Netz ändern
     (Soll-Prozess, Kern, fehlt: `Change` im Szenario kennt nur Annahmen), Verbrauch mit freiem Namen (`ZIEL.md` Z-3), Fristen,
     Unterbrechen, Tagesgang der Ankünfte und das Ausgeben des Stroms als Ereignisprotokoll. (b) Fabian hält auf längere Sicht ein
     Ereignisprotokoll als Quelle für den Ist-Prozess für richtig, das Interview dann für Soll-Prozess und Szenarien. Das steht in der
     Liste als Future Work und ist nicht als Zielbild eingetragen, solange er es nicht bestätigt.
  8. **Grundlagen für die Herleitung (Fabian, 11.12.2026: „alles Nötige, damit ich mit einem anderen Agenten ein fundiertes Konzept
     entwickle“, mit Anforderungen aus der Praxis und aus der Literatur).** `SIMULATIONSKONZEPT_GRUNDLAGEN.md`: Auftrag an den anderen
     Agenten mit der Kette der Herleitung; 26 Anforderungen aus der Praxis (P-1 bis P-26) mit Herkunft in dieser Übergabe und in
     `ZIEL.md`; acht Befunde aus der Nutzung (B-1 bis B-8); 16 Quellen in sechs Strängen; vier vermutete Lücken; eine Zuordnung zu den
     Gruppen der Fähigkeiten; ein Startauftrag zum Einfügen. **Geprüft** ist bei den Quellen nur, was eine Websuche am 11.12.2026 hergab:
     Existenz, Autoren, Ort, Kennung und der Inhalt laut Zusammenfassung. **Kein Volltext gelesen** außer Fritsch (2025). Was eine Quelle
     „stützt“, ist deshalb eine Vermutung; das steht in der Datei. Drei DOIs waren nicht zu bestätigen und sind nicht genannt.

- **H181 Wo Objekte warten und warum: `jamsOf` (Auftrag Fabian, 11.12.2026: aus der Skizze „Fachsicht in Bewegung“ eine Lösung für das
  Werkzeug machen; erster Schritt, nur der Kern).** Vorausgegangen sind vier bewegte Skizzen außerhalb des Repositorys (Halle am Netz
  entlang, Gebäude im Querschnitt, Pixelwelt, 3D-Modell, je ein Artefakt). Fabian, 11.12.2026: Nur die Halle wirkt tragfähig, die anderen
  nicht professionell. Aus den Skizzen übernommen werden die bewegte Halle, die Anzeige der Engpässe und eine Zeile „was zuletzt geschah“.
  1. **Kern, `packages/domainview/src/jams.ts`.** `jamsOf(stream, net, provided, count?)`: je Stelle des Fallflusses vor dem Ende die
     Zeitspannen, in denen dort Objekte lagen, mit Anzahl und Grund, dazu die Summen (`wait`, `busy`, `shut`, `other`, in Zeit mal
     Objekten), der Höchststand und `worst`, die Stelle mit dem längsten Warten auf eine Ressource. Allein aus dem Ereignisstrom (FA-44).
     `waitCauses(net, marking, provided)` sagt den Grund für eine Markierung, für die Anzeige des Augenblicks.
  2. **Regel.** Was in einer Stelle des Fallflusses liegt, während Zeit vergeht, wartet: Was schalten kann, hat geschaltet. Der Grund
     folgt aus dem, was dem nächsten Schritt fehlt. **`shut`:** Eine Stelle der Umwelt, die der Schritt liest, ist leer (Pause, Nacht);
     das gilt auch, wenn zugleich die Ressource fehlt, denn eine freie Ressource ließe ihn nicht beginnen. **`busy`:** Eine Ressource
     (Kapazität, Träger) fehlt. **`other`:** alles andere, etwa ein Partner an einer Zusammenführung oder eine Regel über Daten. Hat eine
     Stelle mehrere Schritte hinter sich, zählt der mildeste Grund (`other` vor `busy` vor `shut`): Das Objekt wartet auf den, der zuerst
     kommt.
  3. **Geprüft** (`tests/jams.test.ts`, 4 Tests, drei Beispiele). Von Hand gezählt am kleinen Netz aus H179 mit zwei Fällen am Anfang
     und einem um 7: B wartet 0 bis 5 auf die Kraft; C ist 7 bis 20 gesperrt und wartet 20 bis 24 auf die Kraft; Summen 22, davon 9
     belegt und 13 gesperrt; Ende 43. Druckfertigung mit Sonne: Vor dem Druck wird gesperrt gewartet, und nur außerhalb von 6 bis 20
     Uhr. Reklamationen mit Arbeitszeit: Die Stelle vor „Ware prüfen“ ist `worst`, ein zweiter Lagerist senkt das Warten auf die
     Ressource dort auf unter die Hälfte. Stand: `npm run check` 896 Tests.
  4. **Grenzen.** Wächter eines JSON-Netzes werden nicht ausgewertet: Fehlt nichts an Marken und der Schritt schaltet trotzdem nicht,
     heißt der Grund `other`. Begonnene Arbeit, die ruht (H179), liegt in keiner Stelle und zählt hier nicht als Warten. In einem Lauf
     ohne Zeit ist ein Schritt die Einheit. **Noch nicht gebaut:** jede Anzeige (folgt als H182).

- **H182 Die bewegte Fachsicht im Werkzeug: Zeitleiste, Gründe des Wartens, ruhende Arbeit (Auftrag Fabian, 11.12.2026; zweiter
  Schritt nach H181, die Oberfläche).** Gebaut von einem Agenten nach Plan, danach durchgesehen und geändert (Punkt 6).
  1. **Zeitleiste unter der Halle (`packages/web/src/timeline.tsx`).** Eine Spur „Lauf“ zum Ziehen: Sie zeigt, wo der Lauf steht, und
     springt beim Ziehen dorthin (`run.goto`). Pfeiltasten, Pos1, Ende und Bild auf/ab gehen schrittweise. Darunter je Ort der Umgebung
     (Sonne, Arbeitszeit) eine Zeile mit den Zeiten, in denen er leer war (`emptySpans` in `jams.ts`). Darunter „Wo es sich staut“: ein
     Satz mit der Stelle, an der am längsten gewartet wird, und aufklappbar je Stelle eine Zeile mit den Zeiten des Wartens nach Grund,
     der Summe und dem Zeichen „Engpass“ an der Stelle `worst` aus H181. Die Zeitleiste lässt sich einklappen (`prefs.timelineFolded`).
  2. **Halle.** Ein Band, vor dem gewartet wird, trägt seinen Grund (`waitCauses`). `view(domain, state, causes)` kennt zwei neue
     Zustände: `shut` (geschlossen) und `resting` (begonnene Arbeit ruht, H179). Der Balken ruhender Arbeit zeigt den geleisteten Anteil
     und bleibt stehen (`openBetween` in `packages/engine/src/providers.ts`, `doneBy` in `bars.tsx`).
  3. **Uhr und letzte Zeile.** Die Uhr in der Laufleiste läuft beim Abspielen zwischen zwei Takten weiter (nur Anzeige; nicht bei
     „weniger Bewegung“). Über der Zeitleiste steht in einer Zeile, was zuletzt geschah, etwa „Tag 1, 20:00: Sonne endet“.
  4. **Entscheidungen des Agenten.** Orte der Umgebung sind die Stellen der Einflüsse des Szenarios und jede Stelle mit einem Abgang im
     Strom. `stuck` geht vor `shut`, `shut` vor `crowded`. Im Reiter „Ereignisse“ heißt ein Bündel, das nur Arbeit beendet, jetzt „X
     fertig“ statt „Zugang“ (dieselbe Funktion wie die letzte Zeile). Ein bestehender Browsertest fragt die Schrittnummer ab statt der
     Uhr, weil die Uhr zwischen den Takten weiterläuft.
  5. **Farben.** `--jam-busy` (Orange) und `--jam-shut` (Violett) in `tokens.css`, hell und dunkel; das Paar besteht den Farbprüfer
     (Farbsehschwächen, Kontrast) in beiden. Der Grund steht nie nur in der Farbe: Schraffur für geschlossen, ein Zeichen an Band und
     Station, Text im Titel und in der Summe. Kräftiger heißt: mehr Objekte warten.
  6. **Nach der Durchsicht geändert.** (a) Die Zeilen „Wo es sich staut“ liegen eingeklappt hinter ihrem Satz, sortiert nach dem
     längsten Warten; so bleibt die Halle bei 1440×900 ganz sichtbar, auch am Ende eines Laufs mit dem Ergebnis darüber. (b) Die
     Zeitleiste ist ab 800 px Fensterhöhe von Anfang an offen (der Agent hatte 1000 px gewählt, weil die Halle sonst beschnitten war).
     (c) Eine Station gilt als geschlossen, wenn alles, was vor ihr wartet, ausgesperrt ist; vorher trug nur das Band den Grund.
     (d) Das Zeichen für geschlossen ist ein Balken; das „Z“ bleibt der ruhenden Arbeit. (e) Die letzte Zeile sagt „Sonne beginnt“,
     „Sonne endet“ und „Neu an der Stelle …“ statt „Zugang“ und „Abgang“. (f) Bild 82 mit aufgeklappten Zeilen.
  7. **Geprüft.** `npm run check` 912 Tests (neu: `tests/timeline.test.ts` mit 15 Tests an Druckfertigung und Reklamationen; ein Test
     zu `openBetween` in `tests/influence.test.ts`), `npm run build`, `npm run test:browser` 63 bestanden, 2 übersprungen (zwei neue).
     `tests/golden` und `docs/schemas` unverändert. Angesehen: die Bilder 78 bis 82 in `docs/screens`, alle hell und dunkel, deutsch.
  8. **Nicht gebaut, nicht geprüft.** Der Schieber der Spur springt in Takten, nur die Uhr läuft gleichmäßig. Die Engpässe stehen nicht
     auf der Ergebnisseite. Wächter eines JSON-Netzes bleiben `other` (H181). Die englische Oberfläche ist nicht angesehen; Firefox und
     WebKit laufen nicht (H18). Das Zeichen „Engpass“ kann unter die Summe umbrechen.
  9. **Bekannt, schmale Ansicht.** Nach einem Lauf mit gewähltem Element (Bild 21, neu aufgenommen) bleibt den Sichten keine Höhe:
     Ergebnis, letzte Zeile, Zeitleiste, Spalte und Laufleiste füllen das Fenster. Die Reiter „Fachsicht/Netzsicht“ liegen dann über der
     letzten Zeile, die Lupen über dem Kopf der Zeitleiste. Die Sichten hatten in diesem Zustand schon vor H182 keine Höhe (die Reiter
     lagen über der Spalte); die Zeitleiste hat das nicht behoben und nicht verursacht. Nicht geändert (H149).

- **H183 Bewegung beim Abspielen: ganzer Lauf, gleitender Schieber, längere Fahrt, wandernde Sonne (Rückmeldung Fabian, 11.12.2026 zu
  H182: „animiert ist da doch aber nix?“).** Befund an einer Aufnahme des Werkzeugs beim Abspielen: Die Spur deckte nur den schon
  gerechneten Teil des Laufs, der Schieber stand deshalb immer am rechten Rand. Die Objekte sprangen in 0,42 s von Bild zu Bild. Neu
  bewegt hatte sich mit H182 nur die Uhr.
  1. **`run.play` rechnet den Lauf bis zu seinem Ende** (wie `run.finish`, bis `OUTCOME_LIMIT`); die Position bleibt. Der Startwert
     macht die Bündel gleich denen beim Schritt für Schritt (Test an Druckfertigung und Reklamationen). Ein Eingriff von Hand verwirft
     weiter, was folgt. Ein Lauf, der auf eine Wahl von Hand wartet, ist bis dorthin gerechnet. Folge: Spur und „Wo es sich staut“
     zeigen beim Abspielen den ganzen Lauf, der Zähler heißt „12 / 77“. **`docs/schemas/commands.json` bewusst geändert:** die
     Beschreibung von `run.play` in beiden Sprachen.
  2. **Der Schieber gleitet** mit der Uhr (`useRunningClock`, jetzt in `bars.tsx`, für Laufleiste und Zeitleiste).
  3. **Objekte fahren länger.** Beim Abspielen dauert eine Fahrt 60 % der Wartezeit bis zum nächsten Takt, höchstens 1,2 s
     (`TRAVEL_MS` in `App.tsx`); ein Schritt von Hand bleibt bei 0,42 s.
  4. **Sonne und Mond wandern über die Fenster,** Fenster für Fenster über ihren Abschnitt des Tages. `lightAt` in `bars.tsx` gibt den
     Abschnitt aus den Einflüssen des Szenarios: dunkel, solange einer aus ist. Steht das Bild, ist der Himmel immer in einem Fenster,
     nie hinter der Wand dazwischen. Tag und Nacht blenden über (0,6 s). Bei „weniger Bewegung“ steht alles.
  5. **Geprüft.** `npm run check` 916 Tests (neu: einer zu `run.play` in `tests/commands.test.ts`, drei zu `lightAt` in
     `tests/timeline.test.ts`), `npm run build`, `npm run test:browser` 63 bestanden, 2 übersprungen. Zwei Browsertests angepasst: Der
     Zähler heißt beim Abspielen „12 / 77“, und der Himmel steht in jedem Fenster einmal im Dokument. `tests/golden` unverändert.
     Angesehen: eine Aufnahme des Abspielens der Druckerei (hell, 1280×800) in Einzelbildern; Schieber und Uhr laufen durch, die Sonne
     wandert, die Balken füllen sich, die Objekte fahren. Bilder 78 bis 80 und 82 neu aufgenommen.
  6. **Nicht gebaut, nicht geprüft.** Die Fahrt bleibt eine Fahrt je Takt, kein durchgehender Fluss wie in der Skizze; folgen die Takte
     im Abstand einer Stunde (0,7 s), bleibt sie bei 0,42 s. Die Objekte sind klein und tragen keine Nummer; die Maschinen bewegen sich
     nicht. Nicht angesehen: die Aufnahme in dunkel, die schmale Ansicht in Bewegung, die englische Oberfläche.

- **H184 Jeder Auftrag gleitet einzeln durch die Halle (Rückmeldung Fabian, 11.12.2026 zu H183: „aber hatten wir nicht gesagt, dass
  wir es etwas dynamischer animieren wollen?“).** Vorbild ist die Skizze „Fachsicht in Bewegung“: Dort hat jeder Auftrag eine Nummer,
  steht an seinem Platz und fährt von dort zum nächsten; Warteschlangen rücken sichtbar auf. Im Werkzeug wurden Objekte bisher je
  Stelle nach Anzahl gezeichnet und flogen nur im Takt kurz von Bild zu Bild.
  1. **Kern, `packages/domainview/src/items.ts`.** `itemsAt(stream, domain, count, from?)`: die Objekte des Fallflusses nach `count`
     Bündeln, jedes mit fester Nummer, Ort (Stelle oder Station) und Platz (in der Schlange von vorn, an der Station das Feld seiner
     Arbeit), dazu wo es nach `from` Bündeln war und durch welche Stationen und Bänder es dazwischen nur hindurchging. Allein aus dem
     Ereignisstrom (FA-44). **Regel (Annahme, nur Anzeige):** Wo Marken Zahlen sind, ist eine Schlange first in, first out. In einem
     JSON-Netz folgen die Objekte den Marken, die die Ereignisse nennen (Index beim Entnehmen, Schlüssel beim Einfügen). Eine Schaltung
     gibt ihre Objekte in der Reihenfolge ihrer Stellen weiter: Was sie mehr erzeugt, ist neu; was sie mehr nimmt, ist weg.
  2. **Halle.** Jedes Objekt wird einmal gezeichnet, an seinem Platz. Im Takt fährt es von dort, wo es war, entlang der Linien des
     Plans zu seinem neuen Platz, durch Stationen und Bänder, die es nur durchquert, mit der Geschwindigkeit der Halle (rund 600
     Einheiten je Sekunde bei Tempo 1×), höchstens so lange wie der Takt. Was die Halle verlässt, blendet am Ende seines Wegs aus.
     Die alten Flüge der Objekte und das Zeichnen nach Anzahl in Bändern und Stationen entfallen; Träger eines Umlaufs fliegen wie
     bisher. `ViewProps.from` gibt der Sicht die Position vor dem Takt.
  3. **Volles Band, bewusst geändert.** Bisher: ein Objekt und die Zahl. Jetzt: drei Objekte einzeln, dahinter ein Stapel und die
     Zahl aller Objekte des Bandes. So rückt die Schlange auch voll sichtbar auf.
  4. **Bänder laufen,** solange der Lauf abgespielt wird: Die Latten sind jetzt Striche einer breiten Linie und wandern in
     Flussrichtung. Bei „weniger Bewegung“ steht alles.
  5. **Geprüft.** `npm run check` 922 Tests (neu: `tests/items.test.ts` mit 6 Tests an Druckfertigung, Reklamationen und der
     Druckerei mit Daten; an jeder Position stimmt die Zahl der Objekte je Stelle mit den Marken und je Station mit den Schaltungen in
     Arbeit, und jedes Objekt war dort, wo der Schritt davor es ließ), `npm run build`, `npm run test:browser` 63 bestanden, 2
     übersprungen. Angepasst: zwei Tests in `tests/web.test.ts` (ein Objekt fährt durch die Station; im Takt um 2 Uhr fahren vier
     Objekte, zwei davon rücken einen Platz auf) und zwei Browsertests (`.travel` statt `.fly`, ein Objekt in Ruhe statt
     `.work > .object`). `tests/golden` und `docs/schemas` unverändert. Angesehen: Einzelbilder einer Aufnahme der Druckerei beim
     Abspielen (hell, 1280×800), die Sortierhalle mit vollem Band in Ruhe und mitten im Takt, Bilder 13 und 15. Alle Bilder in
     `docs/screens` neu aufgenommen (die Latten der Bänder sind anders gezeichnet).
  6. **Nicht gebaut, nicht geprüft.** Die Objekte tragen ihre Nummer noch nicht sichtbar (sie sind bei 1440 px Breite rund 8 px
     groß). Wege über den Boden gehen wie bisher rechtwinklig über die Mitte, nicht entlang des gezeichneten Rückwegs. Steht ein
     Objekt in einer Station ohne Bild (Durchgang), wird es dort nicht gezeichnet. Die Maschinen selbst bewegen sich nicht. Bekannt
     seit H182: Die Sortierhalle ist bei 1440×900 mit Ergebnis und Zeitleiste zu hoch für 60 % und startet in voller Größe oben links
     (UI-11). Nicht angesehen: dunkel in Bewegung, die schmale Ansicht in Bewegung, die englische Oberfläche.

- **H185 Entwurf „Fachsicht als Lageplan“ und eine Systematik in Stufen (Auftrag Fabian, 12.12.2026: die Version entwerfen, die
  nicht mehr der Netzstruktur folgt, und daraus eine Systematisierung ableiten). Nichts im Werkzeug gebaut.** Der Entwurf liegt
  außerhalb des Repositorys als Seite: https://claude.ai/artifact/PAJN3t8d5gW6UGC4aN7kow. Er zeigt die Druckerei von oben mit Räumen,
  Türen, einem Gang, zwei einzelnen Druckern und einem Wegenetz; der Ablauf ist auf der Seite nachgerechnet, nicht aus dem Werkzeug.
  1. **Kette.** Petri-Netz und Lauf (gegeben) → Rollen (gerechnet, Strukturbericht) → Gestalten (gesetzt, Sprache) → Orte und Wege
     (gesetzt, Lageplan) → Bild in Bewegung (gerechnet aus dem Ereignisstrom). Frei sind nur die zwei mittleren Glieder; deshalb
     zeigt das Bild nie etwas, was der Lauf nicht hat.
  2. **Stufen.** 0 Netzsicht; 1 Halle am Netz (Ort aus der Struktur gerechnet, Ressource als Felder; gebaut bis H184); 2 Lageplan
     (Ort gesetzt, jede Einheit einer Ressource ein Arbeitsplatz, Objekte gehen über Wege; dieser Entwurf); 3 Szene (Figuren, die
     gehen und tragen; denkbar).
  3. **Was ein Lageplan angeben müsste:** je Ablage Ort, Richtung und Plätze; je Arbeitsplatz einen Ort (ein Schritt ohne Ressource
     einen eigenen); je Tor einen Ort am Rand; ein Wegenetz aus Punkten und Verbindungen. **Prüfbar:** vollständig, erreichbar (ein
     Weg je Kante des Fallflusses), zählbar (Arbeitsplätze wie Marken der Ressource), lesbar; treu folgt aus der Kette.
  4. **Grenzen.** Wegzeit ist nur Anzeige. Welche Einheit arbeitet, nennt nur ein JSON-Netz; sonst gilt die Annahme aus H184 (das
     erste freie Feld). Ein Lageplan gilt für ein Netz; fehlt einer Variante ein Ort, wäre Stufe 1 der Rückfall. **Im Werkzeug
     fehlen dafür:** Orte und Wege in der Zuordnung, ein Arbeitsplatz je Einheit, die Wegsuche, die Prüfungen. Offen (Fabian): ob
     Stufe 2 gebaut wird und wer den Lageplan liefert.

**Festlegungen zur LLM-Stufe (Fabian, 01.12.2026), noch nicht gebaut**

- **H120** Der Weg zum LLM soll beides bieten, Cloud und lokal, der Nutzer wählt. Für den Weg über die
  Cloud ändert sich damit R-3, denn Netz und Interview verlassen den Rechner; das braucht eine
  Einwilligung je Aufruf. Das Interview wird als Text eingefügt. Ein Vorschlag wird als Ganzes
  bestätigt oder verworfen. Dazu gehören H102 (Glossar mit Fundstelle) und der Rückfall aus H107.

**Vorgemerkt für spätere Ausbaustufen**

- **H94 Fortschrittsbalken (Entscheidung Fabian, 28.11.2026). Erledigt mit H115 bis H117.** Gewünscht: In einer Transition und in
  ihrer Station füllt sich ein Balken, solange eine Schaltung läuft; laufen mehrere zugleich, stehen
  mehrere Balken nebeneinander. Das kommt mit der Ausbaustufe für Zeit und Dauer und nicht als bloße
  Darstellung der Animation, weil in dieser Ausbaustufe jede Schaltung gleich lang dauert (Abschnitt 10
  des Auftrags nimmt Zeit und Dauer aus). Vorhanden: Start und Ende sind getrennte Ereignisse, jedes
  Bündel hat seinen Zeitpunkt, und die Ansicht zählt je Transition die laufenden Schaltungen (`busy`).
  Es fehlt: das geplante Ende einer Schaltung im Startereignis, der Beginn je laufender Schaltung im
  Zustand der Ansicht (heute nur die Anzahl), und ein Abspielen nach Zeit statt nach Schritten.
- **H102 Glossar mit Fundstelle und Freigabe am Bild (aus Frank 2013, für die Stufe mit LLM, E-6).**
  Nicht gebaut, weil es in dieser Ausbaustufe keinen Vorschlag eines LLM gibt. Vorgemerkt: Ein Vorschlag
  beginnt mit einem Glossar, je Begriff mit Fundstelle (Beschriftung im Netz oder Beschreibung des
  Anwendungsfalls), Entscheidung (Typ, Name einer Instanz, verworfen) und Begründung, nach Franks
  erweitertem Glossar (S. 146–147). Ein Begriff ohne Fundstelle wird nicht übernommen, dann bleibt die
  Standardsprache (Anforderung P1). Der Mensch gibt den Vorschlag an der Vorschau der Fachsicht frei und
  nicht an der Datei (S. 149–150). Vorhanden: die Herkunft je Typ und Eintrag (`origin`), die Vorschau
  mit Bestätigen und Verwerfen für Änderungen am Netz, die Prüfungen aus H100.

## 5 Bericht nach AP1

**Abnahme AP0**

| Punkt                                 | Ergebnis                                                                                                                                                                                |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Der Testlauf ist grün                 | erfüllt, `npm run check`, 203 Tests                                                                                                                                                     |
| Der Test meldet einen zweiten Kern an | erfüllt, `tests/blocks.test.ts` meldet den Kern `safe` an, besteht mit ihm den Vertragstest und fährt ein Szenario darauf, ohne Änderung an einem Paket. Die zweite Sicht folgt mit AP4 |

**Abnahme AP1**

| Punkt                                                                                                              | Ergebnis                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| B1 bis B7 lassen sich einlesen und ausführen, je Schaltpolitik liegt ein erwarteter Ereignisstrom vor              | erfüllt, 28 Dateien unter `tests/golden/streams`, dazu der Strom zum Szenario mit Zugang                                                  |
| Zwei Läufe mit denselben Eingaben erzeugen identische Dateien, unter Node und im Browser                           | erfüllt unter Node (`tests/cli.test.ts`, Prüfsumme) und in Chromium (`npm run test:browser`). Firefox und Safari sind nicht geprüft (H18) |
| Aus jedem Ereignisstrom lässt sich ohne Kern jede Markierung wiederherstellen und stimmt mit der des Kerns überein | erfüllt, `tests/golden.test.ts` vergleicht nach jedem Bündel                                                                              |
| Ein Zugang nach FA-23 erscheint als eigenes Bündel                                                                 | erfüllt, `tests/run.test.ts`                                                                                                              |
| wfn-Dialekt nach JSON und zurück ergibt dasselbe Netz, PNML ebenso                                                 | erfüllt für alle sieben Beispiele über `convert`                                                                                          |
| Eine Datei mit einem nicht unterstützten Element erzeugt die Meldung nach FA-05                                    | erfüllt, zum Beispiel `line 20: unsupported element <arctype>`. Für JSON nennt die Meldung den Pfad statt der Zeile (H17)                 |
| Ein Szenario mit gefülltem Feld `providers` wird abgelehnt                                                         | erfüllt, ebenso `metrics` und `variants`                                                                                                  |

**Offene H-Punkte mit Entscheidungsbedarf:** H5 (Ressourcenstellen brauchen Anfangsmarken), H13
(`maxSteps` bei ausstehendem Zugang), H15 (PNML: ProM und pnml.org nicht geprüft), H24 (Schwere bei
FA-51), H3 (TypeScript 7 und Biome). Die übrigen sind Festlegungen in Lücken und können stehen bleiben.

**Vorschlag für den nächsten Schritt:** AP2 (Soundness, Beschränktheit, B8), AP3 (Befehle und
Änderungssätze) und AP5 (Strukturanalyse, `analyze`). Alle drei brauchen keine Entscheidung von außen.
Danach der Gestaltungsentwurf nach UI-13 zur Abnahme, bevor die Oberfläche entsteht.

## 6 Gestaltungsentwurf (UI-13), abgenommen am 27.11.2026

Achtzehn Bildschirmfotos unter `docs/design`, je hell und dunkel:

| Datei                       | Inhalt                                                                                                                                                                                                                                             |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1-grundzustand-*.png`      | Grundzustand: B1 geladen, Fachsicht sichtbar, unterer Bereich eingeklappt (1440 × 900)                                                                                                                                                             |
| `2-beide-sichten-*.png`     | Beide Sichten nebeneinander, mitten in der Animation von Bündel 13: Das Teil liegt in der Station „Fehldruck“ auf dem Rückweg, in der Netzsicht schaltet `t_fehl`                                                                                  |
| `3-reiter-ereignisse-*.png` | Geöffneter Reiter „Ereignisse“ nach Bündel 12                                                                                                                                                                                                      |
| `4-schmal-*.png`            | Schmaler Bildschirm (400 × 800): Sichten als Reiter, Leiste für den Lauf in zwei Zeilen                                                                                                                                                            |
| `5-idiome-*.png`            | Standarddarstellung der 15 Idiome mit eigenem Bild auf einem Blatt, je als Ausschnitt aus der berechneten Fachsicht eines Beispiels                                                                                                                |
| `6-sprache-*.png`           | Fachsicht von B1 mit der Beispielsprache (`examples/druckfertigung.language.json`): Der Drucker trägt sein Bild in der Station, die Ablage ihr Bild als Schild über dem Band. Ein Objekt ist ein Auftrag, bis es gedruckt ist, und danach ein Teil |
| `7-sortierung-*.png`        | Die Sortierhalle (`examples/sortierung.json`) mit ihrer Abbildung: drei Bahnen mit Namen, Stau auf den Bändern, ein belegtes von zwei Feldern im Scanner                                                                                           |
| `8-ressourcen-*.png`        | B7: Belegung als Feld in der Station „Bearbeiten“, Umlauf als Vorrat unter „Aufspannen“ mit dem Weg zurück von „Abspannen“                                                                                                                         |
| `9-bereich-*.png`           | B5: ein Bereich als Rahmen                                                                                                                                                                                                                         |

Die Fotos zeigen keine fertige Anwendung, sondern feste Zustände mit den echten Werten und dem echten
Stylesheet (`packages/web/design`). Die Fachsicht ist darin nicht mehr von Hand gesetzt: `scenes.mjs`
rechnet mit den Paketen des Werkzeugs Geometrie und Zustandsbild echter Läufe aus, `domain.js` zeichnet
nur, was dabei herauskommt. Von Hand gesetzt ist noch die Netzsicht von B1; ihre Anordnung entsteht in
AP4. Neu erzeugen: `node packages/web/design/shoot.mjs`.

**Was ich vorschlage (E-5)**

- **Akzentfarbe: eine Markierfarbe.** Tiefes Magenta (hell `#af0f6f`, dunkel `#f272b0`). Sie trägt nur, was
  markiert ist: Objekte und Marken in Bewegung, aktivierte Transitionen, die Auswahl und den einen
  Hauptknopf (Lauf). Linien, Flächen und Schrift bleiben neutral. Magenta stößt nicht mit den Farben der
  Befunde zusammen (Fehler, Warnung) und ist auf einem Beamer gut zu sehen. Alle Textpaare erreichen
  mindestens 4,5:1.
- **Schrift: Atkinson Hyperlegible Next, dazu ihre Mono.** Für gute Lesbarkeit entworfen, mit klar
  unterscheidbaren Zeichen (0 und O, 1, l und I), was bei Kennungen und auf dem Beamer hilft. Lizenz
  OFL-1.1, als Paket mitgebaut (34 kB und 18 kB), keine Anfrage an fremde Server. Folge: Die Null ist
  durchgestrichen, auch im Zähler am Austritt; eine Variante ohne Strich hat die Schrift nicht.
- **Vier Schriftgrößen** (12, 14, 16, 20 px) und eine Abstandsskala (4 bis 48 px), benannt in
  `tokens.css`. Keine Kästen und Schatten: Bereiche trennen sich durch Abstand und eine feine Linie.
- **Fachsicht als Halle von oben.** Ein Warteplatz ist ein Stück Band, auf dem die Objekte vom Ende her
  anstehen, sodass ein Stau zu sehen ist. Eine Station ist ein Block mit dem Namen oben und ihren Feldern
  darunter; was in Arbeit ist, liegt in einem Feld oder in ihrer Mitte. Jeder Zweig einer Wahl oder
  Aufteilung liegt in einer Bahn, um das Netz liegt ein Grund mit seinem Namen. Der Rückweg ist eine
  gepunktete Linie darunter mit Richtung. Objekte sind kleine gefüllte Quadrate. Verzweigung und
  Zusammenführung sind Punkte, ohne Raute und ohne Bedingung. Grund, Bahn und Band sind Stufen desselben
  Grautons; es gibt keine Szenerie und keine zweite Farbe.
- **Netzsicht** in der üblichen Notation, Marken schwarz. Aktivierte Transitionen tragen die Markierfarbe
  als Rand, die schaltende ist gefüllt.

**Festlegungen im Entwurf (H-Punkte)**

- **H44 Netzsicht zuschalten.** Ein Symbolknopf im Kopf der Fachsicht blendet die Netzsicht ein, ein
  Schließen-Knopf dort blendet sie aus. Die Fachsicht erhält 58 Prozent der Breite.
- **H46 Station in Arbeit.** Eine Station ist markiert, solange eine Schaltung begonnen und nicht beendet
  ist. In dieser Ausbaustufe liegen Start und Ende im selben Bündel, das ist also der Zustand mitten in
  der Animation. Das Objekt liegt dann in einem belegten Feld, ohne Felder in der Mitte der Station.
- **H47 Schmaler Bildschirm.** Die Sichten liegen als Reiter übereinander. Die Fachsicht behält ihre echte
  Größe und wird verschoben. „Über“ wird zum Symbolknopf.
- **H48 Vorgehen.** Die verwendete Gestaltungsanleitung sieht ein Interview und eine Auswahl aus mehreren
  Richtungen vor. Beides ersetzt hier der Auftrag: Er legt den Rahmen fest und macht die Abnahme des
  Entwurfs zur Entscheidung. `PRODUCT.md` ist aus dem Auftrag abgeleitet und mit dem Entwurf zu
  bestätigen. Die Richtung steht in `packages/web/.impeccable/surfaces`. `DESIGN.md` entsteht nach dem
  Ausbau aus der fertigen Oberfläche.
- **H49 Schriftpakete.** `@fontsource-variable/atkinson-hyperlegible-next` und `…-mono` 5.3.0, OFL-1.1,
  zusammen rund 210 kB entpackt, davon 52 kB für die lateinischen Schnitte, die geladen werden.
- **H58 Eigene Bilder.** Das Bild eines Stationstyps sitzt links oben in der Station. Das Bild eines Typs
  über einem Band steht wie ein Schild darüber, damit die Objekte ihren Platz behalten. Das Bild des
  Objekttyps ersetzt das Quadrat und trägt die Markierfarbe.
- **H62 Bildsprache „Halle“ (27.11.2026).** Anlass war der Vergleich mit der Ansicht des Petri Net
  Modeler; Fabian fand deren Darstellung besser. Auf die Frage nach mehreren Farben hieß es: „dann machen
  wir so weiter, erweitern geht ja immer später“. Das lese ich so: Es bleibt bei einer Akzentfarbe, und die
  Halle wird die Grundlage. Die frühere Bildsprache „Plan“ (Linie mit gestrichelten Bodenflächen) ist
  damit ersetzt, auch im Kern (H63). Bitte mit der Abnahme bestätigen. Nicht berechenbar und nicht
  übernommen: frei gesetzte Anordnung, Regale und Wege als Szenerie, ein Maßstab, mehrere Zustandsfarben.
- **H63 Maße und Anordnung der Halle.** Station 104 × 64, Band 96 × 22, Austritt 96 × 64, Objekt 12, Feld
  16. In einer Folge stoßen Band und Station aneinander; 16 Abstand gibt es vor und hinter einem Punkt,
  an dem sich Wege trennen oder treffen, vor einem Austritt und um ein Fragment. Von den Zweigen liegt
  der mittlere auf der Linie, die anderen darüber und darunter. Eine Bahn gibt es nur, wo mindestens zwei
  Wege nach vorn führen; der eine Weg durch eine Schleife bekommt keine. Ihren Namen zeigt eine Bahn nur,
  wenn die Abbildung dem Fragment einen gibt. Über allem ist Platz für den Namen des Netzes.
- **H64 Felder in der Station (Abweichung von FA-82).** FA-82 nennt die Felder „neben ihrer Station“. Sie
  liegen jetzt in der Station unter dem Namen, vier in einer Reihe; weitere Reihen machen die Station
  höher. Der Name der Kapazität steht unter der Station. So sitzt das Objekt in Arbeit im belegten Feld.
  Teilen sich mehrere Stationen eine Kapazität, zeigt jede dieselben Felder.
- **H65 Zusammenführung (ersetzt H45).** Tabelle 1 sagt „ohne Warten“. In der Halle ist jede Stelle des
  Fallflusses ein Band, damit die Zahl der Objekte sichtbar bleibt (FA-95). Die Zusammenführung ist der
  Punkt, an dem sich die Wege treffen, und das Band dahinter; einen eigenen Warteplatz davor hat sie nicht.
- **H66 Überlauf (FA-91).** Ab sechs Objekten zeigt ein Band ein Objekt und die Zahl, eine Station ohne
  Felder ab vier. Fünf Objekte passen auf ein Band.
- **H67 Größe der Sichten.** Eine Sicht erscheint in echter Größe und wird nur verkleinert, bis sie
  passt. Nebeneinander schrumpft die Fachsicht von B1 auf rund zwei Drittel, die Schrift ist dann klein.
  Zoomen und Verschieben (UI-05) bekommt im Ausbau auch die Fachsicht.
- **H68 Beispiel Sortierung.** `examples/sortierung.json` mit `sortierung.mapping.json` ist neu und gehört
  nicht zur Abnahme (B1 bis B8). Ein Test prüft seine Fachsicht; erwartete Ereignisströme gibt es dafür
  nicht.

**Entschieden am 27.11.2026:** Die Standardbilder des Entwurfs sind die Form der Idiome. Eine Sprache darf
je Typ ein eigenes Bild mitbringen (H50); eine Bibliothek von Domänenbildern gibt es nicht.

**Nicht im Entwurf gezeigt:** die Reiter Prüfungen, Struktur, Szenario und Änderungen, die Vorschau eines
Änderungssatzes, die Zustände Laden, Fehler beim Einlesen, keine Fachsicht möglich und Lauf beendet. Sie
folgen im Ausbau derselben Sprache: Zeilenlisten wie im Reiter „Ereignisse“, Meldungen als Leiste. Im
Blatt der Idiome ist „Weg“ eine gezeichnete Linie: Kein Beispiel hat eine Kante direkt in einem Bereich.

**Abgenommen (H69):** Akzentfarbe, Schrift (mit der durchgestrichenen Null), die Bilder der Idiome in der
Bildsprache „Halle“, der Aufbau.

## 7 Bericht nach AP4

**Abnahme AP4**

| Punkt                                                                                                                | Ergebnis                                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Der Gestaltungsentwurf ist abgenommen, und die fertige Oberfläche entspricht ihm                                     | erfüllt für Aufbau, Farbe, Schrift, Leiste, Reiter und Netzsicht (H69). Die Oberfläche benutzt das Stylesheet und die benannten Werte des Entwurfs. Abweichungen: Rückwege der Netzsicht oberhalb (H71), Kopf der Sicht auf schmalem Bildschirm (H78). Die Fachsicht des Entwurfs folgt mit AP6 (H70) |
| Nach dem Öffnen ist B1 geladen. Schritt, Zurück, Lauf, Pause, Fall einlegen und Schalten von Hand arbeiten           | erfüllt, Test im Browser; Schalten auch mit der Tastatur                                                                                                                                                                                                                                              |
| Die Oberfläche benutzt nur Befehle (Test über das Verzeichnis)                                                       | erfüllt, `tests/web.test.ts`: Jeder gesendete Name steht im Verzeichnis, es gibt eine Anwendung und eine Stelle mit `dispatch`, kein Baustein der Oberfläche führt ein Netz selbst aus oder ändert es                                                                                                 |
| Eine eigene Datei im wfn-Dialekt und eine eigene PNML-Datei lassen sich laden. Keine Anfrage an einen fremden Server | erfüllt, Test im Browser: Alle Anfragen gehen an den lokalen Server der Seite. Eine fehlerhafte Datei nennt Grund und Zeile, das geladene Netz bleibt                                                                                                                                                 |
| Ein Änderungssatz wird in der Netzsicht als Vorschau gezeigt und erst nach der Bestätigung wirksam                   | erfüllt, Test im Browser (H77)                                                                                                                                                                                                                                                                        |
| Die Seite ist bei 400 Pixel Breite und im dunklen Farbschema bedienbar                                               | erfüllt, Test im Browser und Bildschirmfotos `4-schmal-*`, `10-englisch-schmal-*`                                                                                                                                                                                                                     |
| Zweite Sicht, ohne ein anderes Paket zu ändern (Abschnitt 8, offen seit AP0)                                         | erfüllt, `tests/web.test.ts` meldet die Sicht `list` an und besteht mit ihr den Vertragstest                                                                                                                                                                                                          |

**Anforderungen im Einzelnen**

- UI-01 bis UI-12: gebaut; UI-13 abgenommen. UI-02 gilt bis AP6 in der Form für Netze ohne Fachsicht (H70).
- FA-106: Textfeld, Vorschau, Bestätigen, Verwerfen, Liste der bisherigen Änderungssätze.
- NF-02: Anordnung von 500 Knoten in rund 200 ms (Test); Prüfungen im Worker, abbrechbar (H76).
- NF-03 betrifft die Animation der Fachsicht und folgt mit AP6.
- NF-04: geprüft in Chromium ab 400 Pixel; Firefox und Safari nicht (H82).
- NF-05: Bedienung mit der Tastatur, sichtbarer Fokus, Textalternative je Sicht (H80). Kontraste der
  Textpaare stammen aus dem Entwurf (mindestens 4,5:1); eine Messung an der fertigen Seite steht aus.
- NF-06: Sprache, Farbschema und sichtbare Sichten liegen in `localStorage`, kein Netz, kein Cookie (Test).

**Offene H-Punkte mit Entscheidungsbedarf:** weiterhin H5, H13, H15, H24 und H3 aus dem Bericht nach AP1,
dazu H61 (Emoji als Symbol, Mengenstelle). Neu und zu bestätigen: H73 (kein Bedienelement für Export und
Rückgängig), H75 (JSON-Felder im Reiter „Szenario“), H79 (kein Zoomen mit zwei Fingern), H82 (Firefox
und Safari ungeprüft). `PRODUCT.md` ist weiter nur aus dem Auftrag abgeleitet.

**Vorschlag für den nächsten Schritt:** der Rest von AP6. Die Fachsicht wird als zweite Sicht angemeldet
und zeichnet, was `layout` und `view` schon berechnen (der Zeichner des Entwurfs ist die Vorlage). Dazu
die Animation aus `animate` mit den Darstellungsmodi (FA-93, NF-03), die Auswahl in beiden Richtungen
(FA-96), die Meldung „keine Fachsicht möglich“ und die Vorschau eines Änderungssatzes in der Fachsicht
(FA-105). Danach der Bericht nach AP6.

## 8 Bericht nach AP6

**Abnahme AP6**

| Punkt                                                                                                                                                     | Ergebnis                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Jedes Beispiel B1 bis B7 hat ohne weitere Eingabe eine Fachsicht                                                                                          | erfüllt: Vertragstest der Sicht über B1 bis B7, und im Browser öffnen alle neun Beispiele des Menüs in beiden Sichten und laufen ohne Fehler |
| Eigenschaftstest über zufällige Netze: generische Abbildung besteht FA-85, Geometrie ist wiederholbar                                                     | erfüllt, 300 Netze (H57), auch mit der Geometrie der Halle                                                                                   |
| Tests zu FA-95: Protokoll ohne Lücke, Objekte gleich Marken, kein Bild ändert sich ohne Bündel                                                            | erfüllt im Kern (`tests/domainview.test.ts`)                                                                                                 |
| Netzsicht und Fachsicht zeigen denselben Lauf. Die Auswahl in einer Sicht markiert das Element in der anderen                                             | erfüllt, Test im Browser in beiden Richtungen (H87)                                                                                          |
| Eine von Hand geschriebene Sprache und Abbildung für B1 lässt sich laden. Ein Eintrag mit falschem Idiom wird verworfen und generisch ersetzt, mit Befund | erfüllt, Test im Browser mit den Dateien unter `examples/` (H89)                                                                             |
| Ein Ereignisstrom mit Start und Ende in verschiedenen Bündeln zeigt die Station dazwischen als besetzt                                                    | erfüllt im Kern und im Browser mit einem geladenen Ereignisstrom                                                                             |

**Anforderungen im Einzelnen**

- FA-80 bis FA-85, FA-90 bis FA-92, FA-94, FA-95: im Kern, seit dem Entwurf in der Bildsprache „Halle“.
- FA-93: Tempo, reduzierte Bewegung, Sprung (H86). FA-96: Auswahl in beiden Richtungen (H87).
- FA-105 in der Fachsicht: Vorschau des geänderten Netzes (H88).
- UI-02 gilt jetzt im Wortlaut: Die Fachsicht ist sichtbar, die Netzsicht zuschaltbar.
- NF-03: Sprung über 200 Marken; flüssig heißt hier, dass die Zahl der gezeichneten Teile begrenzt ist,
  nicht eine gemessene Bildrate (H86).

**Stand des Auftrags:** Alle Arbeitspakete AP0 bis AP6 sind gebaut und geprüft. 471 Tests unter Node,
14 im Browser (Chromium).

**Offene H-Punkte mit Entscheidungsbedarf**

- Aus früheren Berichten: H5 (Ressourcenstellen brauchen Anfangsmarken), H13 (`maxSteps` bei
  ausstehendem Zugang), H15 (PNML: ProM und pnml.org nicht geprüft), H24 (Schwere bei FA-51), H3
  (TypeScript 7 und Biome), H61 (Emoji als Symbol, Mengenstelle), H73 (kein Bedienelement für Export und
  Rückgängig), H75 (JSON-Felder im Reiter „Szenario“), H79 (kein Zoomen mit zwei Fingern), H82 (Firefox
  und Safari ungeprüft).
- Neu: H88 (was eine Änderung entfernt, zeigt nur die Netzsicht), H90 (das Protokoll hat keine Anzeige).
- Nicht erstellt: `DESIGN.md` (H48 hatte sie nach dem Ausbau angekündigt). `PRODUCT.md` ist weiter nur
  aus dem Auftrag abgeleitet.

**Vorschlag für den nächsten Schritt:** Abnahme durch Fabian an der laufenden Anwendung (`npm run dev`).
Danach, je nach Entscheidung: Firefox und Safari prüfen (H82), die offenen H-Punkte schließen, den Code
des Entwurfs unter `packages/web/design` entfernen, sobald er nicht mehr gebraucht wird.

## 9 Ausbau der Fachsicht, zur Abnahme

Nach dem Bericht zu AP6 gewünscht und am 28.11.2026 gebaut (H95 bis H99). Die Bilder der Idiome weichen
damit vom abgenommenen Entwurf ab und brauchen Fabians Abnahme.

| Datei unter `docs/screens`                  | Was zu sehen ist                                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `1-grundzustand-*.png`                      | B1 im neuen Stil (H108 bis H112): Flächenbilder auf Standflächen, Förderbänder, Rückwand, Tore                 |
| `2-beide-sichten-*.png`, `12-sprache-*.png` | Eine Station arbeitet: grün mit Marke, das Objekt läuft entlang der Linie                                      |
| `13-sortierung-*.png`                       | Sortierhalle: Symbol und Emoji auf Standflächen, Maschinen ohne eigenes Bild, Regale mit Höhe, Gehweg, Maßstab |
| `16-llm-a-*.png`, `16-llm-b-*.png`          | B1 mit dem, was je ein LLM aus Netz und Interview vorschlug, unverändert geladen (H107, H112)                  |
| `15-zustaende-*.png`                        | B7 in den Standardbildern: „Aufspannen“ wartet gelb auf eine Palette                                           |
| `11-beispiele-ende-*.png`                   | B5 nach der Verklemmung: rot, was festsitzt und worauf es wartet                                               |

**Was dem anderen Werkzeug weiterhin fehlt:** frei gesetzte Lage der Bilder des Ablaufs (bleibt
berechnet), Wände und Räume im Inneren, Zähler mit Füllstand oder Piktogramm und die Mengenstelle (H61),
Fortschrittsbalken (H94, mit Zeit und Dauer), ein Vorschlag der Abbildung durch ein LLM (E-6).

**Zu entscheiden:** die neuen Bilder und Zustandsfarben; ob Szenerie so genügt oder eine Hilfe zum Setzen
braucht; ob ein Stau schon ab sechs Objekten gelb sein soll.
