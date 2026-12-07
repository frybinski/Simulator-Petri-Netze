# Was heißt „vollständig“? Ziel des Simulators

**Stand:** 07.12.2026 · **Status:** vom Agenten entworfen, zur Freigabe durch Fabian. Streichen und ergänzen erwünscht · Die Aufträge A, B und C gelten weiter; diese Seite sagt, woran sich „fertig“ misst.

## 1 Das Ziel in einem Satz

Der Simulator ist vollständig, wenn ein Fachanwender den Weg der Methode an einem Prozess geht, den das Werkzeug noch nie gesehen hat, ohne eine Datei von Hand anzufassen, und am Ende zwei Varianten des Prozesses an Kennzahlen vergleicht.

## 2 Der durchgehende Weg

| Nr. | Schritt                                                                                                   | Stand heute                                                                                             |
| --- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| W-1 | Das Petri-Netz des Ist-Prozesses laden. Das Werkzeug prüft es und zeigt es in Netzsicht und Fachsicht.    | gebaut                                                                                                  |
| W-2 | Das Interview im Werkzeug führen oder als Text einfügen.                                                  | Seite gebaut, Text einfügen fehlt                                                                       |
| W-3 | Aus Netz und Interview entstehen Vorschläge: Ressourcen, Dauern, Last, Einflüsse von außen, Kennzahlen.   | aus festen Antworten gebaut, aus Textantworten fehlt                                                    |
| W-4 | Aus Netz und Interview entsteht ein JSON-Netz mit Daten je Fall und Regeln an den Verzweigungen.          | fehlt (CP6)                                                                                             |
| W-5 | Aus Netz und Interview entstehen Sprache und Bilder der Fachsicht.                                        | fehlt (CP7); heute nur von Hand geschriebene Dateien                                                    |
| W-6 | Den Lauf abspielen oder bis zum Ende rechnen. Das Ergebnis steht als Kennzahlen da.                       | gebaut                                                                                                  |
| W-7 | Eine Variante in Worten oder über die Annahmen bilden, laufen lassen und mit der ersten vergleichen.      | Annahmen gebaut; Änderungen am Netz in Worten fehlen                                                    |
| W-8 | Alles sichern und wieder laden: Netz, Szenario, Interview, Fachsicht, Vorschläge mit Anfrage und Antwort. | nur Interview und Vorschläge; für Netz, Szenario und Fachsicht gibt es Befehle, aber keinen Knopf (H73) |

Jeder Vorschlag eines Sprachmodells nennt seine Fundstelle, wird vom Werkzeug geprüft und von einem Menschen als Ganzes bestätigt oder verworfen (Auftrag C). Ohne Sprachmodell bleibt der Weg gangbar, dann mit mehr Handarbeit im Interview.

## 3 Nicht auf ein Beispiel zugeschnitten

**Befund heute.** Der Kern (Netze, JSON-Netze, Zeit, Prüfungen, Fachsicht) kennt kein Beispiel. Zugeschnitten ist, was nach Stufe B dazukam:

- Der einzige Einfluss von außen heißt im Code `daylight`, seine Annahmen heißen „Sonnenaufgang“ und „Sonnenuntergang“. Öffnungszeiten oder Schichten erschienen unter diesen Namen.
- Die einzige eigene Kennzahl ist `energy` (Leistung je Schritt, Versorgung aus einer Stelle).
- Ein Interview und eine Anreicherung gibt es nur für die Druckerei.
- Die Tests der neueren Funktionen (Annahmen, Ergebnis, Interview, Copilot) nennen die Druckerei in 68 Zeilen, alle anderen Beispiele zusammen in 8.
- Das Menü der Simulationsseite zeigt nur J3 (H144).

Gegenprobe an der Sortierhalle (07.12.2026): Dort erscheint von Sonne und Energie nichts. Die Annahmen sind Fälle, Ankünfte, die Zahl der Scanplätze und fünf Dauern; der Lauf endet mit 8 von 8 Fällen, die Kennzahlen kommen ohne Energie. Der Zuschnitt liegt also weniger in dem, was man sieht, als in dem, was nur an der Druckerei geprüft ist.

**Regeln, damit es nicht so bleibt.**

| Nr. | Regel                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Z-1 | Abgenommen wird an drei Prozessen aus drei Bereichen: der Druckerei (Fertigung), der Sortierhalle (Logistik) und einem **zurückgehaltenen Prüfbeispiel** ohne Fertigung, etwa einem Büro- oder Dienstleistungsprozess aus der Fallstudie.                                                                                                                                                                                           |
| Z-2 | Das Prüfbeispiel (Netz und Interview) liefert Fabian. Kein Agent sieht es beim Bauen. Es kommt erst zur Abnahme ins Repository. Was an ihm scheitert, wird im Werkzeug behoben, nicht im Beispiel.                                                                                                                                                                                                                                  |
| Z-3 | Was nur ein Beispiel braucht, ist ein Zusatz und bleibt, wie es ist (heute: die Sonne als Geber, die Energie als Kennzahl). Ein Zusatz erscheint nur, wenn ein Szenario ihn nennt; ein Test an der Sortierhalle sichert das. Verallgemeinert oder umbenannt wird ein Zusatz erst, wenn ein zweites Beispiel etwas Ähnliches braucht (Fabian, 07.12.2026: „vielleicht spielt das in einem anderen Kontext ja auch gar keine Rolle“). |
| Z-4 | Jede neue Funktion hat ab jetzt einen Test an zwei Beispielen aus verschiedenen Bereichen. Für die Sortierhalle entstehen dazu ein Interview und Annahmen.                                                                                                                                                                                                                                                                          |
| Z-5 | Was ein Prozess nicht hat, darf fehlen: Der Weg aus Abschnitt 2 geht auch ohne Ressourcen, ohne Zeit, ohne Einfluss von außen und ohne eigene Kennzahl.                                                                                                                                                                                                                                                                             |
| Z-6 | Vorlagen für das Sprachmodell nennen kein Beispiel aus den drei Prozessen. Ein Beispiel in einer Vorlage stammt aus einem vierten, erfundenen Bereich.                                                                                                                                                                                                                                                                              |

## 4 Was dazugehört und was nicht

**Gehört dazu:** der Weg aus Abschnitt 2 an den drei Prozessen aus Abschnitt 3; der Rest von Auftrag C (Änderungen am Netz in Worten, Hilfen im Interview, JSON-Netz, Sprache und Bilder); der Betrieb auf dem Server der Gruppe mit dem dortigen Sprachmodell; je Vorschlag die Angaben zur Wiederholbarkeit.

**Gehört nicht dazu:** ein Editor zum freien Zeichnen von Netzen; ein eigenes Backend, Konten, gemeinsames Arbeiten; die selbsttätige Suche nach der besten Variante; die formale Analyse von JSON-Netzen; gesprochene Eingabe; der Ausbau der schmalen Ansicht; die Testreihen zu Sprachmodellen und Formaten aus Abschnitt 7.

## 5 Abnahme

1. Fabian geht den Weg W-1 bis W-8 am Prüfbeispiel auf dem Server der Gruppe, ohne eine Datei zu bearbeiten. Was er dabei nicht ohne Hilfe schafft, ist ein Mangel.
2. Derselbe Weg läuft an Druckerei und Sortierhalle als Test mit aufgezeichneten Antworten des Sprachmodells.
3. Der Test aus Z-3 ist grün.
4. Die offenen Punkte aus `HANDOVER.md` sind gesichtet: unstrittig, falsch oder von Fabian entschieden.

## 6 Fragen an Fabian

| Nr. | Frage                                                                                                                                                                                                                                                                                                                                                                           | Vorschlag                                                                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q-1 | Welcher Prozess wird das Prüfbeispiel, und wann liegt er vor?                                                                                                                                                                                                                                                                                                                   | Offen. Fabian, 07.12.2026: Die Druckerei mit 3D-Druck bleibt das Leitbeispiel, weil sie viel abdeckt, auch Nachhaltigkeit; für das Prüfbeispiel überlegt er etwas aus dem Smart Office. Bis es vorliegt, ist die Sortierhalle das zweite Beispiel. |
| Q-2 | Gehören viele Läufe je Szenario mit Mittelwert und Spanne zu „vollständig“ (im Mockup: 200 Läufe)?                                                                                                                                                                                                                                                                              | **Entschieden (Fabian, 07.12.2026): ja.** In kleiner Form: je Szenario mehrere Läufe mit verschiedenen Startwerten, je Kennzahl Mittelwert und Spanne. `batch` rechnet viele Läufe schon auf der Kommandozeile.                                    |
| Q-3 | Gehören Zielwerte und Verläufe über die Zeit dazu? Ein **Zielwert** ist eine Grenze je Kennzahl, etwa „mindestens 90 % der Aufträge in 24 Stunden versandt“; das Werkzeug zeigt an, wenn ein Lauf sie verfehlt (im Mockup „Ziel 90 verfehlt“). Ein **Verlauf** zeigt eine Kennzahl über die Zeit des Laufs als Kurve, etwa den Netzstrom im Tagesverlauf, Basis gegen Variante. | Offen. Vorschlag: beides später, weil der Vergleich der Läufe ohne sie auskommt.                                                                                                                                                                   |
| Q-4 | Mit welchem Sprachmodell muss die Abnahme gelingen?                                                                                                                                                                                                                                                                                                                             | **Entschieden (Fabian, 07.12.2026): Das wird getestet, nicht festgelegt** (Abschnitt 7); die Tests sind nicht Teil dieser Sitzung. Bis dahin gilt die Abnahme mit einem Sprachmodell auf dem Server der Gruppe und einer Vorlage je Aufgabe.       |

## 7 Sprachmodell und Formate: testen, nicht festlegen

**Nicht Teil dieser Sitzung (Fabian, 07.12.2026).** Die Testreihen R1 und R2, die DSL von Forell, ihre Erweiterung und die Bausteine T-1 bis T-4 werden hier nicht gebaut. Der Abschnitt bleibt als Merkposten stehen. Bis die Tests gemacht sind, hat jede Aufgabe des Sprachmodells eine Vorlage in einer Form; Fabian erprobt sie am Server der Gruppe. Was das Werkzeug schon sichert, bleibt Pflicht, damit die Tests später darauf aufbauen können: Vorlagen mit Kennung und Fassung, gespeicherte Vorschläge mit Anfrage, Antwort und Herkunft.

Fabian, 07.12.2026: Das Sprachmodell wird für verschiedene Aufgaben eingesetzt, „die Fachsicht, die Modellierung des höheren Petri-Netzes usw. Von daher muss man da dann auch testen, was sich hier am besten eignet. Sowohl als Sprachmodell, aber auch als Eingabe- und Ausgabeformat.“

**Aufgaben des Sprachmodells.** (1) Annahmen in Worten ändern (gebaut). (2) Textantworten des Interviews auswerten und nachfragen. (3) Aus Netz und Interview ein JSON-Netz bilden. (4) Aus Netz und Interview Sprache und Bilder der Fachsicht bilden. (5) Das Netz in Worten ändern.

**Was je Aufgabe verglichen wird.**

| Größe        | Ausprägungen, als Ausgangspunkt                                                                                                                                             |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sprachmodell | Die Modelle auf dem Server der Gruppe; ein großes Cloud-Modell als Vergleich.                                                                                               |
| Eingabeform  | Wie das Petri-Netz dem Sprachmodell gezeigt wird: als Text im wfn-Dialekt, als JSON, als PNML, in Worten; mit oder ohne Strukturbericht; das Interview als Datei oder Text. |
| Ausgabeform  | Eine ganze Datei, Änderungen an einer Datei oder einzelne Zeilen; erzwungen über ein JSON-Schema, als einfaches JSON oder als Text.                                         |

**Zwei Testreihen (Fabian, 07.12.2026).** „Das geht ja dann wieder in Richtung DSL von Forell erweitern. Aber hierfür finde ich gut, wenn wir das wirklich einmal testen.“

| Reihe | Gegenstand                                                                                  | Formen im Vergleich                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| R1    | Eingabe von Petri-Netzen: Wie gut arbeitet ein Sprachmodell mit einem einfachen Petri-Netz? | Die DSL von Forell, der wfn-Dialekt des Werkzeugs, JSON, PNML, Worte.                                                |
| R2    | Modellierung von JSON-Netzen: Wie gut bildet ein Sprachmodell ein JSON-Netz?                | Dieselben Formen, soweit sie ein JSON-Netz tragen, dazu eine Erweiterung der DSL um Daten, Regeln und Verzögerungen. |

Offen dazu: Die DSL von Forell liegt nicht im Repository; ihre Definition muss Fabian nennen, und wie sie sich zum wfn-Dialekt aus Auftrag A verhält. Die Erweiterung der DSL für JSON-Netze gibt es noch nicht; sie ist zu entwerfen. Woran R1 „gut“ misst, ist festzulegen (Vorschlag: Fragen an das Netz, deren Antwort das Werkzeug selbst berechnet, dazu die Aufgaben von oben).

**Was das Werkzeug dabei misst, ohne dass ein Mensch urteilt.** Ob die Antwort die verlangte Form hat. Welcher Anteil der Werte eine gültige Fundstelle hat. Ob das Ergebnis die Prüfungen besteht (wohlgeformt, Workflow-Netz, FB-60, Prüfungen der Sprache). Ob der Lauf damit endet und alle Fälle fertig werden. Wie weit das Ergebnis von einer Vorlage von Hand abweicht, wo es eine gibt (für B1 ist das J3). Dazu Dauer des Aufrufs und Streuung über mehrere Wiederholungen.

**Was das Werkzeug dafür braucht.**

| Nr. | Baustein                                                                                                                                                                                 | Stand                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| T-1 | Je Aufgabe Vorlagen in mehreren Eingabe- und Ausgabeformen, jede mit Kennung und Fassung.                                                                                                | eine Vorlage, eine Form (`sidebar`, Fassung 2)                 |
| T-2 | Ein Lauf ohne Oberfläche: Er arbeitet eine Liste aus Aufgabe, Beispiel, Sprachmodell, Eingabeform, Ausgabeform und Wiederholung ab und schreibt je Aufruf Anfrage, Antwort und Herkunft. | fehlt; das Dateiformat dafür gibt es (gespeicherter Vorschlag) |
| T-3 | Eine Auswertung dieser Dateien mit den Messgrößen oben, als Tabelle.                                                                                                                     | fehlt; die Prüfungen gibt es                                   |
| T-4 | Der Lauf muss dort starten, wo die Sprachmodelle erreichbar sind: im Netz des KIT.                                                                                                       | offen; die Kommandozeile läuft unter Node                      |

Hypothesen, Auswahl der Modelle und Studiendesign gehören in die Dissertation, nicht in dieses Repository. Das Werkzeug liefert die Messung und die Dateien dazu.
