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

## Azure — infrastruttura e pubblicazione

Il Bicep in `infra/` configura **Static Web Apps Standard** in West Europe e, in Italy North, **Azure Functions Flex Consumption** Linux con Node.js 22, rete virtuale, Storage Standard LRS privato e Application Insights con Log Analytics. `infra/prod.bicepparam` abilita Insights; le alternative supportate dal template sono West Europe per il backend e Insights disabilitato. Lo Storage consente solo HTTPS, senza chiavi condivise: Blob, Queue e Table usano Private Link. L'identità gestita ha i ruoli Blob/Queue necessari all'host e all'archivio di distribuzione, accesso dati limitato alle due tabelle dell'arcade e, se abilitata, pubblicazione della telemetria a Insights. L'ingresso Functions resta raggiungibile da SWA: collegare il backend **prima** di pubblicare il codice e verificare che una richiesta diretta a Functions sia rifiutata.

I nomi seguono le [abbreviazioni CAF](https://learn.microsoft.com/azure/cloud-adoption-framework/ready/azure-best-practices/resource-abbreviations): `<tipo>-emaxmas-prod-<regione>-001`, con `itn` o `weu` (la regione SWA è indipendente). Ad esempio: `rg-emaxmas-prod-itn-001`, `func-emaxmas-prod-itn-001`, `stapp-emaxmas-prod-weu-001`. Lo Storage usa `stemaxmasproditn001`, conforme ai limiti del servizio; le zone DNS globali mantengono i nomi obbligatori `privatelink.{blob,queue,table}.core.windows.net`. Subnet, endpoint e NIC includono anche la funzione o il sottoservizio. Nomi tecnici obbligatori come `default` e gli ID deterministici di RBAC non seguono il prefisso CAF.

Prima di qualunque modifica, confermare i permessi, le quote e i costi della sottoscrizione. Per Flex con VNet, [Microsoft.App deve risultare registrato](https://learn.microsoft.com/azure/azure-functions/flex-consumption-how-to#configure-virtual-network-integration): la registrazione cambia lo stato della sottoscrizione, non quello del resource group. Il preflight ha trovato il provider non registrato; non è stata creata alcuna risorsa. Il prezzo indicativo per SWA Standard, tre endpoint e tre zone private è **circa 29,50 €/mese** a 730 ore, prima di imposte e consumi (Functions, telemetria, Storage e traffico); non è un tetto di spesa.

**Comandi di rilascio, da eseguire solo dopo il completamento dei controlli e l'autorizzazione al rilascio.** Usare PowerShell e indicare sempre la sottoscrizione:

```powershell
$sub = '<ID sottoscrizione MVP - Extended>'
$rg = 'rg-emaxmas-prod-itn-001'
$fn = 'func-emaxmas-prod-itn-001'
$swa = 'stapp-emaxmas-prod-weu-001'

az bicep build --file infra\main.bicep --stdout > $null
az bicep build-params --file infra\prod.bicepparam --stdout > $null
az provider show --namespace Microsoft.App --subscription $sub --query registrationState -o tsv
az functionapp list-flexconsumption-runtimes --runtime node --location italynorth --subscription $sub -o table
az group exists --name $rg --subscription $sub
```

Non proseguire se i controlli falliscono o il gruppo esiste già. Dopo aver verificato che il nome è libero, creare il gruppo e ispezionare il piano senza pubblicare:

```powershell
az group create --name $rg --location italynorth --subscription $sub
az deployment group what-if --subscription $sub --resource-group $rg --mode Incremental --parameters infra\prod.bicepparam
```

Solo dopo un what-if di sole creazioni, senza risorse ignorate o modifiche inattese:

```powershell
az deployment group create --subscription $sub --resource-group $rg --mode Incremental --parameters infra\prod.bicepparam
$functionId = az functionapp show --name $fn --resource-group $rg --subscription $sub --query id -o tsv
az staticwebapp backends link --name $swa --resource-group $rg --subscription $sub --backend-resource-id $functionId --backend-region italynorth
```

Per pubblicare Functions, usare Node.js 22 ed eseguire `npm --prefix api run build`. Preparare una directory pulita con `api\host.json`, `api\package.json`, `api\package-lock.json` e il file compilato `api\dist\arcade.cjs` nella sottocartella `dist`. Eseguire `npm ci --omit=dev` nella directory di staging e creare lo ZIP con `host.json` alla radice, senza includere `local.settings.json` o file `.env`. Per il frontend, compilare con `VITE_API_URL=/api/arcade`.

```powershell
az functionapp deployment source config-zip --name $fn --resource-group $rg --subscription $sub --src '<ZIP Functions>' --build-remote false
$env:VITE_API_URL = '/api/arcade'
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Build frontend non riuscita.' }
$env:SWA_CLI_DEPLOYMENT_TOKEN = az staticwebapp secrets list --name $swa --resource-group $rg --subscription $sub --query properties.apiKey -o tsv
if ($LASTEXITCODE -ne 0 -or -not $env:SWA_CLI_DEPLOYMENT_TOKEN) { throw 'Token di pubblicazione SWA non disponibile.' }
try { swa deploy .\dist --env production } finally { Remove-Item Env:\SWA_CLI_DEPLOYMENT_TOKEN -ErrorAction SilentlyContinue }
```

Installare la [SWA CLI](https://learn.microsoft.com/azure/static-web-apps/static-web-apps-cli) prima del rilascio e non stampare il token. Verificare su HTTPS l'avvio di un gioco, la classifica inizialmente vuota e un replay Memory autenticato e accettato via `/api`. Questa procedura è stata eseguita il 2026-12-21: il collegamento Flex/SWA e la pubblicazione verso lo Storage privato funzionano. L'app è pubblicata su https://polite-desert-0fd0dab03.6.azurestaticapps.net; esiti in `.azure/deployment-plan.md`. Resta da limitare l'host Functions diretto alle sole richieste provenienti da SWA.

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
