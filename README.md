# Sfascialo

**Sfascialo** è un videogioco 3D casual e rilassante in stile *cozy smasher* (ispirato a Katamari Damacy), pensato per offrire puro divertimento senza stress: nessun timer, nessun nemico letale, nessun game over e nessuna penalità. Esplori liberamente un grande edificio aziendale che si espande all'infinito e distruggi oggetti, muri e personaggi al tuo ritmo.

## Nuove Funzionalità (v1.15)

- **Prestazioni Effetti Speciali ai Livelli Alti & Ottimizzazione iPad**: Effetti d'impatto (onde d'urto, lampi, macchie e detriti) limitati in modo proporzionato per mantenere fluidità elevata anche distruggendo molti oggetti contemporaneamente fino al Lv. 40+, micro-blocchi (*hitstop*) gestiti con cooldown, ombre rimosse dai piccoli frammenti, salvataggio locale ottimizzato e rendering più stabile/luminoso su iPad Safari (con culling delle stanze lontane e rigenerazione automatica dell'illuminazione ambientale).
- **Audio Compatibile con iPad / iOS**: Modalità di riproduzione Web Audio configurata per funzionare anche con interruttore silenzioso attivo, sblocco affidabile su tocco/click/tastiera, recupero automatico dallo stato interrotto o al ritorno alla scheda e riutilizzo del buffer rumore per evitare rallentamenti.
- **40 Armi Animate Sempre più Caotiche (20 Tipi × 2 Fasce, Lv. 1–40+)**: I primi 20 livelli sbloccano 20 armi 3D uniche (dal *Martello da Carpentiere* fino a *Martello Sonico Risonante*, *Ariete Idraulico*, *Katana Vibro-Neon*, *Cannone al Plasma*, *Disgregatore Criogenico*, *Maglio Gravitazionale*, *Polverizzatore EMP* e *Laser Orbitale Tascabile*). Dal **Livello 21 al 40** il ciclo riparte dalla prima arma in versione **Sfavillante** (**+50% più grande**, aura dorata e scintille animate, potenza e onde d'urto scalate al livello).
- **Pulsante `HELP` nella Schermata Iniziale**: Accanto a `Continua`, `Nuova Partita` e `Inizia a Giocare` è sempre disponibile il pulsante **`HELP`**, che apre in una nuova scheda la guida completa offline con screenshot, elenco dei 40 livelli/armi e personaggi eliminabili.
- **Comandi di Rotazione e Spostamento Unificati**: In tutte e tre le visuali (`3ª Persona`, `1ª Persona`, `Dall'Alto`), **`A` / `←`** e **`D` / `→`** ruotano sempre la visuale a sinistra/destra, **`Q` / `E`** eseguono sempre lo spostamento laterale (strafe) e **`W` / `S` / `↑` / `↓`** muovono avanti e indietro.
- **Ripresa Partita Stabile & Muri Perimetrali Protetti**: Alla ripresa di una partita salvata, la mappa procedurale viene ricostruita esattamente lungo l'ordine delle stanze esplorate (con verifica automatica della posizione valida del giocatore), e i muri perimetrali esterni non sono più sfondabili per mantenere sempre il giocatore all'interno dell'edificio.
- **3 Visuali di Gioco (`3ª Persona` → `1ª Persona` → `Dall'Alto`)**: Premi `-` oppure clicca il pulsante vista in alto a destra per alternare tra la visuale in **Terza Persona** ravvicinata, la **Prima Persona** (con arma animata in mano) e la **Visuale Dall'Alto** panoramica.
- **Indicatore Modalità Video Rilevata**: Nell'angolo in alto a sinistra viene mostrata in tempo reale la modalità di rendering rilevata dal browser (`WebGL 2`, `WebGL`, `WebGL 2 (Software)` oppure `Software 3D (Canvas 2D)`).
- **Motore 3D Software Completo senza WebGL**: Anche su browser o postazioni aziendali con accelerazione GPU/WebGL disattivata, tutti i modelli 3D originali (mobili, piante, muri, personaggi, NPC e armi animate) vengono renderizzati in 3D in tutte e tre le visuali.
- **Rilevamento Mobile con Controlli "Premi e Sposta"**: Su smartphone e tablet (touchscreen) la navigazione passa automaticamente alla modalità **Premi e Sposta** con joystick virtuale dinamico al tocco, rotazione telecamera dedicata, tasti rapidi per zoom/visuale e pulsante diretto *Scatta & Distruggi*.
- **Muri Interni Parzialmente Distruttibili**: I muri divisori interni tra stanze e sezioni adiacenti hanno resistenza (HP) variabile per zona (Tier 3–8): colpendoli con potenza sufficiente è possibile crepare e sfondare varchi diretti tra stanze, mentre il perimetro esterno dell'edificio resta protetto.
- **6 Personaggi Mobili Eliminabili (Lv. 2–30) e Fanfara Procedurale**: Oltre a *Stagista Sprint* (Lv. 2), *Consulente IT* (Lv. 4) e *Dirigente VIP* (Lv. 7), nelle stanze intermedie e avanzate compaiono tre nuovi bersagli di fascia alta: **Direttore Generale** (Lv. 12), **Magnate Cyber-Tech** (Lv. 20) e **Presidente Galattico** (Lv. 30). Alla distruzione di ciascun personaggio viene riprodotta una fanfara celebrativa (*"tarattatataaaa"*) sintetizzata via **Web Audio API** (con scala di prestigio per i boss più alti).
- **Contatore Totale e Modale Riepilogativa**: Nell'angolo in alto a destra è sempre visibile il badge cliccabile con il totale generale di oggetti, personaggi e muri distrutti. Cliccandolo si apre il riepilogo dettagliato suddiviso per **livello (Tier)** e per **tipologia**.
- **Mappa Responsive ad Ampio Zoom**: La mappa esplorabile (`G`) adatta automaticamente scala e proporzioni alle dimensioni reali della finestra (`window.innerWidth` / `window.innerHeight`) ed estende il range di zoom da panoramica ampia (`8%`) fino al massimo dettaglio (`500%`).

## Anteprime (Screenshot)

![Visuale Terza Persona e Muri Distruttibili](./screenshots/standard-gameplay.png)

![Visuale Prima Persona con Arma 3D](./screenshots/first-person.png)

![Visuale Dall'Alto](./screenshots/top-down.png)

![Contatore Dettagli](./screenshots/stats-modal.png)

![Mappa Edificio Estesa](./screenshots/map-overview.png)

## Livelli e Armi Connesse (Lv. 1–40)

Ogni livello sblocca un'arma dedicata. Dal **Livello 21 al 40** le 20 armi ripartono dall'inizio in versione **Sfavillante** (dimensioni **+50%**, scintille e aura dorata, potenza e danno incrementati per livello). Oltre il Livello 40 la progressione continua all'infinito mantenendo la potenza crescente.

| Livello | Titolo | XP Richiesti | Arma Connessa | Danno (Base / Scatto) | Foto Arma |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **Lv. 1** | Principiante | 0 XP | **Martello da Carpentiere**<br/>Base (Chaos 1.00×) | 105 / 194 scatto | <img src="./screenshots/weapons/weapon-01.png" width="92" alt="Martello da Carpentiere" /> |
| **Lv. 2** | Apprendista | 260 XP | **Piede di Porco Pesante**<br/>Base (Chaos 1.18×) | 135 / 250 scatto | <img src="./screenshots/weapons/weapon-02.png" width="92" alt="Piede di Porco Pesante" /> |
| **Lv. 3** | Impiegato | 720 XP | **Mazza da Demolizione**<br/>Base (Chaos 1.40×) | 165 / 305 scatto | <img src="./screenshots/weapons/weapon-03.png" width="92" alt="Mazza da Demolizione" /> |
| **Lv. 4** | Caporeparto | 1500 XP | **Ascia da Pompiere Doppia**<br/>Base (Chaos 1.55×) | 195 / 361 scatto | <img src="./screenshots/weapons/weapon-04.png" width="92" alt="Ascia da Pompiere Doppia" /> |
| **Lv. 5** | Manager | 2600 XP | **Motosega Gigante**<br/>Base (Chaos 1.75×) | 225 / 416 scatto | <img src="./screenshots/weapons/weapon-05.png" width="92" alt="Motosega Gigante" /> |
| **Lv. 6** | Direttore | 4100 XP | **Martello Pneumaticone**<br/>Base (Chaos 1.90×) | 255 / 472 scatto | <img src="./screenshots/weapons/weapon-06.png" width="92" alt="Martello Pneumaticone" /> |
| **Lv. 7** | Vicepresidente | 6000 XP | **Lanciafiamme Devastante**<br/>Base (Chaos 2.15×) | 285 / 527 scatto | <img src="./screenshots/weapons/weapon-07.png" width="92" alt="Lanciafiamme Devastante" /> |
| **Lv. 8** | CEO | 8500 XP | **Sega Circolare Turbo**<br/>Base (Chaos 2.30×) | 315 / 583 scatto | <img src="./screenshots/weapons/weapon-08.png" width="92" alt="Sega Circolare Turbo" /> |
| **Lv. 9** | Magnate | 11.800 XP | **Trivella Sfondamuri**<br/>Base (Chaos 2.50×) | 345 / 638 scatto | <img src="./screenshots/weapons/weapon-09.png" width="92" alt="Trivella Sfondamuri" /> |
| **Lv. 10** | Colosso | 16.000 XP | **Lanciarazzi Aziendale**<br/>Base (Chaos 2.75×) | 375 / 694 scatto | <img src="./screenshots/weapons/weapon-10.png" width="92" alt="Lanciarazzi Aziendale" /> |
| **Lv. 11** | Titano Aziendale | 21.500 XP | **Spada Laser Iper-Ruggente**<br/>Base (Chaos 2.95×) | 405 / 749 scatto | <img src="./screenshots/weapons/weapon-11.png" width="92" alt="Spada Laser Iper-Ruggente" /> |
| **Lv. 12** | Leggenda Aziendale | 28.000 XP | **Maglio Sismico Cosmico**<br/>Base (Chaos 3.25×) | 435 / 805 scatto | <img src="./screenshots/weapons/weapon-12.png" width="92" alt="Maglio Sismico Cosmico" /> |
| **Lv. 13** | Campione Sonico | 35.500 XP | **Martello Sonico Risonante**<br/>Base (Chaos 3.40×) | 465 / 860 scatto | <img src="./screenshots/weapons/weapon-13.png" width="92" alt="Martello Sonico Risonante" /> |
| **Lv. 14** | Sfonda-Reparti | 43.000 XP | **Ariete Idraulico Sfondatutto**<br/>Base (Chaos 3.55×) | 495 / 916 scatto | <img src="./screenshots/weapons/weapon-14.png" width="92" alt="Ariete Idraulico Sfondatutto" /> |
| **Lv. 15** | Maestro Vibro | 51.000 XP | **Katana Vibro-Neon**<br/>Base (Chaos 3.70×) | 525 / 971 scatto | <img src="./screenshots/weapons/weapon-15.png" width="92" alt="Katana Vibro-Neon" /> |
| **Lv. 16** | Dominatore al Plasma | 59.500 XP | **Cannone al Plasma Aziendale**<br/>Base (Chaos 3.85×) | 555 / 1027 scatto | <img src="./screenshots/weapons/weapon-16.png" width="92" alt="Cannone al Plasma Aziendale" /> |
| **Lv. 17** | Signore del Gelo | 68.500 XP | **Disgregatore Criogenico**<br/>Base (Chaos 4.00×) | 585 / 1082 scatto | <img src="./screenshots/weapons/weapon-17.png" width="92" alt="Disgregatore Criogenico" /> |
| **Lv. 18** | Arciduca Gravitazionale | 78.000 XP | **Maglio Gravitazionale**<br/>Base (Chaos 4.15×) | 615 / 1138 scatto | <img src="./screenshots/weapons/weapon-18.png" width="92" alt="Maglio Gravitazionale" /> |
| **Lv. 19** | Imperatore EMP | 88.000 XP | **Polverizzatore EMP**<br/>Base (Chaos 4.30×) | 645 / 1193 scatto | <img src="./screenshots/weapons/weapon-19.png" width="92" alt="Polverizzatore EMP" /> |
| **Lv. 20** | Supremo Orbitale | 98.500 XP | **Laser Orbitale Tascabile**<br/>Base (Chaos 4.45×) | 675 / 1249 scatto | <img src="./screenshots/weapons/weapon-20.png" width="92" alt="Laser Orbitale Tascabile" /> |
| **Lv. 21** | Sfavillante I | 109.500 XP | **Martello da Carpentiere Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 4.65×)** | 721 / 1334 scatto | <img src="./screenshots/weapons/weapon-21.png" width="92" alt="Martello da Carpentiere Sfavillante" /> |
| **Lv. 22** | Sfavillante II | 121.000 XP | **Piede di Porco Pesante Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 4.81×)** | 767 / 1419 scatto | <img src="./screenshots/weapons/weapon-22.png" width="92" alt="Piede di Porco Pesante Sfavillante" /> |
| **Lv. 23** | Sfavillante III | 133.000 XP | **Mazza da Demolizione Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 4.97×)** | 813 / 1504 scatto | <img src="./screenshots/weapons/weapon-23.png" width="92" alt="Mazza da Demolizione Sfavillante" /> |
| **Lv. 24** | Sfavillante IV | 145.500 XP | **Ascia da Pompiere Doppia Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 5.13×)** | 859 / 1589 scatto | <img src="./screenshots/weapons/weapon-24.png" width="92" alt="Ascia da Pompiere Doppia Sfavillante" /> |
| **Lv. 25** | Sfavillante V | 158.500 XP | **Motosega Gigante Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 5.29×)** | 905 / 1674 scatto | <img src="./screenshots/weapons/weapon-25.png" width="92" alt="Motosega Gigante Sfavillante" /> |
| **Lv. 26** | Astro Demolitore | 172.000 XP | **Martello Pneumaticone Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 5.45×)** | 951 / 1759 scatto | <img src="./screenshots/weapons/weapon-26.png" width="92" alt="Martello Pneumaticone Sfavillante" /> |
| **Lv. 27** | Supernova Aziendale | 186.000 XP | **Lanciafiamme Devastante Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 5.61×)** | 997 / 1844 scatto | <img src="./screenshots/weapons/weapon-27.png" width="92" alt="Lanciafiamme Devastante Sfavillante" /> |
| **Lv. 28** | Flagello Dorato | 200.500 XP | **Sega Circolare Turbo Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 5.77×)** | 1043 / 1930 scatto | <img src="./screenshots/weapons/weapon-28.png" width="92" alt="Sega Circolare Turbo Sfavillante" /> |
| **Lv. 29** | Cometa Sfondamuri | 215.500 XP | **Trivella Sfondamuri Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 5.93×)** | 1089 / 2015 scatto | <img src="./screenshots/weapons/weapon-29.png" width="92" alt="Trivella Sfondamuri Sfavillante" /> |
| **Lv. 30** | Sovrano Sfavillante | 231.000 XP | **Lanciarazzi Aziendale Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 6.09×)** | 1135 / 2100 scatto | <img src="./screenshots/weapons/weapon-30.png" width="92" alt="Lanciarazzi Aziendale Sfavillante" /> |
| **Lv. 31** | Avatar Turbolento | 247.000 XP | **Spada Laser Iper-Ruggente Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 6.25×)** | 1181 / 2185 scatto | <img src="./screenshots/weapons/weapon-31.png" width="92" alt="Spada Laser Iper-Ruggente Sfavillante" /> |
| **Lv. 32** | Furia Prismatica | 263.500 XP | **Maglio Sismico Cosmico Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 6.41×)** | 1227 / 2270 scatto | <img src="./screenshots/weapons/weapon-32.png" width="92" alt="Maglio Sismico Cosmico Sfavillante" /> |
| **Lv. 33** | Tempesta Diamante | 280.500 XP | **Martello Sonico Risonante Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 6.57×)** | 1273 / 2355 scatto | <img src="./screenshots/weapons/weapon-33.png" width="92" alt="Martello Sonico Risonante Sfavillante" /> |
| **Lv. 34** | Incudine Celestiale | 298.000 XP | **Ariete Idraulico Sfondatutto Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 6.73×)** | 1319 / 2440 scatto | <img src="./screenshots/weapons/weapon-34.png" width="92" alt="Ariete Idraulico Sfondatutto Sfavillante" /> |
| **Lv. 35** | Vortice Solare | 316.000 XP | **Katana Vibro-Neon Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 6.89×)** | 1365 / 2525 scatto | <img src="./screenshots/weapons/weapon-35.png" width="92" alt="Katana Vibro-Neon Sfavillante" /> |
| **Lv. 36** | Meteora Scintillante | 334.500 XP | **Cannone al Plasma Aziendale Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 7.05×)** | 1411 / 2610 scatto | <img src="./screenshots/weapons/weapon-36.png" width="92" alt="Cannone al Plasma Aziendale Sfavillante" /> |
| **Lv. 37** | Cataclisma Glaciale | 353.500 XP | **Disgregatore Criogenico Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 7.21×)** | 1457 / 2695 scatto | <img src="./screenshots/weapons/weapon-37.png" width="92" alt="Disgregatore Criogenico Sfavillante" /> |
| **Lv. 38** | Singolarità d’Oro | 373.000 XP | **Maglio Gravitazionale Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 7.37×)** | 1503 / 2781 scatto | <img src="./screenshots/weapons/weapon-38.png" width="92" alt="Maglio Gravitazionale Sfavillante" /> |
| **Lv. 39** | Dio del Tuono EMP | 393.000 XP | **Polverizzatore EMP Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 7.53×)** | 1549 / 2866 scatto | <img src="./screenshots/weapons/weapon-39.png" width="92" alt="Polverizzatore EMP Sfavillante" /> |
| **Lv. 40** | Leggenda Infinita | 413.500 XP | **Laser Orbitale Tascabile Sfavillante**<br/>★ **Sfavillante (+50%, Chaos 7.69×)** | 1595 / 2951 scatto | <img src="./screenshots/weapons/weapon-40.png" width="92" alt="Laser Orbitale Tascabile Sfavillante" /> |

## Personaggi Mobili Eliminabili

Nelle stanze dell'edificio si muovono sei tipologie di personaggi aziendali (con difficoltà crescente man mano che ci si spinge nelle zone più profonde). Per colpirli ed eliminarli è necessario aver raggiunto almeno il **livello indicato**:

| Foto | Personaggio | Livello Necessario | Resistenza (HP) | Ricompensa | Descrizione |
| :---: | :--- | :--- | :--- | :--- | :--- |
| <img src="./screenshots/npcs/stagista-sprint.png" width="88" alt="Stagista Sprint" /> | **Stagista Sprint** | **Livello 2** | 75 HP | +75 XP | Veloce, completo azzurro, cappellino giallo e block-notes. |
| <img src="./screenshots/npcs/consulente-it.png" width="88" alt="Consulente IT" /> | **Consulente IT** | **Livello 4** | 175 HP | +165 XP | Completo viola con visore tech verde acqua e spalline rinforzate. |
| <img src="./screenshots/npcs/dirigente-vip.png" width="88" alt="Dirigente VIP" /> | **Dirigente VIP** | **Livello 7** | 380 HP | +380 XP | Giacca rossa, corona dorata, spallacci d’oro e alta resistenza. |
| <img src="./screenshots/npcs/direttore-generale.png" width="88" alt="Direttore Generale" /> | **Direttore Generale** | **Livello 12** | 750 HP | +900 XP | Completo blu notte con doppia fascia dorata, medaglione e valigetta blindata. |
| <img src="./screenshots/npcs/magnate-cyber-tech.png" width="88" alt="Magnate Cyber-Tech" /> | **Magnate Cyber-Tech** | **Livello 20** | 1400 HP | +1950 XP | Armatura indigo neon con visore olografico ciano, reattore sul petto e spallacci tech. |
| <img src="./screenshots/npcs/presidente-galattico.png" width="88" alt="Presidente Galattico" /> | **Presidente Galattico** | **Livello 30** | 2500 HP | +4000 XP | Abito imperiale bianco e platino con corona stellare, mantello e anello dorato. |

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

- **Percorsi relativi puri (`base: './'`)**: Tutti i chunk JavaScript/CSS (`./assets/...`), la pagina guida `./help.html` e le immagini (`./screenshots/...`) vengono risolti relativamente alla cartella corrente, senza mai riferirsi alla root `/`.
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

## Licenza / License

### [EN]

```text
Copyright (c) 2026 Ancucchi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction for NON-COMMERCIAL purposes only, including
without limitation the rights to use, copy, modify, merge, publish, and
distribute copies of the Software, subject to the following conditions:

1. Non-Commercial Use Only:
   The Software and any derivative works may NOT be used for commercial
   purposes, sold, or monetized without prior explicit written permission
   from the original author.

2. Attribution & Source Reference:
   The above copyright notice and this permission notice shall be included in
   all copies or substantial portions of the Software. Any modified version or
   fork must retain a clear reference to the original author and source
   project.

3. Mandatory Renaming of Forks & Derivatives:
   If you modify the Software or create a derivative work (fork), you MUST
   change the project name so that it is clearly distinguishable from the
   original. You may NOT reuse the original project name or retain the
   attribution "Made by Ancucchi" (or imply authorship/endorsement by the
   original author) for your modified version.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### [IT]

```text
Copyright (c) 2026 Ancucchi

È concessa l'autorizzazione, a titolo gratuito, a chiunque ottenga una copia
del presente software e dei relativi file di documentazione (il "Software"),
di utilizzare il Software senza restrizioni esclusivamente per scopi
NON COMMERCIALI, inclusi senza limitazione i diritti di usare, copiare,
modificare, unire, pubblicare e distribuire copie del Software, nel rispetto
delle seguenti condizioni:

1. Solo Uso Non Commerciale:
   Il Software e qualsiasi opera derivata NON possono essere utilizzati per
   fini commerciali, venduti o monetizzati senza la preventiva ed esplicita
   autorizzazione scritta dell'autore originale.

2. Attribuzione e Riferimento al Progetto Sorgente:
   La suddetta nota di copyright e la presente nota di autorizzazione devono
   essere incluse in tutte le copie o parti sostanziali del Software. Qualsiasi
   versione modificata o fork deve mantenere un chiaro riferimento all'autore
   originale e al progetto sorgente.

3. Obbligo di Rinominare Fork e Opere Derivate:
   Chiunque modifichi il Software o crei un'opera derivata (fork) DEVE
   cambiare il nome del progetto in modo che sia chiaramente distinguibile
   dall'originale. È vietato riutilizzare il nome del progetto originale o
   mantenere l'attribuzione "Made by Ancucchi" (o lasciare intendere la
   paternità o l'approvazione dell'autore originale) per la versione modificata.

IL SOFTWARE VIENE FORNITO "COSÌ COM'È", SENZA GARANZIE DI ALCUN TIPO,
ESPLICITE O IMPLICITE, INCLUSE A TITOLO ESEMPLIFICATIVO MA NON ESAUSTIVO LE
GARANZIE DI COMMERCIABILITÀ, IDONEITÀ PER UNO SCOPO PARTICOLARE E NON
VIOLAZIONE. IN NESSUN CASO GLI AUTORI O I TITOLARI DEL COPYRIGHT SARANNO
RESPONSABILI PER QUALSIASI RECLAMO, DANNO O ALTRA RESPONSABILITÀ, SIA IN UN'AZIONE
CONTRATTUALE, EXTRACONTRATTUALE O DI ALTRO TIPO, DERIVANTE DA, FUORI DA O IN
CONNESSIONE CON IL SOFTWARE O L'USO O ALTRE OPERAZIONI NEL SOFTWARE.
```

---

*[Github](https://github.com/ancucchi/Sfascialo) Versione 1.15 Rilasciata il 19 dicembre 2026 - Made by Ancucchi*
