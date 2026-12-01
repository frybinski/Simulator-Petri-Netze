# Auftrag: Petri-Netz-Simulator, Ausbaustufe B (JSON-Netze, Zeit und Dauer)

**Stand:** 01.12.2026 · **Status:** vom Agenten entworfen, von Fabian am 01.12.2026 ohne Änderung freigegeben. Es gelten die Standards aus den Abschnitten 11 und 12 · **Zielgruppe:** ein Coding-Agent, der das Werkzeug weiterbaut.

Der Auftrag folgt dem Aufbau des Auftrags für Ausbaustufe A (`Auftrag_Simulator_Ausbaustufe_A_2026-11-27.md`, im Folgenden „Auftrag A“).

**Grundlagen.**

- Auftrag A, vor allem Abschnitt 8 (Nahtstellen) und Abschnitt 10 (nicht Teil des Auftrags).
- Fritsch, A.: Nachhaltiges Geschäftsprozessmanagement mit JSON-Netzen. Dissertation, Karlsruher Institut für Technologie, 2025. DOI 10.5445/IR/1000178542. Im Folgenden „Quelle“. Verbindlich für JSON-Netze ist Kapitel 8. Kapitel 9 beschreibt den Editor. Es ist nicht verbindlich, liefert aber die ausführbare Form der Transitionsbeschriftung (9.4.4).
- `HANDOVER.md`, H115 bis H124 (Zeit und Dauer, Übergang zu Stufe B).

**Nicht vorgelegen** hat `Plan_Simulator_modular_Fassung2_2026-11-27.md`, auf dem Auftrag A beruht. Der Zuschnitt der Stufe in den Abschnitten 2, 9 und 10 ist deshalb ein Vorschlag.

## 1 Kontext

Die Dissertation entwickelt eine Methode, mit der aus einem einfachen Petri-Netz und einem Interview ein simulierbares höheres Petri-Netz (JSON-Netz) entsteht. Ausbaustufe A hat den Simulator für einfache Petri-Netze gebaut: Netzsicht, Fachsicht, Prüfungen, Ereignisstrom. Sie ist gebaut, aber nicht abgenommen (H124).

Ohne Daten an den Marken entscheidet der Zufall über jede Verzweigung, und kein Fall unterscheidet sich vom anderen. Ausbaustufe B führt deshalb JSON-Netze aus. Zeit und Dauer sind über Auftrag A hinaus schon gebaut (H115 bis H123). Dieser Auftrag nimmt sie nachträglich auf, damit sie Anforderungen und Abnahme haben.

## 2 Ziel und Nicht-Ziele

**Ziel.** Das Werkzeug liest ein JSON-Netz ein, prüft es, führt es nach der Schaltregel der Quelle aus und zeigt den Lauf in Netzsicht und Fachsicht. Läufe mit Zeit folgen einer festgelegten Regel. Einfache Petri-Netze laufen unverändert weiter.

**Nicht-Ziele.** Kein Editor für JSON-Netze. Keine Kennzahlen, keine Experimente, kein LLM. Keine Anbindung an fremde Systeme. Einzelheiten in Abschnitt 10.

## 3 Rahmenbedingungen

R-1 bis R-9 aus Auftrag A gelten weiter. Hinzu kommen:

| Nr.  | Vorgabe                                                                                                                                                                                                                 |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RB-1 | Die Definition der JSON-Netze ist die der Quelle, Kapitel 8. Der Agent leitet keine eigene Semantik ab. Wo die Quelle eine Lücke lässt, gilt der Standard aus Abschnitt 11. Lesarten der Quelle stehen in Abschnitt 12. |
| RB-2 | R-9 gilt unverändert: kein Code aus dem JSON-Netz-Editor, auch nicht in Auszügen. Dieselben allgemeinen Bibliotheken zu verwenden ist erlaubt.                                                                          |
| RB-3 | Bibliotheken für JSONPath, Jsonnet und JSON Schema laufen im Browser und unter Node ohne Server (R-2, R-3), rechnen deterministisch (R-4) und haben eine offene Lizenz.                                                 |
| RB-4 | Alles aus Stufe A bleibt lauffähig. Die erwarteten Läufe der einfachen Netze unter `tests/golden/` ändern sich nicht.                                                                                                   |

## 4 Begriffe

Die Definitionen sind verbindlich. Die Fundstelle nennt die Quelle.

| Begriff                 | Festlegung                                                                                                                                                            | Fundstelle            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| JSON-Dokument, Wert     | Daten im JSON-Datenmodell. Jeder Teilbaum eines JSON-Baums ist selbst ein JSON-Dokument.                                                                              | 8.3                   |
| Markierung              | Weist jeder Stelle ein Array zu, auch ein leeres.                                                                                                                     | Def. 8.5.1 (6)        |
| Marke                   | Ein Kind-Element des Wurzel-Arrays der Markierung einer Stelle.                                                                                                       | 8.5.1                 |
| Stellenschema           | Ein Schema in JSON Schema je Stelle. Die Markierung der Stelle ist immer gültig zu ihrem Schema.                                                                      | Def. 8.5.1 (3), (6)   |
| Pfadausdruck            | Ein Ausdruck in JSON Pointer. Er wählt keinen oder genau einen Wert. `key`, `parent` und `env` zerlegen ihn.                                                          | 8.4.1                 |
| Filterausdruck          | Ein Ausdruck in JSONPath. Er bildet ein JSON-Dokument auf eine Menge von Pfadausdrücken ab.                                                                           | 8.4.1                 |
| Filtertupel             | Die Beschriftung jeder Kante: Filterausdruck, Schlüsselvariable, Wertvariable, Dokumentvariable.                                                                      | Def. 8.5.1 (4)        |
| Transitionsbeschriftung | Ein logischer Ausdruck in Jsonnet über die Variablen der inzidenten Kanten.                                                                                           | Def. 8.5.1 (5), 8.4.2 |
| Konfliktfreiheit        | Zwei Pfadausdrücke stehen in Konflikt, wenn einer ein Teilpfad des anderen ist.                                                                                       | Def. 8.4.1            |
| Ordnung                 | Ordnung zweier Pfadausdrücke nach Tiefe und, im selben Eltern-Array, nach Index.                                                                                      | Def. 8.4.2            |
| Operationen             | `remove`, `insert`, `deepRemove`, `deepInsert`.                                                                                                                       | Def. 8.4.3 bis 8.4.6  |
| Belegung                | Weist Filterausdrücken Pfadausdrücke zu, Schlüsselvariablen einen String oder eine Number, Wert- und Dokumentvariablen einen JSON-Wert.                               | 8.5.2                 |
| Aktivierung             | Eine Transition ist unter einer Belegung aktiviert, wenn die sieben Bedingungen gelten.                                                                               | Def. 8.5.2            |
| Schaltregel             | Das Schalten entfernt Werte aus den Markierungen im Vorbereich und fügt Werte in die Markierungen im Nachbereich ein.                                                 | Def. 8.5.3            |
| Verzögerung             | Die Zeit, nach der das von einer Schaltung Erzeugte verfügbar ist. Schalten selbst braucht keine Zeit. Die Quelle kennt keine Zeit. Diese Festlegung stammt aus H122. | nicht in der Quelle   |

## 5 Funktionale Anforderungen

### 5.1 JSON-Daten und Operationen

| Nr.   | Anforderung                                                                                                                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-01 | Ein Kernpaket für JSON-Daten ohne Abhängigkeit vom DOM und von Node.                                                                                                                                                                              |
| FB-02 | Pfadausdrücke lesen, schreiben und anwenden. `key`, `parent`, `env` und die Konkatenation wie in 8.4.1, einschließlich des leeren Pfadausdrucks.                                                                                                  |
| FB-03 | Konfliktfreiheit und Ordnung genau nach Def. 8.4.1 und 8.4.2. Die Ordnung hängt vom Dokument ab, auf das die Pfadausdrücke angewendet werden.                                                                                                     |
| FB-04 | `remove`, `insert`, `deepRemove` und `deepInsert` genau nach Def. 8.4.3 bis 8.4.6, mit allen dort genannten Sonderfällen.                                                                                                                         |
| FB-05 | Einen Filterausdruck anwenden: Das Ergebnis ist die Menge der Pfadausdrücke in fester Reihenfolge (Reihenfolge im Dokument). Zugesagt ist der Umfang, den Exkurs 8.4.2 beschreibt: `$`, Punkt- und Klammernotation, `*`, Filter `[?(…)]` mit `@`. |
| FB-06 | Die Beispiele der Quelle sind Tests: Abbildungen 8.4 bis 8.8, die Beispiele zu Def. 8.4.1 und 8.4.2, die Auflistungen 8.3 bis 8.11.                                                                                                               |

### 5.2 Netzmodell und Format

| Nr.   | Anforderung                                                                                                                                                                                                                                                                                  |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-10 | Ein JSON-Netz hat Stellen (Kennung, Bezeichnung, Schema, Anfangsmarkierung als Array), Transitionen (Kennung, Bezeichnung, Beschriftung, wahlweise Verzögerung) und Kanten mit Filtertupel. Kanten haben kein Gewicht.                                                                       |
| FB-11 | Die Transitionsbeschriftung hat die ausführbare Form aus 9.4.4: einen Vorspann für Hilfsvariablen und Hilfsfunktionen, je Schlüssel- und Wertvariable des Nachbereichs einen Ausdruck, einen Wächter. Voreinstellung: Schlüsselvariable `"-"`, Wertvariable `{}`, Wächter `true` (EB-1).     |
| FB-12 | Gleiche Variablennamen an mehreren Kanten bedeuten denselben Wert (8.5.1). Eine Schlüssel- oder Wertvariable des Nachbereichs, die auch im Vorbereich steht, hat ihren Wert von dort. Gleiche Dokumentvariablen schränken die Belegungen ein.                                                |
| FB-13 | Ein eigenes Dateiformat `"format": "json-net"`, Fassung 1, mit Schema unter `docs/schemas`. Voreinstellung der Filterausdrücke wie im Editor: `$.*` im Vorbereich, `$` im Nachbereich (9.4.4).                                                                                               |
| FB-14 | Abgelehnt wird mit Fundstelle: ein ungültiges Schema, eine Anfangsmarkierung, die kein Array oder nicht gültig zum Schema ist, ein unlesbarer Filterausdruck, ein nicht übersetzbarer Ausdruck, eine Variable des Nachbereichs ohne Wert, ein Ausdruck für eine Variable, die es nicht gibt. |
| FB-15 | `convert` schreibt ein einfaches Petri-Netz als JSON-Netz: Kanten mit Voreinstellung, Marken als leere Objects. Das Ergebnis dient als Ausgangspunkt für die Beschriftung. Ein Netz mit Kantengewicht über 1 wird abgelehnt.                                                                 |

### 5.3 Netzkern für JSON-Netze

| Nr.   | Anforderung                                                                                                                                                                                           |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-20 | Ein Kern `json` am Erweiterungspunkt „Netzkern“. Er besteht den Vertragstest.                                                                                                                         |
| FB-21 | Der Kern nennt die Belegungen, unter denen eine Transition aktiviert ist, in fester Reihenfolge. Die Suche hat eine Grenze (EB-6). Wird sie erreicht, sagt der Kern das.                              |
| FB-22 | Aktivierung genau nach Def. 8.5.2, Bedingungen (1) bis (7). Dazu gehören die Prüfung der Folgemarkierung gegen das Schema und die Konfliktfreiheit für Stellen im Vor- und Nachbereich.               |
| FB-23 | Schalten genau nach Def. 8.5.3. Für Stellen im Vor- und Nachbereich bestimmt die Ordnung der Pfadausdrücke die Reihenfolge von Entfernen und Einfügen.                                                |
| FB-24 | Das Ergebnis einer Schaltung nennt die Belegung, je Stelle die entfernten Werte mit Pfadausdruck und die eingefügten Werte mit Pfadausdruck und Schlüssel, in der Reihenfolge der Ausführung.         |
| FB-25 | Scheitert ein Ausdruck unter einer Belegung, zum Beispiel weil ein Feld fehlt, gilt die Transition unter dieser Belegung als nicht aktiviert. Der Kern zählt solche Fälle und nennt sie.              |
| FB-26 | Das Beispiel der Quelle (Abbildungen 8.9 und 8.10) ergibt die Belegungen der Tabellen 8.2 und 8.3 und unter der ersten Belegung die Markierung der Abbildung 8.11, mit den Lesarten aus Abschnitt 12. |

### 5.4 Ablaufsteuerung und Szenario

| Nr.   | Anforderung                                                                                                                                                                            |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-30 | Die Ablaufsteuerung kennt weiterhin keine Marken (FA-11). Zählen, Hinzufügen und Entfernen von Marken gehören zum Kern und nicht mehr fest zur Schnittstelle.                          |
| FB-31 | Die Schaltpolitik wählt die Transition. Unter mehreren Belegungen wählt bei `random` der Generator gleichverteilt, bei `priority` die erste, bei `manual` der Aufrufer (EB-3).         |
| FB-32 | Ein Szenario für ein JSON-Netz nennt die Anfangsmarkierung als Arrays je Stelle. `cases` ist für JSON-Netze nicht zulässig. Ein Zugang nennt die Dokumente, die in eine Stelle kommen. |
| FB-33 | Das Ende eines Laufs folgt FA-21. Die Zahl der Marken einer Stelle ist die Länge ihres Wurzel-Arrays.                                                                                  |
| FB-34 | R-4 gilt: Die Reihenfolge der Belegungen und die Reihenfolge der Schlüssel in Objects sind festgelegt.                                                                                 |

### 5.5 Zeit und Dauer

FB-40 bis FB-43, FB-46 und FB-47 sind gebaut (H115 bis H123) und werden hier nachträglich festgeschrieben. FB-44 und FB-45 sind neu.

| Nr.   | Anforderung                                                                                                                                                                                                                        |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-40 | Die Zeit hängt an den Marken. Eine Transition schaltet ohne Zeitverbrauch. Was sie erzeugt, ist nach ihrer Verzögerung verfügbar. Der Zustand eines Laufs ist immer eine Markierung aus verfügbaren und wartenden Marken.          |
| FB-41 | Ein Lauf zählt Zeit, wenn das Netz eine Verzögerung trägt oder das Szenario Verzögerungen setzt. Sonst ist der Zeitpunkt eines Bündels seine laufende Nummer (FA-25).                                                              |
| FB-42 | Zu jedem Zeitpunkt kommt zuerst, was fällig ist: Marken, die verfügbar werden, in der Reihenfolge ihrer Schaltungen, dann Zugänge. Dann schaltet die Schaltpolitik. Kann nichts geschehen, springt die Zeit zum nächsten Ereignis. |
| FB-43 | Wie viele Schaltungen einer Transition zugleich ausstehen, bestimmt allein das Netz, etwa über eine Stelle mit einer Marke je Bediener.                                                                                            |
| FB-44 | Der Kern nennt die Verzögerung je Schaltung. In einem JSON-Netz ist sie eine ganze Zahl ab 0 oder ein Ausdruck über die Belegung, der eine solche Zahl liefert (EB-4).                                                             |
| FB-45 | Eine Transition mit Verzögerung fügt in einem JSON-Netz nur ganze Marken ein (Filterausdruck `$`). Sonst wird das Netz abgelehnt. Grund: Bis das Erzeugte verfügbar ist, kann sich der gewählte Pfad verschoben haben (EB-4).      |
| FB-46 | Die Sichten zeigen je ausstehender Schaltung einen Balken und in der Leiste die Zeit. Beim Abspielen ist ein Takt ein Zeitpunkt. Der Schritt-Knopf nimmt ein Bündel.                                                               |
| FB-47 | Ein Schritt zurück nimmt auch die Zeit, die wartenden Marken und einen Zugang zurück.                                                                                                                                              |

### 5.6 Ereignisstrom

| Nr.   | Anforderung                                                                                                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FB-50 | Für JSON-Netze gibt es Fassung 2 des Ereignisstroms. Fassung 1 bleibt für einfache Netze und bleibt lesbar.                                                                                                  |
| FB-51 | Der Kopf nennt die Anfangsmarkierung als Arrays. `start` nennt die Belegung und je Stelle die entfernten Werte mit Pfadausdruck. `end` nennt je Stelle die eingefügten Werte mit Pfadausdruck und Schlüssel. |
| FB-52 | Jede Markierung folgt allein aus Kopf und Bündeln (FA-44), durch Anwenden der Operationen in der Reihenfolge der Einträge.                                                                                   |
| FB-53 | Gleitkommazahlen sind zugelassen (FA-40 schloss sie für Stufe A aus). Die Schreibweise von Zahlen und die Reihenfolge der Schlüssel sind festgelegt, sodass gleiche Läufe byteweise gleiche Dateien ergeben. |

### 5.7 Prüfungen und Kommandozeile

| Nr.   | Anforderung                                                                                                                                                                                                                                                                                                 |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-60 | Eine Prüfung für JSON-Netze meldet alles aus FB-14 als Befunde mit den betroffenen Elementen.                                                                                                                                                                                                               |
| FB-61 | Soundness und Beschränktheit werden für JSON-Netze nicht angeboten. Die Oberfläche sagt warum: Die Quelle (12.4.2) nennt formale Eigenschaften von JSON-Netzen als offen und verweist darauf, dass Erreichbarkeit für höhere Petri-Netze mit baumartigen Daten ohne Einschränkungen nicht entscheidbar ist. |
| FB-62 | `validate`, `run`, `batch` und `convert` arbeiten mit JSON-Netzen.                                                                                                                                                                                                                                          |

### 5.8 Netzsicht

| Nr.   | Anforderung                                                                                                                                                                               |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FB-70 | Eine Stelle zeigt die Zahl ihrer Marken. Die Auswahl eines Elements zeigt seine Beschriftung: Markierung und Schema einer Stelle, Beschriftung einer Transition, Filtertupel einer Kante. |
| FB-71 | Schalten von Hand: Die Oberfläche listet die Belegungen, unter denen eine Transition aktiviert ist, mit den Werten der Variablen. Der Nutzer wählt eine.                                  |
| FB-72 | Der Reiter „Ereignisse“ zeigt je Schaltung die Belegung und die geänderten Werte.                                                                                                         |
| FB-73 | Die Textalternative (NF-05) nennt je Stelle die Zahl der Marken.                                                                                                                          |

### 5.9 Fachsicht

| Nr.   | Anforderung                                                                                            |
| ----- | ------------------------------------------------------------------------------------------------------ |
| FB-80 | Die Strukturanalyse arbeitet auf der Netzstruktur wie in Stufe A. Jede Kante zählt als Gewicht 1.      |
| FB-81 | Die Objekte der Fachsicht sind die Marken. Der Zustand einer Stelle ist die Zahl ihrer Marken.         |
| FB-82 | Ändert eine Schaltung nur Substrukturen, wandert kein Objekt. Die Station zeigt sich in Arbeit (EB-7). |
| FB-83 | Die Auswahl eines Bildes zeigt die Daten der Marken der zugehörigen Stelle.                            |

## 6 Nichtfunktionale Anforderungen

NF-01 bis NF-06 aus Auftrag A gelten weiter. Hinzu kommen:

| Nr.   | Anforderung                                                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NB-01 | Was die Quelle nicht festlegt und Abschnitt 11 nicht entscheidet, wird abgelehnt und nicht geraten.                                                           |
| NB-02 | Ein Schritt in einem JSON-Netz mit 50 Knoten und 200 Marken je Stelle hat keine spürbare Wartezeit. Die Suche nach Belegungen blockiert die Oberfläche nicht. |
| NB-03 | Der Bericht zu BP0 nennt je Bibliothek Lizenz, Pflegestand und Zuwachs der ausgelieferten Anwendung.                                                          |

## 7 Architektur

Neue Bausteine an den bestehenden Erweiterungspunkten:

| Erweiterungspunkt | Neu in Stufe B                            |
| ----------------- | ----------------------------------------- |
| Netzkern          | `json`                                    |
| Format            | `json-net`                                |
| Prüfung           | Wohlgeformtheit eines JSON-Netzes (FB-60) |

Neu ist ein Kernpaket für JSON-Daten (5.1). Die Schnittstelle des Kerns wächst um die Darstellung der Marken (FB-30) und um die Wahl der Belegung (FB-31). Die Quelle nennt in 9.2 die Sprachen, die der Editor über Bibliotheken einbindet: JSONPath, JSON Pointer, JSON Schema, Jsonnet. Welche Bibliotheken dieses Werkzeug nimmt, entscheidet BP0 nach RB-3.

## 8 Nahtstellen für spätere Ausbaustufen

| Später                                       | Was diese Ausbaustufe dafür vorsieht                                                             |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Kennzahlen, Varianten, Experimente           | Unverändert die Felder `metrics` und `variants`. Die Belegung im Ereignis trägt die Daten dafür. |
| Umgebung, Pull- und Push-Stellen (9.5.4)     | Unverändert das Feld `providers`.                                                                |
| Copilot, Sprache und Abbildung aus einem LLM | Unverändert Befehle als Daten, Änderungssätze, Herkunft je Eintrag.                              |
| Mehrere Werte je Kante (12.4.2)              | Das Ergebnis einer Schaltung ist je Stelle eine Liste (FB-24).                                   |
| Nebenläufiges Schalten (11.2.3)              | Keine Vorkehrung. Die Ablaufsteuerung schaltet eine Transition je Bündel.                        |

## 9 Arbeitspakete und Abnahme

Reihenfolge: BP0, BP1, BP2, BP3, BP4, dann BP5 und BP6.

**Beispiele.** Sie liegen unter `examples/` und sind Teil der Abnahme.

| Nr.   | Netz                                                                                                                               | Erwartung                                                                                                                                            |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| J1    | Lieferung vorbereiten, das Netz der Abbildungen 8.9 und 8.10                                                                       | FB-26                                                                                                                                                |
| J2    | Zwei kleine eigene Netze: eine Substruktur löschen, eine Substruktur einfügen (nach 11.2.3, SMP 1 und SMP 2)                       | Die Marke bleibt in ihrer Stelle. Nur die Substruktur ändert sich.                                                                                   |
| J3    | Die Druckerei als JSON-Netz: Aufträge und Teile als Dokumente, Drucker als Marken mit Namen, Verzögerungen wie in `druckerei.json` | Die Prüfung entscheidet nach einem Feld des Teils und nicht nach Zufall. Jeder Auftrag endet versandfertig. Die Fachsicht zeigt dieselben Stationen. |
| B1–B8 | Die Beispiele aus Auftrag A                                                                                                        | unverändert                                                                                                                                          |

**BP0 Erkundung der Bibliotheken.** Je Sprache (JSONPath, Jsonnet, JSON Schema) eine Wahl mit Begründung nach RB-3 und NB-03, an der Quelle geprüft. Abnahme: Die Auflistungen 8.3 bis 8.11 und das Beispiel der Abbildung 8.4 liefern im Browser und unter Node dasselbe Ergebnis. Findet sich für eine Sprache keine geeignete Bibliothek, endet BP0 mit einem Bericht und einer Frage an Fabian.

**BP1 JSON-Daten und Operationen.** FB-01 bis FB-06. Abnahme: die Tests aus FB-06.

**BP2 Netzmodell, Format, Prüfung.** FB-10 bis FB-15, FB-60. Abnahme: J1 bis J3 werden gelesen und geschrieben. Zu jedem Fall aus FB-14 gibt es ein abgelehntes Netz mit Meldung.

**BP3 Netzkern.** FB-20 bis FB-26. Abnahme: der Vertragstest und FB-26 an J1.

**BP4 Ablaufsteuerung, Szenario, Zeit, Ereignisstrom, Kommandozeile.** FB-30 bis FB-53, FB-61, FB-62. Abnahme: erwartete Läufe für J1 bis J3 unter `tests/golden/`. Die Markierung nach jedem Bündel folgt aus dem Strom allein. Die erwarteten Läufe von B1 bis B8, der Druckerei und der Sortierhalle sind byteweise unverändert.

**BP5 Netzsicht.** FB-70 bis FB-73. Abnahme im Browser an J1: Belegung von Hand wählen, schalten, Markierung ansehen.

**BP6 Fachsicht.** FB-80 bis FB-83. Abnahme im Browser an J3.

Berichte nach BP0, nach BP4 und nach BP6, wie in Auftrag A, Abschnitt 12.

## 10 Nicht Teil des Auftrags

- Kennzahlen wie Durchlaufzeit, Varianten, Experimente über `batch` hinaus.
- Anbindung an ein LLM, Copilot, Interview.
- Zeichnen und Beschriften von JSON-Netzen in der Oberfläche. Der Reiter „Änderungen“ bleibt bei einfachen Netzen.
- Lesen der Dateien, die der Editor exportiert (EB-5).
- Pull- und Push-Stellen, Konfigurationen, Assistenzmodus und Formulare des Editors (9.5).
- Mehrere Werte je Kante und nebenläufiges Schalten (12.4.2, 11.2.3).
- Formale Analyse von JSON-Netzen.
- Verzögerungen aus einer Verteilung, Kalender.

## 11 Offene Entscheidungen (Fabian), mit Standard für den Agenten

| Nr.   | Frage                                                                                                                                                                         | Standard, bis entschieden ist                                                                              |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| EB-1  | Die Definition beschriftet eine Transition mit einem logischen Ausdruck, der Werte für Variablen des Nachbereichs nur über Gleichungen festlegt. Welche Form wird ausgeführt? | Die dreiteilige Form des Editors (FB-11). Ein Netz mit nur einem logischen Ausdruck ist nicht ausführbar.  |
| EB-2  | Gilt das Stellenschema für die Markierung oder für die einzelne Marke?                                                                                                        | Für die Markierung, also das Array (Def. 8.5.1).                                                           |
| EB-3  | Wer wählt unter mehreren Belegungen?                                                                                                                                          | FB-31                                                                                                      |
| EB-4  | Wo steht die Verzögerung in einem JSON-Netz, darf sie von Daten abhängen, und was gilt für verzögertes Einfügen in bestehende Marken?                                         | FB-44 und FB-45                                                                                            |
| EB-5  | Soll der Simulator die Dateien des Editors lesen?                                                                                                                             | Nein. Die Quelle legt das Dateiformat nicht fest. Ein Leser entsteht erst, wenn Beispieldateien vorliegen. |
| EB-6  | Grenze für die Suche nach Belegungen                                                                                                                                          | 10 000 geprüfte Kombinationen je Transition und Schritt                                                    |
| EB-7  | Wie zeigt die Fachsicht eine Schaltung, die nur eine Substruktur ändert?                                                                                                      | FB-82                                                                                                      |
| EB-8  | Umfang und Dialekt von JSONPath                                                                                                                                               | FB-05. Der Dialekt der gewählten Bibliothek wird in `docs/FORMATS.md` beschrieben.                         |
| EB-9  | Beginnt Stufe B vor der Abnahme von Stufe A?                                                                                                                                  | Ja. Die offenen H-Punkte aus Stufe A bleiben offen.                                                        |
| EB-10 | Gehören Kennzahlen wie die Durchlaufzeit schon in Stufe B?                                                                                                                    | Nein (Abschnitt 10).                                                                                       |

## 12 Lesarten der Quelle

An diesen Stellen stimmt die Quelle nicht mit sich überein oder lässt eine Deutung offen. Der Standard gilt, bis Fabian entscheidet.

| Nr. | Stelle                                                                                                                                                                                                                                                                                                                           | Standard                                                                                                                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| L-1 | Abbildung 8.10 verlangt `orderItemOut.qty >= 1`. Die Tabellen 8.2 und 8.3 und der Text nennen aber drei Belegungen, von denen zwei die ausgehende Menge 0 haben.                                                                                                                                                                 | J1 prüft `orderItemIn.qty >= 1`. So ergeben sich die drei Belegungen der Tabellen, und es passt zur Erläuterung im Text.                                                                                                                                                                   |
| L-2 | Abbildung 8.10 nennt `orderItem.name`. Eine Variable `orderItem` gibt es an keiner Kante.                                                                                                                                                                                                                                        | Gelesen als `orderItemIn.name`.                                                                                                                                                                                                                                                            |
| L-3 | Def. 8.5.2 (3) belegt die Wertvariable im Vorbereich mit dem Pfadausdruck der Kante vom Nachbereich.                                                                                                                                                                                                                             | Gelesen als Pfadausdruck der Kante im Vorbereich.                                                                                                                                                                                                                                          |
| L-4 | Der Text zu Abbildung 8.9 vertauscht die Stellen für Lager und Lieferung.                                                                                                                                                                                                                                                        | Es gelten die Abbildungen.                                                                                                                                                                                                                                                                 |
| L-5 | Def. 8.4.4 (1), letzter Fall, schreibt das Ergebnis ohne das erste Element des Arrays.                                                                                                                                                                                                                                           | Gelesen als Anhängen an das vollständige Array, wie der Satz davor es sagt.                                                                                                                                                                                                                |
| L-6 | Def. 8.5.2 (1) verlangt auch für jede Kante im Nachbereich mindestens einen Pfadausdruck. Eine Transition, die in eine bestehende Marke einfügt, ist also ohne diese Marke nicht aktiviert.                                                                                                                                      | So umgesetzt.                                                                                                                                                                                                                                                                              |
| L-7 | Nach Def. 8.5.2 (7) ist eine Transition nicht aktiviert, wenn die Pfadausdrücke der beiden Kanten zu einer Stelle in Konflikt stehen. Im Beispiel der Abbildung 8.10 sind das `/0/items/0` und `/0/items`, nach Def. 8.4.1 ein Konflikt. Die Quelle lässt die Transition dennoch schalten (Abbildung 8.11). Nachgetragen in BP1. | Verglichen wird der Pfadausdruck des entfernten Werts mit dem des eingefügten Werts, also mit Pfadausdruck und Schlüssel der Kante im Nachbereich zusammen. Gleiche Pfadausdrücke sind kein Konflikt. So schaltet das Beispiel, und Einfügen in einen entfernten Wert bleibt ein Konflikt. |
| L-8 | Der Text zu Def. 8.4.2 nennt `/1/name` von höherer Ordnung als `/0/name` in einem Array. Nach Regel (3) der Definition haben beide dieselbe Ordnung, weil ihre Eltern verschieden sind. Nachgetragen in BP1.                                                                                                                     | Es gilt die Definition.                                                                                                                                                                                                                                                                    |

## 13 Arbeitsregeln für den Agenten

Die Regeln aus Auftrag A, Abschnitt 12, gelten weiter. Ergänzt:

- Die Quelle ist verbindlich. Eine Abweichung, auch eine Einschränkung, ist ein H-Punkt mit Fundstelle.
- Die Quelle steht unter der Lizenz CC BY-SA 4.0. Tests und Beispiele, die ihre Abbildungen nachbauen, nennen sie als Herkunft.
