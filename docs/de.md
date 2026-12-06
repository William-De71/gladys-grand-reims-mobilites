# Grand Reims Mobilités

## Überblick

Diese Integration bringt das **Grand-Reims-Mobilités-Netz** in Gladys: die Tram und die Busse von Reims (Grand Reims). Sie liefert die **nächsten Abfahrten, in Echtzeit korrigiert, mit ihrer Verspätung**, an den Haltestellen deiner Wahl (drei im Formular, bis zu 10 weitere per Schaltfläche), gefiltert nach Linie und Richtung. Jede Haltestelle wird zu einem Gerät, das du auf einem Dashboard anzeigen und in Szenen nutzen kannst.

Die Daten stammen aus den **offiziellen Open Data des Grand-Reims-Mobilités-Netzes** (früher Citura, Communauté urbaine du Grand Reims, veröffentlicht von Fluo Grand Est) unter der Licence Ouverte 2.0 (Etalab): kein Konto und kein Schlüssel. Der **Fahrplan** (GTFS) wird einmal am Tag erneut abgefragt, nur bei Änderungen heruntergeladen und von der Integration gespeichert. Die **Echtzeit** (GTFS-RT) des ganzen Netzes wird in **einer einzigen Anfrage für alle verfolgten Haltestellen** gelesen, standardmäßig jede Minute (alle 10 Minuten, wenn keine Haltestelle in der nächsten halben Stunde etwas ankündigt, nachts).

Grand Reims Mobilités liefert die **geschätzte Zeit seiner Tram und Busse für die nächste Stunde**: Diese Abfahrten haben ihre geschätzte Zeit und ihre Verspätung. Die anderen sind der **Fahrplan**, markiert mit „(Fahrplan)“. **Ausfallende Fahrten** und **nicht bediente Haltestellen** (Umleitungen) werden angezeigt; eine bereits durchgefahrene Tram oder ein Bus wird nicht mehr angekündigt, auch wenn sie zu früh war.

Grand Reims Mobilités veröffentlicht **keine Verkehrsmeldungen** in seinen Open Data (keine Störungen, Bauarbeiten oder angekündigten Umleitungen): Die Integration zeigt daher keine an. Die Störungsmeldungen bleiben auf [grandreims-mobilites.fr](https://www.grandreims-mobilites.fr/).

Dies ist eine **Cloud**-Integration: Sie kontaktiert `api.grandest2.cityway.fr` (Fahrplan, die Open-Data-Plattform der Region Grand Est) und `proxy.transport.data.gouv.fr` (Echtzeit). Nichts anderes verlässt dein Netzwerk.

## Voraussetzungen

- Gladys Assistant 5.3.0 oder neuer.
- Sonst nichts: Die Open Data von Grand Reims Mobilités brauchen weder Konto noch Schlüssel.

## Konfiguration

| Feld                | Was eintragen                                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Haltestelle 1, 2, 3 | Der Name der Haltestelle, wie er dort steht („Opéra-Cathédrale“, „Gare Centre“), oder die Kennung eines Bahnsteigs („596“). |
| Linie               | Nur diese Linie: „tram“, „U1“, „O2“, „20“ oder „C“. Leer: alle Linien der Haltestelle.                                      |
| Richtung            | Nur die Ziele mit diesen Wörtern: „Hôpital Debré“, „Neufchâtel \| Gare Champ. TGV“. Leer: beide Richtungen.                 |
| Lesen der Echtzeit  | Alle 30 Sekunden, jede Minute, alle 2 Minuten oder alle 5 Minuten.                                                          |
| Sprache der Texte   | Namen der Geräte, Zusammenfassungen und Ausgaben der Szenen. Haltestellennamen und Ziele bleiben auf Französisch.           |

Eine Haltestelle fasst die Bahnsteige eines Namens an einem Ort zusammen: „Gare Centre“ liefert beide Richtungen der Tram und die Busse aller Steige. Die Schaltfläche **Haltestelle suchen** liefert die Haltestellen mit einigen Wörtern, mit den Kennungen ihrer Bahnsteige und ihren Linien („Comédie [146, 147, 149, 150] → TRAM, U1, U7, U8“). Einige Wörter reichen, wenn nur eine Haltestelle sie enthält. **Verbindung testen** fragt den Fahrplan erneut ab und liest jede Haltestelle sofort.

Eine Linie wird wie auf dem Fahrzeug geschrieben: „tram“ (eine einzige Linie für die Stammstrecke und beide Äste, Richtung Hôpital Debré oder Gare Champagne TGV), „U1“ bis „U8“, „20“ bis „25“, „O1“ und „O2“, „C“ (der Innenstadt-Shuttle), „E1“ bis „E7“ (Express), „S1“ und „S2“ (Schullinien). Die Haltestellennamen kommen in den Open Data in Großbuchstaben: Die Integration schreibt sie in normaler Schreibweise und gibt den gängigen Wörtern ihre Akzente zurück („Hôpital Debré“), einige Eigennamen bleiben aber ohne („Saint-Andre“); gib sie mit oder ohne Akzente ein.

Mehr Haltestellen als die drei des Formulars (Zuhause, Arbeit, Schule…): **Haltestelle hinzufügen** nimmt dieselben drei Felder — Haltestelle, Linie, Richtung — und verfolgt bis zu 10 weitere Haltestellen. **Haltestellen auflisten** zeigt alle verfolgten Haltestellen nummeriert; **Haltestelle entfernen** nimmt diese Nummer (oder den Namen). Die hinzugefügten Haltestellen werden in der Konfiguration von Gladys gespeichert, also auch in seinen Sicherungen.

## Verwendung

### Geräte

Lege im Tab **Entdecken** die gewünschten Geräte an: **Grand Reims Mobilités \<Haltestelle\>**, mit der nächsten Abfahrt als Text („TRAM → Hôpital Debré · 3 Min. (+2 Min. Verspätung)“), der Wartezeit der nächsten und der folgenden Abfahrt (Minuten) und der Verspätung der nächsten (Minuten, nur veröffentlicht, wenn sie in Echtzeit verfolgt wird).

Nachts, ohne Abfahrt in den nächsten drei Stunden, liefert das Gerät die erste Abfahrt des Morgens.

### Dashboard-Widget

![Das Widget der Grand-Reims-Mobilités-Abfahrten an Gare Centre (generierte Illustration, kein Screenshot)](https://raw.githubusercontent.com/William-De71/gladys-grand-reims-mobilites/main/docs/assets/widgets.de.png)

**Abfahrten in Reims**: die nächsten Abfahrten einer Haltestelle, kompakt. Eine Zeile pro Linie und Ziel, mit den nächsten zwei Abfahrten, jede mit ihrer Einheit („2 Min. · 17 Min.“; die Uhrzeit ab einer Stunde Wartezeit: „23:55 · 00:05“). Eine Abfahrt eines anderen Tages nennt ihren Tag („morgen 05:30“) und wird dann allein angezeigt. Innerhalb der Stunde ausfallende Fahrten und nicht bediente Haltestellen werden angezeigt („7 Min. · entfällt 18:58 · 22 Min.“) und färben die Zeile orange, wie eine Verspätung ab 5 Minuten. Ist eine Zeile zu lang, fällt zuerst die übernächste Abfahrt weg, dann die Ausfälle: Die nächste Abfahrt bleibt immer. Die Einstellung **Angezeigte Fahrten** legt die Zahl der Zeilen fest. Wähle eine verfolgte Haltestelle oder gib in den Widget-Einstellungen eine beliebige Haltestelle (und eine Linie) ein. Mit **Mehrere Haltestellen** zeigt ein Widget mehrere Haltestellen-Geräte: Die einer Haltestelle werden unter ihrem Namen zusammengefasst; bei verschiedenen Haltestellen beginnt jede mit einer Zeile mit ihrem Namen.

### Szenen

Auslöser, einmal pro Änderung (die erste Lesung dient nur als Ausgangswert):

- **Grand Reims Mobilités: Abfahrt bald**: Eine Abfahrt einer verfolgten Haltestelle fährt in 2, 3, 5, 10, 15 oder 20 Minuten ab, gerechnet nach ihrer Echtzeit-Schätzung.
- **Grand Reims Mobilités: Abfahrt entfällt**: Eine Fahrt der nächsten Stunde an einer verfolgten Haltestelle entfällt oder bedient die Haltestelle nicht (Umleitung).

Jeder liefert einen fertigen Satz, `{{triggerEvent.data.summary}}`, und seine Werte (Linie, Ziel, Uhrzeit, Verspätung…). Die Aktion **Grand Reims Mobilités: nächste Abfahrten** liefert dieselbe Art von Werten, für eine Nachricht oder eine Bedingung.

Beispiele:

- Wenn die Tram Richtung Hôpital Debré in 10 Minuten an Opéra-Cathédrale abfährt → die Flurlampe grün schalten.
- Wenn eine Abfahrt deiner Haltestelle entfällt → die Zusammenfassung vor dem Losgehen aufs Handy schicken.
- Jeden Werktag um 7:30 → die nächsten Abfahrten deiner Haltestelle lesen und vom Küchenlautsprecher ansagen lassen.

### Transport

Nur Cloud: Die Daten kommen aus dem Internet. Der Fahrplan einmal am Tag, die Echtzeit des ganzen Netzes in einer Anfrage.

## Fehlerbehebung

- **„Unbekannt oder mehrdeutig“**: Nutze **Haltestelle suchen** und kopiere den genauen Namen oder eine Bahnsteigkennung; für eine Linie ihren Namen wie auf dem Fahrzeug („tram“, „U4“, „20“, „C“).
- **„(Fahrplan)“ nach einer Abfahrt**: Die Fahrt wird nicht in Echtzeit verfolgt (Grand Reims Mobilités sendet nur die nächste Stunde); die Uhrzeit ist die des Fahrplans.
- **Keine Abfahrt in der eingegebenen Richtung**: Die Ziele sind die letzten Haltestellen der Fahrten, von Grand Reims Mobilités manchmal abgekürzt („Hôpital Debré“, „Neufchâtel“, „Gare Champ. TGV“, „C.C. Cernay“); leere die Richtung, um alle zu sehen.
- **Keine Verkehrsmeldungen**: Grand Reims Mobilités veröffentlicht sie nicht in seinen Open Data; siehe grandreims-mobilites.fr.
- **„Die Open Data von Grand Reims Mobilités antworten nicht“**: Die Integration versucht es bei jeder Lesung erneut; bis dahin kommen die Abfahrten aus dem gespeicherten Fahrplan.
- **Ein Problem melden**: Drücke **Diagnose** und kopiere die Zeilen, die mit „Grand Reims Mobilités diagnostic“ beginnen, aus dem Tab Protokolle in ein GitHub-Issue oder eine Antwort im Forum, mit den Versionen von Gladys und der Integration.
