# Piano Azure — EMA Christmas Arcade

**Status:** Deployed — 2026-12-21, autorizzazione esplicita dell'utente ("procedi con il deploy")

> URL pubblico: https://polite-desert-0fd0dab03.6.azurestaticapps.net — resource group `rg-emaxmas-prod-itn-001` (italynorth), sottoscrizione MVP - Extended.

- Destinazione: sottoscrizione MVP - Extended; nuovo gruppo dedicato, senza modificare la sottoscrizione predefinita.
- Architettura: Static Web Apps Standard con API collegata; Functions Flex Consumption Linux Node 22; Storage Standard LRS privato con Private Link e identità gestita; Application Insights.
- Regioni: Italy North per il backend (runtime Node.js 22 confermato nel catalogo CLI), West Europe per SWA. Fallback backend parametrizzato: West Europe. Nomi CAF con workload `emaxmas`, ambiente `prod`, regione effettiva e istanza.
- Recipe: `Bicep`, moduli `infra/modules/`, parametri `infra/prod.bicepparam`, pubblicazione locale via Azure CLI e SWA CLI.
- Procedura: Bicep e Azure CLI, verifica disponibilità/autorizzazioni/costi, compilazione, what-if di sole creazioni, pubblicazione locale e smoke test. Nessuna modifica a GitHub.
- Gate: fermarsi per modifiche a risorse esistenti, permessi insufficienti, incompatibilità o costi oltre il limite richiesto.

## Controlli di convalida

- [x] Controlli di rilascio superati
  - [x] Azure CLI, autenticazione, build, ARM validate e group what-if.
  - [x] Lint Bicep.
  - [ ] Criteri Azure applicabili al nuovo resource group.
  - [ ] Riscontro delle quote regionali e dei costi a consumo.

## Validation Proof

- `az bicep build --file infra\main.bicep --stdout` e `az bicep build-params --file infra\prod.bicepparam --stdout`: exit 0, nessun errore o avviso del template; la CLI segnala solo un aggiornamento disponibile.
- `az bicep lint --file infra\main.bicep`: exit 0. Le verifiche sul JSON ARM compilato confermano Storage privato senza chiavi condivise, Private Link, identità gestita anche per il pacchetto di Functions, Node 22 e SWA Standard.
- `npm run build` con `VITE_API_URL=/api/arcade` e `npm --prefix api run build`: exit 0 su Node.js 22.24.0; verificati l'URL relativo nel bundle, la configurazione SWA e l'entrypoint Functions.
- Checkov 3.4.15, `-d infra --framework bicep --compact --quiet --skip-download`: exit 1, **21 superati, 8 non superati, 0 soppressi**. Il gate resta aperto:
  - `225`, `212`, `206`: ridondanza zonale, istanze minime e replica più forte di LRS. La configurazione conserva Scale to Zero e LRS concordati; aumentare la resilienza richiede un nuovo preventivo.
  - `17`, `222`: certificati client e accesso inbound privato a Functions. Il backend deve essere raggiungibile da SWA; l'autenticazione del collegamento e il rifiuto delle richieste dirette non sono ancora verificati.
  - `213`: health check dell'App Service non configurato.
  - `36`: bypass per i servizi Microsoft non abilitato; l'accesso a Storage è confinato a Private Link.
  - `43`: il nome Storage è parametrico; i valori `stemaxmasproditn001` e `stemaxmasprodweu001` rispettano entrambi `^[a-z0-9]{3,24}$`.
Circa 29,50 EUR/mese a 730 ore per SWA, tre Private Endpoint e tre zone private, esclusi consumi e imposte.
- Costo fisso stimato: circa 29,50 EUR/mese a 730 ore per SWA, tre Private Endpoint e tre zone private, esclusi consumi e imposte.

## Esito del rilascio (2026-12-21)

- Provider: `Microsoft.App`, `Web`, `Storage`, `Network`, `OperationalInsights`, `Insights`, `ManagedIdentity`, `AlertsManagement` tutti `Registered` (`AlertsManagement` registrato in questa sessione con `--subscription` esplicito). Sottoscrizione predefinita della CLI invariata.
- `az deployment group validate`: `Succeeded`. `az deployment group what-if`: 32 operazioni, tutte `Create` e tutte dentro `rg-emaxmas-prod-itn-001`; nessuna modifica o eliminazione.
- `az deployment group create -n emaxmas-prod-001`: `Succeeded`.
- Functions: ZIP (host.json, package.json, dist/arcade.cjs, dipendenze di produzione) pubblicato con `config-zip --build-remote false`: `Deployment was successful`; funzione `arcade` registrata. Il pacchetto passa dallo Storage privato tramite identità gestita.
- SWA: backend collegato con `az staticwebapp backends link` (`Succeeded`, italynorth); frontend compilato con `VITE_API_URL=/api/arcade` e pubblicato con SWA CLI 2 (token solo in variabile d'ambiente, rimosso subito dopo).
- Storage: `publicNetworkAccess=Disabled`, `allowSharedKeyAccess=false`, TLS 1.2, Standard_LRS. Ruoli dell'identità: Storage Blob Data Owner e Storage Queue Data Contributor sull'account, Storage Table Data Contributor su `ArcadeState` e `ArcadeRanks`, Monitoring Metrics Publisher su Application Insights.
- Smoke test Playwright (Edge) sull'URL pubblico, 2/2 superati, nessun errore in console: villaggio desktop e mobile senza overflow, classifica pubblica vuota, Memory avviato, `POST players` 201, `POST rounds` 201, `POST rounds/{id}/complete` 200 con `score 8552, rank 1`, risultato visibile in classifica; Christmas Run avviato su mobile. Il record di prova `EmaSmokeTest` (8552) resta nella classifica pubblica.
- Limite aperto: l'host diretto `https://func-emaxmas-prod-itn-001.azurewebsites.net/api/arcade/*` risponde anche senza passare da SWA (Checkov 222). Le API restano anonime e validate lato server, ma il rifiuto delle chiamate dirette non è configurato.
- Application Insights ha creato automaticamente la regola `Failure Anomalies - appi-emaxmas-prod-itn-001` (global), fuori dalla naming convention.
