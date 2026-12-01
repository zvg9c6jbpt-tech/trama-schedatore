// La Revisione dello Schedatore: la stessa del Normalizzatore (cambiamenti a gruppi, un interruttore a tre posizioni, «Salva» a lavoro finito), con in più l'importazione.
// La pagina vera in un DOM simulato; il ponte risponde con un foglio già normalizzato e registra che cosa gli si chiede di importare.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = fileURLToPath(new URL('..', import.meta.url));
const attendi = async (f: () => boolean, ms = 15000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) throw new Error('Tempo scaduto'); await new Promise(r => setTimeout(r, 25)); } };
type V = ReturnType<typeof voce>;
const voce = (id: string, riga: number, classe: string, colonna: string, tipo: string, prima: string, dopo: string | null, motivo = 'm', cella = `${id}|c`) =>
  ({ id, cella, riga, segnatura: 'Arch, Fondo, b.1, f.' + riga, colonna, tipo, classe, prima, dopo, motivo });
const GEN = 'Archivio di Stato di Genova';
const base = (voci: V[]) => ({
  righe: 4, nuove: 4, esistenti: 0, respinte: [], sconosciute: [], elenco: null,
  destinazioni: [{ fondo: 'Fondo', archivio: 'Arch', righe: 4 }], coerenza: { esito: 'uguale', nuovo: false }, voci,
});
const FOGLIO = () => base([
  voce('a', 2, 'forma', 'Titolo', 'Spazi doppi', 'a  b', 'a b'),
  voce('g1', 3, 'contenuto', 'Luogo di conservazione', 'Luoghi', 'Genova', GEN),
  voce('g2', 4, 'contenuto', 'Luogo di conservazione', 'Luoghi', 'Genova', GEN),
  voce('t1', 5, 'contenuto', 'Soggettario', 'Soggetti', 'Tribunali locali', 'Giurisdizione'),
  voce('c', 6, 'decidere', 'Soggettario', 'Soggetti', 'foglio', null),
  voce('n', 7, 'decidere', 'Segnatura', 'Da decidere', 'b. 12A', null),
]);
let foglio = FOGLIO();

let dom: JSDOM, doc: Document; const errori: string[] = []; const importazioni: { conferma: boolean; decisioni: { passi: Record<string, string>; mano: Record<string, string> } }[] = [];
const $ = (id: string) => doc.getElementById(id) as HTMLElement;
const gr = () => [...doc.querySelectorAll('#r-elenco li.r-gr')] as HTMLElement[];
const gruppo = (colonna: string) => gr().find(l => l.querySelector('.r-gr-colonna')!.textContent === colonna)!;
const pos = (li: HTMLElement, k: string) => li.querySelector(`[data-pos="${k}"]`) as HTMLButtonElement;
const premuto = (li: HTMLElement) => [...li.querySelectorAll('[data-pos]')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => (b as HTMLElement).dataset.pos);
const stato = (li: HTMLElement) => li.querySelector('.r-gr-stato')!.textContent;
const tasto = (key: string, extra: Record<string, unknown> = {}) => doc.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, ...extra }));
const riparti = async (f = FOGLIO()) => {
  foglio = f; ($('ricomincia') ?? $('altro')).click(); await attendi(() => !$('r-elenco')); $('scegli').click(); await attendi(() => !!$('r-elenco')?.children.length);
};

beforeAll(async () => {
  const dizionari = ['condiviso/trama-en.json', 'condiviso/trama-en-ts.json', 'condiviso/trama-en-contenuto.json'].map(f => JSON.parse(readFileSync(join(radice, 'interfaccia', f), 'utf8')));
  const console_ = new VirtualConsole(); console_.on('jsdomError', e => errori.push(String(e.message))); console_.on('error', (...a) => errori.push(a.join(' ')));
  dom = await JSDOM.fromFile(join(radice, 'interfaccia', 'index.html'), {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: console_,
    beforeParse(w) {
      const win = w as unknown as Record<string, unknown>;
      win.CSS = { escape: (s: string) => String(s).replace(/[^\w-]/g, c => `\\${c}`) };
      (w.Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
      (w.HTMLDialogElement.prototype as unknown as { showModal: () => void }).showModal ??= function () { (this as HTMLElement).setAttribute('open', ''); };
      win.confirm = () => true;
      const vuoti = new Set(['fondi', 'qualita', 'luoghiFuori', 'importazioni', 'backupElenco', 'recapElenco', 'schede']);
      const base: Record<string, unknown> = {
        nativo: true, dizionarioEn: async () => dizionari,
        scegliFoglio: async () => 'foglio.xlsx', normalizza: async () => structuredClone(foglio),
        importa: async (conferma: boolean, decisioni: never) => { importazioni.push({ conferma, decisioni }); return { inserite: 4, esistenti: 0, respinte: [], avvisi: { nonScattate: 0, diverse: 0 } }; },
      };
      win.trama = new Proxy(base, { get: (t, k: string) => k in t ? t[k] : async () => vuoti.has(k) ? [] : undefined });
    },
  });
  doc = dom.window.document;
  await attendi(() => !!$('h-pagina')?.textContent && dom.window.eval('typeof Revisione') === 'object');
  // Queste prove guardano la revisione gruppo per gruppo: si accende l'opzione che rimette il contenuto tra le cose da guardare.
  dom.window.eval('{ const m = Revisione.mostra; Revisione.mostra = (r, o) => m(r, { ...o, controllaContenuto: true }); }');
  await attendi(() => { (doc.querySelector('nav [data-sez=importa]') as HTMLElement).click(); return !$('sez-importa').hidden; });
  $('scegli').click();
  await attendi(() => !!$('r-elenco')?.children.length, 8000).catch(e => { throw new Error(`${e.message} | errori: ${errori.join(' ; ')} | sez: ${$('sez-importa')?.hidden} pf: ${$('p-foglio')?.hidden} | revisione: ${$('p-revisione')?.textContent?.slice(0, 200)}`); });
});
afterAll(() => dom?.window.close());

describe('la Revisione dello Schedatore', () => {
  it('ha le sezioni a parole e un gruppo per ogni cambiamento uguale', () => {
    expect([...doc.querySelectorAll('#r-elenco h3, #r-elenco summary')].map(e => e.firstChild!.textContent!.trim())).toEqual(['Da decidere', 'Da controllare', 'Correzioni apportate', 'Da correggere nel tuo foglio']);
    expect(gr()).toHaveLength(3);
    const g = gruppo('Luogo di conservazione');
    expect(g.querySelector('.r-gr-n')!.textContent).toBe('2 celle');
    expect(g.querySelector('.r-gr-dopo')!.textContent).toBe(GEN);
    expect(g.querySelector('.r-gr-prima')!.textContent).toBe('Genova');
    expect([...gr()[0]!.querySelectorAll('[data-pos]')].map(b => (b as HTMLElement).dataset.pos)).toEqual(['scrivo', 'lascia']);   // il da decidere non ha una regola da applicare
  });
  it('all\'inizio niente è scelto, «Salva» è spento e dice cosa manca', () => {
    expect(gr().every(l => premuto(l).length === 0)).toBe(true);
    expect(gruppo('Luogo di conservazione').querySelector('.r-gr-stato')!.textContent).toBe('Da guardare');
    expect(stato(gr()[0]!)).toBe('Da decidere');
    expect(($('esporta') as HTMLButtonElement).disabled).toBe(true);
    expect($('r-mancano').textContent).toBe('Mancano 2 cambiamenti da guardare e 1 da decidere.');
  });
  it('offre le due vie di importazione e di salvataggio', () => {
    expect($('importa').textContent).toBe('Importa nell\'archivio · 4 schede nuove');
    expect($('importa-cosi').textContent).toBe('Importa com\'è, senza correggere');
    expect($('esporta').textContent).toBe('Salva il foglio corretto');
    expect($('scarica-pulito').textContent).toBe('Scarica file normalizzato, senza importare');
    expect($('p-revisione').textContent).toContain('4 righe lette: 4 schede nuove');
  });
  it('ogni scelta dice a parole che cosa succede e aggiorna ciò che manca', () => {
    pos(gruppo('Luogo di conservazione'), 'applica').click();
    expect(premuto(gruppo('Luogo di conservazione'))).toEqual(['applica']);
    expect(stato(gruppo('Luogo di conservazione'))).toBe('Regola applicata');
    expect($('r-mancano').textContent).toBe('Mancano 1 cambiamento da guardare e 1 da decidere.');
    pos(gr().find(l => l.querySelector('.r-gr-prima')!.textContent === 'Tribunali locali')!, 'lascia').click();
    expect(stato(gr().find(l => l.querySelector('.r-gr-prima')!.textContent === 'Tribunali locali')!)).toBe('Lasciata com\'era (scelta tua)');
    expect($('r-mancano').textContent).toBe('Manca 1 cambiamento da decidere.');
  });
  it('a lavoro finito «Salva» si accende e il conto dice chi ha deciso; l\'importazione parte con le scelte', async () => {
    pos(gr()[0]!, 'lascia').click();
    expect(($('esporta') as HTMLButtonElement).disabled).toBe(false);
    expect($('r-mancano').textContent).toBe('Hai guardato tutto. Regola applicata in 2 celle, lasciate come stavano 2, scritte da te 0.');
    $('importa').click();
    await attendi(() => importazioni.length === 1);
    expect(importazioni[0]!.decisioni.passi).toMatchObject({ g1: 'applica', g2: 'applica', t1: 'respingi', c: 'respingi' });
    await attendi(() => /Fatto\./.test($('p-revisione').textContent ?? ''));
  });
  it('«Comincia dal primo» porta sul primo da guardare e avanza a ogni scelta', async () => {
    await riparti();
    expect($('r-guida').hidden).toBe(false);
    $('r-guida').click();
    expect(gr().filter(l => l.classList.contains('attiva')).map(l => l.querySelector('.r-gr-colonna')!.textContent)).toEqual(['Soggettario']);
    expect(stato(gr().find(l => l.classList.contains('attiva'))!)).toBe('Da decidere');
    pos(gr().find(l => l.classList.contains('attiva'))!, 'lascia').click();
    expect(gruppo('Luogo di conservazione').classList.contains('attiva')).toBe(true);
    pos(gruppo('Luogo di conservazione'), 'applica').click();
    const att = gr().find(l => l.classList.contains('attiva'))!; expect(att.querySelector('.r-gr-prima')!.textContent).toBe('Tribunali locali');
    pos(att, 'lascia').click();
    expect($('r-guida').hidden).toBe(true);
  });
  it('↑ ↓ passano da un cambiamento all\'altro e ⌘Z annulla l\'ultima scelta', () => {
    tasto('ArrowUp');
    expect(gr().find(l => l.classList.contains('attiva'))!.querySelector('.r-gr-colonna')!.textContent).toBe('Luogo di conservazione');
    tasto('z', { metaKey: true });
    expect(($('esporta') as HTMLButtonElement).disabled).toBe(true);
    expect(premuto(gr().find(l => l.querySelector('.r-gr-prima')!.textContent === 'Tribunali locali')!)).toEqual([]);
  });
  it('si vedono le celle; lasciarne una com\'è rende misto il gruppo e cambiare chiede conferma', () => {
    const g = () => gruppo('Luogo di conservazione');
    pos(g(), 'applica').click();
    (g().querySelector('.r-gr-celle') as HTMLElement).click();
    expect(g().querySelectorAll('.r-gr-lista li')).toHaveLength(2);
    (g().querySelector('[data-az=eccezione]') as HTMLElement).click();
    expect(stato(g())).toBe('1 con la regola, 1 com\'è'); expect(premuto(g())).toEqual([]);
    pos(g(), 'lascia').click();
    expect(g().querySelector('.r-gr-conferma')!.textContent).toContain('Hai già deciso 1 cella in modo diverso: cambiando, vale per tutte.');
    (g().querySelector('[data-az=conferma-no]') as HTMLElement).click();
    expect(stato(g())).toBe('1 con la regola, 1 com\'è');
    pos(g(), 'lascia').click(); (g().querySelector('[data-az=conferma-si]') as HTMLElement).click();
    expect(stato(g())).toBe('Lasciata com\'era (scelta tua)');
    tasto('z', { metaKey: true });
    expect(stato(g())).toBe('1 con la regola, 1 com\'è');
  });
  it('«Scrivo io» riscrive il pezzo che cambia in tutte le celle del gruppo', () => {
    const g = () => gruppo('Luogo di conservazione');
    pos(g(), 'scrivo').click();
    const t = doc.getElementById('r-mano-testo') as HTMLTextAreaElement;
    expect(t.value).toBe('Archivio di Stato di ');
    t.value = 'Archivio storico di '; (g().querySelector('[data-az=mano-ok]') as HTMLElement).click();
    expect(stato(g())).toBe('Scritta da te'); expect(premuto(g())).toEqual(['scrivo']);
    $('importa').click();
    return attendi(() => importazioni.length === 2).then(() => expect(importazioni[1]!.decisioni.mano).toEqual({ 'g1|c': 'Archivio storico di Genova', 'g2|c': 'Archivio storico di Genova' }));
  });
  it('una cella in due gruppi: il testo scritto resta e l\'elenco mostra quello che esce; un id con virgolette non rompe la barra', async () => {
    const a = voce('a"1', 2, 'contenuto', 'Titolo', 'Altro', 'Atti contro Rossi', 'Atti circa Rossi', 'm', 'x|T');
    const b = voce('b', 2, 'contenuto', 'Titolo', 'Maiuscole', 'Atti circa Rossi', 'Atti circa rossi', 'm', 'x|T');
    await riparti(base([a, b]));
    const g0 = gr()[0]!, id = g0.dataset.gruppo!;
    pos(g0, 'scrivo').click();
    expect((doc.getElementById('r-mano-testo') as HTMLTextAreaElement).value).toBe('circa');   // parole intere, non «irca»
    (doc.getElementById('r-mano-testo') as HTMLTextAreaElement).value = 'a carico di';
    (doc.querySelector(`li[data-gruppo="${id}"] [data-az=mano-ok]`) as HTMLElement).click();
    expect($('r-mancano').textContent).toBe('Manca 1 cambiamento da guardare.');   // l'altro gruppo non è stato guardato da nessuno
    pos(gr()[1]!, 'applica').click();
    (gr()[1]!.querySelector('.r-gr-celle') as HTMLElement).click();
    expect(gr()[1]!.querySelector('.r-gr-lista li')!.textContent).toContain('Atti a carico di Rossi');
    expect(gr()[1]!.querySelector('.r-gr-lista li')!.textContent).toContain('Esce il testo che hai scritto in un altro cambiamento');
    ($('esporta') as HTMLButtonElement).click();
    expect(($('esporta') as HTMLButtonElement).disabled).toBe(false);
  });
  it('un testo che lascia la cella vuota è un errore a parole e non cambia nulla', async () => {
    await riparti(base([voce('v', 2, 'decidere', 'Soggettario', 'Soggetti', 'foglio', null)]));
    pos(gr()[0]!, 'scrivo').click();
    (doc.getElementById('r-mano-testo') as HTMLTextAreaElement).value = '   ';
    (gr()[0]!.querySelector('[data-az=mano-ok]') as HTMLElement).click();
    expect(gr()[0]!.querySelector('.errore')!.textContent).toMatch(/Lascia com'è/);
    expect(premuto(gr()[0]!)).toEqual([]);
    (gr()[0]!.querySelector('[data-az=mano-no]') as HTMLElement).click();
    expect(doc.getElementById('r-mano-testo')).toBeNull();
  });
  it('«Va bene a tutti i restanti» chiede conferma con i numeri e vale per i soli non guardati', async () => {
    await riparti();
    pos(gruppo('Luogo di conservazione'), 'lascia').click();
    expect($('r-tutti').hidden).toBe(false); expect($('r-tutti').textContent).toBe('Va bene a tutti i restanti (1)');
    $('r-tutti').click();
    expect($('r-conferma-tutti').textContent).toContain('Applichi la regola a 1 cambiamento che non hai ancora guardato? Riguarda 1 cella.');
    $('r-tutti-no').click(); expect(premuto(gr().find(l => l.querySelector('.r-gr-prima')!.textContent === 'Tribunali locali')!)).toEqual([]);
    $('r-tutti').click(); $('r-tutti-si').click();
    expect(premuto(gr().find(l => l.querySelector('.r-gr-prima')!.textContent === 'Tribunali locali')!)).toEqual(['applica']);
    expect(premuto(gruppo('Luogo di conservazione'))).toEqual(['lascia']);
    expect($('r-tutti').hidden).toBe(true);
    expect($('r-mancano').textContent).toBe('Manca 1 cambiamento da decidere.');   // il da decidere non lo tocca
    tasto('z', { metaKey: true });
    expect($('r-tutti').hidden).toBe(false);   // un solo ⌘Z annulla tutta l'applicazione
  });
  it('un foglio con sole sistemazioni di forma non chiede nulla', async () => {
    await riparti(base([voce('a', 2, 'forma', 'Titolo', 'Spazi doppi', 'a  b', 'a b')]));
    expect(gr()).toHaveLength(0);
    expect(($('esporta') as HTMLButtonElement).disabled).toBe(false);
    expect($('r-mancano').textContent).toBe('Non c\'è niente da controllare.');
    expect($('r-guida').hidden).toBe(true);
  });
  it('i valori delle celle si leggono come testo, mai come pagina', async () => {
    await riparti(base([voce('x', 2, 'contenuto', 'Titolo', 'Altro', '<b>uno</b> & "due"', '<b>uno</b> & "tre"')]));
    expect(gr()[0]!.querySelector('b')).toBeNull();
    expect(gr()[0]!.querySelector('.r-gr-prima')!.textContent).toBe('<b>uno</b> & "due"');
  });
  it('seicento cambiamenti diversi si disegnano e una scelta è subito pronta', async () => {
    await riparti(base(Array.from({ length: 600 }, (_, i) => voce(`v${i}`, i + 2, 'contenuto', 'Titolo', 'Altro', `a${i}b`, `c${i}d`))));
    expect(gr()).toHaveLength(600);
    const t0 = Date.now(); pos(gr()[0]!, 'applica').click(); expect(Date.now() - t0).toBeLessThan(1000);
    $('r-tutti').click(); $('r-tutti-si').click(); expect($('r-mancano').textContent).toMatch(/^Hai guardato tutto/);
  });
  it('con l\'inglese acceso si leggono sezioni, conti e bottoni', async () => {
    await riparti();
    $('inglese').click();
    await attendi(() => /^2 changes/.test($('r-mancano').textContent ?? ''));
    expect($('r-mancano').textContent).toBe('2 changes still to look at and 1 to decide.');
    expect([...doc.querySelectorAll('#r-elenco h3')].map(e => e.firstChild!.textContent!.trim())).toEqual(['To decide', 'To check']);
    expect($('r-guida').textContent).toBe('Start with the first');
    expect(pos(gr()[1]!, 'applica').textContent).toBe('Apply the rule');
    pos(gr()[1]!, 'applica').click();
    await attendi(() => stato(gr()[1]!) === 'Rule applied');
    $('r-tutti').click();
    await attendi(() => /^Apply the rule to 1 change/.test($('r-conferma-tutti').textContent ?? ''));
  });
  it('nessun errore nella pagina', () => expect(errori).toEqual([]));
});
