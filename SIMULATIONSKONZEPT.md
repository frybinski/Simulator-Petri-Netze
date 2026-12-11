# Simulationskonzept für JSON-Netze

**Stand:** 11.12.2026 · **Status:** vom Agenten entworfen, zur Freigabe durch Fabian. Streichen und ergänzen erwünscht · Die Abschnitte 2 bis 8 beschreiben das Konzept ohne Bezug auf das Werkzeug. Abschnitt 9 sagt, was davon gebaut ist. Abschnitt 10 nennt, was Fabian entscheiden muss.

## 1 Zweck

Eine Simulation beantwortet eine Frage der Form „Wie verhält sich der Prozess unter diesen Annahmen?“ in Zahlen: Zeit, Last, Verbrauch. Sie spielt dazu ein JSON-Netz über die Zeit ab und misst, was geschieht.

JSON-Netze nach Fritsch (2025, Def. 8.5.1) kennen keine Zeit, keinen Zufall und kein Experiment. Das Konzept ergänzt genau das. Die Definition des Netzes bleibt unberührt: Alles, was die Simulation braucht, steht neben dem Netz oder als Regel im Lauf.

Eine Simulation ist kein Beweis. Sie sagt, was unter den Annahmen in den gerechneten Läufen geschah, nicht was in jedem Lauf gilt. Sie sucht auch nicht selbst nach der besten Variante.

## 2 Leitgedanke: Netz, Szenario, Lauf, Experiment

| Begriff        | sagt                                         | enthält                                                                                                                                |
| -------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Netz**       | was geschehen kann                           | Stellen mit Schema, Kanten mit Filter, Transitionen mit Wächter und Ausdrücken. Regeln über die Daten eines Falls oder einer Ressource |
| **Szenario**   | unter welchen Annahmen                       | Fälle und Ankünfte, Ressourcen, Parameter (Dauern, Anteile, Leistungen), Kalender, Verteilungen, Startwert des Zufalls, Ende           |
| **Lauf**       | was geschehen ist                            | den Ereignisstrom: jede Schaltung, jede Ankunft, jeden Wechsel der Umwelt, mit Zeit                                                    |
| **Experiment** | was sich daraus über den Prozess sagen lässt | mehrere Szenarien, je Szenario mehrere Läufe, Kennzahlen und ihr Vergleich                                                             |

Ein Lauf ist durch Netz, Szenario und Startwert vollständig bestimmt. Dieselbe Eingabe gibt denselben Ereignisstrom.

**Zuordnungsregel.** Sie entscheidet, wohin etwas Neues gehört, und verhindert Sonderlösungen.

1. Hängt es vom einzelnen Fall oder von der einzelnen Ressource ab, steht es im **Netz**, als Regel über Daten.
2. Ist es eine Größe, die ein Mensch als Annahme ändern will, oder liegt es außerhalb des Prozesses, steht es im **Szenario**.
3. Gilt es für jedes Netz gleich, ist es eine **Regel des Laufs**.

Beispiel Arbeitszeit. Welche Schritte von ihr abhängen, sagt das Netz: Sie lesen die Stelle „Arbeitszeit“. Wann Arbeitszeit ist, sagt das Szenario. Dass begonnene Arbeit außerhalb ruht, ist eine Regel des Laufs, die das Szenario einschaltet.

## 3 Zustand und Ablauf eines Laufs

**Zustand.** Ein Lauf ist zu jedem Zeitpunkt beschrieben durch vier Dinge: die verfügbare Markierung, die wartenden Marken mit dem Zeitpunkt, ab dem sie verfügbar sind, die Zeit und den Zustand des Zufallsgenerators. Mehr gibt es nicht. Deshalb lässt sich jeder Schritt zurücknehmen.

**Zeit an den Marken.** Eine Schaltung geschieht in einem Augenblick. Sie entfernt ihre Marken sofort. Was sie erzeugt, wird erst nach ihrer Dauer verfügbar. Bis dahin sind Fall und Ressource gebunden. Nichts ist „in“ einer Transition, der Zustand bleibt eine Markierung.

**Sofort schalten.** Was schalten kann, schaltet, ohne zu warten. Die Zeit schreitet nur fort, wenn jetzt nichts geschehen kann.

**Reihenfolge in einem Zeitpunkt.** Ein Schritt des Laufs ist genau ein Ereignis, in dieser Rangfolge:

1. Wartende Marken, die fällig sind, werden verfügbar.
2. Ein Kalender wechselt: Eine Stelle der Umwelt wird gefüllt oder geleert.
3. Ein Fall kommt an.
4. Eine aktivierte Transition schaltet (Auswahl nach Abschnitt 5).
5. Kann nichts davon geschehen, springt die Zeit zum nächsten Zeitpunkt aus 1 bis 3.

**Ende.** Ein Lauf endet _abgeschlossen_ (alle Fälle sind am Ende), _tot_ (Fälle sind offen, und nichts kann mehr geschehen) oder an einer _Grenze_ (Höchstzahl an Schaltungen).

**Zeit als ganze Zahl.** Die Zeit zählt in ganzen Einheiten (Minuten, Stunden oder Tage). So rechnet jeder Rechner dasselbe.

**Besonderheit der JSON-Netze.** Eine Schaltung kann einen Teil einer Marke ändern, ohne dass die Marke wandert. Mit Dauer gibt es dafür keine klare Bedeutung: Die Stelle im Dokument kann sich bis zum Ende verschoben haben. Regel: Eine Transition mit Dauer nimmt und erzeugt ganze Marken.

## 4 Zeit: Dauer, Arbeit und Kalender

**Dauer.** Die Dauer einer Schaltung ist der Wert eines Ausdrucks beim Beginn, eine ganze Zahl ab 0. Der Ausdruck darf drei Dinge lesen: die Bindung (Daten des Falls und der Ressource), die Parameter des Szenarios und einen gezogenen Wert (Abschnitt 5). Eine feste Dauer ist der einfachste Fall.

**Kalender.** Ein Kalender ist eine Menge von Zeitfenstern, die sich nach einer Periode wiederholt. Er hängt an einer Stelle der Umwelt: Die Stelle hält ihre Marken, solange ein Fenster offen ist, sonst ist sie leer. Schaltungen lesen diese Stelle nur. Ein Schritt, der sie liest, kann also nur in einem offenen Fenster beginnen.

**Arbeit ruht.** Ein Kalender sagt außerdem, ob begonnene Arbeit außerhalb seiner Fenster ruht.

- Ohne Ruhen läuft Begonnenes weiter (ein Druck nach Sonnenuntergang). Ende = Beginn + Dauer.
- Mit Ruhen ist die Dauer Arbeit, die nur in offenen Fenstern vorangeht. Das Ende ist der früheste Zeitpunkt, bis zu dem die offene Zeit seit dem Beginn die Arbeit erreicht. Fall und Ressource bleiben über die Pause gebunden.

Sonne, Schicht, Öffnungszeit und Lieferfenster sind derselbe Baustein mit anderem Namen.

## 5 Zufall und Auswahl

**Grundsatz.** Die Ausdrücke des Netzes sind frei von Zufall. Aller Zufall kommt aus dem Generator des Laufs, ist im Szenario als Annahme genannt und erreicht das Netz nur als Wert.

| Quelle des Zufalls    | wann gezogen                | wie es das Netz erreicht            |
| --------------------- | --------------------------- | ----------------------------------- |
| Ankünfte              | beim Bilden des Szenarios   | als Zeitpunkte der Ankünfte         |
| Daten eines Falls     | wenn der Fall entsteht      | als Felder im Dokument des Falls    |
| Dauer einer Schaltung | beim Beginn                 | als Wert im Ausdruck der Dauer      |
| Auswahl               | wenn mehreres schalten kann | als gewählte Transition und Bindung |

**Verzweigungen** gibt es in drei Arten. _Nach Daten:_ Ein Wächter liest den Fall, der Zufall steckt dann in den Daten des Falls. _Nach Anteilen:_ Gewichte an den Transitionen, eine Annahme des Szenarios. _Von Hand:_ Ein Mensch wählt.

**Wer zuerst.** Warten mehrere Fälle auf eine Ressource, entscheidet eine Regel: der Reihe nach, nach einem Vorrang aus den Daten des Falls oder zufällig.

**Startwert.** Jede Quelle zieht aus einer eigenen Folge, die aus dem Startwert abgeleitet ist. Ändert eine Variante eine Annahme, verschieben sich die Ziehungen der anderen Quellen nicht. Basis und Variante sehen dann dieselben Ankünfte und dieselben Fälle, und ihr Unterschied kommt aus der Annahme.

## 6 Fälle, Ressourcen, Umwelt und Parameter als Daten

Hier liegt der Vorteil der JSON-Netze für die Simulation: Was im einfachen Netz eine namenlose Marke ist, ist hier ein Dokument.

- **Fall.** Ein Dokument mit einer laufenden Nummer und Feldern. Die Nummer führt parallele Zweige wieder zusammen und macht den Fall im Ereignisstrom verfolgbar.
- **Ressource.** Ein Dokument auf einer Ressourcenstelle, mit Namen und bei Bedarf weiteren Feldern (Qualifikation, Geschwindigkeit). Ein Schritt nimmt die Ressource beim Beginn und gibt sie am Ende zurück. Welche Ressource zu welchem Fall passt, sagt ein Wächter über beide.
- **Umwelt.** Eine Stelle, die ein Kalender füllt und leert. Sie wird nur gelesen.
- **Parameter.** Ein Dokument des Szenarios, das jeder Ausdruck lesen kann. Eine Zahl, die in einem Ausdruck vorkommt, steht dort unter einem Namen und bleibt so eine Annahme, die eine Variante ändern kann (`fall.seiten * parameter.minuten_je_seite`).

## 7 Beobachten: Ereignisstrom und Kennzahlen

Der Lauf schreibt nur den Ereignisstrom. Jede Kennzahl ist eine Funktion von Ereignisstrom und Netz. Im Lauf selbst wird nichts gezählt. Ein gesicherter Strom lässt sich deshalb neu auswerten, und eine neue Kennzahl braucht keine neuen Läufe.

- **Je Lauf:** Dauer des Laufs, Fälle hinein und heraus, mittlere Durchlaufzeit, Wartende je Stelle (im Mittel und höchstens).
- **Je Ressource:** Auslastung, gemessen über die Zeit, in der die Ressource arbeiten kann.
- **Verbrauch:** eine Größe je Schritt mal Arbeitszeit (Leistung mal Zeit gibt Energie), auf Wunsch getrennt nach der Zeit, in der eine Stelle der Umwelt leer ist (Netzstrom ohne Sonne).
- **Je Fall** (über die Nummer des Falls): Durchlaufzeit jedes Falls, ihre Verteilung und der Anteil der Fälle innerhalb eines Zielwerts („90 % in 24 Stunden“).

## 8 Experiment: wiederholen und vergleichen

- **Feste Last.** Ein Lauf rechnet eine bestimmte Menge von Fällen: die am Anfang und die Ankünfte über eine Zahl von Perioden. Er endet, wenn sie abgearbeitet sind. Einen eingeschwungenen Dauerbetrieb mit Anlaufphase betrachtet das Konzept nicht.
- **Wiederholung.** Je Szenario mehrere Läufe mit aufeinanderfolgenden Startwerten. Je Kennzahl der Mittelwert und die Spanne, in der 8 von 10 Läufen liegen.
- **Variante.** Ein Szenario mit Namen, das sich von der Basis in genannten Annahmen unterscheidet. Es rechnet mit denselben Startwerten wie die Basis.
- **Urteil.** Eine Variante gilt als anders, wenn ihr Mittelwert um mindestens 3 % abweicht und außerhalb der Spanne der Basis liegt. Sonst steht die Zahl da, aber ohne Urteil: Ein weiterer Lauf der Basis hätte sie auch ergeben können.
- **Herkunft.** Jede Annahme trägt, woher sie stammt: gesagt (mit Fundstelle im Interview), geschätzt (vom Sprachmodell) oder gemessen. Ein Ergebnis ist nur so gut wie die schwächste Annahme, die es bestimmt.
- **Prüfung des Simulators.** Gleiche Eingabe gibt gleichen Strom, auch auf anderen Rechnern. Kleine Netze sind von Hand nachgezählt. Erwartete Ströme sind als Dateien hinterlegt.

## 9 Stand im Werkzeug

| Baustein                         | heute                                                                           | Lücke gegenüber dem Konzept                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Zustand, Reihenfolge, Ende (3)   | gebaut wie beschrieben, mit Schritt zurück                                      | keine                                                                                                  |
| Dauer (4)                        | feste ganze Zahl je Transition, oder im JSON-Netz ein Ausdruck über die Bindung | keine gezogene Dauer; eine Dauer in einem Ausdruck ist keine Annahme mehr (H173)                       |
| Kalender (4)                     | ein Fenster je Periode (`daylight`), Arbeit ruht auf Wunsch (H179)              | mehrere Fenster je Periode, Wochenende, Kalender je Ressource                                          |
| Ankünfte (5)                     | Rate je Periode, gleichmäßig verteilt oder zufällig gezogen, einmal je Szenario | bei mehreren Läufen je Lauf neu ziehen: Heute sind die Ankünfte in allen Läufen eines Szenarios gleich |
| Daten eines Falls (5)            | Werte je Feld reihum (H173)                                                     | Ziehen nach Anteilen                                                                                   |
| Verzweigung (5)                  | Wächter über Daten; Gewichte nur in der Szenario-Datei                          | Anteile als Annahme und im Interview. Ohne Wächter sind heute alle Zweige gleich wahrscheinlich        |
| Wer zuerst (5)                   | zufällig oder die erste Bindung                                                 | der Reihe nach, Vorrang nach Daten                                                                     |
| Zufallsfolgen (5)                | eine für die Auswahl, eine für die Ankünfte                                     | je Quelle eine; nötig, sobald Dauern oder Daten gezogen werden                                         |
| Fall und Ressource als Daten (6) | Fall mit Nummer und Feldern (H174), Ressource mit Namen                         | weitere Felder der Ressource schlägt niemand vor                                                       |
| Parameter (6)                    | nicht gebaut                                                                    | das Dokument der Parameter                                                                             |
| Kennzahlen (7)                   | je Lauf, je Ressource, Energie (H178, H179)                                     | je Fall, Zielwerte, Verläufe über die Zeit (ZIEL Q-3); Verbrauch heißt fest `energy`                   |
| Experiment (8)                   | gebaut (H172, H177)                                                             | Abgleich mit gemessenen Werten aus einem Ereignisprotokoll                                             |

**Die wichtigste Folge.** Heute unterscheiden sich die Läufe eines Szenarios nur durch die Auswahl: welcher Zweig, welcher Fall zuerst. Ankünfte, Dauern und Daten der Fälle sind in jedem Lauf gleich. Die Spanne auf der Ergebnisseite ist deshalb enger, als sie in der Wirklichkeit wäre, und ein Urteil „anders als die Basis“ fällt zu leicht.

## 10 Entscheidungen für Fabian

| Nr. | Frage                                                                               | Vorschlag                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| S-1 | Trägt die Zuordnungsregel aus Abschnitt 2?                                          | Ja. Sie erklärt H179 und entscheidet die folgenden Punkte.                                                                                        |
| S-2 | Gezogene Dauern?                                                                    | Ja, zuerst. Form „mindestens, meist, höchstens“, weil ein Interview genau das hergibt. Feste Dauer bleibt der Fall, in dem alle drei gleich sind. |
| S-3 | Anteile an Verzweigungen und an den Werten eines Felds?                             | Ja, zusammen mit S-2. „Jeder zehnte Druck misslingt“ ist heute nicht auszudrücken.                                                                |
| S-4 | Kennzahlen je Fall und Zielwerte?                                                   | Ja, danach. Das ist der sichtbarste Gewinn aus den Daten im Netz.                                                                                 |
| S-5 | Das Dokument der Parameter?                                                         | Ja, sobald Dauern aus Daten häufiger werden. Es behebt den Verlust aus H173.                                                                      |
| S-6 | Kalender mit mehreren Fenstern und je Ressource?                                    | Später. Erst, wenn ein Prozess es braucht (Wochenende, Teilzeit).                                                                                 |
| S-7 | Regel „wer zuerst“?                                                                 | Später. Sie ändert die mittlere Durchlaufzeit kaum, wohl aber die einzelner Fälle, zählt also erst mit S-4.                                       |
| S-8 | Wohin gehört das Konzept in der Dissertation, und soll es dort werkzeugfrei stehen? | Offen. Die Abschnitte 2 bis 8 sind dafür schon ohne Werkzeug geschrieben.                                                                         |

## 11 Belege, noch zu prüfen

Nichts davon ist in dieser Sitzung an der Quelle geprüft. Vor einer Verwendung im Text der Dissertation nachschlagen.

- JSON-Netze: Fritsch, A.: Nachhaltiges Geschäftsprozessmanagement mit JSON-Netzen, 2025, DOI 10.5445/IR/1000178542. Im Werkzeug gelesen und umgesetzt (H125). Die Quelle kennt keine Zeit.
- Zeit an den Marken: die Literatur zu zeitbehafteten gefärbten Petri-Netzen. TODO: Quelle und Stelle bestimmen.
- Feste Last, Wiederholungen, gleiche Zufallszahlen für Basis und Variante: Lehrbücher zur ereignisdiskreten Simulation. TODO: Quelle und Stelle bestimmen.
