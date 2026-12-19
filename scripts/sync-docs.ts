import fs from 'node:fs';
import path from 'node:path';
import {
  LEVEL_THRESHOLDS,
  computeSmashDamage,
  getWeaponForLevel,
} from '../src/game/rules';
import {
  APP_AUTHOR_CREDIT,
  APP_RELEASE_DATE,
  APP_VERSION,
  GITHUB_REPO_URL,
} from '../src/game/version';
import { NPC_ARCHETYPES_LIST } from '../src/game/worldGen';

const ROOT = path.resolve(import.meta.dirname, '..');

const SCREENSHOTS = [
  { alt: 'Visuale Terza Persona e Muri Distruttibili', src: './screenshots/standard-gameplay.png' },
  { alt: 'Visuale Prima Persona con Arma 3D', src: './screenshots/first-person.png' },
  { alt: "Visuale Dall'Alto", src: './screenshots/top-down.png' },
  { alt: 'Contatore Dettagli', src: './screenshots/stats-modal.png' },
  { alt: 'Mappa Edificio Estesa', src: './screenshots/map-overview.png' },
];

const LICENSE_EN = `Copyright (c) 2026 Ancucchi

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
SOFTWARE.`;

const LICENSE_IT = `Copyright (c) 2026 Ancucchi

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
CONNESSIONE CON IL SOFTWARE O L'USO O ALTRE OPERAZIONI NEL SOFTWARE.`;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateReadme(): string {
  const weaponRows = LEVEL_THRESHOLDS.map((lvl) => {
    const w = getWeaponForLevel(lvl.level);
    const dmgBase = computeSmashDamage(lvl.level, false);
    const dmgDash = computeSmashDamage(lvl.level, true);
    const tierNote = w.isSparkling
      ? `★ **Sfavillante (+50%, Chaos ${w.chaosScale.toFixed(2)}×)**`
      : `Base (Chaos ${w.chaosScale.toFixed(2)}×)`;
    return `| **Lv. ${lvl.level}** | ${lvl.title} | ${lvl.minXp.toLocaleString('it-IT')} XP | **${w.name}**<br/>${tierNote} | ${dmgBase} / ${dmgDash} scatto | <img src="${w.imagePath}" width="92" alt="${w.name}" /> |`;
  }).join('\n');

  const npcRows = NPC_ARCHETYPES_LIST.map((npc) => {
    return `| <img src="${npc.imagePath}" width="88" alt="${npc.label}" /> | **${npc.label}** | **Livello ${npc.tier}** | ${npc.maxHp} HP | +${npc.xp} XP | ${npc.description} |`;
  }).join('\n');

  const screenshotBlocks = SCREENSHOTS.map((s) => `![${s.alt}](${s.src})`).join('\n\n');

  return `# Sfascialo

**Sfascialo** è un videogioco 3D casual e rilassante in stile *cozy smasher* (ispirato a Katamari Damacy), pensato per offrire puro divertimento senza stress: nessun timer, nessun nemico letale, nessun game over e nessuna penalità. Esplori liberamente un grande edificio aziendale che si espande all'infinito e distruggi oggetti, muri e personaggi al tuo ritmo.

## Nuove Funzionalità (v${APP_VERSION})

- **Prestazioni Effetti Speciali ai Livelli Alti & Ottimizzazione iPad**: Effetti d'impatto (onde d'urto, lampi, macchie e detriti) limitati in modo proporzionato per mantenere fluidità elevata anche distruggendo molti oggetti contemporaneamente fino al Lv. 40+, micro-blocchi (*hitstop*) gestiti con cooldown, ombre rimosse dai piccoli frammenti, salvataggio locale ottimizzato e rendering più stabile/luminoso su iPad Safari (con culling delle stanze lontane e rigenerazione automatica dell'illuminazione ambientale).
- **Audio Compatibile con iPad / iOS**: Modalità di riproduzione Web Audio configurata per funzionare anche con interruttore silenzioso attivo, sblocco affidabile su tocco/click/tastiera, recupero automatico dallo stato interrotto o al ritorno alla scheda e riutilizzo del buffer rumore per evitare rallentamenti.
- **40 Armi Animate Sempre più Caotiche (20 Tipi × 2 Fasce, Lv. 1–40+)**: I primi 20 livelli sbloccano 20 armi 3D uniche (dal *Martello da Carpentiere* fino a *Martello Sonico Risonante*, *Ariete Idraulico*, *Katana Vibro-Neon*, *Cannone al Plasma*, *Disgregatore Criogenico*, *Maglio Gravitazionale*, *Polverizzatore EMP* e *Laser Orbitale Tascabile*). Dal **Livello 21 al 40** il ciclo riparte dalla prima arma in versione **Sfavillante** (**+50% più grande**, aura dorata e scintille animate, potenza e onde d'urto scalate al livello).
- **Pulsante \`HELP\` nella Schermata Iniziale**: Accanto a \`Continua\`, \`Nuova Partita\` e \`Inizia a Giocare\` è sempre disponibile il pulsante **\`HELP\`**, che apre in una nuova scheda la guida completa offline con screenshot, elenco dei 40 livelli/armi e personaggi eliminabili.
- **Comandi di Rotazione e Spostamento Unificati**: In tutte e tre le visuali (\`3ª Persona\`, \`1ª Persona\`, \`Dall'Alto\`), **\`A\` / \`←\`** e **\`D\` / \`→\`** ruotano sempre la visuale a sinistra/destra, **\`Q\` / \`E\`** eseguono sempre lo spostamento laterale (strafe) e **\`W\` / \`S\` / \`↑\` / \`↓\`** muovono avanti e indietro.
- **Ripresa Partita Stabile & Muri Perimetrali Protetti**: Alla ripresa di una partita salvata, la mappa procedurale viene ricostruita esattamente lungo l'ordine delle stanze esplorate (con verifica automatica della posizione valida del giocatore), e i muri perimetrali esterni non sono più sfondabili per mantenere sempre il giocatore all'interno dell'edificio.
- **3 Visuali di Gioco (\`3ª Persona\` → \`1ª Persona\` → \`Dall'Alto\`)**: Premi \`-\` oppure clicca il pulsante vista in alto a destra per alternare tra la visuale in **Terza Persona** ravvicinata, la **Prima Persona** (con arma animata in mano) e la **Visuale Dall'Alto** panoramica.
- **Indicatore Modalità Video Rilevata**: Nell'angolo in alto a sinistra viene mostrata in tempo reale la modalità di rendering rilevata dal browser (\`WebGL 2\`, \`WebGL\`, \`WebGL 2 (Software)\` oppure \`Software 3D (Canvas 2D)\`).
- **Motore 3D Software Completo senza WebGL**: Anche su browser o postazioni aziendali con accelerazione GPU/WebGL disattivata, tutti i modelli 3D originali (mobili, piante, muri, personaggi, NPC e armi animate) vengono renderizzati in 3D in tutte e tre le visuali.
- **Rilevamento Mobile con Controlli "Premi e Sposta"**: Su smartphone e tablet (touchscreen) la navigazione passa automaticamente alla modalità **Premi e Sposta** con joystick virtuale dinamico al tocco, rotazione telecamera dedicata, tasti rapidi per zoom/visuale e pulsante diretto *Scatta & Distruggi*.
- **Muri Interni Parzialmente Distruttibili**: I muri divisori interni tra stanze e sezioni adiacenti hanno resistenza (HP) variabile per zona (Tier 3–8): colpendoli con potenza sufficiente è possibile crepare e sfondare varchi diretti tra stanze, mentre il perimetro esterno dell'edificio resta protetto.
- **6 Personaggi Mobili Eliminabili (Lv. 2–30) e Fanfara Procedurale**: Oltre a *Stagista Sprint* (Lv. 2), *Consulente IT* (Lv. 4) e *Dirigente VIP* (Lv. 7), nelle stanze intermedie e avanzate compaiono tre nuovi bersagli di fascia alta: **Direttore Generale** (Lv. 12), **Magnate Cyber-Tech** (Lv. 20) e **Presidente Galattico** (Lv. 30). Alla distruzione di ciascun personaggio viene riprodotta una fanfara celebrativa (*"tarattatataaaa"*) sintetizzata via **Web Audio API** (con scala di prestigio per i boss più alti).
- **Contatore Totale e Modale Riepilogativa**: Nell'angolo in alto a destra è sempre visibile il badge cliccabile con il totale generale di oggetti, personaggi e muri distrutti. Cliccandolo si apre il riepilogo dettagliato suddiviso per **livello (Tier)** e per **tipologia**.
- **Mappa Responsive ad Ampio Zoom**: La mappa esplorabile (\`G\`) adatta automaticamente scala e proporzioni alle dimensioni reali della finestra (\`window.innerWidth\` / \`window.innerHeight\`) ed estende il range di zoom da panoramica ampia (\`8%\`) fino al massimo dettaglio (\`500%\`).

## Anteprime (Screenshot)

${screenshotBlocks}

## Livelli e Armi Connesse (Lv. 1–40)

Ogni livello sblocca un'arma dedicata. Dal **Livello 21 al 40** le 20 armi ripartono dall'inizio in versione **Sfavillante** (dimensioni **+50%**, scintille e aura dorata, potenza e danno incrementati per livello). Oltre il Livello 40 la progressione continua all'infinito mantenendo la potenza crescente.

| Livello | Titolo | XP Richiesti | Arma Connessa | Danno (Base / Scatto) | Foto Arma |
| :--- | :--- | :--- | :--- | :--- | :---: |
${weaponRows}

## Personaggi Mobili Eliminabili

Nelle stanze dell'edificio si muovono sei tipologie di personaggi aziendali (con difficoltà crescente man mano che ci si spinge nelle zone più profonde). Per colpirli ed eliminarli è necessario aver raggiunto almeno il **livello indicato**:

| Foto | Personaggio | Livello Necessario | Resistenza (HP) | Ricompensa | Descrizione |
| :---: | :--- | :--- | :--- | :--- | :--- |
${npcRows}

## Controlli

- **Tastiera (Terza Persona, Prima Persona e Dall'Alto)**:
  - **W / S o ↑ / ↓**: Muovi avanti e indietro rispetto all'orientamento della visuale.
  - **A / ← e D / →**: Ruota la visuale rispettivamente a sinistra e a destra (supportato anche trascinando col mouse o con la rotella).
  - **Q / E**: Spostamento laterale (strafe) rispettivamente a sinistra e a destra.
- **Dispositivi Mobili (Touchscreen)**:
  - **Premi e sposta sullo schermo**: Tocca e trascina in qualsiasi direzione per spostare il personaggio (o avanzare/ruotare in prima persona).
  - **Secondo dito o pulsanti \`⟲\` / \`⟳\`**: Ruota la telecamera intorno alla scena.
  - **Tocca / Pulsante *Scatta & Distruggi***: Esegui l'attacco con l'arma equipaggiata; usa il pulsante vista (\`3ª Persona\` / \`1ª Persona\` / \`Dall'Alto\`) e **\`Zoom +/-\`** dall'HUD per cambiare visuale e inquadratura.
- **\`,\` (Virgola) / \`.\` (Punto)**: Riduci (zoom out) o aumenta (zoom in) lo zoom della vista di gioco.
- **\`-\` (Meno)**: Cicla dinamicamente tra **Terza Persona** → **Prima Persona** → **Dall'Alto**.
- **Spazio / Click sinistro**: Scatta e colpisci con l'arma equipaggiata; nella visuale standard cliccare su un punto orienta lo scatto verso il cursore.
- **G**: Apri o chiudi la mappa dinamica delle zone esplorate.
- **Click sul contatore in alto a destra**: Apri o chiudi il riepilogo per livello e tipologia degli elementi distrutti.
- **M**: Attiva o disattiva la musica di sottofondo lo-fi.
- **Esc / P**: Metti in pausa il gioco o chiudi le modali aperte.

## Requisiti di Hosting (IIS Windows 11 Offline / HTTP / Sotto-percorsi)

L'applicazione è progettata per funzionare in una **rete locale completamente isolata su Windows 11 con IIS e protocollo HTTP puro (senza HTTPS)** anche quando pubblicata in **sotto-percorsi o applicazioni annidate** (ad esempio \`http://server/webapp/sfascialo/\`):

- **Percorsi relativi puri (\`base: './'\`)**: Tutti i chunk JavaScript/CSS (\`./assets/...\`), la pagina guida \`./help.html\` e le immagini (\`./screenshots/...\`) vengono risolti relativamente alla cartella corrente, senza mai riferirsi alla root \`/\`.
- **Gestione automatica dello slash finale & \`web.config\` IIS**: L'entry \`index.html\` normalizza automaticamente eventuali accessi senza slash finale (\`/webapp/sfascialo\` → \`/webapp/sfascialo/\`), collega la favicon relativa \`./favicon.svg\` inclusa nel build e nella cartella \`dist/\` viene copiato un file \`web.config\` compatibile con IIS standard (senza moduli aggiuntivi obbligatori).
- **Zero dipendenze esterne**: Nessun CDN, Google Fonts o risorsa remota; font di sistema locali, icone SVG inline e bundle statico suddiviso in chunk (\`three-vendor\` / \`react-vendor\`).
- **Compatibilità HTTP puro (No Secure Context)**: Non utilizza Service Worker, \`crypto.subtle\` né Pointer Lock bloccante; la rotazione in prima persona supporta pienamente trascinamento del mouse e tastiera.
- **Audio Web API sbloccato su input**: \`AudioContext\` viene inizializzato e riattivato al primo click o pressione di un tasto per funzionare in modo fluido via HTTP.
- **Distribuzione su IIS**: Esegui \`npm run build\` e pubblica il contenuto della cartella \`dist/\` nella directory virtuale o applicazione desiderata (es. \`webapp/sfascialo\`).

## Sviluppo e Test Locali

\`\`\`bash
npm install
npm run dev
npm run build
npx tsx --test src/game/rules.test.ts
\`\`\`

## Licenza / License

### [EN]

\`\`\`text
${LICENSE_EN}
\`\`\`

### [IT]

\`\`\`text
${LICENSE_IT}
\`\`\`

---

*[Github](${GITHUB_REPO_URL}) Versione ${APP_VERSION} Rilasciata il ${APP_RELEASE_DATE} - ${APP_AUTHOR_CREDIT}*
`;
}

function generateHelpHtml(): string {
  const screenshotHtml = SCREENSHOTS.map(
    (s) => `
      <figure class="shot-card">
        <img src="${escapeHtml(s.src)}" alt="${escapeHtml(s.alt)}" loading="lazy" />
        <figcaption>${escapeHtml(s.alt)}</figcaption>
      </figure>`,
  ).join('\n');

  const weaponRowsHtml = LEVEL_THRESHOLDS.map((lvl) => {
    const w = getWeaponForLevel(lvl.level);
    const dmgBase = computeSmashDamage(lvl.level, false);
    const dmgDash = computeSmashDamage(lvl.level, true);
    const badge = w.isSparkling
      ? `<span class="badge badge-spark">★ Sfavillante +50% · Chaos ${w.chaosScale.toFixed(2)}×</span>`
      : `<span class="badge badge-base">Base · Chaos ${w.chaosScale.toFixed(2)}×</span>`;
    return `
      <tr class="${w.isSparkling ? 'row-sparkling' : ''}">
        <td class="mono"><strong>Lv. ${lvl.level}</strong></td>
        <td>${escapeHtml(lvl.title)}</td>
        <td class="mono">${lvl.minXp.toLocaleString('it-IT')} XP</td>
        <td>
          <div class="weapon-name">${escapeHtml(w.name)}</div>
          <div>${badge}</div>
        </td>
        <td class="mono">${dmgBase} / ${dmgDash} scatto</td>
        <td class="img-cell">
          <img src="${escapeHtml(w.imagePath)}" alt="${escapeHtml(w.name)}" width="112" height="84" loading="lazy" />
        </td>
      </tr>`;
  }).join('\n');

  const npcRowsHtml = NPC_ARCHETYPES_LIST.map(
    (npc) => `
      <tr>
        <td class="img-cell">
          <img src="${escapeHtml(npc.imagePath)}" alt="${escapeHtml(npc.label)}" width="108" height="81" loading="lazy" />
        </td>
        <td><strong>${escapeHtml(npc.label)}</strong></td>
        <td><span class="badge badge-tier">Livello ${npc.tier}</span></td>
        <td class="mono">${npc.maxHp} HP</td>
        <td class="mono">+${npc.xp} XP</td>
        <td>${escapeHtml(npc.description)}</td>
      </tr>`,
  ).join('\n');

  return `<!doctype html>
<html lang="it">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
    <title>Sfascialo — Help &amp; Guida Completa (v${escapeHtml(APP_VERSION)})</title>
    <style>
      :root {
        --bg: #f8f5f0;
        --card: #ffffff;
        --ink: #0f172a;
        --muted: #475569;
        --border: #e2e8f0;
        --accent: #ea580c;
        --amber-bg: #fffbeb;
        --amber-border: #fcd34d;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: var(--bg);
        color: var(--ink);
        line-height: 1.6;
      }
      .topbar {
        position: sticky;
        top: 0;
        z-index: 20;
        background: rgba(255, 252, 247, 0.96);
        border-bottom: 1px solid var(--border);
        backdrop-filter: blur(6px);
      }
      .topbar-inner {
        max-width: 1120px;
        margin: 0 auto;
        padding: 12px 20px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 10px;
        font-weight: 800;
        font-size: 18px;
        color: var(--ink);
        text-decoration: none;
      }
      .nav-links {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
      .nav-links a {
        text-decoration: none;
        color: #334155;
        font-size: 13px;
        font-weight: 600;
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid transparent;
      }
      .nav-links a:hover {
        background: #fff;
        border-color: var(--border);
      }
      .nav-links a.btn-back {
        background: var(--accent);
        color: #fff;
      }
      .nav-links a.btn-back:hover {
        background: #c2410c;
      }
      main {
        max-width: 1120px;
        margin: 0 auto;
        padding: 28px 20px 56px;
      }
      section {
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 16px;
        padding: 24px;
        margin-bottom: 24px;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
        scroll-margin-top: 78px;
      }
      h1 {
        margin: 0 0 10px;
        font-size: 32px;
        letter-spacing: -0.02em;
      }
      h2 {
        margin: 0 0 14px;
        font-size: 22px;
        border-bottom: 2px solid #f1f5f9;
        padding-bottom: 8px;
      }
      p { margin: 0 0 12px; color: #334155; }
      ul { margin: 0; padding-left: 20px; }
      li { margin-bottom: 8px; color: #334155; }
      code {
        background: #f1f5f9;
        border: 1px solid #e2e8f0;
        border-radius: 5px;
        padding: 1px 5px;
        font-size: 0.9em;
      }
      pre {
        background: #0f172a;
        color: #f8fafc;
        padding: 14px 16px;
        border-radius: 10px;
        overflow-x: auto;
        font-size: 13px;
        line-height: 1.65;
      }
      pre code {
        background: transparent;
        border: none;
        border-radius: 0;
        padding: 0;
        color: inherit;
        font-size: inherit;
      }
      .license-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 16px;
      }
      .license-card {
        border: 1px solid var(--border);
        border-radius: 12px;
        background: #f8fafc;
        padding: 16px;
      }
      .license-card h3 {
        margin: 0 0 10px;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.04em;
        color: var(--ink);
      }
      .license-text {
        margin: 0;
        white-space: pre-wrap;
        word-break: break-word;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12.5px;
        line-height: 1.55;
        color: #1e293b;
        background: transparent;
        padding: 0;
        border-radius: 0;
        overflow-x: visible;
      }
      .shots-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 16px;
      }
      .shot-card {
        margin: 0;
        border: 1px solid var(--border);
        border-radius: 12px;
        overflow: hidden;
        background: #f8fafc;
      }
      .shot-card img {
        width: 100%;
        height: auto;
        display: block;
      }
      .shot-card figcaption {
        padding: 8px 12px;
        font-size: 13px;
        font-weight: 600;
        color: #334155;
      }
      .table-wrap {
        overflow-x: auto;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 14px;
      }
      th, td {
        text-align: left;
        padding: 10px 12px;
        border-bottom: 1px solid var(--border);
        vertical-align: middle;
      }
      th {
        background: #f8fafc;
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--muted);
      }
      tr.row-sparkling {
        background: #fffdf2;
      }
      .img-cell {
        text-align: center;
      }
      .img-cell img {
        border-radius: 8px;
        border: 1px solid var(--border);
        display: inline-block;
        background: #fff;
      }
      .weapon-name {
        font-weight: 700;
        color: var(--ink);
        margin-bottom: 4px;
      }
      .badge {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
      }
      .badge-base {
        background: #f1f5f9;
        color: #475569;
      }
      .badge-spark {
        background: #fef3c7;
        color: #92400e;
        border: 1px solid #fcd34d;
      }
      .badge-tier {
        background: #ffedd5;
        color: #9a3412;
      }
      .mono {
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      footer {
        text-align: center;
        font-style: italic;
        color: var(--muted);
        font-size: 13px;
        margin-top: 24px;
      }
      footer a { color: var(--accent); text-decoration: none; font-weight: 600; }
      footer a:hover { text-decoration: underline; }
    </style>
  </head>
  <body>
    <header class="topbar">
      <div class="topbar-inner">
        <a class="brand" href="./">
          <img src="./favicon.svg" alt="" width="26" height="26" />
          <span>Sfascialo · Help (v${escapeHtml(APP_VERSION)})</span>
        </a>
        <nav class="nav-links" aria-label="Sezioni guida">
          <a href="#novita">Novità</a>
          <a href="#anteprime">Screenshot</a>
          <a href="#armi">40 Armi</a>
          <a href="#personaggi">Personaggi</a>
          <a href="#controlli">Controlli</a>
          <a href="#iis">Hosting IIS</a>
          <a href="#licenza">Licenza</a>
          <a class="btn-back" href="./">Vai al Gioco</a>
        </nav>
      </div>
    </header>

    <main>
      <section>
        <h1>Sfascialo</h1>
        <p>
          <strong>Sfascialo</strong> è un videogioco 3D casual e rilassante in stile <em>cozy smasher</em>
          (ispirato a Katamari Damacy), pensato per offrire puro divertimento senza stress: nessun timer,
          nessun nemico letale, nessun game over e nessuna penalità. Esplori liberamente un grande edificio
          aziendale che si espande all'infinito e distruggi oggetti, muri e personaggi al tuo ritmo.
        </p>
      </section>

      <section id="novita">
        <h2>Nuove Funzionalità (v${escapeHtml(APP_VERSION)})</h2>
        <ul>
          <li><strong>Prestazioni Effetti Speciali ai Livelli Alti &amp; Ottimizzazione iPad</strong>: Effetti d'impatto (onde d'urto, lampi, macchie e detriti) limitati in modo proporzionato per mantenere fluidità elevata anche distruggendo molti oggetti contemporaneamente fino al Lv. 40+, micro-blocchi (<em>hitstop</em>) gestiti con cooldown, ombre rimosse dai piccoli frammenti, salvataggio locale ottimizzato e rendering più stabile/luminoso su iPad Safari (con culling delle stanze lontane e rigenerazione automatica dell'illuminazione ambientale).</li>
          <li><strong>Audio Compatibile con iPad / iOS</strong>: Modalità di riproduzione Web Audio configurata per funzionare anche con interruttore silenzioso attivo, sblocco affidabile su tocco/click/tastiera, recupero automatico dallo stato interrotto o al ritorno alla scheda e riutilizzo del buffer rumore per evitare rallentamenti.</li>
          <li><strong>40 Armi Animate Sempre più Caotiche (20 Tipi × 2 Fasce, Lv. 1–40+)</strong>: I primi 20 livelli sbloccano 20 armi 3D uniche (dal <em>Martello da Carpentiere</em> fino a <em>Martello Sonico Risonante</em>, <em>Ariete Idraulico</em>, <em>Katana Vibro-Neon</em>, <em>Cannone al Plasma</em>, <em>Disgregatore Criogenico</em>, <em>Maglio Gravitazionale</em>, <em>Polverizzatore EMP</em> e <em>Laser Orbitale Tascabile</em>). Dal <strong>Livello 21 al 40</strong> il ciclo riparte dalla prima arma in versione <strong>Sfavillante</strong> (<strong>+50% più grande</strong>, aura dorata e scintille animate, potenza e onde d'urto scalate al livello).</li>
          <li><strong>Pulsante <code>HELP</code> nella Schermata Iniziale</strong>: Accanto a <code>Continua</code>, <code>Nuova Partita</code> e <code>Inizia a Giocare</code> è sempre disponibile il pulsante <strong><code>HELP</code></strong>, che apre in una nuova scheda questa guida completa offline.</li>
          <li><strong>Comandi di Rotazione e Spostamento Unificati</strong>: In tutte e tre le visuali (<code>3ª Persona</code>, <code>1ª Persona</code>, <code>Dall'Alto</code>), <strong><code>A</code> / <code>←</code></strong> e <strong><code>D</code> / <code>→</code></strong> ruotano sempre la visuale a sinistra/destra, <strong><code>Q</code> / <code>E</code></strong> eseguono sempre lo spostamento laterale (strafe) e <strong><code>W</code> / <code>S</code> / <code>↑</code> / <code>↓</code></strong> muovono avanti e indietro.</li>
          <li><strong>Ripresa Partita Stabile &amp; Muri Perimetrali Protetti</strong>: Alla ripresa di una partita salvata, la mappa procedurale viene ricostruita esattamente lungo l'ordine delle stanze esplorate (con verifica automatica della posizione valida del giocatore), e i muri perimetrali esterni non sono più sfondabili per mantenere sempre il giocatore all'interno dell'edificio.</li>
          <li><strong>3 Visuali di Gioco (<code>3ª Persona</code> → <code>1ª Persona</code> → <code>Dall'Alto</code>)</strong>: Premi <code>-</code> oppure clicca il pulsante vista in alto a destra per alternare tra la visuale in <strong>Terza Persona</strong> ravvicinata, la <strong>Prima Persona</strong> (con arma animata in mano) e la <strong>Visuale Dall'Alto</strong> panoramica.</li>
          <li><strong>Indicatore Modalità Video Rilevata</strong>: Nell'angolo in alto a sinistra viene mostrata in tempo reale la modalità di rendering rilevata dal browser (<code>WebGL 2</code>, <code>WebGL</code>, <code>WebGL 2 (Software)</code> oppure <code>Software 3D (Canvas 2D)</code>).</li>
          <li><strong>Motore 3D Software Completo senza WebGL</strong>: Anche su browser o postazioni aziendali con accelerazione GPU/WebGL disattivata, tutti i modelli 3D originali (mobili, piante, muri, personaggi, NPC e armi animate) vengono renderizzati in 3D in tutte e tre le visuali.</li>
          <li><strong>Rilevamento Mobile con Controlli "Premi e Sposta"</strong>: Su smartphone e tablet (touchscreen) la navigazione passa automaticamente alla modalità <strong>Premi e Sposta</strong> con joystick virtuale dinamico al tocco, rotazione telecamera dedicata, tasti rapidi per zoom/visuale e pulsante diretto <em>Scatta &amp; Distruggi</em>.</li>
          <li><strong>Muri Interni Parzialmente Distruttibili</strong>: I muri divisori interni tra stanze e sezioni adiacenti hanno resistenza (HP) variabile per zona (Tier 3–8): colpendoli con potenza sufficiente è possibile crepare e sfondare varchi diretti tra stanze, mentre il perimetro esterno dell'edificio resta protetto.</li>
          <li><strong>6 Personaggi Mobili Eliminabili (Lv. 2–30) e Fanfara Procedurale</strong>: Oltre a <em>Stagista Sprint</em> (Lv. 2), <em>Consulente IT</em> (Lv. 4) e <em>Dirigente VIP</em> (Lv. 7), nelle stanze intermedie e avanzate compaiono tre nuovi bersagli di fascia alta: <strong>Direttore Generale</strong> (Lv. 12), <strong>Magnate Cyber-Tech</strong> (Lv. 20) e <strong>Presidente Galattico</strong> (Lv. 30). Alla distruzione di ciascun personaggio viene riprodotta una fanfara celebrativa (<em>"tarattatataaaa"</em>) sintetizzata via <strong>Web Audio API</strong>.</li>
          <li><strong>Contatore Totale e Modale Riepilogativa</strong>: Nell'angolo in alto a destra è sempre visibile il badge cliccabile con il totale generale di oggetti, personaggi e muri distrutti. Cliccandolo si apre il riepilogo dettagliato suddiviso per <strong>livello (Tier)</strong> e per <strong>tipologia</strong>.</li>
          <li><strong>Mappa Responsive ad Ampio Zoom</strong>: La mappa esplorabile (<code>G</code>) adatta automaticamente scala e proporzioni alle dimensioni reali della finestra (<code>window.innerWidth</code> / <code>window.innerHeight</code>) ed estende il range di zoom da panoramica ampia (<code>8%</code>) fino al massimo dettaglio (<code>500%</code>).</li>
        </ul>
      </section>

      <section id="anteprime">
        <h2>Anteprime (Screenshot)</h2>
        <div class="shots-grid">
          ${screenshotHtml}
        </div>
      </section>

      <section id="armi">
        <h2>Livelli e Armi Connesse (Lv. 1–40)</h2>
        <p>
          Ogni livello sblocca un'arma dedicata. Dal <strong>Livello 21 al 40</strong> le 20 armi ripartono dall'inizio in
          versione <strong>Sfavillante</strong> (dimensioni <strong>+50%</strong>, scintille e aura dorata, potenza e danno
          incrementati per livello). Oltre il Livello 40 la progressione continua all'infinito mantenendo la potenza crescente.
        </p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Livello</th>
                <th>Titolo</th>
                <th>XP Richiesti</th>
                <th>Arma Connessa</th>
                <th>Danno (Base / Scatto)</th>
                <th style="text-align:center;">Foto Arma</th>
              </tr>
            </thead>
            <tbody>
              ${weaponRowsHtml}
            </tbody>
          </table>
        </div>
      </section>

      <section id="personaggi">
        <h2>Personaggi Mobili Eliminabili</h2>
        <p>
          Nelle stanze dell'edificio si muovono sei tipologie di personaggi aziendali (con difficoltà crescente man mano che ci si spinge nelle zone più profonde). Per colpirli ed eliminarli è necessario
          aver raggiunto almeno il <strong>livello indicato</strong>:
        </p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th style="text-align:center;">Foto</th>
                <th>Personaggio</th>
                <th>Livello Necessario</th>
                <th>Resistenza (HP)</th>
                <th>Ricompensa</th>
                <th>Descrizione</th>
              </tr>
            </thead>
            <tbody>
              ${npcRowsHtml}
            </tbody>
          </table>
        </div>
      </section>

      <section id="controlli">
        <h2>Controlli</h2>
        <ul>
          <li><strong>Tastiera (Terza Persona, Prima Persona e Dall'Alto)</strong>:
            <ul>
              <li><strong>W / S o ↑ / ↓</strong>: Muovi avanti e indietro rispetto all'orientamento della visuale.</li>
              <li><strong>A / ← e D / →</strong>: Ruota la visuale rispettivamente a sinistra e a destra (supportato anche trascinando col mouse o con la rotella).</li>
              <li><strong>Q / E</strong>: Spostamento laterale (strafe) rispettivamente a sinistra e a destra.</li>
            </ul>
          </li>
          <li><strong>Dispositivi Mobili (Touchscreen)</strong>:
            <ul>
              <li><strong>Premi e sposta sullo schermo</strong>: Tocca e trascina in qualsiasi direzione per spostare il personaggio (o avanzare/ruotare in prima persona).</li>
              <li><strong>Secondo dito o pulsanti <code>⟲</code> / <code>⟳</code></strong>: Ruota la telecamera intorno alla scena.</li>
              <li><strong>Tocca / Pulsante <em>Scatta &amp; Distruggi</em></strong>: Esegui l'attacco con l'arma equipaggiata; usa il pulsante vista (<code>3ª Persona</code> / <code>1ª Persona</code> / <code>Dall'Alto</code>) e <strong><code>Zoom +/-</code></strong> dall'HUD per cambiare visuale e inquadratura.</li>
            </ul>
          </li>
          <li><strong><code>,</code> (Virgola) / <code>.</code> (Punto)</strong>: Riduci (zoom out) o aumenta (zoom in) lo zoom della vista di gioco.</li>
          <li><strong><code>-</code> (Meno)</strong>: Cicla dinamicamente tra <strong>Terza Persona</strong> → <strong>Prima Persona</strong> → <strong>Dall'Alto</strong>.</li>
          <li><strong>Spazio / Click sinistro</strong>: Scatta e colpisci con l'arma equipaggiata; nella visuale standard cliccare su un punto orienta lo scatto verso il cursore.</li>
          <li><strong>G</strong>: Apri o chiudi la mappa dinamica delle zone esplorate.</li>
          <li><strong>Click sul contatore in alto a destra</strong>: Apri o chiudi il riepilogo per livello e tipologia degli elementi distrutti.</li>
          <li><strong>M</strong>: Attiva o disattiva la musica di sottofondo lo-fi.</li>
          <li><strong>Esc / P</strong>: Metti in pausa il gioco o chiudi le modali aperte.</li>
        </ul>
      </section>

      <section id="iis">
        <h2>Requisiti di Hosting (IIS Windows 11 Offline / HTTP / Sotto-percorsi)</h2>
        <p>
          L'applicazione è progettata per funzionare in una <strong>rete locale completamente isolata su Windows 11 con IIS e
          protocollo HTTP puro (senza HTTPS)</strong> anche quando pubblicata in <strong>sotto-percorsi o applicazioni annidate</strong>
          (ad esempio <code>http://server/webapp/sfascialo/</code>):
        </p>
        <ul>
          <li><strong>Percorsi relativi puri (<code>base: './'</code>)</strong>: Tutti i chunk JavaScript/CSS (<code>./assets/...</code>), la pagina guida <code>./help.html</code> e le immagini (<code>./screenshots/...</code>) vengono risolti relativamente alla cartella corrente, senza mai riferirsi alla root <code>/</code>.</li>
          <li><strong>Gestione automatica dello slash finale &amp; <code>web.config</code> IIS</strong>: L'entry <code>index.html</code> normalizza automaticamente eventuali accessi senza slash finale (<code>/webapp/sfascialo</code> → <code>/webapp/sfascialo/</code>), collega la favicon relativa <code>./favicon.svg</code> inclusa nel build e nella cartella <code>dist/</code> viene copiato un file <code>web.config</code> compatibile con IIS standard (senza moduli aggiuntivi obbligatori).</li>
          <li><strong>Zero dipendenze esterne</strong>: Nessun CDN, Google Fonts o risorsa remota; font di sistema locali, icone SVG inline e bundle statico suddiviso in chunk (<code>three-vendor</code> / <code>react-vendor</code>).</li>
          <li><strong>Compatibilità HTTP puro (No Secure Context)</strong>: Non utilizza Service Worker, <code>crypto.subtle</code> né Pointer Lock bloccante; la rotazione in prima persona supporta pienamente trascinamento del mouse e tastiera.</li>
          <li><strong>Audio Web API sbloccato su input</strong>: <code>AudioContext</code> viene inizializzato e riattivato al primo click o pressione di un tasto per funzionare in modo fluido via HTTP.</li>
          <li><strong>Distribuzione su IIS</strong>: Esegui <code>npm run build</code> e pubblica il contenuto della cartella <code>dist/</code> nella directory virtuale o applicazione desiderata (es. <code>webapp/sfascialo</code>).</li>
        </ul>
      </section>

      <section>
        <h2>Sviluppo e Test Locali</h2>
        <pre><code>npm install
npm run dev
npm run build
npx tsx --test src/game/rules.test.ts</code></pre>
      </section>

      <section id="licenza">
        <h2>Licenza / License</h2>
        <div class="license-grid">
          <div class="license-card">
            <h3>[EN]</h3>
            <pre class="license-text">${escapeHtml(LICENSE_EN)}</pre>
          </div>
          <div class="license-card">
            <h3>[IT]</h3>
            <pre class="license-text">${escapeHtml(LICENSE_IT)}</pre>
          </div>
        </div>
      </section>

      <footer>
        <a href="${escapeHtml(GITHUB_REPO_URL)}" target="_blank" rel="noopener noreferrer">Github</a>
        Versione ${escapeHtml(APP_VERSION)} Rilasciata il ${escapeHtml(APP_RELEASE_DATE)} - ${escapeHtml(APP_AUTHOR_CREDIT)}
      </footer>
    </main>
  </body>
</html>
`;
}

fs.writeFileSync(path.join(ROOT, 'README.md'), generateReadme(), 'utf8');
fs.mkdirSync(path.join(ROOT, 'public'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'public', 'help.html'), generateHelpHtml(), 'utf8');
console.log('Synced README.md and public/help.html for v' + APP_VERSION);
