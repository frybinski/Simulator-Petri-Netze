# Simulationskonzept für JSON-Netze

**Stand:** 11.12.2026 · **Status:** vom Agenten entworfen, zur Freigabe durch Fabian. Streichen und ergänzen erwünscht · **Fassung 3:** Zufall als Ziehung, Vergleich in Paaren und Gültigkeit sind ausgearbeitet; Abschnitt 11 ist eine Liste der Fähigkeiten mit Bedarf, Stand und Vorschlag · Die Abschnitte 2 bis 9 beschreiben das Konzept ohne Bezug auf das Werkzeug, Abschnitt 10 zeigt es an einem Beispiel. Abschnitt 11 listet, was die Simulation können muss, was denkbar ist und was davon gebaut ist. Abschnitt 12 nennt, was Fabian entscheiden muss.

## 1 Zweck

Eine Simulation beantwortet eine Frage der Form „Wie verhält sich der Prozess unter diesen Annahmen?“ in Zahlen: Zeit, Last, Verbrauch. Sie spielt dazu ein JSON-Netz über die Zeit ab und misst, was geschieht.

JSON-Netze nach Fritsch (2025, Def. 8.5.1) kennen keine Zeit, keinen Zufall und kein Experiment. Das Konzept ergänzt genau das. Die Definition des Netzes bleibt unberührt: Alles, was die Simulation braucht, steht neben dem Netz oder als Regel im Lauf.

Eine Simulation ist kein Beweis. Sie sagt, was unter den Annahmen in den gerechneten Läufen geschah, nicht was in jedem Lauf gilt. Sie sucht auch nicht selbst nach der besten Variante.

## 2 Leitgedanke: Netz, Szenario, Lauf, Experiment

| Begriff        | sagt                                         | enthält                                                                                                                                |
| -------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Netz**       | was geschehen kann                           | Stellen mit Schema, Kanten mit Filter, Transitionen mit Wächter und Ausdrücken. Regeln über die Daten eines Falls oder einer Ressource |
| **Szenario**   | unter welchen Annahmen                       | Fälle und Ankünfte, Ressourcen, Parameter (Dauern, Anteile, Leistungen), Kalender, Ziehungen, Startwert des Zufalls, Ende              |
| **Lauf**       | was geschehen ist                            | den Ereignisstrom: jede Schaltung, jede Ankunft, jeden Wechsel der Umwelt, mit Zeit                                                    |
| **Experiment** | was sich daraus über den Prozess sagen lässt | mehrere Szenarien, je Szenario mehrere Läufe, Kennzahlen und ihr Vergleich                                                             |

Ein Lauf ist durch Netz, Szenario und Startwert vollständig bestimmt. Dieselbe Eingabe gibt denselben Ereignisstrom.

**Zuordnungsregel.** Sie entscheidet, wohin etwas Neues gehört, und verhindert Sonderlösungen.

1. Hängt es vom einzelnen Fall oder von der einzelnen Ressource ab, steht es im **Netz**, als Regel über Daten.
2. Ist es eine Größe, die ein Mensch als Annahme ändern will, oder liegt es außerhalb des Prozesses, steht es im **Szenario**.
3. Gilt es für jedes Netz gleich, ist es eine **Regel des Laufs**.

Beispiel Arbeitszeit. Welche Schritte von ihr abhängen, sagt das Netz: Sie lesen die Stelle „Arbeitszeit“. Wann Arbeitszeit ist, sagt das Szenario. Dass begonnene Arbeit außerhalb ruht, ist eine Regel des Laufs, die das Szenario einschaltet.

## 3 Zustand und Ablauf eines Laufs

**Zustand.** Ein Lauf ist zu jedem Zeitpunkt beschrieben durch vier Dinge: die verfügbare Markierung, die wartenden Marken mit dem Zeitpunkt, ab dem sie verfügbar sind, die Zeit und den Stand der Zufallsfolgen. Mehr gibt es nicht. Deshalb lässt sich jeder Schritt zurücknehmen.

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

**Dauer.** Die Dauer einer Schaltung ist der Wert eines Ausdrucks beim Beginn, eine ganze Zahl ab 0. Der Ausdruck darf drei Dinge lesen: die Bindung (Daten des Falls und der Ressource), die Parameter des Szenarios und die Ziehungen des Schritts (Abschnitt 5). Die einfachsten Fälle sind eine feste Zahl und genau ein gezogener Wert.

**Kalender.** Ein Kalender ist eine Menge von Zeitfenstern, die sich nach einer Periode wiederholt. Er hängt an einer Stelle der Umwelt: Die Stelle hält ihre Marken, solange ein Fenster offen ist, sonst ist sie leer. Schaltungen lesen diese Stelle nur. Ein Schritt, der sie liest, kann also nur in einem offenen Fenster beginnen.

**Arbeit ruht.** Ein Kalender sagt außerdem, ob begonnene Arbeit außerhalb seiner Fenster ruht.

- Ohne Ruhen läuft Begonnenes weiter (ein Druck nach Sonnenuntergang). Ende = Beginn + Dauer.
- Mit Ruhen ist die Dauer Arbeit, die nur in offenen Fenstern vorangeht. Das Ende ist der früheste Zeitpunkt, bis zu dem die offene Zeit seit dem Beginn die Arbeit erreicht. Fall und Ressource bleiben über die Pause gebunden.

Sonne, Schicht, Öffnungszeit und Lieferfenster sind derselbe Baustein mit anderem Namen.

## 5 Zufall: Ziehungen

**Grundsatz.** Die Ausdrücke des Netzes sind frei von Zufall. Aller Zufall steht im Szenario als **Ziehung**: eine Annahme mit einem Namen, einem Ort und einer Verteilung. Der Lauf zieht den Wert und reicht ihn dem Netz als Wert. Ob ein Schritt schalten kann, hängt nie vom Zufall ab, nur von der Markierung.

**Drei Orte.**

| Ort          | wann gezogen                                                  | wie der Wert das Netz erreicht              | Beispiele                           |
| ------------ | ------------------------------------------------------------- | ------------------------------------------- | ----------------------------------- |
| am Fall      | einmal, wenn der Fall entsteht (am Anfang oder durch Ankunft) | als Feld im Dokument des Falls              | Produkt, Menge, Eilauftrag          |
| am Schritt   | einmal je Schaltung, beim Beginn                              | als Variable in den Ausdrücken des Schritts | Dauer, „gelungen oder misslungen“   |
| an Ankünften | einmal je Lauf                                                | als Zeitpunkte, zu denen Fälle entstehen    | sechs Aufträge je Tag, unregelmäßig |

Das Netz bestimmt weiter allein, welche Dokumente ein Schritt erzeugt. Soll ein am Schritt gezogener Wert bleiben, schreibt ihn der Schritt in den Fall.

**Zwei Verteilungen.** Sie decken ab, was ein Interview hergibt.

- _Dreipunkt_ über ganze Zahlen: mindestens, meist, höchstens. „Meist“ ist am wahrscheinlichsten, nach beiden Seiten fällt die Wahrscheinlichkeit gleichmäßig ab. Der Mittelwert liegt bei etwa einem Drittel der Summe der drei Zahlen, also nicht bei „meist“. Sind alle drei gleich, ist der Wert fest.
- _Anteile:_ eine Liste von Werten mit Gewichten („gelungen 9, misslungen 1“ oder „Produkt A 60, B 30, C 10“).

Gezogen wird mit ganzen Zahlen, damit jeder Rechner dasselbe zieht.

**Verzweigung.** Eine Verzweigung ist immer ein Wächter über Daten. Der Zufall steckt in dem Feld, das der Wächter liest: einer Eigenschaft des Falls von Anfang an (Ziehung am Fall) oder dem Ergebnis eines Schritts davor (Ziehung am Schritt, in den Fall geschrieben). Die Entscheidung steht also fest, bevor der Fall an der Verzweigung wartet. Gewichte an den Transitionen leisten das nicht: Braucht ein Zweig eine Ressource, die gerade belegt ist, gewinnt der andere Zweig häufiger, als sein Anteil sagt.

**Wer zuerst.** Warten mehrere Fälle auf dieselbe Ressource, entscheidet eine Regel des Szenarios: der Reihe nach, nach einem Vorrang aus den Daten des Falls oder zufällig.

**Zufallsfolgen.** Jede Ziehung, die Ankünfte und die Auswahl haben je eine eigene Folge, abgeleitet aus dem Startwert des Laufs und ihrem Namen. Lauf Nummer i hat den Startwert des Szenarios plus i. Daraus folgt zweierlei. Ändert eine Variante eine Annahme, bleiben die Ziehungen aller anderen gleich. Und Lauf i der Basis und Lauf i der Variante sehen dieselben Ankünfte und dieselben Eigenschaften der Fälle: Sie bilden ein Paar (Abschnitt 8).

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
- **Je Fall** (über die Nummer des Falls): Der Eintritt ist der Zeitpunkt, zu dem das Dokument des Falls entsteht. Der Austritt ist der Zeitpunkt, zu dem ein Dokument mit seiner Nummer die Endstelle erreicht. Die Durchlaufzeit ist die Differenz. Daraus folgen ihr Mittel, ihr Median, ihr 90. Perzentil und der Anteil der Fälle innerhalb eines Zielwerts („90 % in 24 Stunden“).

## 8 Experiment: wiederholen und vergleichen

- **Feste Last.** Ein Lauf rechnet eine bestimmte Menge von Fällen: die am Anfang und die Ankünfte über eine Zahl von Perioden. Er endet, wenn sie abgearbeitet sind. Einen eingeschwungenen Dauerbetrieb mit Anlaufphase betrachtet das Konzept nicht.
- **Wiederholung.** Je Szenario mehrere Läufe mit aufeinanderfolgenden Startwerten. Je Kennzahl der Mittelwert und die Spanne, in der 8 von 10 Läufen liegen.
- **Variante.** Ein Szenario mit Namen, das sich von der Basis in genannten Annahmen unterscheidet.
- **Paare.** Lauf i der Basis und Lauf i der Variante haben denselben Startwert und damit dieselben Ankünfte und Fälle (Abschnitt 5). Verglichen wird je Paar. Was beide Läufe gleichermaßen trifft, etwa ein Tag mit vielen Aufträgen, hebt sich dabei auf.
- **Urteil.** Eine Variante gilt als besser oder schlechter, wenn sie in mindestens 9 von 10 Paaren in dieselbe Richtung abweicht und im Mittel um mindestens 3 %. Sonst steht die Zahl ohne Urteil da. Wären Basis und Variante gleich gut, käme „9 von 10 besser“ durch Zufall in etwa einem von hundert Fällen vor (11 von 1024). Unter 10 Läufen gibt es kein Urteil.

## 9 Gültigkeit: was die Zahlen mit der Wirklichkeit verbindet

Eine richtige Rechnung mit falschen Annahmen gibt falsche Zahlen. Vier Stufen machen ein Ergebnis belastbar. Jede baut auf der vorigen auf.

1. **Herkunft.** Jede Annahme trägt, woher sie stammt: _gesagt_ (mit Fundstelle im Interview), _geschätzt_ (vom Sprachmodell, oder vom Befragten als unsicher genannt) oder _gemessen_ (aus Aufzeichnungen des Prozesses).
2. **Abgleich der Basis.** Bevor eine Variante zählt, muss die Basis den Ist-Prozess treffen. Dazu nennt das Interview **Vergleichswerte**, die man vom wirklichen Prozess kennt: wie lange ein Fall heute im Mittel braucht, wie viele Fälle je Periode fertig werden, wie stark eine Ressource ausgelastet ist. Der Lauf benutzt sie nicht. Das Ergebnis stellt die Basis daneben. Weicht sie um mehr als eine genannte Toleranz ab, passen die Annahmen nicht zusammen, und das steht vor jedem Vergleich.
3. **Empfindlichkeit.** Für jede geschätzte Annahme wird geprüft, ob das Urteil kippt, wenn sie um einen Anteil größer oder kleiner ist. Kippt es, hängt das Ergebnis an einer Schätzung, und das steht beim Urteil.
4. **Gemessene Annahmen.** Liegt ein Ereignisprotokoll des Prozesses vor, lassen sich Dauern, Anteile und Ankünfte daraus bestimmen statt erfragen. Das Netz stammt oft schon aus einem solchen Protokoll.

Davon getrennt ist die **Prüfung des Simulators** selbst: Gleiche Eingabe gibt gleichen Strom, auch auf anderen Rechnern. Kleine Netze sind von Hand nachgezählt. Erwartete Ströme sind als Dateien hinterlegt.

## 10 Beispiel: Druckfertigung

| Aussage im Interview                                              | wird zu                                                                                                                                                                  | steht im                           |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| „Ein Druck dauert meist 4 Stunden, mindestens 3, höchstens 8.“    | Ziehung am Schritt „Drucken“, Dreipunkt 3, 4, 8, als Dauer                                                                                                               | Szenario                           |
| „Jeder zehnte Druck misslingt.“                                   | Ziehung am Schritt „Drucken“, Anteile gelungen 9, misslungen 1. Der Schritt schreibt das Ergebnis in den Fall, die Wächter an „Fehldruck“ und „Teil in Ordnung“ lesen es | Szenario (Anteile), Netz (Wächter) |
| „Sechs Aufträge am Tag, unregelmäßig.“                            | Ankünfte: 6 je Periode von 24 Stunden, je Lauf gezogen                                                                                                                   | Szenario                           |
| „Gedruckt wird nur bei Sonne, ein begonnener Druck läuft weiter.“ | Kalender an der Stelle „Sonne“, ohne Ruhen. „Drucken“ liest die Stelle                                                                                                   | Szenario (Kalender), Netz (Kante)  |
| „Ein Auftrag braucht heute im Schnitt zwei Tage.“                 | Vergleichswert für die Basis                                                                                                                                             | Abgleich                           |

## 11 Fähigkeiten: was die Simulation können muss, und was davon steht

Die Liste nennt, was eine Simulation von JSON-Netzen können muss und was darüber hinaus denkbar ist. Sie ist die Grundlage für die Entscheidung, was umgesetzt wird und was Future Work bleibt (Fabian, 11.12.2026). Die Spalte „Vorschlag“ ist ein Vorschlag des Agenten.

- **Kern:** Ohne das ist ein Ergebnis nicht belastbar.
- **Ausbau:** Macht die Simulation genauer oder breiter nutzbar.
- **denkbar:** Grundsätzlich möglich, für die Fragen dieser Arbeit nicht nötig.

Von 49 Fähigkeiten sind 19 gebaut, 5 teilweise gebaut und 25 fehlen. Vom Kern sind 8 offen. Vorschlag: 11 umsetzen, 19 bleiben Future Work.

| Fähigkeit                                                                  | Bedarf  | Stand     | Vorschlag   |
| -------------------------------------------------------------------------- | ------- | --------- | ----------- |
| **Lauf**                                                                   |         |           |             |
| JSON-Netz ausführen: Filter, Wächter, Ausdrücke, Schemas                   | Kern    | gebaut    | –           |
| Schritt für Schritt, zurück, von Hand wählen                               | Kern    | gebaut    | –           |
| Ende erkennen: abgeschlossen, tot, Grenze                                  | Kern    | gebaut    | –           |
| Gleiche Eingabe gibt gleichen Lauf                                         | Kern    | gebaut    | –           |
| Teil einer Marke mit Dauer ändern                                          | denkbar | fehlt     | Future Work |
| Begonnene Arbeit unterbrechen (Vorrang, Störung)                           | denkbar | fehlt     | Future Work |
| Fristen: Etwas geschieht, wenn ein Fall zu lange wartet                    | denkbar | fehlt     | Future Work |
| **Zeit**                                                                   |         |           |             |
| Feste Dauer je Schritt                                                     | Kern    | gebaut    | –           |
| Dauer aus Daten des Falls oder der Ressource                               | Kern    | gebaut    | –           |
| Gezogene Dauer (mindestens, meist, höchstens)                              | Kern    | fehlt     | umsetzen    |
| Zeitfenster von außen (Sonne, Schicht, Öffnungszeit), Arbeit ruht          | Kern    | gebaut    | –           |
| Mehrere Fenster je Periode, Wochenende, Kalender je Ressource              | Ausbau  | fehlt     | Future Work |
| Zahlen in Ausdrücken bleiben Annahmen (Parameter)                          | Ausbau  | fehlt     | umsetzen    |
| **Fälle und Last**                                                         |         |           |             |
| Fälle am Anfang und Ankünfte als Rate je Periode                           | Kern    | gebaut    | –           |
| Ankünfte in jedem Lauf neu ziehen                                          | Kern    | fehlt     | umsetzen    |
| Ankünfte nach Tagesgang (morgens mehr als abends)                          | Ausbau  | fehlt     | Future Work |
| Fall als Dokument mit Nummer und Feldern                                   | Kern    | gebaut    | –           |
| Felder der Fälle nach Anteilen ziehen (heute reihum)                       | Kern    | teilweise | umsetzen    |
| Wirkliche Fälle aus einem Ereignisprotokoll nachspielen                    | denkbar | fehlt     | Future Work |
| **Verzweigung und Zufall**                                                 |         |           |             |
| Verzweigung nach Daten (Wächter)                                           | Kern    | gebaut    | –           |
| Verzweigung nach Anteilen („jeder zehnte Druck misslingt“)                 | Kern    | fehlt     | umsetzen    |
| Eigene Zufallsfolge je Ziehung                                             | Kern    | fehlt     | umsetzen    |
| Wer zuerst: der Reihe nach oder Vorrang nach Daten (heute zufällig)        | Ausbau  | teilweise | Future Work |
| Weitere Verteilungen, auch aus Messwerten                                  | denkbar | fehlt     | Future Work |
| **Ressourcen**                                                             |         |           |             |
| Ressourcen mit Anzahl, beim Beginn genommen, am Ende zurückgegeben         | Kern    | gebaut    | –           |
| Ressourcen mit Namen, Auslastung je Ressource                              | Kern    | gebaut    | –           |
| Passende Ressource je Fall (Qualifikation, Geschwindigkeit)                | Ausbau  | teilweise | Future Work |
| Ausfälle, Rüstzeiten, mehrere Fälle in einem Los                           | denkbar | fehlt     | Future Work |
| **Verbrauch und Umwelt**                                                   |         |           |             |
| Energie je Schritt, getrennt nach Quelle                                   | Ausbau  | gebaut    | –           |
| Verbrauch mit frei wählbarem Namen und Einheit (Kosten, CO₂, Material)     | Ausbau  | fehlt     | umsetzen    |
| Umwelt als Verlauf statt an und aus (Sonnenleistung, Strompreis je Stunde) | denkbar | fehlt     | Future Work |
| **Kennzahlen**                                                             |         |           |             |
| Ereignisstrom sichern und wieder laden                                     | Kern    | gebaut    | –           |
| Je Lauf: Zeit, Fälle, mittlere Durchlaufzeit, Wartende je Stelle           | Kern    | gebaut    | –           |
| Je Fall: Durchlaufzeit, Verteilung, Zielwerte                              | Ausbau  | fehlt     | umsetzen    |
| Warten und Arbeit je Schritt getrennt, Engpass benennen                    | Ausbau  | teilweise | Future Work |
| Verläufe über die Zeit (Kurven)                                            | Ausbau  | fehlt     | Future Work |
| Ereignisstrom als Ereignisprotokoll ausgeben, für Process Mining           | denkbar | fehlt     | Future Work |
| **Experiment**                                                             |         |           |             |
| Mehrere Läufe je Szenario, Mittel und Spanne                               | Kern    | gebaut    | –           |
| Varianten über Annahmen                                                    | Kern    | gebaut    | –           |
| Varianten, die das Netz ändern (Soll-Prozess gegen Ist-Prozess)            | Kern    | fehlt     | umsetzen    |
| Vergleich in Paaren mit Urteil (heute: Mittel gegen Spanne der Basis)      | Kern    | teilweise | umsetzen    |
| Empfindlichkeit gegen geschätzte Annahmen                                  | Ausbau  | fehlt     | Future Work |
| Dauerbetrieb mit Anlaufphase                                               | denkbar | fehlt     | Future Work |
| Selbsttätige Suche nach der besten Variante                                | denkbar | fehlt     | Future Work |
| **Gültigkeit**                                                             |         |           |             |
| Netz vor dem Lauf prüfen                                                   | Kern    | gebaut    | –           |
| Herkunft jeder Annahme: gesagt oder geschätzt, mit Fundstelle              | Kern    | gebaut    | –           |
| Abgleich der Basis mit bekannten Zahlen des wirklichen Prozesses           | Kern    | fehlt     | umsetzen    |
| Annahmen aus einem Ereignisprotokoll bestimmen (gemessen)                  | Ausbau  | fehlt     | Future Work |
| Eigenschaften an den Läufen prüfen („erst prüfen, dann versenden“)         | denkbar | fehlt     | Future Work |

**Die wichtigste Folge.** Heute unterscheiden sich die Läufe eines Szenarios nur durch die Auswahl: welcher Zweig, welcher Fall zuerst. Ankünfte, Dauern und Daten der Fälle sind in jedem Lauf gleich. Die Spanne auf der Ergebnisseite ist deshalb enger, als sie in der Wirklichkeit wäre, und ein Urteil „anders als die Basis“ fällt zu leicht. Feste Dauern unterschätzen außerdem das Warten.

## 12 Entscheidungen für Fabian

| Nr.  | Frage                                                                                                                         | Vorschlag                                                                                                |
| ---- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| S-1  | Trägt die Zuordnungsregel aus Abschnitt 2?                                                                                    | Ja. Sie erklärt H179 und entscheidet die folgenden Punkte.                                               |
| S-2  | Zufall als Ziehung mit drei Orten und zwei Verteilungen (Abschnitt 5)?                                                        | Ja. Reichen Dreipunkt und Anteile, oder fehlt Ihnen eine Verteilung?                                     |
| S-3  | Verzweigung immer als Wächter über Daten, Anteile als Ziehung?                                                                | Ja. Folge: Anteile gibt es nur im JSON-Netz. Im einfachen Netz bleiben die Zweige gleich wahrscheinlich. |
| S-4  | Vergleich in Paaren, Urteil ab 9 von 10?                                                                                      | Ja. Das ersetzt die Regel aus H177.                                                                      |
| S-5  | Abgleich der Basis mit Vergleichswerten aus dem Interview?                                                                    | Ja. Das ist eine neue Frage im Interview und eine Zeile im Ergebnis. Welche Toleranz: 10 %?              |
| S-6  | Kennzahlen je Fall und Zielwerte?                                                                                             | Ja, nach S-2 bis S-5.                                                                                    |
| S-7  | Das Dokument der Parameter?                                                                                                   | Ja, sobald Dauern aus Daten häufiger werden. Es behebt den Verlust aus H173.                             |
| S-8  | Später: Kalender mit mehreren Fenstern und je Ressource, „wer zuerst“, Empfindlichkeit, Annahmen aus einem Ereignisprotokoll? | Später, in dieser Reihenfolge nach Bedarf.                                                               |
| S-10 | Welche Fähigkeiten aus Abschnitt 11 werden umgesetzt, welche bleiben Future Work?                                             | Die Spalte „Vorschlag“ dort.                                                                             |
| S-9  | Wohin gehört das Konzept in der Dissertation, und soll es dort werkzeugfrei stehen?                                           | Offen. Die Abschnitte 2 bis 9 sind dafür schon ohne Werkzeug geschrieben.                                |

**Reihenfolge beim Bauen, nach der Freigabe.** Erstens Ziehungen mit eigenen Zufallsfolgen, dazu Ankünfte je Lauf (S-2, S-3). Zweitens Paare und Abgleich der Basis (S-4, S-5). Drittens der Soll-Prozess als Variante, die das Netz ändert. Viertens Kennzahlen je Fall (S-6). Fünftens Parameter (S-7). Sechstens Verbrauch mit freiem Namen.

## 13 Belege, noch zu prüfen

Nichts davon ist in dieser Sitzung an der Quelle geprüft. Vor einer Verwendung im Text der Dissertation nachschlagen.

- JSON-Netze: Fritsch, A.: Nachhaltiges Geschäftsprozessmanagement mit JSON-Netzen, 2025, DOI 10.5445/IR/1000178542. Im Werkzeug gelesen und umgesetzt (H125). Die Quelle kennt keine Zeit.
- Zeit an den Marken: die Literatur zu zeitbehafteten gefärbten Petri-Netzen. TODO: Quelle und Stelle bestimmen.
- Feste Last, Wiederholungen, gleiche Zufallszahlen für Basis und Variante, Vergleich in Paaren, Abgleich mit dem wirklichen System: Lehrbücher zur ereignisdiskreten Simulation. TODO: Quelle und Stelle bestimmen.
- Dreipunkt-Schätzung als Verteilung: TODO: Quelle und Stelle bestimmen.
