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

**Regeln, damit es nicht so bleibt.**

| Nr. | Regel                                                                                                                                                                                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Z-1 | Abgenommen wird an drei Prozessen aus drei Bereichen: der Druckerei (Fertigung), der Sortierhalle (Logistik) und einem **zurückgehaltenen Prüfbeispiel** ohne Fertigung, etwa einem Büro- oder Dienstleistungsprozess aus der Fallstudie. |
| Z-2 | Das Prüfbeispiel (Netz und Interview) liefert Fabian. Kein Agent sieht es beim Bauen. Es kommt erst zur Abnahme ins Repository. Was an ihm scheitert, wird im Werkzeug behoben, nicht im Beispiel.                                        |
| Z-3 | Im Code der Pakete steht kein Begriff eines Beispiels. Aus `daylight` wird ein Zeitfenster mit dem Namen, den das Szenario ihm gibt. Ein Test sucht die Wörter der Beispiele im Code, wie heute schon deutsche Sätze in Komponenten.      |
| Z-4 | Jede neue Funktion hat ab jetzt einen Test an zwei Beispielen aus verschiedenen Bereichen. Für die Sortierhalle entstehen dazu ein Interview und Annahmen.                                                                                |
| Z-5 | Was ein Prozess nicht hat, darf fehlen: Der Weg aus Abschnitt 2 geht auch ohne Ressourcen, ohne Zeit, ohne Einfluss von außen und ohne eigene Kennzahl.                                                                                   |
| Z-6 | Vorlagen für das Sprachmodell nennen kein Beispiel aus den drei Prozessen. Ein Beispiel in einer Vorlage stammt aus einem vierten, erfundenen Bereich.                                                                                    |

## 4 Was dazugehört und was nicht

**Gehört dazu:** der Weg aus Abschnitt 2 an den drei Prozessen aus Abschnitt 3; der Rest von Auftrag C (Änderungen am Netz in Worten, Hilfen im Interview, JSON-Netz, Sprache und Bilder); der Betrieb auf dem Server der Gruppe mit dem dortigen Sprachmodell; je Vorschlag die Angaben zur Wiederholbarkeit.

**Gehört nicht dazu:** ein Editor zum freien Zeichnen von Netzen; ein eigenes Backend, Konten, gemeinsames Arbeiten; die selbsttätige Suche nach der besten Variante; die formale Analyse von JSON-Netzen; gesprochene Eingabe; der Ausbau der schmalen Ansicht.

## 5 Abnahme

1. Fabian geht den Weg W-1 bis W-8 am Prüfbeispiel auf dem Server der Gruppe, ohne eine Datei zu bearbeiten. Was er dabei nicht ohne Hilfe schafft, ist ein Mangel.
2. Derselbe Weg läuft an Druckerei und Sortierhalle als Test mit aufgezeichneten Antworten des Sprachmodells.
3. Der Test aus Z-3 ist grün.
4. Die offenen Punkte aus `HANDOVER.md` sind gesichtet: unstrittig, falsch oder von Fabian entschieden.

## 6 Offene Fragen an Fabian

| Nr. | Frage                                                                                                                       | Vorschlag                                                                                                                              |
| --- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Q-1 | Welcher Prozess wird das Prüfbeispiel, und wann liegt er vor?                                                               | Ein Prozess aus der Fallstudie der Dissertation, ohne Fertigung. Bis dahin gilt Z-2 mit der Sortierhalle als zweitem Beispiel.         |
| Q-2 | Gehören viele Läufe je Szenario mit Mittelwert und Spanne zu „vollständig“ (im Mockup: 200 Läufe)?                          | Ja, in kleiner Form. Ein einzelner Lauf mit Zufall ist ein Einzelfall (H141); `batch` rechnet viele Läufe schon auf der Kommandozeile. |
| Q-3 | Gehören Zielwerte („Ziel 90 verfehlt“) und Verläufe über die Zeit aus dem Mockup dazu?                                      | Nein, das sind Wünsche für danach.                                                                                                     |
| Q-4 | Muss der Weg auch mit dem lokalen Sprachmodell der Gruppe gelingen, oder genügt für die Abnahme ein größeres aus der Cloud? | Mit dem der Gruppe. Reicht es nicht, ist das ein Ergebnis und kommt in den Bericht.                                                    |
