# Sfascialo

**Sfascialo** è un videogioco 3D casual e rilassante in stile *cozy smasher* (ispirato a Katamari Damacy), pensato per offrire puro divertimento senza stress: nessun timer, nessun nemico, nessun game over e nessuna penalità. Esplori liberamente un grande edificio aziendale che si espande all'infinito e distruggi tutto ciò che ti circonda al tuo ritmo.

## Caratteristiche Principali

- **Mondo Procedurale Infinito**: Ogni nuova partita genera un seed casuale con una planimetria unica di stanze da `20m × 20m` collegate tra loro senza sovrapposizioni o zone inaccessibili. Man mano che esplori, nuove aree vengono costruite dinamicamente davanti a te (uffici base, open space, sale riunioni, aree relax, mense, archivi, laboratori tech, palestre, piani direzione, auditorium, terrazze giardino e garage).
- **Progressione a 12+ Livelli e 10 Fasce di Oggetti**: Parti dal Livello 1 (*Principiante*) spaccando tazze, fogli, tastiere, mouse e piantine. Salendo di livello aumenti di dimensioni, velocità e raggio d'impatto, potendo abbattere sedie, monitor, stampanti, scrivanie, librerie, distributori automatici, casseforti, porte blindate, colonne, automobili, SUV, muletti e furgoni.
- **Feedback Appagante senza Penalità**: Gli oggetti distrutti esplodono in detriti 3D con fisica rimbalzante ed effetti sonori ASMR procedurali dedicati per ceramica, vetro, plastica, carta, legno, metallo e piante, accompagnati da una colonna sonora lo-fi generata via Web Audio API. Gli oggetti di livello superiore vibrano dolcemente mostrando il livello richiesto.
- **Mappa Interattiva dell'Edificio**: Premi **G** o il pulsante **Mappa** per consultare la piantina navigabile con zoom e trascinamento, visualizzando le zone esplorate, i varchi a livello e la tua posizione in tempo reale.
- **Salvataggio Automatico Locale**: I progressi (seed del mondo, livello di potenza, esperienza, posizione, stanze visitate e oggetti distrutti) vengono salvati automaticamente in `localStorage`, permettendo di riprendere esattamente da dove avevi lasciato con **Continua** o di iniziare un nuovo edificio con **Nuova Partita**.

## Controlli

- **W A S D / Frecce direzionali**: Muovi il personaggio rispetto all'orientamento attuale della telecamera.
- **Q / E oppure Rotella del Mouse**: Ruota la visuale rispettivamente a sinistra o a destra intorno al personaggio.
- **Spazio / Click sinistro**: Scatta e distruggi; cliccando su un punto dello scenario il personaggio si orienta e scatta nella direzione puntata dal cursore.
- **G**: Apri o chiudi la mappa delle zone esplorate.
- **M**: Attiva o disattiva la musica di sottofondo lo-fi.
- **Esc / P**: Metti in pausa il gioco.

## Sviluppo Locale

```bash
npm install
npm run dev
npm run build
npx tsx --test src/game/rules.test.ts
```

---

*Versione 1.3 · 01/12/2026 · Made by Ancucchi · [GitHub](https://github.com/ancucchi/Sfascialo)*
