# EMA'S CHRISTMAS ARCADE

Sei minigiochi in un villaggio natalizio illustrato, con le pose e le espressioni originali di Ema. Il gioco e tutti i record locali funzionano senza account Azure né registrazione: alla prima partita basta un nickname.

## Avvio locale

Occorrono Node.js **22.12 o successivo** e npm. La modalità locale è quella predefinita: lascia vuoto `VITE_API_URL`.

```powershell
npm install
npm run dev
```

Apri l'indirizzo mostrato da Vite. Per provare la PWA, esegui `npm run build` e `npm run preview`. Apri l'app almeno una volta con la rete disponibile e aspetta che completi la cache. Da quel momento il villaggio, i font, gli asset e tutti e sei i giochi funzionano anche senza connessione. L'installazione dipende dal browser; in produzione richiede HTTPS. I dati locali appartengono al browser e all'indirizzo utilizzato: cancellare i dati del sito elimina anche nickname e record.

| Attrazione | Comandi e durata |
| --- | --- |
| Christmas Run | Spazio, ↑ o tocco per saltare; ↓ o scorri verso il basso per scivolare. 120 s. |
| Snowball Battle | Mira, tieni premuto e rilascia per lanciare. Da tastiera, frecce e Spazio. 90 s. |
| Frozen Escape | WASD, frecce o joystick a schermo. 90 s. |
| Save Christmas | A/D, ←/→ o trascina Ema. 60 s, fino a 90 s con gli orologi. |
| Azure Christmas Outage | Scegli con 1–3 o tocca una risposta; ogni spiegazione rimanda a Microsoft Learn. 180 s. |
| Christmas Memory | Tocca o attiva le carte con la tastiera. 6, 8 o 9 coppie; massimo 5 minuti. |

La classifica locale somma i sei record personali, fino a 60.000 punti; il podio mostra solo le posizioni effettivamente occupate. Il profilo mostra stelle, partite e 22 distintivi. Nella schermata dei risultati puoi aprire l'anteprima della cartolina e scegliere il PNG quadrato (1080×1080) o verticale (1080×1920); il QR apre un collegamento al gioco, non un risultato o una credenziale. Le qualifiche di Azure Christmas Outage sono ricompense ludiche, non certificazioni o riconoscimenti Microsoft.

## Backend facoltativo con emulatore

Per riprodurre la modalità online in locale, installa **Azure Functions Core Tools v4** e **Azurite**. Usa Node.js 22 per rispecchiare il runtime previsto in cloud. Da questa cartella, usa tre terminali:

```powershell
# Terminale 1: storage locale, solo sulle porte loopback predefinite.
azurite --location .azurite
```

```powershell
# Terminale 2: API, da cartella api dopo la compilazione.
npm install --prefix api
npm run build --prefix api
Copy-Item api\local.settings.example.json api\local.settings.json
Set-Location api
func start --port 7071
```

```powershell
# Terminale 3: frontend con proxy verso Functions.
$env:VITE_API_URL = '/api/arcade'
npm run dev
```

Se le porte standard sono occupate, usa un'istanza Azurite dedicata con endpoint Blob, Queue e Table espliciti in `AzureWebJobsStorage` e `ARCADE_TABLE_CONNECTION`. Il proxy Vite punta a Functions su `127.0.0.1:7071`. Per tornare in locale, lascia vuoto `VITE_API_URL` e riavvia Vite. `local.settings.json` non va pubblicato.

L'API sotto `/api/arcade` espone `POST /players`, `POST /rounds`, `POST /rounds/{id}/complete`, `GET /leaderboard`, `GET /profile` e `GET /achievements`. La creazione restituisce un identificativo anonimo e un token; le operazioni personali usano `Authorization: Bearer <id>.<token>`. La classifica legge `game=total` o un ID gioco e `limit=10` o `100`; con il token include la propria posizione.

| Tabella | Partizione e righe |
| --- | --- |
| `ArcadeState` | UUID giocatore per profilo e sessioni; partizione separata per contatori al minuto. Profilo e risultato si aggiornano nella stessa transazione, protetta da ETag. |
| `ArcadeRanks` | Una partizione per gioco o totale. Chiave ordinabile per punteggio inverso e data; riga indice per giocatore. Il retry ripara la proiezione senza duplicare le partite. |

**Limite della classifica pubblica:** il server genera i seed e ricalcola i replay di Christmas Memory e Azure Christmas Outage. Gli altri quattro giochi sono esclusi finché non avranno un replay verificabile lato server: il totale online è quindi al massimo 20.000 punti. La modalità offline, compreso il fallback a rete assente, non invia in seguito i punteggi. Scadenza, deduplicazione, controllo delle sequenze e dei tempi riducono gli invii non validi, ma non provano che la partita sia umana. Le posizioni oltre la top 100 richiedono la lettura delle righe precedenti; è una scelta per volumi contenuti, non un indice di rango a costo costante.

## Azure — in attesa di approvazione

Il piano propone **Static Web Apps Standard** con backend collegato via `/api`, **Azure Functions Flex Consumption** Linux con Node.js 22, **Storage Standard LRS** privato con VNet/Private Link e identità gestita con ruoli dati minimi. Application Insights è facoltativo. L'ingresso HTTP di Functions deve restare raggiungibile per il collegamento SWA e protetto tramite il meccanismo di autenticazione del collegamento; il vincolo di rete privata riguarda Storage. La regione preferita per Functions e Storage è **Italy North**, con **West Europe** in alternativa, previa verifica di SKU e quote; la regione SWA va verificata a parte. Nessun file Bicep è stato generato e nessuna risorsa è stata creata.

Dopo approvazione, si potrà controllare la sottoscrizione in sola lettura con `az account show`, `az functionapp list-flexconsumption-locations -o table` e `az provider show --namespace Microsoft.Web --query "resourceTypes[?resourceType=='staticSites'].locations[]" -o table`. Questi elenchi non sostituiscono la verifica delle quote e della disponibilità nella sottoscrizione. Vedi i riferimenti Microsoft per [regioni di Flex Consumption](https://learn.microsoft.com/azure/azure-functions/flex-consumption-plan), [API Functions collegate a SWA](https://learn.microsoft.com/azure/static-web-apps/functions-bring-your-own) e [Functions con rete virtuale](https://learn.microsoft.com/azure/azure-functions/functions-networking-options).

La pipeline `.github/workflows/deploy.yml` **non viene eseguita sui push**. È predisposta per risorse già create e collegate, su `main`, con conferma `PUBBLICA` e ambiente GitHub `production`. Prima di usarla servono autorizzazione separata, approvatori sull'ambiente, configurazione OIDC (`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`), nome dell'app (`AZURE_FUNCTION_NAME`), token SWA come secret e `ARCADE_TABLE_ENDPOINT` in Functions. In cloud l'app usa Managed Identity, non `ARCADE_TABLE_CONNECTION`. Il ruolo dati dell'app per la persistenza è `Storage Table Data Contributor`; i ruoli necessari allo storage host e di distribuzione di Functions vanno verificati separatamente. La pipeline e la rete privata non sono state verificate su Azure.

## Verifiche e struttura

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
npm run build --prefix api
npm run test:e2e
```

Playwright usa Edge per impostazione predefinita; con il browser Playwright già installato puoi impostare `$env:PLAYWRIGHT_CHANNEL = 'chromium'`. I test usano una build locale e un frontend separato per verificare il fallback API. La build dev'essere locale (`VITE_API_URL` vuoto).

`src/games` separa i sei giochi; `src/engine` e `src/controllers` condividono motore e personaggio; `src/services` gestisce profilo, punteggi, modalità online e cartoline. `public/assets` ospita elementi originali e decorazioni. `api/src` include endpoint, replay e adapter Table Storage; `TASKS.md` riporta lo stato e i limiti verificati.

Made with Christmas spirit by Emanuele Ciminaghi

Microsoft MVP | Microsoft Certified Trainer

Built with GitHub Copilot & Microsoft Azure

[GitHub](https://github.com/CiminaghiEmanuele) · Progetto indipendente, non ufficiale Microsoft.
