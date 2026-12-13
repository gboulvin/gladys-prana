# Prana

Steuern Sie Ihre Prana-Lüftung mit Wärmerückgewinnung lokal über Gladys: Lüfterstufen, Modi, Temperatur, Luftfeuchte, CO2, VOC und Luftdruck. Kein Konto und keine Cloud: Die Integration spricht direkt über Ihr Heimnetz mit dem Gerät.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Prana** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Weisen Sie Ihrem Prana-Gerät im Router eine feste IP-Adresse zu.
2. Öffnen Sie den Reiter **Konfiguration**, tragen Sie die **IP-Adresse** ein und speichern Sie.
3. Mit **Verbindung testen** prüfen Sie, ob das Gerät antwortet.
4. Optional: das **Aktualisierungsintervall** (mindestens eine Minute) und die **CO2-Alarmschwelle** (standardmäßig 1000 ppm).

## Verwendung

Öffnen Sie den Reiter **Erkennung** und fügen Sie das Gerät hinzu. Es bringt:

- die Stufen von **Zuluft**- und **Abluft**lüfter (0 schaltet einen Lüfter aus);
- die Modi **Auto**, **Auto+**, **Winter**, **Nacht**, **Boost**, **Heizung** und **Gekoppelte Lüfter** (eine Prana Neo hat weder Boost noch Heizung);
- die **Display-Helligkeit** (0 bis 6);
- die Sensoren Ihres Modells: Innen- und Außentemperatur, Luftfeuchte, CO2, VOC und Luftdruck.

## Szenen und Dashboards

**Auslöser**: _CO2-Schwelle überschritten_ (einmalig, wenn der Wert die Schwelle der Konfiguration überschreitet), _Modus geändert_ (Fernbedienung, App oder Gerät; nach Modus filterbar) und _Gerät nicht erreichbar_.

**Aktionen**: _Modus einstellen_, _Lüfterstufe einstellen_ (Zuluft, Abluft oder beide) und _Gerät jetzt lesen_, das CO2, Temperatur und Feuchte an die folgenden Aktionen der Szene liefert.

**Widget**: _Prana-Lüftung_ zeigt live CO2, Temperatur und Feuchte, die Verbindung und die Lüfterstufen, mit Tasten für Nacht und Boost.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-prana/issues).
