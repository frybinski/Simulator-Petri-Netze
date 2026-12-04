# Auftrag: Petri-Netz-Simulator, Ausbaustufe C (Copilot: Vorschläge aus Netz, Interview und Worten)

**Stand:** 04.12.2026 · **Status:** vom Agenten entworfen, von Fabian am 04.12.2026 ohne Änderung freigegeben. Es gelten die Standards aus den Abschnitten 11 und 12 · **Zielgruppe:** ein Coding-Agent, der das Werkzeug weiterbaut.

Der Auftrag folgt dem Aufbau von Auftrag B (`AUFTRAG_B.md`).

**Grundlagen.**

- Auftrag A, Abschnitt 8 (Nahtstelle Copilot: Befehle als Daten, Änderungssätze mit Herkunft `llm`, Platz für eine Spalte nach UI-07), und Auftrag B, Abschnitt 8.
- `HANDOVER.md`: H120 (Festlegungen zur LLM-Stufe), H102 (Glossar mit Fundstelle), H107 (Probe und Rückfall), H137 bis H139 (Anreicherung), H145 und H146 (Geber und Kennzahl Energie), H147 bis H149 (Interview).
- `docs/INTERVIEW.md` (Leitfaden in drei Teilen) und `docs/design/probe/` (Probe zu H107).
- Fritsch (2025), Kapitel 8, verbindlich für alles, was ein Vorschlag an einem JSON-Netz ändert (wie RB-1).
- Frank, U.: Domain-Specific Modeling Languages: Requirements Analysis and Design Guidelines. Springer 2013, S. 133–157 (H100, H102).

**Nicht vorgelegen** hat weiterhin `Plan_Simulator_modular_Fassung2_2026-11-27.md`. Der Zuschnitt der Stufe ist ein Vorschlag. Der Leitfaden des Interviews ist nicht an einem Fachanwender erprobt (H147).

## 1 Kontext

Die Methode nimmt das Petri-Netz des Ist-Prozesses und ein Interview und macht daraus drei Ergebnisdokumente: ein JSON-Netz, ein Szenario sowie Sprache und Abbildung für die Fachsicht (H147). Stufe A und B haben den Simulator gebaut. Über B hinaus sind Annahmen, Anreicherung, Kennzahlen, Geber und eine Seite für das Interview entstanden (H133 bis H149), alles ohne LLM.

Was fehlt, kann ohne LLM nicht entstehen: Textantworten lesen, Begriffe benennen, aus Worten Daten, Regeln und Bilder machen, eine Änderung verstehen, die jemand in Worten sagt. Zwischen B1 (einfaches Netz) und J3 (Druckerei mit Daten) liegen genau diese Schritte: Daten je Auftrag (Frage 2.2), Regeln an Verzweigungen (2.5), Dauern aus Daten (2.4), Fachbegriffe und Bilder (1.1 bis 1.3).

Leitlinie ist die neuro-symbolische Arbeitsteilung: Das LLM schlägt vor, das Werkzeug prüft mit seinen eigenen Prüfungen, der Mensch bestätigt den Vorschlag als Ganzes. Kein Wert eines LLM wirkt ohne Prüfung und Bestätigung.

## 2 Ziel und Nicht-Ziele

**Ziel.** Ein Copilot macht aus Netz, Interview und Sätzen des Nutzers Vorschläge für Szenario, Netz, Sprache, Abbildung und Antworten des Interviews. Jeder Wert nennt seine Fundstelle. Das Werkzeug prüft den Vorschlag, zeigt ihn in der Vorschau, und der Nutzer bestätigt oder verwirft ihn als Ganzes. Der Nutzer wählt den Weg zum LLM, Cloud oder lokal. Ohne LLM bleibt das Werkzeug so nutzbar wie heute.

**Nicht-Ziele.** Kein LLM im Lauf. Kein LLM, das selbst Befehle ausführt. Keine Varianten und Experimente. Kein Backend. Einzelheiten in Abschnitt 10.

## 3 Rahmenbedingungen

R-1 bis R-9 aus Auftrag A und RB-1 bis RB-4 aus Auftrag B gelten weiter. R-3 ist durch RC-1 eingeschränkt. Hinzu kommen:

| Nr.  | Vorgabe                                                                                                                                                                                                                                                                                                                                         |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RC-1 | Ausnahme von R-3 für den Weg über die Cloud (H120): Daten verlassen den Rechner nur in einem Aufruf, dem der Nutzer vorher zugestimmt hat, und nur zum Anbieter, den er gewählt hat. Die Zustimmung gilt für genau diesen Aufruf. Alles Übrige aus R-3 bleibt: keine Analytik, keine Cookies, keine Schriften oder Skripte von fremden Servern. |
| RC-2 | Den Schlüssel für die Cloud gibt der Nutzer selbst ein. Er steht in keiner Datei, keinem Export, keinem Ereignisstrom, keinem Änderungssatz, keiner Meldung und keinem Test. Wo er bleibt, regelt EC-2.                                                                                                                                         |
| RC-3 | Das LLM steht nie im Lauf. R-4 gilt unverändert: Ein Lauf rechnet nur auf bestätigten Dateien. Eine Antwort des LLM ist nicht wiederholbar. Wiederholbar wird sie als gespeicherte Datei (H107). Tests laufen ohne Netzzugriff mit aufgezeichneten Antworten.                                                                                   |
| RC-4 | Der Aufruf ist ein Baustein am neuen Erweiterungspunkt „LLM-Anbindung“ mit Registrierung und Vertragstest (R-5). Anfrage bauen, Antwort prüfen und Vorschlag bilden gehören in Kernpakete ohne DOM, ohne Node und ohne Netzzugriff (R-2).                                                                                                       |
| RC-5 | Das LLM liefert Daten, keine Befehle. Was es liefert, ist Inhalt eines Formats, das das Werkzeug schon kennt und prüft: Szenario, Anreicherung, Änderungszeilen, JSON-Netz, Sprache, Abbildung, Interview. Neue Semantik entsteht nicht.                                                                                                        |
| RC-6 | Herkunft `llm` (FA-103) mit den Angaben zur Wiederholbarkeit: Weg, Anbieter, Modell, gesetzte Parameter, Fassung der Anfragevorlage, Anfrage und Antwort. Den Zeitpunkt setzt die Oberfläche, nicht ein Kernpaket (R-4).                                                                                                                        |
| RC-7 | Anfragevorlagen liegen als Dateien im Repository, auf Englisch (R-6), mit Fassung. Sie ändern sich nur mit H-Punkt, wie erwartete Ausgaben, weil sie die Ergebnisse bestimmen.                                                                                                                                                                  |

## 4 Begriffe

| Begriff      | Festlegung                                                                                                                                                            | Herkunft                     |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Copilot      | Der Teil des Werkzeugs, der mit einem LLM aus Text einen Vorschlag macht. Er handelt nicht selbst.                                                                    | H120, H147                   |
| Weg          | Cloud: ein Anbieter im Internet mit dem Schlüssel des Nutzers. Lokal: ein LLM auf dem Rechner des Nutzers, erreichbar unter `localhost`.                              | H120, EC-3                   |
| Anfrage      | Der vollständige Text an das LLM: Vorlage, Netz, Szenario, Interview, Sprache, Abbildung, Satz des Nutzers, soweit die Hilfe sie braucht, und das Schema der Antwort. | neu                          |
| Antwort      | Was das LLM zurückgibt. Sie wird unverändert gespeichert.                                                                                                             | neu                          |
| Vorschlag    | Ein Änderungssatz mit Herkunft `llm`, gebildet aus einer geprüften Antwort. Er wird als Ganzes bestätigt oder verworfen.                                              | FA-103, H120                 |
| Fundstelle   | Ein Wortlaut, der wörtlich in einer Beschriftung oder Kennung des Netzes, im Interview oder im Satz des Nutzers steht und einen Wert oder Begriff begründet.          | H102                         |
| Glossar      | Je Begriff Fundstelle, Entscheidung (Typ, Name einer Instanz, verworfen) und Begründung.                                                                              | H102, Frank 2013, S. 146–147 |
| Einwilligung | Die Zustimmung des Nutzers zu genau einem Aufruf über die Cloud, nachdem er Anbieter, Modell und den vollständigen Text gesehen hat.                                  | H120                         |
| Rückfall     | Scheitert ein Aufruf oder wird ein Vorschlag verworfen, ändert sich nichts. Eine Station ohne bestätigten Begriff bleibt in der Standardsprache.                      | H107                         |
| Rückfrage    | Eine Frage des Copiloten an den Nutzer, wo eine Antwort fehlt, unklar ist oder dem Netz widerspricht. Sie ändert nichts.                                              | H147                         |

## 5 Funktionale Anforderungen

### 5.1 Weg zum LLM

| Nr.   | Anforderung                                                                                                                                                                                                       |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FC-01 | Erweiterungspunkt „LLM-Anbindung“. Ein Baustein nimmt eine Anfrage und liefert den Text der Antwort oder einen Fehler mit Grund. Der Vertragstest läuft mit einem Baustein, der aufgezeichnete Antworten liefert. |
| FC-02 | Je ein Baustein für die Cloud und für lokal. Welche Schnittstellen sie bedienen, entscheidet CP0 (EC-1).                                                                                                          |
| FC-03 | Einstellungen in der Oberfläche: Weg, Adresse, Modell, für die Cloud der Schlüssel. Dazu „Verbindung prüfen“ mit einem kleinen Aufruf, über die Cloud ebenfalls erst nach Einwilligung.                           |
| FC-04 | Einwilligung je Aufruf über die Cloud: ein Dialog mit Anbieter, Adresse, Modell, Länge und vollständigem Text der Anfrage, „Senden“ und „Abbrechen“. Ohne „Senden“ geht nichts hinaus (EC-3).                     |
| FC-05 | Ein Aufruf blockiert die Oberfläche nicht und ist abbrechbar. Er hat eine Zeitgrenze (EC-9).                                                                                                                      |
| FC-06 | Scheitert ein Aufruf (keine Verbindung, Ablehnung durch den Anbieter, Zeitgrenze, Antwort in falscher Form), nennt die Meldungsleiste den Grund und nichts ändert sich. Es folgt kein zweiter Aufruf von selbst.  |

### 5.2 Antwort, Prüfung, Vorschlag

| Nr.   | Anforderung                                                                                                                                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FC-10 | Jede Anfrage verlangt eine Antwort als JSON nach einem Schema unter `docs/schemas`. Eine Antwort, die nicht passt, wird mit dem Pfad des Fehlers abgelehnt.                                                                                                  |
| FC-11 | Jeder Wert und jeder Begriff trägt eine Fundstelle. Das Werkzeug prüft, dass sie wörtlich in der Quelle steht, die sie nennt (EC-5). Ein Wert ohne gültige Fundstelle wird nicht übernommen. Die Vorschau zeigt ihn als verworfen, mit Grund (H102).         |
| FC-12 | Kennungen in einer Antwort müssen im Netz vorkommen oder ausdrücklich neu sein. Eine unbekannte Kennung führt zur Ablehnung der Antwort, wie bei der Anreicherung (H138, Festlegung 6).                                                                      |
| FC-13 | Aus der geprüften Antwort entsteht ein Änderungssatz mit Herkunft `llm` und den Angaben aus RC-6. Er geht durch `change.propose` wie eine geladene Datei: dieselben Prüfungen, dieselbe Vorschau (FA-105), Bestätigen oder Verwerfen als Ganzes, Rückgängig. |
| FC-14 | Die Vorschau zeigt je Wert die Fundstelle und ob er geschätzt ist (`estimated`), dazu die Befunde der Prüfungen auf dem Ergebnis.                                                                                                                            |
| FC-15 | Ein Vorschlag lässt sich samt Anfrage, Antwort und Herkunft als Datei sichern und ohne LLM wieder laden. Er führt dann zur selben Vorschau.                                                                                                                  |

### 5.3 Seitenleiste auf der Simulationsseite

| Nr.   | Anforderung                                                                                                                                                                                                                                                                          |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FC-20 | Eine Spalte „Copilot“ am rechten Rand der Simulationsseite (UI-07), über einen Knopf im Kopf ein- und ausgeblendet, im Basis- und im Expertenmodus (EC-15).                                                                                                                          |
| FC-21 | Ein Feld für einen Satz in Worten, etwa „ein dritter Drucker“ oder „Sonnenuntergang um 22 Uhr“. Senden macht daraus eine Anfrage mit dem aktuellen Netz und Szenario (EC-7).                                                                                                         |
| FC-22 | Ein Satz darf ändern: die Annahmen des Szenarios (Fälle, Ankünfte, Dauern, Anzahl je Ressource, Geber, Leistung), ein einfaches Netz über Änderungszeilen (FA-104) oder eine Anreicherung (H138), ein JSON-Netz nach 5.5. Er darf nichts laden, exportieren und keinen Lauf steuern. |
| FC-23 | Passt ein Satz zu nichts im Netz oder ist er mehrdeutig, antwortet der Copilot mit einer Rückfrage statt eines Vorschlags. Rückfragen und Vorschläge stehen als Verlauf in der Spalte, nur für die Sitzung (EC-6).                                                                   |
| FC-24 | Die Fundstelle eines Werts aus der Seitenleiste ist der Satz selbst oder eine Stelle in Netz oder Interview.                                                                                                                                                                         |

### 5.4 Hilfen auf der Interviewseite

| Nr.   | Anforderung                                                                                                                                                                                                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FC-30 | „Textantworten auswerten“: Der Copilot liest Textantworten und Wortlaute (`note`) und schlägt Werte für unbeantwortete feste Fragen vor, etwa eine Dauer aus „das Drucken dauert meist zwei Stunden“. Erst die Bestätigung füllt die Antworten. Eine so gefüllte Antwort zeigt, dass sie vom Copiloten kommt. |
| FC-31 | „Rückfragen“: Der Copilot vergleicht die Antworten mit dem Netz und nennt Rückfragen, wo eine Antwort fehlt, unklar ist oder dem Netz widerspricht, etwa ein Schritt im Text, den das Netz nicht hat. Je Rückfrage: Frage, Element, Grund mit Fundstelle. Sie steht bei der Frage, auf die sie sich bezieht.  |
| FC-32 | Zu Frage 2.1 (fehlender Schritt, Zweig oder Rückweg) schlägt der Copilot Änderungszeilen am Netz vor. Sie werden vor dem Anbieten geprüft: Das Netz muss wohlgeformt und ein Workflow-Netz bleiben, sonst wird der Vorschlag abgelehnt.                                                                       |
| FC-33 | Ein Interview, das außerhalb des Werkzeugs geführt wurde, lässt sich als Text einfügen (H120). Der Copilot schlägt daraus Antworten vor wie in FC-30, je Antwort mit Fundstelle im eingefügten Text. Der Text wird mit dem Interview gespeichert.                                                             |
| FC-34 | Das Format `interview` trägt dafür je Antwort die Herkunft und die Fundstelle und den eingefügten Text. Das Schema ändert sich mit Absicht und H-Punkt. Version 1 bleibt lesbar.                                                                                                                              |

### 5.5 JSON-Netz aus Netz und Interview

| Nr.   | Anforderung                                                                                                                                                                                                                                                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FC-40 | Ausgangspunkt ist das einfache Netz mit bestätigter Anreicherung, umgeschrieben mit `convert` (FB-15).                                                                                                                                                                                |
| FC-41 | Der Copilot schlägt vor: je Fallstelle ein Schema und die Daten eines Falls (aus 2.2), Anfangsmarkierung und Dokumente der Zugänge, je Verzweigung einen Wächter (aus 2.5), Verzögerungen als Ausdruck über die Daten (aus 2.4), Ressourcen als Marken mit Namen wie in J3.           |
| FC-42 | Der Vorschlag ist ein ganzes JSON-Netz (Format `json-net`, FB-13) mit Szenario (EC-11). Er wird nach FB-14 und FB-60 geprüft und bei einem Fehler mit Befund abgelehnt. Ein Ausdruck aus einem Vorschlag darf nichts nachladen; er läuft nur im Jsonnet des Werkzeugs.                |
| FC-43 | Vor dem Anbieten läuft ein Probelauf mit dem Startwert des Szenarios. Endgrund, Zahl der Fälle in der Endstelle und Zahl der gescheiterten Ausdrücke (FB-25) stehen in der Vorschau. Ein Probelauf lehnt nichts ab.                                                                   |
| FC-44 | Die Kennungen von Stellen und Transitionen bleiben, damit Sprache, Abbildung und Interview dem neuen Netz folgen (wie H138, Festlegung 1).                                                                                                                                            |
| FC-45 | Die Vorschau zeigt je Element den Unterschied zum umgeschriebenen Netz: Schema, Beschriftung, Verzögerung, mit Fundstelle. Was keine Fundstelle hat, bleibt Voreinstellung (Wächter `true`); eine solche Verzweigung entscheidet weiter die Schaltpolitik, und die Vorschau sagt das. |
| FC-46 | Bestätigen ersetzt das offene Netz. Rückgängig stellt das einfache Netz wieder her.                                                                                                                                                                                                   |

### 5.6 Umgebung und Kennzahl aus dem Interview, ohne LLM

| Nr.   | Anforderung                                                                                                                                                                                                                                     |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FC-50 | Aus Frage 1.5 (Einfluss mit Name, von, bis, Periode) wird ein Geber `daylight` (H145) im Szenario, mit einer neuen Stelle ohne Kanten im Netz. Ob ein Schritt von ihm abhängt, ist eine Änderung am Netz und kommt als Vorschlag des Copiloten. |
| FC-51 | Aus Frage 3.3 (Leistung je Transition) wird die Kennzahl `energy` (H146). Gibt es genau einen Einfluss aus 1.5, ist seine Stelle die Versorgung (`supply`); sonst bleibt sie leer und ist eine Annahme.                                         |
| FC-52 | Beides gehört zum Vorschlag aus „Vorschlag erzeugen“ (H148). Das Format `enrichment` trägt dafür `providers` und `metrics`. Das Schema ändert sich mit Absicht und H-Punkt.                                                                     |

### 5.7 Sprache und Abbildung aus Netz und Interview

| Nr.   | Anforderung                                                                                                                                                               |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FC-60 | Der Copilot schlägt Sprache und Abbildung im Format des Werkzeugs vor, mit Flächenbildern (H109). Der Vorschlag beginnt mit dem Glossar (H102).                           |
| FC-61 | Ein Begriff ohne gültige Fundstelle wird nicht übernommen. Die betroffene Station bleibt in der Standardsprache.                                                          |
| FC-62 | Geprüft wird wie bei geladenen Dateien (H51, H52, H100) und dazu wie in der Probe (H107): Ein Bild trägt nur bekannte Teile in erlaubten Tönen innerhalb der Standfläche. |
| FC-63 | Freigegeben wird an der Vorschau der Fachsicht, nicht an der Datei (Frank 2013, S. 149–150). Die Herkunft je Typ und Eintrag ist danach `llm` (H60).                      |

### 5.8 Oberfläche

| Nr.   | Anforderung                                                                                                                                                                  |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FC-70 | Alle Texte stehen in `texts.ts`, Deutsch und Englisch. Was vom LLM kommt, ist in Vorschau, Annahmen und Interview als solches gekennzeichnet.                                |
| FC-71 | Ohne eingerichteten Weg zeigt die Seitenleiste, wie man einen einrichtet. Die Hilfen der Interviewseite sind dann nicht bedienbar und sagen warum. Sonst ändert sich nichts. |

## 6 Nichtfunktionale Anforderungen

NF-01 bis NF-06 aus Auftrag A und NB-01 bis NB-03 aus Auftrag B gelten weiter. Hinzu kommen:

| Nr.   | Anforderung                                                                                                                                                                                                                                                                        |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NC-01 | Kein Aufruf ohne Handlung des Nutzers. Kein Aufruf im Hintergrund, kein Vorabruf.                                                                                                                                                                                                  |
| NC-02 | Eine Anfrage enthält nur, was die Hilfe braucht (EC-7). Kein Ereignisstrom, keine anderen Dateien.                                                                                                                                                                                 |
| NC-03 | Text aus Netz, Interview und Antwort ist Daten, nie Anweisung an das Werkzeug. Er wird nicht als HTML gesetzt. Bilder gehen nur durch die Prüfung aus H51. Eine Anweisung, die in einer Antwort des Interviews steht, kann höchstens einen Vorschlag ändern, den der Mensch sieht. |
| NC-04 | Der Bericht zu CP0 nennt je Weg die Schnittstelle, ob sie aus einer statischen Seite unter `https` erreichbar ist, was der Nutzer dafür einstellen muss, Lizenz und Zuwachs einer Bibliothek, falls eine nötig ist. Geprüft an der Dokumentation des Anbieters, mit Datum.         |
| NC-05 | Ein Vorschlag lässt sich in einem Experiment wiederholt auswerten: Zu jeder gespeicherten Antwort sind Anfrage, Vorlage mit Fassung, Weg, Modell und Parameter bekannt (RC-6).                                                                                                     |

## 7 Architektur

Neue Bausteine an bestehenden und einem neuen Erweiterungspunkt:

| Erweiterungspunkt   | Neu in Stufe C                                                    |
| ------------------- | ----------------------------------------------------------------- |
| LLM-Anbindung (neu) | Cloud, lokal, aufgezeichnet (für Tests)                           |
| Format              | gespeicherter Vorschlag mit Anfrage, Antwort und Herkunft (FC-15) |
| Prüfung             | Fundstellen (FC-11), Bildteile (FC-62)                            |

Neu ist ein Kernpaket für den Copiloten: Anfragevorlagen, Schemata der Antworten, Prüfung der Fundstellen, Bildung des Vorschlags. Es greift nicht auf das Netz zu. Die Ziele eines Änderungssatzes wachsen um Sprache, Abbildung und Interview; ein ganzes JSON-Netz wird Inhalt des Ziels Netz. Das Befehlsverzeichnis ändert sich mit Absicht und H-Punkt. Die Oberfläche bekommt Seitenleiste, Einwilligung, Einstellungen und die Hilfen der Interviewseite.

## 8 Nahtstellen für spätere Ausbaustufen

| Später                                            | Was diese Ausbaustufe dafür vorsieht                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Varianten, Experimente, Vergleich von Vorschlägen | `variants` bleibt reserviert (FA-31). Antwort 3.4 bleibt gespeichert. Ein Vorschlag trägt ein Szenario. |
| Gespräch über mehrere Runden                      | Der Verlauf der Seitenleiste ist eine Liste aus Anfrage und Antwort (FC-23).                            |
| Ergebnisse erklären („Warum wartet Auftrag 3?“)   | Kennzahlen und Ereignisstrom sind Daten. Keine Anfrage nimmt sie heute mit.                             |
| Befehle vom LLM                                   | Befehle sind Daten mit Schema (FA-101). Heute liefert das LLM nur Inhalte von Änderungssätzen (RC-5).   |
| Auswertung in Studien                             | Gespeicherte Vorschläge mit Anfrage, Antwort und Herkunft (FC-15, NC-05) sind der Datensatz.            |

## 9 Arbeitspakete und Abnahme

Reihenfolge: CP0, dann CP1 und CP2, dann CP3, dann CP4 bis CP7. CP1 braucht kein LLM und kann jederzeit kommen.

**Beispiele.** Sie liegen unter `examples/` und `tests/`, und sind Teil der Abnahme.

| Nr. | Eingang                                                                                                                                                              | Erwartung                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| C1  | B1 mit einem ausgefüllten Interview, `examples/druckfertigung.interview.json`, mit Textantworten zu 2.2, 2.4 und 2.5. Die Sätze sind erfunden und so gekennzeichnet. | Grundlage für C3 bis C5.                                                                                                 |
| C2  | Sätze für die Seitenleiste an J3: „ein dritter Drucker“, „Sonnenuntergang um 22 Uhr“, „jeder Druck braucht 300 Watt“.                                                | Je Satz ein Vorschlag, der genau diese Annahme ändert. Der Lauf danach rechnet mit dem neuen Wert.                       |
| C3  | C1 über „Textantworten auswerten“ und „Rückfragen“                                                                                                                   | Werte mit Fundstelle im Text. Eine Rückfrage zu einem Schritt, den der Text nennt und das Netz nicht hat.                |
| C4  | C1 zum JSON-Netz                                                                                                                                                     | Wohlgeformt nach FB-60. Die Prüfung entscheidet nach einem Feld des Auftrags, jeder Auftrag endet versandfertig, wie J3. |
| C5  | C1 zu Sprache und Abbildung                                                                                                                                          | Glossar mit Fundstellen, ohne Befund der Prüfungen aus FC-62, wie die Antworten der Probe H107.                          |
| C6  | Fehlerhafte Antworten: kein JSON, falsches Schema, Fundstelle nicht im Text, unbekannte Kennung, Ausdruck, der nachlädt, Bild außerhalb der Standfläche              | Je Fall Ablehnung oder verworfener Wert mit Meldung. Nichts ändert sich.                                                 |

Die Abnahme rechnet mit aufgezeichneten Antworten. Ob ein LLM die Aufgaben löst, ist damit nicht gezeigt. Dafür gibt es zu CP4 bis CP7 je eine Probe mit einem echten LLM je Weg, wie H107: Antworten unverändert gespeichert, Ergebnis im Bericht, ohne Schwelle für Erfolg.

**CP0 Erkundung der Wege.** Je Weg (Cloud, lokal) Schnittstelle, Aufruf aus der Seite unter GitHub Pages, Einstellungen beim Nutzer, Ausgabe als JSON nach Schema, nach NC-04 an der Quelle geprüft. Abnahme: ein Bericht mit Empfehlung zu EC-1. Geht ein Weg aus einer statischen Seite nicht, endet CP0 mit Bericht und Frage an Fabian.

**CP1 Umgebung und Kennzahl aus dem Interview.** FC-50 bis FC-52. Abnahme: C1 mit Antworten zu 1.5 und 3.3 ergibt nach dem Bestätigen einen Lauf mit Sonne und Energie. Die Werte sind von Hand nachgerechnet.

**CP2 LLM-Anbindung.** FC-01 bis FC-06, RC-1, RC-2. Abnahme: der Vertragstest. Im Browser: Einwilligung zeigt den Text, „Abbrechen“ sendet nichts (geprüft am Netzverkehr der Seite), der Schlüssel steht nach dem Speichern eines Vorschlags in keiner Datei.

**CP3 Antwort, Prüfung, Vorschlag.** FC-10 bis FC-15. Abnahme: C6 und ein gesicherter Vorschlag, der ohne LLM wieder geladen wird.

**CP4 Seitenleiste.** FC-20 bis FC-24, FC-70, FC-71. Abnahme im Browser an J3 mit C2.

**CP5 Hilfen auf der Interviewseite.** FC-30 bis FC-34. Abnahme im Browser an B1 mit C3.

**CP6 JSON-Netz.** FC-40 bis FC-46. Abnahme: C4, im Browser Vorschau und Rückgängig.

**CP7 Sprache und Abbildung.** FC-60 bis FC-63. Abnahme: C5, Freigabe an der Vorschau der Fachsicht im Browser.

Berichte nach CP0, nach CP3 und nach CP7, wie in Auftrag A, Abschnitt 12.

## 10 Nicht Teil des Auftrags

- Varianten, Experimente, mehrere Startwerte für unsichere Antworten (3.4, 3.5).
- Ein LLM im Lauf, ein LLM, das Befehle ausführt, Werkzeugaufrufe des LLM.
- Ergebnisse eines Laufs erklären oder Fragen dazu beantworten (L-C5).
- Gesprochene Eingabe (L-C2).
- Ein Backend, ein Dienst, der Schlüssel verwahrt, Konten.
- Ein LLM, das im Browser selbst rechnet. CP0 darf es als Weg bewerten, gebaut wird es nicht.
- Das Petri-Netz des Ist-Prozesses aus Text erzeugen. Die Methode setzt es voraus (H147).
- Kennzahlen nach Frage 3.1 ordnen.
- Weitere Geber und Kennzahlen als `daylight` und `energy`.
- Ausbau der schmalen Ansicht (H149).

## 11 Offene Entscheidungen (Fabian), mit Standard für den Agenten

| Nr.   | Frage                                                                              | Standard, bis entschieden ist                                                                                                                                                                                                 |
| ----- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-1  | Welche Anbieter für die Cloud, welche Software für lokal?                          | Cloud: Anthropic. Lokal: ein Server auf dem eigenen Rechner mit einer verbreiteten Schnittstelle, die mehrere Programme bedienen. Beides nur, wenn CP0 es aus der Seite bestätigt. Das Modell wählt der Nutzer.               |
| EC-2  | Wo bleibt der Schlüssel?                                                           | Nur im Speicher der Seite. Nach dem Neuladen ist er neu einzugeben.                                                                                                                                                           |
| EC-3  | Wann braucht es eine Einwilligung?                                                 | Bei jedem Aufruf an eine Adresse außer `localhost`, `127.0.0.1` und `[::1]`, auch beim Prüfen der Verbindung. Kein „immer erlauben“. Lokal ohne Dialog, aber mit sichtbarem Hinweis, wohin der Aufruf geht.                   |
| EC-4  | Was darf ein Vorschlag ändern?                                                     | FC-22, FC-30 bis FC-33, FC-41, FC-60. Nie den Lauf, nie Laden oder Export.                                                                                                                                                    |
| EC-5  | Wann gilt ein Wert als belegt?                                                     | Die Fundstelle steht wörtlich in der genannten Quelle; verglichen wird nach Zusammenfassen von Leerraum. Ob der Wert aus ihr folgt, entscheidet der Mensch an der Vorschau. `estimated` setzt das LLM, die Vorschau zeigt es. |
| EC-6  | Eine Anfrage je Satz oder ein Gespräch?                                            | Eine Anfrage je Satz mit dem aktuellen Stand. Folgt der Satz auf eine Rückfrage, gehen Rückfrage und Satz zusammen hinaus. Älterer Verlauf nicht.                                                                             |
| EC-7  | Was geht in eine Anfrage?                                                          | Seitenleiste: Netz, Szenario, Interview, Satz. Interviewseite: Netz, Interview. JSON-Netz: Netz, Szenario, Interview. Sprache und Abbildung: Netz, Strukturbericht, Interview. Nie Ereignisstrom oder Kennzahlen.             |
| EC-8  | Was geschieht bei einem Fehler?                                                    | FC-06: Meldung, nichts ändert sich, kein zweiter Aufruf von selbst.                                                                                                                                                           |
| EC-9  | Zeitgrenze eines Aufrufs                                                           | 300 Sekunden.                                                                                                                                                                                                                 |
| EC-10 | Welche Parameter?                                                                  | Nur die, die der Weg verlangt. Was gesetzt ist, steht in der Herkunft (RC-6).                                                                                                                                                 |
| EC-11 | Schlägt der Copilot ein ganzes JSON-Netz oder Änderungen vor?                      | Ein ganzes Netz mit Szenario (FC-42). Für JSON-Netze gibt es keine Änderungszeilen (Auftrag B, Abschnitt 10).                                                                                                                 |
| EC-12 | In welcher Sprache?                                                                | Vorlagen auf Englisch (R-6). Begriffe der Fachsicht in der Sprache des Interviews, weil die Fundstelle wörtlich darin steht. Rückfragen in der Sprache der Oberfläche.                                                        |
| EC-13 | Beginnt Stufe C vor der Abnahme von Stufe B und von H133 bis H149?                 | Ja. Die offenen H-Punkte bleiben offen.                                                                                                                                                                                       |
| EC-14 | Mit welchem Zugang ruft der Agent beim Bau ein echtes LLM auf?                     | Tests und Abnahme ohne echten Aufruf. Für die Proben stellt Fabian einen Zugang bereit, als Schlüssel in den Einstellungen der Umgebung, nie im Chat. Ohne Zugang entfallen die Proben, und der Bericht sagt das.             |
| EC-15 | Wo steht die Seitenleiste neben der Spalte für Auswahl und Vorschlag (H133, H138)? | Als eigene Spalte am rechten Rand, über einen Knopf im Kopf. Die bestehende Spalte bleibt, wie sie ist.                                                                                                                       |

## 12 Lesarten der Festlegungen

An diesen Stellen lassen Fabians Festlegungen eine Deutung offen oder widersprechen sich. Der Standard gilt, bis Fabian entscheidet.

| Nr.  | Stelle                                                                                                             | Standard                                                                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| L-C1 | H120 (01.12.): „Das Interview wird als Text eingefügt.“ H147 (04.12.): Das Interview kommt als Seite ins Werkzeug. | Beides. Die Seite ist das Interview. Ein außerhalb geführtes Interview lässt sich dort als Text einfügen (FC-33).                                                        |
| L-C2 | H147: „Änderungen per Sprache formulieren“.                                                                        | Gelesen als „in Worten, geschrieben“. Gesprochene Eingabe ist nicht Teil. Spracherkennung im Browser schickt die Aufnahme je nach Browser an einen fremden Dienst (R-3). |
| L-C3 | H120: „Ein Vorschlag wird als Ganzes bestätigt oder verworfen.“ FC-11 verwirft einzelne Werte ohne Fundstelle.     | Werte ohne Fundstelle fallen heraus, bevor der Vorschlag entsteht. Was bleibt, wird als Ganzes bestätigt oder verworfen.                                                 |
| L-C4 | H102: Freigabe „an der Vorschau der Fachsicht“.                                                                    | Gilt für Sprache und Abbildung. Für Netz, Szenario und Interview gilt die Vorschau nach FA-105.                                                                          |
| L-C5 | H147: Änderungen per Sprache „und ähnlich“.                                                                        | Nur Änderungen und Rückfragen. Fragen zum Ergebnis eines Laufs sind eine Nahtstelle (Abschnitt 8).                                                                       |

## 13 Arbeitsregeln für den Agenten

Die Regeln aus Auftrag A, Abschnitt 12, und Auftrag B, Abschnitt 13, gelten weiter. Ergänzt:

- Kein Schlüssel und keine Daten außer den Beispielen aus `examples/` in Repository, Tests, Commits oder Berichten.
- Ein echter Aufruf beim Bau nur nach EC-14 und nur mit Beispielen aus `examples/`.
- Aufgezeichnete Antworten nennen ihre Herkunft: von Hand geschrieben oder Weg, Modell und Datum des Aufrufs.
- Aussagen über Schnittstellen, Modelle und Bedingungen der Anbieter werden an deren Dokumentation geprüft, mit Datum, nicht aus dem Gedächtnis übernommen.
