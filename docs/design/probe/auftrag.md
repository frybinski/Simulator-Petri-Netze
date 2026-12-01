# Probe: Sprache und Bilder aus Petri-Netz und Interview

Du bekommst ein Petri-Netz, seine Strukturanalyse und ein kurzes Interview mit einer Fachfrau. Schlage
daraus vor, wie Fachleute den Ablauf sehen sollen: Begriffe, Typen, Namen und je Stationstyp ein Bild.
Ein Werkzeug prüft deinen Vorschlag und zeichnet ihn. Du siehst das Ergebnis nicht.

Arbeite nur mit diesem Text. Lies keine anderen Dateien, suche nicht im Netz, rendere nichts. Schreibe
deine Antwort in einem Wurf als eine JSON-Datei an den Ort, den dir der Auftraggeber nennt, und melde
danach in zwei Sätzen, was du geschrieben hast.

## 1 Das Netz (B1 Druckfertigung)

```
start p_eingang "Auftrag eingegangen"
place p_wartet "Auftrag wartet auf Druck"
place p_gedruckt "Teil gedruckt"
place p_entnommen "Teil entnommen"
end p_gut "Auftrag versandfertig"

t_eingang "Auftrag annehmen" : p_eingang -> p_wartet
t_druck "Drucken" : p_wartet -> p_gedruckt
t_entnahme "Entnehmen" : p_gedruckt -> p_entnommen
t_gut "Teil in Ordnung" : p_entnommen -> p_gut
t_fehl "Fehldruck" : p_entnommen -> p_wartet
```

## 2 Was die Strukturanalyse sagt

Jedes Element, das ein Bild bekommt, hat ein Idiom. Das Idiom legt fest, was das Element im Ablauf tut.
Du kannst es nicht ändern.

| Schlüssel   | Idiom        | Beschriftung im Netz     |
| ----------- | ------------ | ------------------------ |
| p_eingang   | entry        | Auftrag eingegangen      |
| p_wartet    | merge        | Auftrag wartet auf Druck |
| p_gedruckt  | waiting-area | Teil gedruckt            |
| p_entnommen | branch       | Teil entnommen           |
| p_gut       | exit         | Auftrag versandfertig    |
| t_eingang   | station      | Auftrag annehmen         |
| t_druck     | station      | Drucken                  |
| t_entnahme  | station      | Entnehmen                |
| t_gut       | station      | Teil in Ordnung          |
| t_fehl      | station      | Fehldruck                |

Dazu gibt es das Idiom `object` für das, was durch den Ablauf läuft.

## 3 Das Interview (gekürzt)

**Wie kommt ein Auftrag bei Ihnen an?**
Per Mail oder über das Bestellformular. In der Auftragsannahme sitzt eine Kollegin am Rechner, die prüft
die Datei und legt den Auftrag an. Danach liegt er in der Warteschlange für die Drucker.

**Was sind das für Drucker?**
3D-Drucker. Geschlossene Geräte mit Tür und Sichtfenster, das Filament kommt von einer Rolle, die oben
auf dem Gerät sitzt. Ein Auftrag ist bei uns immer genau ein Teil.

**Was passiert nach dem Druck?**
Das Teil bleibt im Drucker liegen, bis die Entnahme frei ist. Die Entnahme macht ein kleiner Roboterarm.
Er hebt das Teil von der Bauplatte und legt es auf einen Tisch daneben.

**Und dann?**
Dann kommt die Prüfung. Das ist ein Prüfplatz mit einer Messbrücke, die das Teil von oben abtastet. Ist
das Teil in Ordnung, geht der Auftrag in den Versand: Karton, Palette, der Paketdienst holt nachmittags ab.

**Und wenn es nicht in Ordnung ist?**
Dann ist es ein Fehldruck. Das Teil landet in der Tonne für Ausschuss, und der Auftrag geht zurück in die
Warteschlange und wird neu gedruckt.

## 4 Was du lieferst

Eine JSON-Datei mit genau diesen vier Feldern:

```json
{
  "glossary": [{ "term": "…", "source": "…", "decision": "type", "reason": "…" }],
  "types": [{ "id": "…", "singular": "…", "plural": "…", "idiom": "station" }],
  "entries": [{ "key": "t_druck", "type": "…", "name": "…" }],
  "pictures": { "<id eines Typs>": { "seat": [62, -8], "parts": [] } }
}
```

**glossary.** Jeder Fachbegriff, den du erwogen hast. `source` ist die Fundstelle: `Netz: <Schlüssel>`
oder `Interview: "<wörtliches Zitat>"`. Ein Begriff ohne Fundstelle darf nicht vorkommen. `decision` ist
`type` (wird ein Typ), `name` (wird nur der Name einer Instanz) oder `dropped`. `reason` in einem Satz.

**types.** Die Typen des Anwendungsfalls. `idiom` ist eines aus Abschnitt 2 oder `object`. Die Kennung
ist klein geschrieben, ohne Leerzeichen, und nicht der Name eines Idioms. Keine zwei Typen mit demselben
Namen. Lege nur Typen an, die du in `entries` auch benutzt.

**entries.** Je Schlüssel aus Abschnitt 2 ein Eintrag. `type` ist die Kennung eines Typs mit demselben
Idiom wie der Schlüssel, oder der Name des Idioms selbst, wenn es keinen passenden Typ braucht. `name`
ist der Name dieser einen Instanz, wie die Fachfrau sie nennen würde. An einer Stelle (entry, merge,
waiting-area, branch, exit) darf `shows` stehen: die Kennung eines Typs über `object`, als der die
Objekte dort erscheinen.

**pictures.** Für jeden Typ über dem Idiom `station` ein Bild, höchstens fünf. Das Format steht in
Abschnitt 5.

## 5 Das Bildformat

Ein Bild steht auf einer Standfläche. Man sieht es von vorn und leicht von oben. Die Standfläche ist 124
breit und 76 tief.

- `x` läuft von 0 (links) bis 124 (rechts).
- `y` ist die Höhe auf dem Bildschirm und wächst nach unten. `y = 0` ist die Mitte der Standfläche. Ihre
  hintere Kante liegt bei `y = -38`, ihre vordere bei `y = 38`.
- Was auf dem Boden steht, ragt auf dem Bildschirm nach oben. Ein Bild darf bis `y = -90` reichen.

Ein Bild ist eine Liste von Teilen (`parts`), höchstens 40. Sie werden in der gegebenen Reihenfolge
gezeichnet, spätere verdecken frühere. Nenne also zuerst, was hinten steht.

| Teil      | Felder                              | Bedeutung                                                                                                                                                                                                               |
| --------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `box`     | `x, y, w, d, h, tone`, optional `z` | Ein Quader. `x` linke Kante, `y` seine vordere Unterkante, `w` Breite, `d` Tiefe, `h` Höhe, `z` hebt ihn an. Man sieht die Deckfläche (von `y-z-h-d` bis `y-z-h`) und darunter die Vorderseite (von `y-z-h` bis `y-z`). |
| `rect`    | `x, y, w, h, tone`, optional `r`    | Eine flache Fläche. `x, y` ist ihre linke obere Ecke, `r` rundet die Ecken.                                                                                                                                             |
| `ellipse` | `cx, cy, rx, ry, tone`              | Eine Ellipse um ihren Mittelpunkt.                                                                                                                                                                                      |
| `poly`    | `points, tone`                      | Ein gefülltes Vieleck aus 3 bis 8 Punkten `[x, y]`.                                                                                                                                                                     |
| `line`    | `points, width, tone`               | Ein Strich mit runden Enden durch 2 bis 6 Punkte, etwa für einen Arm, eine Stange oder ein Kabel.                                                                                                                       |

`rect`, `ellipse` und `poly` dürfen `opacity` zwischen 0.2 und 1 tragen, etwa für Glas oder Licht.

**Töne.** Ein `box` nennt eine Familie: `steel`, `blue`, `wood` oder `paper`. Seine Deckfläche bekommt
die helle Stufe, seine Vorderseite die mittlere. Alle anderen Teile nennen eine Stufe: `steel-1`,
`steel-2`, `steel-3`, `blue-1`, `blue-2`, `blue-3`, `wood-1`, `wood-2`, `wood-3` (1 hell, 3 dunkel),
`paper-1`, `paper-2` oder `dark`. Andere Farben gibt es nicht. Magenta, Grün, Gelb und Rot sind
vergeben: für die Objekte und für den Zustand.

**seat.** Optional: der Punkt `[x, y]`, an dem das Objekt erscheint, an dem die Station gerade arbeitet.
Zeichne das Objekt nicht selbst.

Ein Beispiel, das nichts mit dem Auftrag zu tun hat, eine Kiste mit Etikett:

```json
{
  "parts": [
    { "kind": "box", "x": 37, "y": 22, "w": 50, "d": 30, "h": 28, "tone": "wood" },
    { "kind": "rect", "x": 52, "y": 2, "w": 20, "h": 12, "r": 2, "tone": "paper-1" }
  ]
}
```

Was das Werkzeug nicht kennt oder was außerhalb liegt, verwirft es mit einem Befund.
