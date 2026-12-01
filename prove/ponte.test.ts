// Il ponte tra pagina e motore, letto come testo (mai Electron): i canali coincidono e la pagina rispetta la CSP.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const leggi = (p: string) => readFileSync(p, 'utf8');
const principale = leggi('src/principale.ts');
const ponte = leggi('interfaccia/ponte.cjs');
const canaliMain = [...principale.matchAll(/gestisci\('([a-z-]+)'/g)].map(m => m[1]!);
const voci = (t: string) => [...t.matchAll(/([A-Za-z]+): v\('([a-z-]+)'\)/g)].map(m => ({ chiave: m[1]!, canale: m[2]! }));
const camel = (c: string) => c.replace(/-([a-z])/g, (_, x: string) => x.toUpperCase());
const NUOVI = ['scheda', 'salva-scheda', 'schede', 'scheda-bozza', 'crea-scheda', 'fondo-crea', 'fondo-esporta', 'recap-elenco', 'recap-scheda', 'grafie-vicine', 'vocabolari-scheda', 'classifica-voci', 'vocabolario-decidi', 'componi-scheda', 'estrai-dal-titolo', 'storia-scheda', 'annulla-modifica'];

describe('canali', () => {
  it('(a) i canali del processo principale e le voci del ponte coincidono, e i nuovi ci sono', () => {
    const v = voci(ponte);
    expect(new Set(v.map(x => x.canale))).toEqual(new Set(canaliMain));
    for (const n of NUOVI) expect(canaliMain, n).toContain(n);
    for (const { chiave, canale } of v) expect(chiave).toBe(camel(canale));
    expect(new Set(canaliMain).size).toBe(canaliMain.length);
  });
  it('ogni gestore dei canali nuovi controlla gli argomenti', () => {
    expect(principale + leggi('src/argomenti.ts')).toContain('Richiesta non valida.');
    expect(principale).toContain('Non è stato scritto niente:');
  });
});

const ATTESI = ['condiviso/revisione-stato.js', 'condiviso/revisione-lettura.js', 'condiviso/revisione-gruppi.js', 'condiviso/contenuto-foglio.js', 'condiviso/revisione.js', 'struttura-logica.js', 'home-logica.js', 'elenco-logica.js', 'colori-logica.js', 'pillole-logica.js', 'recap-logica.js', 'scheda-logica.js', 'pillole.js', 'scheda.js', 'selettore.js', 'recap.js', 'home.js', 'condiviso/traduci.js', 'app.js'];

describe('pagina nuova', () => {
  const cartella = 'interfaccia';
  const html = leggi(join(cartella, 'index.html'));
  const script = readdirSync(cartella).filter(f => f.endsWith('.js'));
  const testiJs = script.map(f => leggi(join(cartella, f)));
  it('(b) ogni $(\'id\') ha un id in index.html o in un template degli script', () => {
    const noti = new Set([...html.matchAll(/\sid="([^"$]+)"/g)].map(m => m[1]!));
    for (const t of [...testiJs, leggi(join(cartella, 'condiviso', 'revisione.js'))]) for (const m of t.matchAll(/\sid="([^"$]+)"/g)) noti.add(m[1]!);   // anche i template della Revisione condivisa
    for (const t of testiJs) for (const m of t.matchAll(/\.id = '([^']+)'/g)) noti.add(m[1]!);
    for (const t of testiJs) for (const m of t.matchAll(/\$\('([^']+)'\)/g)) expect(noti.has(m[1]!), `$('${m[1]}')`).toBe(true);
  });
  it('(c) script e fogli di stile esistono', () => {
    for (const m of html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)) expect(existsSync(join(cartella, m[1]!)), m[1]).toBe(true);
    for (const m of html.matchAll(/<link[^>]*\shref="([^"]+)"/g)) expect(existsSync(join(cartella, m[1]!)), m[1]).toBe(true);
  });
  it('(d) niente script in linea, style= o onclick= nell\'HTML statico', () => {
    expect(/<script(?![^>]*\ssrc=)[^>]*>/.test(html)).toBe(false);
    expect(/\sstyle=/.test(html)).toBe(false);
    expect(/\son[a-z]+=/.test(html)).toBe(false);
  });
  it('(f) gli script della pagina sono caricati nell\'ordine giusto', () => {
    const caricati = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]);
    expect(caricati).toEqual(ATTESI);
  });
  it('(g) gli script non usano attributi in linea né codice dinamico (CSP)', () => {
    script.forEach((f, i) => {
      const t = testiJs[i]!;
      expect(/\sstyle="/.test(t), `${f}: style=`).toBe(false);
      expect(/\son(click|input|change|submit|keydown)=/.test(t), `${f}: gestore in linea`).toBe(false);
      expect(/setAttribute\('style'|cssText|\beval\(|<script/.test(t), `${f}: codice dinamico`).toBe(false);
    });
  });
  it('scheda.js: gli id della maschera (testata, collocazione, colonna Contenuto) sono fissati', () => {
    const t = leggi(join(cartella, 'scheda.js'));
    for (const id of ['s-testata', 's-striscia', 's-colloca', 's-col-contenuto', 's-col-titolo', 's-fondo', 's-extra', 's-altri', 's-storia', 's-importazione', 's-errore', 's-conferma']) expect(t, id).toContain(`id="${id}"`);
    for (const id of ['s-testata-titolo', 's-riepilogo', 's-riepilogo-testo', 's-colloca-modifica', 's-colloca-campi', 's-termini', 's-estrai']) expect(t, id).toContain(`.id = '${id}'`);
  });
  it('scheda.js: barra, riquadri e domanda sugli estremi uguali hanno gli id fissati', () => {
    const t = leggi(join(cartella, 'scheda.js'));
    for (const id of ['s-avvisi', 's-d30', 's-d30-testo', 's-d30-no', 's-d30-si']) expect(t, id).toContain(`id="${id}"`);
    for (const id of ['s-barra', 's-salva', 'stato', 's-prec', 's-succ', 's-altro', 's-altro-menu', 's-incompleto', 's-chiudi', 's-annulla']) expect(t, id).toContain(`.id = '${id}'`);
    expect(t).toContain('Vai al numero');
    expect(t).not.toMatch(/Elimina questa scheda/);          // il menu «Altro» non ha l'eliminazione: arriva con la fetta B
  });
  it('il menu «Nuova scheda» ha le tre voci e non c\'è l\'eliminazione (fetta B)', () => {
    for (const id of ['s-nuova', 's-nuova-menu', 's-nuova-fondo', 's-nuova-vuota', 's-nuova-seguente', 's-nuova-busta']) expect(html, id).toContain(`id="${id}"`);
    for (const modo of ['vuota', 'seguente', 'nuova-busta']) expect(html).toContain(`data-modo="${modo}"`);
    expect(html).not.toMatch(/Elimina questa scheda/);
    const t = leggi(join(cartella, 'scheda.js'));
    expect(t).toContain('Scheda.nuova'.slice(7));       // nuova
    expect(t).toMatch(/creaScheda\(/);
    expect(t).toMatch(/schedaBozza\(/);
  });
  it('durante il salvataggio il corpo della scheda è bloccato (nulla di digitato va perso) e la maschera legge le date precise dell\'importazione', () => {
    const t = leggi(join(cartella, 'scheda.js'));
    expect(t).toMatch(/\.inert = true/); expect(t).toMatch(/\.inert = false/);
    expect(t).toContain('data precisa`');                  // la chiave dell'importazione: «Estremo remoto data precisa»
  });
  it('un solo gestore di tasti sul documento per la sezione Schede', () => {
    const app = leggi(join(cartella, 'app.js'));
    const sezione = app.slice(app.indexOf('// ── Schede ──'), app.indexOf('// ── Recap ──'));
    expect((sezione.match(/document\.addEventListener\('keydown'/g) ?? []).length).toBe(1);
    expect(testiJs.join('\n').match(/document\.addEventListener\('keydown'/g)?.length).toBe(1);   // Schede; quello della Revisione sta in condiviso/revisione.js
    expect(leggi(join(cartella, 'condiviso', 'revisione.js')).match(/document\.addEventListener\('keydown'/g)?.length).toBe(1);
  });
  it('dorso: voci nell\'ordine di StrutturaLogica, selettore a pannello, Home all\'apertura', () => {
    const logica = new Function(`${leggi(join(cartella, 'struttura-logica.js'))}; return StrutturaLogica;`)();
    const voci = [...html.matchAll(/<button role="tab" data-sez="([a-z]+)"[^>]*>([^<]+)/g)].map(m => [m[1], m[2]]);
    expect(voci).toEqual(logica.VOCI_DORSO.map((v: { sez: string; etichetta: string }) => [v.sez, v.etichetta]));
    expect(html).not.toContain('archivio-globale'); expect(html).not.toContain('fondo-globale'); expect(html).not.toMatch(/<select[^>]*(archivio|fondo)-globale/);
    const app = leggi(join(cartella, 'app.js'));
    expect(app).not.toContain('archivio-globale'); expect(app).not.toContain('fondo-globale');
    expect(app).toContain("let sezione = 'home'"); expect(html).toContain('id="sez-home"');
    expect(app).not.toContain('senza-fondo');
    for (const id of ['selettore', 'sel-archivio', 'sel-fondo', 'sel-pannello', 'sel-archivi', 'sel-fondi', 'sel-cerca', 'sel-nuovo-archivio', 'sel-nuovo-fondo', 'sel-chiudi']) expect(html, id).toContain(`id="${id}"`);
    expect(html).toMatch(/id="sel-archivio"[^>]*aria-haspopup="dialog"|aria-haspopup="dialog"[^>]*id="sel-archivio"/);
    expect(html).toMatch(/id="sel-fondo"[^>]*aria-haspopup="dialog"|aria-haspopup="dialog"[^>]*id="sel-fondo"/);
  });
  it('selettore.js: pannello con Rinomina/Elimina spente e la frase, nessun valore non protetto in innerHTML, mai «Tutti i fondi»', () => {
    const t = leggi(join(cartella, 'selettore.js'));
    expect(t).toContain('Rinomina…'); expect(t).toContain('Elimina il fondo…'); expect(t).toContain('elimina('); expect(t).toContain('FRASE_GESTIONE'); expect(t).toContain('disabled');
    for (const m of t.matchAll(/innerHTML\s*=\s*([^;]+);/g)) expect(m[1], 'innerHTML').toMatch(/^(''|""|`[^$]*`)$|esc\(/);
    for (const f of ['app.js', 'selettore.js']) expect(leggi(join(cartella, f)), f).not.toMatch(/tutti i fondi/i);
  });
  it('selettore.js: finestra «Nuovo archivio» / «Nuovo fondo» con campi, errori che restano e niente doppio clic', () => {
    const t = leggi(join(cartella, 'selettore.js'));
    for (const x of ['fondoCrea(', 'controllaModulo(', 'Archivio', 'Fondo', 'Serie (facoltativa)', 'Da dove vengono i dati (facoltativo)', 'Nuovo archivio', 'Nuovo fondo', 'Un archivio nasce con il suo primo fondo.', 'Crea e lavora su questo', 'maxlength="500"', 'role="alert"']) expect(t, x).toContain(x);
    const corpo = t.slice(t.indexOf('function nuovo('), t.indexOf('function init('));
    expect(corpo).not.toMatch(/setTimeout/);
    expect(corpo).toMatch(/\.disabled = true/);
    expect(html).toContain('id="sel-nuovo-finestra"');
  });
  it('home.js: blocchi, porte, limite alle schede, solo canali esistenti, barre <meter> con il numero', () => {
    const t = leggi(join(cartella, 'home.js'));
    for (const x of ['Fondo di lavoro', 'Da fare ora', 'Che cosa vuoi fare?', 'A che punto sono le buste', 'Cambia…', 'Crea il primo fondo', 'Importa un foglio', 'Apri la prima da completare', 'Apri Gestione']) expect(t, x).toContain(x);
    expect(t).toContain('Apri il Recap');
    expect(t).toContain('limite: HomeLogica.LIMITE_SCHEDE');
    const usati = new Set([...t.matchAll(/\bT\.([a-zA-Z]+)\(/g)].map(m => m[1]));
    for (const c of usati) expect(['schede', 'qualita', 'luoghiFuori', 'importazioni', 'backupElenco', 'backupFai', 'recapElenco'], c).toContain(c);
    expect(t).toContain("'meter'");
    expect(t).toMatch(/da completare`/);
    expect(html).toContain('id="sez-home"');
  });
  it('«Esporta il fondo»: pulsanti Excel e csv in «Importa», spenti senza fondo, nessun nuovo <select>', () => {
    const app = leggi(join(cartella, 'app.js'));
    expect(html).toContain('Esporta il fondo'); expect(html).toContain('id="esporta-fondo-xlsx"'); expect(html).toContain('id="esporta-fondo-csv"');
    expect(html).toContain('Excel (.xlsx)');
    expect(app).toContain('fondoEsporta('); expect(app).toMatch(/esporta-fondo-xlsx[\s\S]*disabled/);
    expect(html.slice(html.indexOf('Esporta il fondo'), html.indexOf('id="p-revisione"'))).not.toContain('<select');
  });
  it('Schedatura: «Nuovo fascicolo» grande, filtri, selezione multipla e azioni in blocco spente', () => {
    const app = leggi(join(cartella, 'app.js'));
    expect(html).toContain('id="s-nuovo-fascicolo"'); expect(html).toContain('+ Nuovo fascicolo');
    for (const id of ['s-filtri', 's-selezione', 's-tutte']) expect(html, id).toContain(`id="${id}"`);
    expect(html).toContain('Sposta'); expect(html).toContain('Elimina');
    expect(app).toContain('ElencoLogica.filtra('); expect(app).toContain('ElencoLogica.FRASE_BLOCCO');
    expect(app).toContain('aria-label="Seleziona'); expect(app).toContain('Reato'); expect(app).toContain('Luoghi');
    expect(app).not.toMatch(/tutti i fondi/i);
  });
  it('(h) pillole.js non conosce il ponte: riceve tutto dai parametri', () => {
    expect(leggi(join(cartella, 'pillole.js'))).not.toMatch(/window\.trama|\bT\./);
  });
  it('(e) ogni script ha sintassi valida', () => {
    script.forEach((f, i) => expect(() => new Function(testiJs[i]!), f).not.toThrow());
  });
});
