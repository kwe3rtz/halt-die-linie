# Feedback für externe Tester (#141)

Ohne `VITE_FEEDBACK_URL` gibt es im Spiel keinen Feedback-Knopf und keinen
Netzaufruf. Zum lokalen Test mit einem selbst betriebenen JSON-Test-Webhook:

```sh
VITE_FEEDBACK_URL=http://127.0.0.1:8080/feedback npm run dev
```

Der lokale Webhook muss auf POST mit JSON antworten und bei anderer
Origin CORS für die Spiel-Origin und den Content-Type erlauben. Eine
erfolgreiche 2xx-Antwort ergibt die Erfolgsmeldung; bei HTTP-/Netzfehler
bleibt der eingetippte Text sichtbar. Die automatisierten Tests starten
einen eigenen lokalen Test-Webhook; es wird kein echter Dienst angefragt.

Zum späteren Freischalten: Ziel-Dienst auswählen, Datenschutz/Impressum
ergänzen und `VITE_FEEDBACK_URL` beim Build setzen. Formspree oder ein
eigener Relay erhält die flachen JSON-Felder. Ein Discord-Webhook erhält
ein Embed mit den gleichen Daten und ohne Ping-Erwähnungen.

**Wichtig:** Vite-Variablen sind für jeden Browser-Nutzer sichtbar.
Keine geheimen Webhook-Token oder API-Schlüssel in einen öffentlichen
Build einfügen. Für Discord einen serverseitigen Relay verwenden, der
das private Discord-Webhook-Ziel kennt und die Meldungen begrenzt.
Auch ein öffentliches Formspree-Formular braucht den Spamschutz des
Anbieters. Der spielseitige Ein-Minuten-Schutz speichert lediglich den
Zeitpunkt des letzten Sendeversuchs im localStorage (Sitzungsrückfall,
falls gesperrt). Direkte Aufrufe des Endpunkts kann er nicht verhindern.

Der Tester sieht die übermittelten Daten vor dem Senden. Das Spiel speichert
keine Namen, IP-Adressen oder Meldungstexte; der externe Ziel-Dienst kann
Netzwerkdaten verarbeiten. Keine personenbezogenen Daten ins Textfeld
schreiben. Die Build-Kennung ist der GitHub-Commit bzw. der lokale
Git-Stand. Bildschirmgröße meint die Auflösung in CSS-Pixeln.
