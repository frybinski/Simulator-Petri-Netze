# Grundlagen für die Herleitung des Simulationskonzepts

**Stand:** 11.12.2026 · **Zweck:** Übergabe an einen anderen Agenten, der mit Fabian aus dem Entwurf ein hergeleitetes Konzept für die Dissertation entwickelt · **Mitgeben:** diese Datei und `SIMULATIONSKONZEPT.md` (Fassung 3). Hilfreich, aber nicht nötig: `ZIEL.md`, `docs/ARCHITECTURE.md` (Abschnitt „A run“), `docs/FORMATS.md` (JSON-Netz, Szenario, Ereignisstrom).

## 1 Auftrag

**Ziel.** Ein Simulationskonzept für JSON-Netze, das in der Dissertation hergeleitet ist und nicht nur dasteht. Der Entwurf in `SIMULATIONSKONZEPT.md` ist aus dem Werkzeug und aus Überlegung entstanden. Es fehlt der Weg dorthin.

**Kette der Herleitung** (Methodenrahmen der Arbeit: Method Engineering). Forschungsstand, daraus Lücken, daraus Ziele, daraus Designprinzipien, daraus Strukturelemente, dann Umsetzung und Erprobung.

| Stufe                   | vorhanden                                                                         | zu leisten                                                                  |
| ----------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Forschungsstand         | Fritsch (2025) am Text gelesen. Abschnitt 5 nennt weitere Quellen, nur angelesen  | die Quellen aus Abschnitt 5 am Volltext lesen, Stränge ergänzen             |
| Lücken                  | eine belegte (JSON-Netze kennen keine Zeit). Abschnitt 6 nennt drei vermutete     | jede Lücke belegen oder streichen                                           |
| Ziele                   | Liste der Fähigkeiten, `SIMULATIONSKONZEPT.md` Abschnitt 11                       | je Zeile die Begründung: Praxis (Abschnitt 3), Literatur (5) oder Lücke (6) |
| Designprinzipien        | fünf Leitsätze und die Zuordnungsregel, `SIMULATIONSKONZEPT.md` Abschnitt 2 bis 9 | je Prinzip der Bezug zu einem Ziel                                          |
| Strukturelemente        | Ziehung, Kalender, Parameter, Ereignisstrom, Kennzahl, Variante, Vergleichswert   | Definitionen, je nach Entscheidung S-9 formal                               |
| Umsetzung und Erprobung | Werkzeug (Abschnitt 2), von Hand nachgezählte Beispiele                           | Erprobung an einer Fallstudie beschreiben                                   |

**Erwartetes Ergebnis.**

1. Forschungsstand in den Strängen aus Abschnitt 5, jede Aussage an der Quelle belegt.
2. Belegte Lücken.
3. Anforderungen mit Herkunft: eine Tabelle, die jede Fähigkeit auf Praxis, Literatur oder Lücke zurückführt. Was die Literatur fordert und in der Liste fehlt, kommt dazu.
4. Designprinzipien mit Bezug zu den Anforderungen.
5. Das überarbeitete Konzept, ohne Bezug auf das Werkzeug.
6. Die Abgrenzung: was umgesetzt wird, was Future Work bleibt (S-10).

**Regeln.**

- Jede Aussage über eine Quelle wird an der Quelle geprüft, nicht aus dem Gedächtnis. Keine erfundenen Bände, Seiten oder DOIs. Was nicht geprüft ist, wird so gekennzeichnet.
- Begriffe der Arbeit: „Methode“ (nie „Methodik“), „Verbesserung“ von Prozessen (nie „Optimierung“), „Petri-Netz“, „Prozessmodell“ und „Sprachmodell“ oder „LLM“ (nie bloß „Modell“). Das Wort „Artefakt“ wird vermieden. Kein Vokabular aus Design Science Research.
- Konzeptteile bleiben frei vom Werkzeug. Das Werkzeug erscheint bei Umsetzung und Erprobung.
- Nichts wird stillschweigend anders festgelegt als im Entwurf. Abweichungen werden genannt und begründet.

## 2 Ausgangslage

**Die Methode, zu der die Simulation gehört.** Ein Petri-Netz des Ist-Prozesses (etwa aus Process Discovery, als PNML) und ein geführtes Interview sind die Eingabe. Daraus entsteht ein JSON-Netz mit Daten je Fall und Regeln. Szenarien werden simuliert und verglichen. Ein Sprachmodell schlägt Teile vor (Daten, Regeln, Annahmen), jeder Vorschlag nennt seine Fundstelle, wird vom Werkzeug geprüft und von einem Menschen bestätigt. Die Rechnung selbst ist frei von Sprachmodellen und wiederholbar.

**Das Werkzeug.** Ein Simulator als statische Web-Anwendung (TypeScript), Stand Version 0.4.2. JSON-Netze nach Fritsch (2025, Def. 8.5.1) sind umgesetzt, die Ausdrücke sind Jsonnet. Zeit, Zufall, Szenario und Experiment sind eigene Ergänzungen.

**Wie ein Lauf heute rechnet** (am Code gelesen, 11.12.2026).

- Der Zustand ist die verfügbare Markierung, die wartenden Marken mit ihrem Zeitpunkt, die Zeit und der Stand des Zufallsgenerators.
- Eine Schaltung geschieht in einem Augenblick. Was sie erzeugt, wird nach ihrer Dauer verfügbar (Zeit an den Marken). Was schalten kann, schaltet sofort.
- Rangfolge in einem Zeitpunkt: fällige Marken, Wechsel eines Zeitfensters, Ankunft, Schaltung, sonst springt die Zeit.
- Die Dauer ist eine feste ganze Zahl je Transition oder ein Ausdruck über die Daten der Bindung. Gezogene Dauern gibt es nicht.
- Unter mehreren aktivierten Transitionen wählt eine Politik: zufällig gleich wahrscheinlich (Vorgabe), mit Gewichten, feste Rangfolge oder von Hand. Unter mehreren Bindungen wird zufällig gezogen.
- Ein Zeitfenster von außen füllt und leert eine Stelle. Auf Wunsch ruht begonnene Arbeit außerhalb.
- Ein Lauf endet abgeschlossen, tot oder an einer Höchstzahl von Schaltungen.
- Kennzahlen werden nur aus dem Ereignisstrom berechnet: Zeit, Fälle, mittlere Durchlaufzeit, Wartende je Stelle, Auslastung je Ressource, Energie.
- Je Szenario mehrere Läufe mit aufeinanderfolgenden Startwerten, Mittel und Spanne. Eine Variante gilt als anders, wenn ihr Mittel um 3 % abweicht und außerhalb der Spanne der Basis liegt.

## 3 Anforderungen aus der Praxis

Sie stammen aus Fabians Entscheidungen und aus der Nutzung des Werkzeugs. Die Nummern H… verweisen auf `HANDOVER.md`, Z… und W… auf `ZIEL.md`.

| Nr.  | Anforderung                                                                                                                            | Herkunft                                         | im Werkzeug |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------- |
| P-1  | Die Eingabe ist ein einfaches Petri-Netz und ein Interview. Das JSON-Netz entsteht daraus, niemand schreibt es von Hand                | H137, H138, H171, H175                           | gebaut      |
| P-2  | Ein Fachanwender ohne Kenntnis der Modellierung geht den ganzen Weg, ohne eine Datei anzufassen                                        | ZIEL 1, H176, H177                               | gebaut      |
| P-3  | Die Zeit hängt an den Marken, das Schalten ist atomar. Der Zustand bleibt eine Markierung                                              | H122 (Entscheidung Fabian)                       | gebaut      |
| P-4  | Wie viele Schaltungen ein Schritt zugleich bedient, sagt das Netz über seine Ressourcenstellen, keine eigene Angabe                    | H121                                             | gebaut      |
| P-5  | Zeit hat eine Einheit und wird als Tag und Uhrzeit gezeigt                                                                             | H164                                             | gebaut      |
| P-6  | Annahmen sind Stellgrößen, die ein Fachanwender nennen und ändern kann: Dauer, Zahl der Ressourcen, Fälle, Ankünfte, Zeitfenster       | H136, H140, H143                                 | gebaut      |
| P-7  | Ankünfte als Rate je Periode, gleichmäßig oder zufällig                                                                                | H140, H143                                       | gebaut      |
| P-8  | Einflüsse von außen (Tageslicht, Schicht, Öffnungszeit) als allgemeiner Baustein, nicht auf ein Beispiel zugeschnitten                 | H145, Z-3                                        | teilweise   |
| P-9  | Begonnene Arbeit kann außerhalb eines Zeitfensters ruhen und geht danach weiter                                                        | H179                                             | gebaut      |
| P-10 | Verbrauch je Schritt als Kennzahl, getrennt nach Quelle. Nachhaltigkeit ist ein Thema der Beispiele                                    | H146, ZIEL Q-1                                   | nur Energie |
| P-11 | Das Ergebnis steht am Ende des Laufs als Kennzahlen da, auf einer eigenen Seite, in Worten und Zahlen                                  | H141, H163, H168, H177                           | gebaut      |
| P-12 | Auslastung wird über die Zeit gemessen, in der gearbeitet werden kann                                                                  | H178                                             | gebaut      |
| P-13 | Szenarien haben Namen, stammen aus dem Interview und werden gegen die Basis verglichen                                                 | H170                                             | gebaut      |
| P-14 | Je Szenario viele Läufe, Mittel und Spanne                                                                                             | H172, ZIEL Q-2                                   | gebaut      |
| P-15 | Kein Urteil über einen Unterschied, den ein weiterer Lauf der Basis auch ergeben hätte                                                 | H177                                             | gebaut      |
| P-16 | Daten je Fall und Regeln an Verzweigungen kommen aus dem Interview. Ein Sprachmodell schlägt sie vor, mit Fundstelle                   | H173, Auftrag C                                  | gebaut      |
| P-17 | Eine Nummer je Fall führt parallele Zweige zusammen. Ressourcen haben Namen                                                            | H174                                             | gebaut      |
| P-18 | Eine Zahl, die das Ergebnis bestimmt, bleibt eine änderbare Annahme, auch wenn sie in einem Ausdruck steht                             | H173 (Verlust), H179                             | fehlt       |
| P-19 | Gleiche Eingabe gibt gleichen Lauf, auf jedem Rechner                                                                                  | Regel R-4 des Auftrags                           | gebaut      |
| P-20 | Jede Annahme trägt ihre Herkunft: gesagt oder geschätzt, mit Fundstelle                                                                | H138, Auftrag C                                  | gebaut      |
| P-21 | Jeder Vorschlag eines Sprachmodells wird geprüft und von einem Menschen als Ganzes bestätigt. Ohne Sprachmodell bleibt der Weg gangbar | ZIEL 2, Auftrag C                                | gebaut      |
| P-22 | Abnahme an Prozessen aus drei Bereichen, eines davon zurückgehalten. Was ein Prozess nicht hat, darf fehlen                            | Z-1 bis Z-6                                      | offen       |
| P-23 | Ein Lauf lässt sich Schritt für Schritt ansehen und zurücknehmen, im Netz und in einer Sicht des Fachs                                 | Auftrag A                                        | gebaut      |
| P-24 | Allgemeine Regeln statt Sonderlösungen („die Lösung, die am wenigsten hingebastelt ist“)                                               | Fabian, 11.12.2026                               | Leitlinie   |
| P-25 | Ein Soll-Prozess wird gegen den Ist-Prozess gestellt, also eine Variante, die das Netz ändert                                          | ZIEL W-7, Fabian 11.12.2026                      | fehlt       |
| P-26 | Auf längere Sicht kommt der Ist-Prozess mit seinen Zahlen aus einem Ereignisprotokoll, das Interview liefert Soll und Szenarien        | Fabian, 11.12.2026 (Richtung, nicht entschieden) | fehlt       |

## 4 Befunde aus der Nutzung

Sie begründen Anforderungen, die über das Gebaute hinausgehen (H180).

| Nr. | Befund                                                                                                                                      | Folge                                             | verlangt                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | -------------------------------------------- |
| B-1 | Dauern sind feste Zahlen                                                                                                                    | Warten wird unterschätzt, die Läufe gleichen sich | gezogene Dauern                              |
| B-2 | Ohne Wächter sind alle Zweige gleich wahrscheinlich. „Jeder zehnte Druck misslingt“ lässt sich im Interview nicht sagen                     | falsche Mittelwerte                               | Anteile an Verzweigungen                     |
| B-3 | Zufällige Ankünfte werden einmal je Szenario gezogen und sind in allen Läufen gleich                                                        | zu enge Spanne                                    | Ankünfte je Lauf                             |
| B-4 | Daten der Fälle werden reihum vergeben, nicht gezogen                                                                                       | zu enge Spanne                                    | Ziehen nach Anteilen                         |
| B-5 | Die Läufe eines Szenarios unterscheiden sich nur in der Auswahl. Das Urteil „anders als die Basis“ fällt deshalb zu leicht                  | Urteil nicht belastbar                            | Vergleich in Paaren, eigene Zufallsfolgen    |
| B-6 | Eine Dauer in einem Ausdruck ist keine Annahme mehr                                                                                         | Varianten können sie nicht ändern                 | Parameter                                    |
| B-7 | Gewichte an Transitionen verfälschen Anteile, wenn ein Zweig eine belegte Ressource braucht (aus der Rechenweise gefolgert, nicht gemessen) | Anteile stimmen unter Last nicht                  | Entscheidung als Datum im Fall               |
| B-8 | Die Annahmen sind gesagt oder geschätzt, nie gemessen. Einen Abgleich mit dem wirklichen Prozess gibt es nicht                              | unbekannt, ob die Basis stimmt                    | Abgleich der Basis, später Ereignisprotokoll |

## 5 Anforderungen aus der Literatur

**Wie geprüft.** Am 11.12.2026 per Websuche: Existenz, Autoren, Ort und Kennung jeder Quelle, dazu der Inhalt laut Zusammenfassung oder Trefferauszug. **Kein Volltext gelesen**, außer bei Fritsch (2025). Die Spalte „stützt“ ist deshalb eine begründete Vermutung und am Volltext zu prüfen.

### 5.1 JSON-Netze

| Quelle                                                                                                                                                                                            | Inhalt laut Zusammenfassung                                                                        | stützt                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Fritsch, A.: Nachhaltiges Geschäftsprozessmanagement mit JSON-Netzen. Dissertation, KIT, 2025. DOI 10.5445/IR/1000178542                                                                          | Definition und Schaltregel der JSON-Netze (Kap. 8), Editor (9.4). Gelesen (H125): kennt keine Zeit | Ausgangspunkt, Lücke L-1                   |
| Fritsch, A., Schüler, S., Forell, M., Oberweis, A.: Modelling and Execution of Data-Driven Processes with JSON-Nets. BPMDS/EMMSAD 2023, Springer LNBIP, S. 29–43. DOI 10.1007/978-3-031-34241-7_3 | JSON-Netze als höhere Petri-Netze mit JSON-Technik, formale Spezifikation, Prototyp                | Ausgangspunkt. Was heißt dort „Execution“? |

### 5.2 Zeit und Zufall in Petri-Netzen

| Quelle                                                                                                                                                                                                                       | Inhalt laut Zusammenfassung                                                                                                   | stützt                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Jensen, K., Kristensen, L. M.: Coloured Petri Nets. Modelling and Validation of Concurrent Systems. Springer, 2009 (Kap. 10 bis 12 zu Zeit)                                                                                  | Zeitstempel an Marken: der früheste Zeitpunkt, zu dem eine Marke benutzt werden darf, und eine globale Uhr                    | P-3, Abschnitt 3 des Konzepts                     |
| van der Aalst, W. M. P.: Interval timed coloured Petri nets and their analysis. Application and Theory of Petri Nets 1993, LNCS 691, S. 453–472. DOI 10.1007/3-540-56863-8_61                                                | Zeit an den Marken, die Transition bestimmt je erzeugter Marke eine Verzögerung in einem Intervall                            | P-3, gezogene Dauer als Intervall                 |
| Ajmone Marsan, M., Balbo, G., Bobbio, A., Chiola, G., Conte, G., Cumani, A.: The effect of execution policies on the semantics and analysis of stochastic Petri nets. IEEE TSE 15(7), 1989, S. 832–846. DOI 10.1109/32.29483 | Ausführungsregeln und ihre Wirkung auf die Semantik, darunter „race“ und „preselection“ (Wahl unabhängig von der Verzögerung) | Verzweigung und Auswahl (Abschnitt 5), Befund B-7 |

### 5.3 Simulation von Geschäftsprozessen: was ein Simulationsmodell braucht

| Quelle                                                                                                                                                                                                                   | Inhalt laut Zusammenfassung                                                                                                       | stützt                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| van der Aalst, W. M. P.: Business Process Simulation Survival Guide. In: vom Brocke, Rosemann (Hrsg.): Handbook on Business Process Management 1, Springer, 2015, S. 337–370. DOI 10.1007/978-3-642-45100-3_15           | Bestandteile eines Simulationsmodells, Phasen einer Studie, Zufallsgrößen, Auswertung, 15 Risiken, Nutzung laufender Prozessdaten | Liste der Fähigkeiten insgesamt, Gültigkeit, Befunde B-1 bis B-5 |
| WfMC: Business Process Simulation Specification (BPSim), Version 2.0, WFMC-BPSWG-2016-1, 21.12.2016. https://www.bpsim.org/specifications/2.0/WFMC-BPSWG-2016-01.pdf                                                     | Parameter eines Simulationsmodells in Gruppen, unter anderem Zeit, Steuerung, Ressourcen (Verfügbarkeit nach Kalender), Kosten    | Vollständigkeit der Liste, Trennung von Netz und Szenario        |
| López-Pintado, O., Dumas, M.: Business Process Simulation with Differentiated Resources: Does it Make a Difference? BPM 2022, S. 361–378. arXiv 2208.07928                                                               | Jede Ressource einzeln, mit eigener Leistung und eigenem Kalender. Trifft Durchlaufzeiten besser                                  | Kalender je Ressource, passende Ressource je Fall                |
| López-Pintado, O., Murashko, S., Dumas, M.: Discovery and Simulation of Data-Aware Business Processes. arXiv 2408.13666, 2024                                                                                            | Daten in der Simulation: globale, fallbezogene und ereignisbezogene Attribute, feste und zufällige Regeln, Verzweigung nach Daten | **nächste Nachbararbeit** zu Ziehung und Wächtern                |
| Klessascheck, F., Weber, I., Pufahl, L.: SOPA. A framework for sustainability-oriented process analysis and re-design in business process management. Information Systems and e-Business Management 23, 2025, S. 489–537 | Wirkung auf die Umwelt je Aktivität (Ökobilanz, Prozesskostenrechnung), Szenarien per Simulation verglichen                       | Verbrauch mit freiem Namen und Einheit (P-10)                    |

### 5.4 Simulationsmodelle aus Ereignisprotokollen

| Quelle                                                                                                                                                                              | Inhalt laut Zusammenfassung                                                                                  | stützt                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| Rozinat, A., Mans, R. S., Song, M., van der Aalst, W. M. P.: Discovering simulation models. Information Systems 34(3), 2009, S. 305–327. DOI 10.1016/j.is.2008.09.002               | Kontrollfluss, Daten, Leistung und Ressourcen aus dem Protokoll, zusammengeführt in ein gefärbtes Petri-Netz | P-26, vier Sichten als Gliederung            |
| Camargo, M., Dumas, M., González-Rojas, O.: Automated discovery of business process simulation models from event logs. Decision Support Systems 134, 2020, 113284. arXiv 1910.05404 | Simulationsmodell aus dem Protokoll, auf Genauigkeit abgestimmt                                              | P-26, Abgleich der Basis (B-8)               |
| Kirchdorfer, L., Blümel, R., Kampik, T., van der Aa, H., Stuckenschmidt, H.: AgentSimulator. ICPM 2024, S. 97–104. DOI 10.1109/ICPM63005.2024.10680660                              | Simulation von den Ressourcen her gedacht, aus dem Protokoll bestimmt                                        | Gegenentwurf zur Sicht vom Kontrollfluss her |

### 5.5 Sprachmodelle und Simulation

| Quelle                                                                                                                                                                   | Inhalt laut Zusammenfassung                                                                                                                       | stützt                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Barón-Espitia, D., Dumas, M., González-Rojas, O.: Coral. Conversational What-If Process Analysis. ICPM 2022 Doctoral Consortium and Demo Track, CEUR-WS 3299, S. 118–122 | Szenarien im Gespräch angeben und gegen die Basis vergleichen                                                                                     | P-13, Szenarien in Worten           |
| From Manufacturing Event Logs to Simulation: Enabling SMEs with Agentic AI for SimPy Simulation Generation. arXiv 2611.27483, 2026 (Autoren nicht erfasst)               | Sprachmodell erzeugt Simulationsmodelle aus Protokollen. Befund laut Auszug: Richtige Parameter je Schritt sichern nicht das Verhalten des Ganzen | Abgleich der Basis (B-8), Lücke L-3 |

Die Suche ergab keine Arbeit, die ein Sprachmodell, ein Interview und die Simulation eines Petri-Netzes mit Daten verbindet. Das ist ein Suchergebnis aus zwei Anfragen, kein Beleg für eine Lücke.

### 5.6 Gültigkeit und Experiment

| Quelle                                                                                                                                | Inhalt laut Zusammenfassung                                                                                  | stützt                                    |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Sargent, R. G.: Verification and validation of simulation models. Journal of Simulation 7(1), 2013, S. 12–24. DOI 10.1057/jos.2012.20 | Wege, die Gültigkeit zu entscheiden, Bezug zur Entwicklung des Simulationsmodells, Techniken der Validierung | Abschnitt 9 des Konzepts (Gültigkeit)     |
| Law, A. M.: Simulation Modeling and Analysis. McGraw-Hill (Auflage und Kapitel prüfen)                                                | Lehrbuch: Eingangsgrößen, Zufallszahlen, Auswertung, Vergleich von Systemen mit gleichen Zufallszahlen       | Wiederholung, Paare, eigene Zufallsfolgen |

### 5.7 Noch nicht gesucht

- XML-Netze (Lenz, Oberweis) als Vorgänger der JSON-Netze.
- Petri-Netze mit Daten aus dem Process Mining (Data Petri Nets) und ihre Ausführung.
- Reihenfolge beim Warten, Unterbrechung, Ausfälle (Warteschlangen, Fertigungssimulation, etwa VDI 3633).
- Dauerbetrieb mit Anlaufphase und die Zahl nötiger Läufe.
- Dreipunkt-Schätzung als Verteilung.
- Abgleich eines simulierten mit einem wirklichen Ereignisprotokoll (Maße dafür).
- Digitale Zwillinge von Prozessen und Simulation ab dem laufenden Zustand.

## 6 Vermutete Lücken

Jede ist am Forschungsstand zu belegen oder zu streichen.

| Nr. | Vermutung                                                                                                                                                                                     | Stand                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| L-1 | JSON-Netze haben keine Zeit, keinen Zufall und kein Experiment. Ihre Besonderheit, dass eine Schaltung einen Teil einer Marke ändert, hat mit Dauer keine geklärte Bedeutung                  | für Fritsch (2025) am Text belegt (H125) |
| L-2 | Arbeiten zur Simulation mit Daten (5.3, López-Pintado u. a. 2024) setzen auf andere Prozessmodelle und auf Ereignisprotokolle. Für Petri-Netze mit Dokumenten als Marken fehlt Entsprechendes | zu prüfen                                |
| L-3 | Wo Sprachmodelle Simulationsmodelle erzeugen, fehlen die Fundstelle je Annahme, die Prüfung durch das Werkzeug und eine wiederholbare Rechnung                                                | zu prüfen                                |
| L-4 | Verfahren aus Ereignisprotokollen setzen ein Protokoll voraus. Für den Fall ohne Protokoll, mit einem Interview als Quelle, fehlt ein Verfahren mit Abgleich                                  | zu prüfen                                |

## 7 Zuordnung

| Gruppe der Fähigkeiten (`SIMULATIONSKONZEPT.md` Abschnitt 11) | Praxis                   | Befunde       | Literatur                                               |
| ------------------------------------------------------------- | ------------------------ | ------------- | ------------------------------------------------------- |
| Lauf                                                          | P-3, P-19, P-23          |               | 5.1, 5.2                                                |
| Zeit                                                          | P-3, P-5, P-8, P-9, P-18 | B-1, B-6      | Jensen und Kristensen, van der Aalst 1993, BPSim        |
| Fälle und Last                                                | P-6, P-7, P-16, P-17     | B-3, B-4      | van der Aalst 2015, López-Pintado u. a. 2024            |
| Verzweigung und Zufall                                        | P-16                     | B-2, B-5, B-7 | Ajmone Marsan u. a. 1989, López-Pintado u. a. 2024, Law |
| Ressourcen                                                    | P-4, P-12, P-17          |               | López-Pintado und Dumas 2022, Kirchdorfer u. a. 2024    |
| Verbrauch und Umwelt                                          | P-8, P-10                |               | Klessascheck u. a. 2025, Fritsch 2025                   |
| Kennzahlen                                                    | P-11, P-12               |               | van der Aalst 2015                                      |
| Experiment                                                    | P-13, P-14, P-15, P-25   | B-5           | Law, Barón-Espitia u. a. 2022                           |
| Gültigkeit                                                    | P-20, P-21, P-22, P-26   | B-8           | Sargent 2013, Camargo u. a. 2020, Rozinat u. a. 2009    |

## 8 Entscheidungen, die bei Fabian liegen

S-1 bis S-10 stehen in `SIMULATIONSKONZEPT.md` Abschnitt 12. Für die Herleitung zählen vor allem:

- **S-9:** In welches Kapitel gehört das Konzept, ist es ein eigener Beitrag oder Teil der Instanziierung, und wie formal soll es sein?
- **S-10:** Welche Fähigkeiten werden umgesetzt, welche bleiben Future Work?
- **S-3:** Verzweigung immer als Wächter über Daten. Anteile gibt es dann nur im JSON-Netz.
- **P-26:** Ereignisprotokoll als Quelle des Ist-Prozesses ist eine Richtung, noch keine Entscheidung.

## 9 Was nicht geprüft ist

- Kein Volltext außer Fritsch (2025). Seitenzahlen und Kennungen stammen aus Trefferauszügen und Verlagsseiten.
- Bei Jensen und Kristensen (2009), Camargo u. a. (2020) und Klessascheck u. a. (2025) ist die DOI nicht bestätigt und deshalb nicht genannt. Bei Law sind Auflage und Kapitel offen.
- Bei López-Pintado u. a. (2024) ist offen, ob es eine begutachtete Fassung gibt.
- Die Gruppen der Parameter in BPSim stammen aus Dritten, nicht aus der Spezifikation selbst.
- Befund B-7 ist gefolgert, nicht gemessen.

## 10 Startauftrag zum Einfügen

> Du entwickelst mit mir ein hergeleitetes Simulationskonzept für JSON-Netze für meine Dissertation. Lies zuerst `SIMULATIONSKONZEPT_GRUNDLAGEN.md` ganz, dann `SIMULATIONSKONZEPT.md`. Der Entwurf ist aus einem Werkzeug entstanden, die Herleitung fehlt. Arbeite die Kette Forschungsstand, Lücken, Ziele, Designprinzipien, Strukturelemente ab (Abschnitt 1 der Grundlagen). Beginne mit dem Forschungsstand: Lies die Quellen aus Abschnitt 5 am Volltext, ergänze die Stränge aus 5.7 und prüfe jede Angabe an der Quelle. Sage mir danach, welche der vermuteten Lücken (Abschnitt 6) sich belegen lassen und welche Anforderungen aus der Literatur in der Liste der Fähigkeiten fehlen. Halte die Regeln aus Abschnitt 1 ein. Frage mich zuerst nach S-9 (Kapitel, eigener Beitrag oder nicht, wie formal), bevor du Text für die Dissertation schreibst.
