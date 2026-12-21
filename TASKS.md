# EMA'S CHRISTMAS ARCADE — stato di sviluppo

- [x] **1 · Analisi.** Il checkout iniziale conteneva solo `README.md`. Dal pacchetto locale sono stati letti `Copilot.md`, i due mapping e decodificati/visionati tutti i 27 PNG originali: 18 pose RGBA 448×448 e 9 ritratti RGBA 418×418. Le pose guardano a destra e vanno ancorate a (224, 440), con collisioni indipendenti.
- [x] **2 · Architettura.** Creato il progetto React/TypeScript strict, Vite e Tailwind; motore Phaser a caricamento differito, regole comuni e persistenza locale separate dall'integrazione cloud.
- [x] **3 · Villaggio e grafica.** Villaggio SVG originale, Ema e navigazione su mappa; prima anteprima visionata su desktop e mobile.
- [x] **4 · Motore e personaggio.** Controller, pose, audio, timer e scene; verificati caricamento, pausa automatica, ripresa e riavvio nel browser.
- [x] **5 · Sei giochi.** Quattro scene Phaser, Memory e Outage avviati e giocabili in Edge; tutti i 26 URL Microsoft Learn degli incidenti rispondono HTTP 200.
- [x] **6 · Classifiche, achievement e condivisione.** Verificati fine di una partita, record persistente, posizione, sblocco distintivo e download PNG nei due formati; 22 distintivi disponibili.
- [ ] **7 · API e Bicep.** API verificata via HTTP con Functions Core Tools e Azurite: classifica vuota, giocatore anonimo, completamenti Memory e Outage, invio concorrente idempotente, aggiornamento del record e proiezione della classifica. I quattro giochi fisici e quelli offline non entrano nella classifica pubblica. Bicep **in attesa di approvazione**: SWA Standard con proxy `/api`, Functions Flex Consumption Linux Node 22 in Italy North compatibilmente con disponibilità e quote (alternativa West Europe), Storage Standard LRS privato con VNet/Private Link, Managed Identity e ruoli dati minimi, Insights opzionale. Nessuna risorsa o pubblicazione.
- [x] **8 · Test e correzioni.** Installazione, lint, TypeScript, 12 test Vitest e build frontend/API riusciti. Tutti i 13 test Playwright sono passati sia in Edge sia in Chrome. Avvio dei sei giochi verificato anche in Firefox desktop e WebKit con viewport iPhone emulato. Corretto il precache PWA: le icone duplicate impedivano al service worker di servire l'app senza rete. La build segnala la dimensione del chunk Phaser, caricato solo nei giochi d'azione.
- [x] **9 · Revisione visiva.** Villaggio e partite visionati in Edge desktop e mobile emulato, in verticale e orizzontale. Corrette sovrapposizione del titolo, etichetta del centro di controllo e colori del timer. Sei screenshot salvati negli allegati della sessione. Safari su dispositivo reale e prestazioni a 60 FPS su hardware mobile non misurati.
- [x] **10 · README e consegna.** Avvio locale, Azurite, limiti della modalità online e workflow manuale documentati. Consegna sul branch locale, senza push, PR o pubblicazione.

## Seconda iterazione · Direzione artistica

- [x] Acquisite le schermate di partenza su desktop e mobile: villaggio, finestre, sei giochi, esiti, classifica e cartoline.
- [x] Rivisti villaggio, logo, fondali, feedback di punteggio e combo, scene di esito, podio 3D e cartoline con anteprima, senza cambiare le regole dei giochi.
- [x] Confronti prima/dopo archiviati: 84 PNG su desktop e mobile emulato. Corrette la composizione del fondale di Snowball Battle, la resa SVG in Phaser e la barra di partita a 320 px. Verificati anche 844×390, parallasse e movimento ridotto.
- [x] Lint, TypeScript, 12 test Vitest, build PWA e API, 14 test Playwright in Edge riusciti. Verificati entrambi i formati PNG e la matrice QR nelle immagini esportate. Il podio con più giocatori negli screenshot usa dati intercettati solo in locale.
