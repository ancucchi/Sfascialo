# Sfascialo

**Sfascialo** è un videogioco 3D casual e rilassante in stile *cozy smasher* (ispirato a Katamari Damacy), pensato per offrire puro divertimento senza stress: nessun timer, nessun nemico letale, nessun game over e nessuna penalità. Esplori liberamente un grande edificio aziendale che si espande all'infinito e distruggi oggetti, muri e personaggi al tuo ritmo.

## Nuove Funzionalità (v1.12)

- **Comandi di Rotazione e Spostamento Unificati**: In tutte e tre le visuali (`3ª Persona`, `1ª Persona`, `Dall'Alto`), **`A` / `←`** e **`D` / `→`** ruotano sempre la visuale a sinistra/destra, **`Q` / `E`** eseguono sempre lo spostamento laterale (strafe) e **`W` / `S` / `↑` / `↓`** muovono avanti e indietro.
- **Ripresa Partita Stabile & Muri Perimetrali Protetti**: Alla ripresa di una partita salvata, la mappa procedurale viene ricostruita esattamente lungo l'ordine delle stanze esplorate (con verifica automatica della posizione valida del giocatore), e i muri perimetrali esterni non sono più sfondabili per mantenere sempre il giocatore all'interno dell'edificio.
- **3 Visuali di Gioco (`3ª Persona` → `1ª Persona` → `Dall'Alto`)**: Premi `-` oppure clicca il pulsante vista in alto a destra per alternare tra la visuale in **Terza Persona** ravvicinata, la **Prima Persona** (con arma animata in mano) e la **Visuale Dall'Alto** panoramica.
- **Indicatore Modalità Video Rilevata**: Nell'angolo in alto a sinistra viene mostrata in tempo reale la modalità di rendering rilevata dal browser (`WebGL 2`, `WebGL`, `WebGL 2 (Software)` oppure `Software 3D (Canvas 2D)`).
- **Motore 3D Software Completo senza WebGL**: Anche su browser o postazioni aziendali con accelerazione GPU/WebGL disattivata, tutti i modelli 3D originali (mobili, piante, muri, personaggi, NPC e armi animate) vengono renderizzati in 3D in tutte e tre le visuali.
- **12 Armi Animate Sempre più Caotiche (Lv. 1–12+)**: Ogni nuovo Livello di Potenza sblocca automaticamente un'arma 3D animata visibile sia in terza persona sia in prima persona: si parte dal *Martello da Carpentiere* e dal *Piede di Porco* fino a *Mazza da Demolizione*, *Motosega Gigante*, *Martello Pneumaticone*, *Lanciafiamme Devastante*, *Sega Circolare Turbo*, *Trivella Sfondamuri*, *Lanciarazzi Aziendale*, *Spada Laser Iper-Ruggente* e *Maglio Sismico Cosmico*, accompagnate da lampi cartoon, onde d'urto, segni di bruciatura e suoni dedicati.
- **Rilevamento Mobile con Controlli "Premi e Sposta"**: Su smartphone e tablet (touchscreen) la navigazione passa automaticamente alla modalità **Premi e Sposta** con joystick virtuale dinamico al tocco, rotazione telecamera dedicata, tasti rapidi per zoom/visuale e pulsante diretto *Scatta & Distruggi*.
- **Muri Interni Parzialmente Distruttibili**: I muri divisori interni tra stanze e sezioni adiacenti hanno resistenza (HP) variabile per zona (Tier 3–8): colpendoli con potenza sufficiente è possibile crepare e sfondare varchi diretti tra stanze, mentre il perimetro esterno dell'edificio resta protetto.
- **Personaggi Mobili Distruttibili e Fanfara Procedurale**: Nelle stanze si muovono autonomamente colleghi e figure aziendali con pathfinding semplice ad evitamento ostacoli e tre livelli di resistenza (**Stagista Sprint**, **Consulente IT**, **Dirigente VIP**). Alla distruzione di ciascun personaggio viene riprodotta una fanfara celebrativa (*"tarattatataaaa"*) sintetizzata interamente via **Web Audio API**.
- **Contatore Totale e Modale Riepilogativa**: Nell'angolo in alto a destra è sempre visibile il badge cliccabile con il totale generale di oggetti, personaggi e muri distrutti. Cliccandolo si apre il riepilogo dettagliato suddiviso per **livello (Tier)** e per **tipologia**.
- **Mappa Responsive ad Ampio Zoom**: La mappa esplorabile (`G`) adatta automaticamente scala e proporzioni alle dimensioni reali della finestra (`window.innerWidth` / `window.innerHeight`) ed estende il range di zoom da panoramica ampia (`8%`) fino al massimo dettaglio (`500%`).

## Anteprime (Screenshot)

![Visuale Terza Persona e Muri Distruttibili](./screenshots/standard-gameplay.png)

![Visuale Prima Persona con Arma 3D](./screenshots/first-person.png)

![Visuale Dall'Alto](./screenshots/top-down.png)

![Contatore Dettagli](./screenshots/stats-modal.png)

![Mappa Edificio Estesa](./screenshots/map-overview.png)

## Controlli

- **Tastiera (Terza Persona, Prima Persona e Dall'Alto)**:
  - **W / S o ↑ / ↓**: Muovi avanti e indietro rispetto all'orientamento della visuale.
  - **A / ← e D / →**: Ruota la visuale rispettivamente a sinistra e a destra (supportato anche trascinando col mouse o con la rotella).
  - **Q / E**: Spostamento laterale (strafe) rispettivamente a sinistra e a destra.
- **Dispositivi Mobili (Touchscreen)**:
  - **Premi e sposta sullo schermo**: Tocca e trascina in qualsiasi direzione per spostare il personaggio (o avanzare/ruotare in prima persona).
  - **Secondo dito o pulsanti `⟲` / `⟳`**: Ruota la telecamera intorno alla scena.
  - **Tocca / Pulsante *Scatta & Distruggi***: Esegui l'attacco con l'arma equipaggiata; usa il pulsante vista (`3ª Persona` / `1ª Persona` / `Dall'Alto`) e **`Zoom +/-`** dall'HUD per cambiare visuale e inquadratura.
- **`,` (Virgola) / `.` (Punto)**: Riduci (zoom out) o aumenta (zoom in) lo zoom della vista di gioco.
- **`-` (Meno)**: Cicla dinamicamente tra **Terza Persona** → **Prima Persona** → **Dall'Alto**.
- **Spazio / Click sinistro**: Scatta e colpisci con l'arma equipaggiata; nella visuale standard cliccare su un punto orienta lo scatto verso il cursore.
- **G**: Apri o chiudi la mappa dinamica delle zone esplorate.
- **Click sul contatore in alto a destra**: Apri o chiudi il riepilogo per livello e tipologia degli elementi distrutti.
- **M**: Attiva o disattiva la musica di sottofondo lo-fi.
- **Esc / P**: Metti in pausa il gioco o chiudi le modali aperte.

## Requisiti di Hosting (IIS Windows 11 Offline / HTTP / Sotto-percorsi)

L'applicazione è progettata per funzionare in una **rete locale completamente isolata su Windows 11 con IIS e protocollo HTTP puro (senza HTTPS)** anche quando pubblicata in **sotto-percorsi o applicazioni annidate** (ad esempio `http://server/webapp/sfascialo/`):

- **Percorsi relativi puri (`base: './'`)**: Tutti i chunk JavaScript/CSS (`./assets/...`) vengono risolti relativamente alla cartella corrente, senza mai riferirsi alla root `/`.
- **Gestione automatica dello slash finale & `web.config` IIS**: L'entry `index.html` normalizza automaticamente eventuali accessi senza slash finale (`/webapp/sfascialo` → `/webapp/sfascialo/`), collega la favicon relativa `./favicon.svg` inclusa nel build e nella cartella `dist/` viene copiato un file `web.config` compatibile con IIS standard (senza moduli aggiuntivi obbligatori).
- **Zero dipendenze esterne**: Nessun CDN, Google Fonts o risorsa remota; font di sistema locali, icone SVG inline e bundle statico suddiviso in chunk (`three-vendor` / `react-vendor`).
- **Compatibilità HTTP puro (No Secure Context)**: Non utilizza Service Worker, `crypto.subtle` né Pointer Lock bloccante; la rotazione in prima persona supporta pienamente trascinamento del mouse e tastiera.
- **Audio Web API sbloccato su input**: `AudioContext` viene inizializzato e riattivato al primo click o pressione di un tasto per funzionare in modo fluido via HTTP.
- **Distribuzione su IIS**: Esegui `npm run build` e pubblica il contenuto della cartella `dist/` nella directory virtuale o applicazione desiderata (es. `webapp/sfascialo`).

## Sviluppo e Test Locali

```bash
npm install
npm run dev
npm run build
npx tsx --test src/game/rules.test.ts
```

---

*[Github](https://github.com/ancucchi/Sfascialo) Versione 1.12 Rilasciata il 13 dicembre 2026 - Made by Ancucchi*
