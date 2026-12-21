# Piano Azure — EMA Christmas Arcade

**Status:** Ready for Validation — deploy sospeso in attesa di autorizzazione esplicita dell'utente

> Stato Azure verificato il 2026-12-21 (sottoscrizione MVP - Extended): creato solo il resource group vuoto `rg-emaxmas-prod-itn-001` (italynorth); eseguita `az deployment group validate` (nessun deployment registrato); nessuna risorsa creata, nessun codice pubblicato. Provider richiesti tutti Registered (`Microsoft.AlertsManagement` registrato in questa sessione).

- Destinazione: sottoscrizione MVP - Extended; nuovo gruppo dedicato, senza modificare la sottoscrizione predefinita.
- Architettura: Static Web Apps Standard con API collegata; Functions Flex Consumption Linux Node 22; Storage Standard LRS privato con Private Link e identità gestita; Application Insights.
- Regioni: Italy North per il backend (runtime Node.js 22 confermato nel catalogo CLI), West Europe per SWA. Fallback backend parametrizzato: West Europe. Nomi CAF con workload `emaxmas`, ambiente `prod`, regione effettiva e istanza.
- Recipe: `Bicep`, moduli `infra/modules/`, parametri `infra/prod.bicepparam`, pubblicazione locale via Azure CLI e SWA CLI.
- Procedura: Bicep e Azure CLI, verifica disponibilità/autorizzazioni/costi, compilazione, what-if di sole creazioni, pubblicazione locale e smoke test. Nessuna modifica a GitHub.
- Gate: fermarsi per modifiche a risorse esistenti, permessi insufficienti, incompatibilità o costi oltre il limite richiesto.

## Controlli di convalida

- [ ] Tutti i controlli superati
  - [ ] Azure CLI, autenticazione, build, ARM validate e group what-if.
  - [ ] Lint Bicep.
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
- `Microsoft.App`: `NotRegistered`; prerequisito per la subnet delegata di Flex. Nessun cambio alla sottoscrizione o alle risorse.
- What-if, deploy e smoke test: non eseguiti. Circa 29,50 EUR/mese a 730 ore per SWA, tre Private Endpoint e tre zone private, esclusi consumi e imposte.
