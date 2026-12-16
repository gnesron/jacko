# Treningslogg – spec

Dec 9, 2026 · @Paul

## Mål og omfang

En personlig treningslogg for styrketrening på iPhone. Den viser hva du gjorde i forrige økt på samme øvelse, og markerer om du slo det. Appen er en PWA som hostes på GitHub Pages, og alle data lagres lokalt på telefonen.

**Kjernefunksjon:** Når du logger et sett, står forrige økts sett nummer N rett ved siden av. Slår du vekten, repsene eller estimert 1RM, blir settet markert grønt.

**Må ha (v1):**

- Starte, logge og fullføre en økt raskt med én hånd
- Se forrige økts sett per øvelse under logging
- Markere progresjon og personlige rekorder (PR)
- Historikk per økt og per øvelse
- Virke helt offline
- Eksport og import av alle data

**Ikke-mål (v1):**

- Ingen konto, server eller synk mellom enheter
- Ingen Apple Watch- eller Helse-integrasjon
- Ingen sosiale funksjoner
- Ingen ferdige treningsprogrammer eller AI-forslag

## Teknisk stack og begrensninger

Appen er ren HTML, CSS og JavaScript uten byggesteg, rammeverk eller npm-avhengigheter, slik at repoet kan pushes rett til GitHub Pages.

| Valg | Bestemt |
| --- | --- |
| Språk | Vanilla JS (ES-moduler), HTML, CSS |
| Lagring | IndexedDB via en liten egen wrapper (`db.js`) |
| Offline | Service worker med cache-first for app-filene |
| Hosting | GitHub Pages, public repo, HTTPS |
| Målplattform | iOS Safari, installert på hjemskjermen (iOS 17+) |
| Grafer | Egen enkel SVG-tegning, ikke bibliotek |
| Ruting | Hash-basert (`#/session`, `#/history` osv.) |

**Filstruktur:**

- `index.html`, `manifest.json`, `sw.js`
- `css/app.css`
- `js/app.js` (oppstart og ruting), `js/db.js`, `js/progress.js` (sammenligningslogikk), `js/views/*.js` (én fil per skjerm)
- `icons/icon-180.png`, `icons/icon-192.png`, `icons/icon-512.png`
- `fonts/jolly-lodger-latin.woff2` (tittelfont, SIL Open Font License i `fonts/OFL.txt`)

Alle stier skal være relative, siden appen ligger under `/``j``ac``ko``/` og ikke i roten av domenet.

## Datamodell

Fem object stores i IndexedDB-databasen `treningslogg`. Alle id-er er UUID-er fra `crypto.randomUUID()`, og alle tidspunkt er ISO-strenger. Vekt lagres alltid i kg.

| Store | Felt | Indekser |
| --- | --- | --- |
| `exercises` | `id`, `name`, `type` (`weight_reps`, `bodyweight_reps`, `time`), `muscleGroup`, `archived`, `createdAt` | `name` |
| `sessions` | `id`, `templateId?`, `name`, `startedAt`, `finishedAt?`, `notes?` | `startedAt` |
| `sets` | `id`, `sessionId`, `exerciseId`, `order` (øvelsens rekkefølge i økta), `setIndex` (1, 2, 3 …), `weightKg?`, `reps?`, `seconds?`, `rpe?`, `isWarmup`, `completedAt` | `sessionId`, `exerciseId`, `[exerciseId, completedAt]` |
| `templates` | `id`, `name`, `exercises` (liste med `exerciseId` og planlagt antall sett) | – |
| `meta` | `key`, `value` (blant annet `schemaVersion`, `unit`, `lastBackupAt`) | – |

**Regler:**

- En økt er aktiv så lenge `finishedAt` mangler. Det kan bare finnes én aktiv økt om gangen.
- Oppvarmingssett (`isWarmup`) tas aldri med i sammenligning eller PR.
- Øvelser slettes aldri når de har historikk, de arkiveres.
- `schemaVersion` starter på 1. Alle endringer i modellen skjer gjennom en nummerert migrering i `onupgradeneeded`, aldri ved å slette data.
- Appen leveres med ingen øvelser, men brukeren lager egne

## Skjermer og brukerflyt

Appen har seks skjermer og en fast bunnmeny med ikoner i stedet for tekst: Hjem (hus), Historikk (bok), Øvelser (biceps som strammes) og Innstillinger (tannhjul). Aktiv fane er blå, de andre grå. Under en aktiv økt viser bunnmenyen en stripe med «Økt pågår» og «Fortsett økt». Appen måler ikke hvor lenge en økt varer, siden økter ofte logges i etterkant.

1. **Hjem:** Stor knapp «Start tom økt», under den malene som kort. Siste økt vises ikke her, den finnes i Historikk.
2. **Aktiv økt:** Tittel og øvelsene i rekkefølge. Hver øvelse er et kort med en rad per sett:
   - Kolonner: Sett · Forrige · kg · Reps · ✓
   - «Forrige» viser for eksempel `80 × 8` fra samme settnummer sist øvelsen ble gjort, i grått.
   - kg og reps er forhåndsutfylt med forrige verdi, så et uendret sett krever bare ett trykk på ✓.
   - «+ Sett» kopierer verdiene fra settet over. Sveip til venstre sletter et sett.
   - «+ Øvelse» åpner søk i øvelseslista.
   - Hvileklokke starter automatisk når et sett hukes av (standard 120 s, kan endres).
3. **Fullfør:** Oppsummering med totalt volum (kg × reps), antall sett og nye PR-er. Valg om å lagre økta som mal.
4. **Historikk:** Liste over økter, nyeste først. Trykk åpner økta med alle sett og kan redigeres.
5. **Øvelsesdetalj:** Graf over beste e1RM og toppvekt over tid, PR-liste og alle tidligere sett for øvelsen.
6. **Innstillinger:** eksport og import av data, appversjon og feillogg.

**Krav til UI:** Alle trykkflater minst 44 × 44 pt. Tallfelt bruker `inputmode="decimal"` for kg og `inputmode="numeric"` for reps. Respekter `safe-area-inset` og systemets mørk/lys-modus.

Appen skal oppføre seg som en native app på iPhone, uten zoom, uten gummistrikk-scroll og uten historikk å sveipe tilbake i:

- **Viewport:** `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">`.
- **Ingen dobbelttrykk-zoom eller gummistrikk:** `html, body { touch-action: manipulation; overscroll-behavior: none; }`.
- **Ingen zoom ved fokus:** `input`, `select` og `textarea` har minst 16px skriftstørrelse.
- **Ingen knip-zoom:** `gesturestart` blokkeres med `preventDefault()` i `app.js`, siden iOS Safari ignorerer `user-scalable=no`.
- **Ingen nettleserhistorikk:** skjermbytter bruker `location.replace()`, også for vanlige lenker, så det ikke finnes noe å sveipe tilbake til.
- **Egne sveip skal fortsatt virke,** for eksempel sveip for å slette sett.

## Progresjonslogikk

All sammenligning ligger i `js/progress.js` som rene funksjoner uten DOM, slik at de kan testes isolert.

**Forrige økt:** For en øvelse er «forrige» den siste fullførte økta (før den aktive) som har minst ett arbeidssett på øvelsen. Sett N sammenlignes med sett N derfra. Har forrige økt færre sett, vises «–».

**Estimert 1RM (Epley), bare for 1–12 reps:**

```latex
e1RM = w \cdot \left(1 + \frac{r}{30}\right)
```

Her er w vekten i kg og r antall reps. Over 12 reps brukes ikke e1RM, bare vekt og reps.

**Status per sett**, vurdert når settet hukes av:

| Status | Regel | Visning |
| --- | --- | --- |
| Bedre | Mer vekt med minst like mange reps, eller flere reps på minst lik vekt | Grønn rad, ▲ |
| Likt | Samme vekt og reps | Nøytral |
| Bytte | Mer vekt men færre reps (eller motsatt): avgjøres av e1RM | Grønn hvis høyere e1RM, ellers nøytral |
| Dårligere | Lavere på begge, eller lavere e1RM | Svak oransje, ▼ |
| Ingen data | Første gang eller ingen sett N sist | Nøytral |

**PR-er** sjekkes mot hele historikken for øvelsen, ikke bare forrige økt:

- Tyngste vekt løftet (uansett reps)
- Beste e1RM
- Flest reps på en gitt vekt
- Mest volum i én økt

En PR vises som et merke på settet og listes i oppsummeringen. For kroppsvektsøvelser gjelder bare reps, og for tidsøvelser bare sekunder.

## Lagring, eksport og backup

All data ligger bare på telefonen, så eksport er eneste backup. Den skal derfor være lett å ta og lett å huske.

- **Persistent lagring:** Kall `navigator.storage.persist()` ved oppstart. Installert på hjemskjermen slettes ikke dataene etter 7 dager uten bruk, slik iOS ellers kan gjøre for nettsider.

## PWA, offline og hosting

Appen skal kunne installeres fra Safari og virke i flymodus etter første besøk.

- **manifest.json:** `name` «JACKO», `short_name` «JACKO», `start_url` og `scope` satt til `./`, `display: standalone`, `theme_color` og `background_color`, ikoner 192 og 512 px.
- **iOS-tagger i `index.html`:** `apple-touch-icon` (180 px), `viewport` med `viewport-fit=cover`, og `apple-mobile-web-app-status-bar-style`.
- **Service worker:** Cache-first for alle app-filene. Cachenavnet inneholder versjonen, for eksempel `treningslogg-v1`. Ved `activate` slettes alle andre cacher.
- **Oppdatering:** Når en ny service worker venter, vises et banner «Ny versjon – trykk for å oppdatere» som kaller `skipWaiting` og laster siden på nytt. Appen oppdateres aldri midt i en aktiv økt uten at brukeren velger det.
- **Versjon:** Ett sted (`js/version.js`) styrer både cachenavnet og versjonen som vises i Innstillinger. Den må økes ved hver deploy.
- **Feillogg:** Fang `error` og `unhandledrejection`, lagre de siste 50 i minnet og vis dem i Innstillinger → Feillogg. Det erstatter Safari Web Inspector, som krever Mac.
- **Hosting:** GitHub Pages fra `main`, rotmappe. URL: `https://``g``ne``s``r``o``n``.github.io/``j``a``c``ko``/`.

## Byggerekkefølge

Appen bygges i åtte steg. Hvert steg testes på iPhone og committes før neste starter.

1. **Skjelett og PWA:** Filstruktur, ruting, bunnmeny, manifest, service worker, ikoner og feillogg.
   - Ferdig når: appen kan legges på hjemskjermen, åpnes i flymodus og viser tomme skjermer.
2. **Database og øvelser:** `db.js` med migrering til versjon 1 og Øvelser-skjermen med søk og «ny øvelse».
   - Ferdig når: en egen øvelse overlever at appen lukkes og åpnes igjen.
3. **Logge en økt:** Start, legg til øvelser, logg sett, huk av, fullfør. Aktiv økt gjenopprettes hvis appen lukkes.
   - Ferdig når: en hel økt kan logges med én hånd på under to minutter.
4. **Forrige økt og progresjon:** «Forrige»-kolonnen, forhåndsutfylling, statusfarger og PR-merker, med tester for `progress.js`.
   - Ferdig når: to økter på rad viser riktig sammenligning for alle fem statusene.
5. **Historikk og redigering:** Historikk-lista, øktvisning og redigering av fullførte økter.
   - Ferdig når: en endring i en gammel økt slår gjennom i «Forrige» og PR-er.
6. **Eksport, import og backup:** JSON, CSV, import med erstatt/slå sammen, og backup-banner.
   - Gjort: JSON-eksport og import med erstatt eller slå sammen. CSV og backup-banner er utsatt.
   - Ferdig når: eksport, sletting av appdata og import gir nøyaktig samme data tilbake.
7. **Øvelsesdetalj, maler og finpuss:** Graf for e1RM og toppvekt, maler, oppsummering og mørk modus.
   - Ferdig når: appen brukes på en ekte treningsøkt uten at noe må fikses underveis.
8. **Utseende:** Ikoner i bunnmenyen og JACKO-tittelen på Hjem i Jolly Lodger, sentrert og større.
   - Ferdig når: utseendet er godkjent på telefonen.

## Versjon 2: Kondisjon

Appen får en egen del for kondisjon ved siden av styrke. Appen støtter løping (måles i km/t), og sykling og ski (måles i watt), både intervaller (for eksempel 4×4 min med 2 min pause) og rolige turer, som er én økt med ett langt drag. Svømming kan komme senere. Alt lagres fortsatt lokalt, og synk venter.

**Bunnmeny med seks ikoner**, fra venstre:

| Fane | Ikon |
| --- | --- |
| Hjem styrke | Hus med en liten muskel nede til høyre |
| Hjem kondisjon | Hus med en liten sko nede til høyre |
| Historikk (felles) | Bok |
| Øvelser styrke | Biceps som strammes |
| Øvelser kondisjon | Sko |
| Innstillinger | Tannhjul |

**Kondisjonsøvelser** er øktformater som «4×4 løping» eller «Rolig tur». Hver har aktivitet (valgt i «Ny øvelse»; en ny aktivitet er én linje i `ACTIVITIES` i `js/cardio-plan.js`, med navn og målemåte `speed` eller `watt`), minutter per drag og minutter pause. Antall drag hører til økta og velges under logging, slik som antall sett for styrke. Lista på Øvelser kondisjon grupperes etter aktivitet, for eksempel under overskriften «Løping». En rolig tur er en øvelse med ett langt drag og 0 min pause.

**Hjem kondisjon** viser kondisjonsøvelsene som kort med «Start». Siste økt vises ikke på noen av Hjem-sidene, bare i Historikk. Øverst på Hjem står en stor sko som logo, og på Hjem styrke en biceps, i stedet for JACKO-teksten. Øvelser styrke har ikke søkefelt. Det trengs ingen egne maler, siden øvelsen allerede beskriver hele økta.

**Logging av en kondisjonsøkt:**

- Kolonner: Drag · Forrige · km/t · Puls · ✓
- Drag-lengden og pausen står over radene, for eksempel «4 min drag · 2 min pause».
- Antall drag forhåndsutfylles med like mange som forrige gang øvelsen ble gjort, og første gang med ett. «+ Drag» legger til ett, og sveip til venstre sletter ett.
- Fart og puls forhåndsutfylles fra forrige gang, som for styrke.
- Fart skrives inn i km/t. Under km/t-feltet i hver rad står bare tempoet, for eksempel «4:30/km». Distanse og fart ved 170 vises i Fullfør og på øvelsessiden, ikke under loggingen.
- Puls er snittpulsen for hele draget, slik klokka viser den.
- Fullfør viser antall drag, distanse i drag, snittfart og snittpuls, og eventuelle nye PR-er.

**Progresjon:** Hovedtallet er «fart ved 170», estimert fart ved en fast referansepuls. Det tilsvarer e1RM for styrke. Hvilepuls (standard 60) og referansepuls (standard 170) settes i Innstillinger. Fart ved referansepuls regnes ut når den vises og lagres ikke, så en ny hvilepuls slår gjennom i all historikk.

```latex
v_{170} = v \cdot \frac{170 - HR_{hvile}}{HR_{snitt} - HR_{hvile}}
```

- **Status per drag** sammenlignes med samme drag forrige gang: høyere fart ved 170 er bedre (grønn), lik er nøytral og lavere er dårligere (oransje). Mangler puls, brukes farten alene.
- **PR-er:** beste fart ved 170, raskeste drag og lengste distanse i én økt.
- **Watt (sykling og ski):** kolonnen heter Watt i stedet for km/t, og det står ikke tempo under. Progresjonen er «watt ved 170» med samme formel. PR-ene er beste watt ved 170, høyeste watt og mest arbeid i én økt (kJ = watt × sekunder / 1000). Grafen viser beste og snitt watt ved 170 og arbeid på høyre akse. Hvilepuls og referansepuls er felles for alle aktiviteter.
- **Graf på øvelsessiden:** beste og snitt «fart ved 170» per økt på venstre akse og distanse i drag på høyre akse. Det er samme graf med to akser som for styrke.
- Distansen i et drag regnes ut som fart × varighet og lagres ikke.

**Datamodell v2 (schemaVersion 2):**

| Store | Endring |
| --- | --- |
| `exercises` | Nytt felt `category` (`strength` eller `cardio`). Kondisjonsøvelser har `type: 'run'`, `activity: 'running'`, `workMinutes` og `restMinutes`. Antall drag lagres ikke på øvelsen. Øvelser laget før denne endringen kan ha et `intervals`-felt, som overses. |
| `sessions` | Nytt felt `category` (`strength` eller `cardio`). |
| `sets` | Kondisjonsdrag bruker `speedKmh` (løping) eller `watts` (sykling og ski), `avgHr` og `durationSec`. `weightKg` og `reps` er `null`. `watts` kom til uten ny schemaVersion, siden det bare er et nytt felt. |
| `meta` | Nye nøkler `restingHr` og `referenceHr`. |

- Migreringen setter `category: 'strength'` på alle eksisterende øvelser og økter. Ingen data slettes.
- Import godtar både v1- og v2-filer. En v1-fil oppgraderes på samme måte som databasen før den importeres.
- Det kan fortsatt bare være én aktiv økt om gangen, uansett kategori.

### Faser for versjon 2

Hver fase testes på iPhone og committes før neste starter, med meldinger på formen `fase 2: bunnmeny med seks faner`.

1. **Datamodell v2:** Migrering til schemaVersion 2, import av både v1- og v2-filer, og tester for begge.
   - Ferdig når: alle eksisterende data er urørt etter oppdatering på telefonen, og en v1-backup kan importeres.
2. **Bunnmeny og navigasjon:** Seks ikoner, ruter for Hjem kondisjon og Øvelser kondisjon, og tomme skjermer. Hjem og Øvelser for styrke viser bare styrke.
   - Ferdig når: ikonene er godkjent på telefonen og alle seks fanene virker.
3. **Kondisjonsøvelser:** Lista gruppert etter aktivitet, «Ny øvelse» med navn, minutter drag og minutter pause, og sletting eller arkivering som for styrke.
   - Ferdig når: «4×4 løping» og «Rolig tur» kan lages og overlever at appen lukkes.
4. **Logge en kondisjonsøkt:** Start fra Hjem kondisjon, rader per drag, + Drag, sveip for å slette, forhåndsutfylling, aktiv-stripen og Fullfør med distanse og snitt.
   - Ferdig når: en 4×4-økt kan logges på under ett minutt etter at den er løpt.
5. **Progresjon og graf:** «Fart ved 170» i `progress.js` med tester, statusfarger, PR-er, grafen på øvelsessiden og hvilepuls og referansepuls i Innstillinger.
   - Ferdig når: to økter på rad viser riktig status, og grafen viser alle tre linjene.
6. **Felles historikk:** Begge kategorier i samme liste, med muskel- eller sko-ikon per økt, og redigering av gamle kondisjonsøkter.
   - Ferdig når: en endring i en gammel kondisjonsøkt slår gjennom i «Forrige», PR-er og graf.

## Instruks til Claude Code

Legg denne specen i repoet som `SPEC.md` (eksporter dokumentet som Markdown), og lag en `CLAUDE.md` med reglene under.

**Arbeidsmåte:**

- Jobb ett steg fra Byggerekkefølge om gangen. Stopp etter hvert steg og vent på at jeg har testet på telefonen.
- Commit etter hvert fungerende steg med en kort melding på formen `steg 3: logging av økt`.
- Spør før du endrer datamodellen. Enhver endring krever en ny `schemaVersion` og en migrering.
- Øk versjonen i `js/version.js` ved hver endring som skal deployes.

**Kodestil:**

- Ingen rammeverk, ingen byggesteg og ingen npm-pakker i selve appen.
- Små ES-moduler med én oppgave hver. Ingen globale variabler utenom oppstart i `app.js`.
- All tekst i UI-et på norsk bokmål.
- Kommenter bare det som ikke er selvforklarende.

**Testing:**

- `progress.js` og migreringene testes med Nodes innebygde testkjører (`node --test tests/`), uten avhengigheter.
- Test alltid i iOS Safari i tillegg til desktop. Kjente fallgruver er tastaturet som dekker feltet, `safe-area` og at service workeren holder på gamle filer.
- Hvis noe feiler på telefonen, sjekk Innstillinger → Feillogg og lim inn innholdet.
