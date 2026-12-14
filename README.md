# Kollaborative Mindmap

Browserbasierte Gruppen-Mindmap für Workshops zu beliebigen Themen. Das Frontend läuft vollständig über **GitHub Pages**; für die gemeinsamen Daten wird ein **Supabase-Projekt** genutzt. Es ist keine lokale IPv4-Adresse, kein eigener Server und keine Installation auf Teilnehmergeräten nötig.

## Enthalten

- Referentenansicht zur Vorbereitung und Session-Erstellung
- Start mit leerer Mindmap, einer eingebauten Vorlage oder eigenen Vorgaben als JSON-Datei
- Vorlage **„Must haves und No Gos JenaCraft“**
  - Must Haves
  - No Gos
  - Anmerkung
  - Gern besuchte Orte
- frei bearbeitbare Äste vor Sessionstart
- Session-Code + Teilnehmerlink + QR-Code
- Gruppenauswahl über Tastenfeld
- getrennte Gruppen-Mindmaps
- verschachtelte Knoten / Unterpunkte
- `#Collect` für die zusammengeführte Gesamtmindmap
- Gruppenlabels `G1`, `G2`, … in der Gesamtansicht
- Live-Aktualisierung durch Polling
- Teilnehmende können die Knoten ihrer eigenen Gruppe per Maus oder Touch verschieben
- gemeinsame, synchronisierte Gesamtansicht für Referent und Teilnehmende
- Schaltfläche „Automatisch anordnen“ in der Referentenansicht, um manuelle Positionen zurückzusetzen und Überlappungen zu beseitigen
- Session sperren/öffnen
- Auswertung pro Gruppe und Ast
- Export als SVG, JPG, PDF und JSON
- responsives Farbset
- keine Namen, E-Mails oder Teilnehmerkonten erforderlich

## Schnellstart

Die ausführliche Anleitung steht in [`docs/SETUP.md`](docs/SETUP.md).

Kurzfassung:

1. kostenloses Supabase-Projekt anlegen
2. `sql/schema.sql` im Supabase SQL Editor ausführen
3. Project URL + **Publishable Key** in `assets/js/config.js` eintragen
4. dieses Verzeichnis in ein GitHub-Repository pushen
5. GitHub → Settings → Pages → Source: **GitHub Actions**
6. Workflow abwarten und Page öffnen
7. `moderator.html` öffnen und Session starten

Wenn bereits eine ältere Datenbank verwendet wird, `sql/schema.sql` nach dem Update erneut vollständig im Supabase SQL Editor ausführen. Die Datei ergänzt die neuen RPC-Funktionen ohne bestehende Sessions zu löschen.

## Sicherheit

Im Frontend steht **nur** der Supabase Publishable Key. Das ist für Browseranwendungen vorgesehen. Der Supabase Secret Key gehört **niemals** in dieses Repository oder in JavaScript. Tabellen sind für `anon` und `authenticated` direkt gesperrt; die Web-App arbeitet nur mit den in `schema.sql` definierten RPC-Funktionen.

Die Gruppennummer ist bewusst eine niederschwellige Workshop-Identität, kein sicheres Benutzerkonto. Wer Session-Code und Gruppennummer kennt und die API manuell anspricht, könnte theoretisch innerhalb dieser Gruppe schreiben. Für ein schulisches Workshopsetting ohne personenbezogene Daten ist das meist angemessen. Für prüfungsrelevante oder sensible Daten sollte echte Authentifizierung ergänzt werden.

## Projektstruktur

```text
.
├── index.html
├── participant.html
├── moderator.html
├── assets/
│   ├── css/style.css
│   └── js/
│       ├── config.js
│       ├── supabase-client.js
│       ├── common.js
│       ├── templates.js
│       ├── participant.js
│       └── moderator.js
├── templates/beispiel-vorlage.json
├── sql/schema.sql
├── docs/SETUP.md
└── .github/workflows/pages.yml
```

## Hinweis zu externen Bibliotheken

Die Page lädt `@supabase/supabase-js`, `qrcodejs` und `jsPDF` über jsDelivr. Damit müssen die Workshopgeräte lediglich Internetzugriff auf die GitHub Page und diese CDN-Ressourcen haben.


## Eigene Vorgaben als JSON importieren

In der Referentenansicht **„Vorlage (JSON) importieren“** wählen. Die Datei füllt das Formular; Titel und Äste lassen sich vor dem Start noch ändern. Ein Muster liegt unter [`templates/beispiel-vorlage.json`](templates/beispiel-vorlage.json).

| Feld | Pflicht | Inhalt |
|---|---|---|
| `format`, `version` | ja | `"mindmap-template"`, `1` |
| `title` | ja | 1–120 Zeichen |
| `branches` | ja | 1–40 Äste, je ein Text oder `{ "title", "color", "items" }` |
| `branches[].title` | ja | 1–80 Zeichen |
| `branches[].color` | nein | `#rrggbb` |
| `branches[].items` | nein | vorgegebene Einträge: Text (1–240 Zeichen) oder `{ "text", "items" }`, bis 6 Ebenen und 300 Einträge |
| `settings` | nein | `root_position` (`left`, `right`, `top`, `bottom`, `center`), `root_orientation` (`horizontal`, `vertical`), `participants_can_export`, `participants_see_all_groups`, `participants_can_change_group`, `participants_can_edit`, `participants_can_delete`, `normalization_rules` |

Vorgegebene Einträge erscheinen als Referentenbeiträge. Teilnehmende sehen sie nur, wenn `participants_see_all_groups` auf `true` steht. Unterpunkte können Teilnehmende nicht an sie anhängen, sondern nur an Astköpfe und eigene Knoten.

Das ist etwas anderes als **„JSON-Arbeitsstand importieren“**: Dort wird ein Backup einer früheren Session vollständig wiederhergestellt.

## Session zurücksetzen

Die Referentenansicht enthält **„Auf Vorlage zurücksetzen“**. Beim JenaCraft-Template werden alle Beiträge gelöscht und Titel sowie Standardäste wiederhergestellt; sonst werden alle Beiträge gelöscht (auch die aus einer importierten Vorlage) und die Aststruktur bleibt erhalten.

## Session-Lifecycle und temporäre Datenhaltung

Supabase ist ausschließlich ein temporärer Kollaborationsspeicher. Beim Start einer Session merkt sich die Referentenansicht Session-Code und Moderator-Token ausschließlich im `localStorage` des verwendeten Browsers. Ein Reload, das Schließen des Browsers oder ein späteres Wiederöffnen erzeugt deshalb keine neue Session: Die Ansicht bietet an, die vorhandene Session fortzusetzen.

Eine Session wird nur durch **„Session beenden“** unmittelbar aus Supabase entfernt. Der Dialog bietet vorher einen JSON-Export an. Die Löschung ist über den Moderator-Token abgesichert; durch die vorhandenen `ON DELETE CASCADE`-Beziehungen werden zugehörige Äste und Knoten mit entfernt. Ist ein lokaler Verweis nach einer manuellen Löschung oder Bereinigung nicht mehr gültig, kann er ohne technischen Fehler entfernt oder ein JSON-Backup importiert werden.

## JSON-Backup und Wiederherstellung

**JSON sichern** erzeugt ein vollständiges, wiederherstellbares Backup mit Titel, Vorlage, Layout, Exportrecht, Astfarben, Ästen, Knoten, Gruppen und Eltern-Kind-Beziehungen. Es enthält ausdrücklich **keinen** Moderator-Token, keinen Secret Hash, keine API-Schlüssel und keine anderen Zugangsdaten.

Über **„JSON-Arbeitsstand importieren“** wird die Datei zunächst geprüft und mit Titel, Anzahl der Äste, Gruppen und Beiträge vorgeschaut. Beim Wiederherstellen entsteht immer eine neue Session mit neuem Code, neuem Moderator-Token und neuen Datenbank-IDs. Das verhindert, dass eine gelöschte Session technisch reaktiviert werden kann.

## Automatische Bereinigung nach 30 Tagen

Die Standard-Aufbewahrungsdauer beträgt **30 Tage**. `sql/schema.sql` definiert die nicht öffentlich erreichbare Funktion `cleanup_old_mindmap_sessions()`. Das ergänzende, separat auszuführende Skript [`sql/cron.sql`](sql/cron.sql) aktiviert Supabase Cron und plant die Bereinigung täglich um 03:30 UTC.

Für eine andere Frist wird in `sql/schema.sql` der zentrale Ausdruck `interval '30 days'` angepasst, zum Beispiel zu `interval '7 days'`, `interval '14 days'` oder `interval '90 days'`, und anschließend das Schema erneut ausgeführt. Die reguläre, bewusste Session-Löschung ist unabhängig davon sofort wirksam. GitHub Actions ist höchstens ein Fallback: Es bräuchte einen privilegierten Supabase-Schlüssel als GitHub Secret und ist daher nicht der Standardweg.
