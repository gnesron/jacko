Instruks til Claude Code
Arbeidsmåte:
• Jobb ett steg fra Byggerekkefølge om gangen. Stopp etter hvert steg og vent på at jeg har testet på telefonen.
• Commit etter hvert fungerende steg med en kort melding på formen steg 3: logging av økt.
• Spør før du endrer datamodellen. Enhver endring krever en ny schemaVersion og en migrering.
• Øk versjonen i js/version.js ved hver endring som skal deployes.
Kodestil:
• Ingen rammeverk, ingen byggesteg og ingen npm-pakker i selve appen.
• Små ES-moduler med én oppgave hver. Ingen globale variabler utenom oppstart i app.js.
• All tekst i UI-et på norsk bokmål.
• Kommenter bare det som ikke er selvforklarende.
Testing:
• progress.js og migreringene testes med Nodes innebygde testkjører (node --test tests/), uten avhengigheter.
• Test alltid i iOS Safari i tillegg til desktop. Kjente fallgruver er tastaturet som dekker feltet, safe-area og at service workeren holder på gamle filer.
• Hvis noe feiler på telefonen, sjekk Innstillinger → Feillogg og lim inn innholdet.
