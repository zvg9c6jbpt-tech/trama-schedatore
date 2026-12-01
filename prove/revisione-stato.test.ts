import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Lo script dell'interfaccia è un file classico (non un modulo): lo si valuta come fa il browser.
const R = new Function(`${readFileSync(new URL('../interfaccia/condiviso/revisione-stato.js', import.meta.url), 'utf8')}; return RevisioneStato;`)();

const voce = (id: string, classe: string, colonna = 'Titolo', tipo = 'Spazi doppi', extra: Record<string, unknown> = {}) =>
  ({ id, cella: `${id}|cella`, riga: 2, segnatura: 'b.1 f.1', colonna, classe, tipo, prima: 'a  b', dopo: 'a b', motivo: 'm', ...extra });
const vuote = { passi: {}, mano: {} };

describe('stato di una voce', () => {
  it('forma senza decisione = applicata', () => expect(R.stato(voce('a', 'forma'), vuote)).toBe('applicata'));
  it('contenuto senza decisione = da validare', () => expect(R.stato(voce('a', 'contenuto'), vuote)).toBe('da validare'));
  it('contenuto applicato = validata', () => expect(R.stato(voce('a', 'contenuto'), { passi: { a: 'applica' }, mano: {} })).toBe('validata'));
  it('da decidere senza scelta = da decidere; con valore a mano = decisa', () => {
    expect(R.stato(voce('p', 'decidere'), vuote)).toBe('da decidere');
    expect(R.stato(voce('p', 'decidere'), { passi: {}, mano: { 'p|cella': 'x' } })).toBe('decisa');
  });
  it('respinta vince su tutto', () => {
    for (const c of ['forma', 'contenuto', 'decidere']) expect(R.stato(voce('a', c), { passi: { a: 'respingi' }, mano: {} })).toBe('respinta');
  });
});

describe('conteggi, filtri, tipi e campi', () => {
  const voci = [voce('1', 'forma'), voce('2', 'forma', 'Lingua', 'Lingua'), voce('3', 'contenuto', 'Titolo', 'Santi sciolti («S.»)', { prima: 'S. Paolo', dopo: 'San Paolo' }), voce('4', 'decidere', 'Luoghi citati o indicizzati', 'Luoghi')];
  const dec = { passi: { '2': 'respingi' }, mano: {} };
  it('conteggi', () => expect(R.conteggi(voci, dec)).toEqual({ tutte: 4, daValidare: 1, daDecidere: 1, forma: 2, applicate: 1, respinte: 1 }));
  it('filtri per stato', () => {
    const ids = (f: string) => R.filtra(voci, dec, { filtro: f }).map((v: { id: string }) => v.id);
    expect(ids('validare')).toEqual(['3']); expect(ids('decidere')).toEqual(['4']); expect(ids('forma')).toEqual(['1', '2']);
    expect(ids('tutte')).toEqual(['1', '2', '3', '4']); expect(ids('applicate')).toEqual(['1']); expect(ids('respinte')).toEqual(['2']);
  });
  it('tipo, campo e ricerca insieme', () => {
    expect(R.filtra(voci, dec, { filtro: 'tutte', campo: 'Titolo', tipo: 'Santi sciolti («S.»)', cerca: 'san p' }).map((v: { id: string }) => v.id)).toEqual(['3']);
    expect(R.filtra(voci, dec, { filtro: 'tutte', campo: 'Titolo', cerca: 'zzz' })).toEqual([]);
  });
  it('tipi e campi con conteggio, dal più frequente', () => {
    expect(R.tipi(voci).map((x: { nome: string }) => x.nome)).toEqual(['Lingua', 'Luoghi', 'Santi sciolti («S.»)', 'Spazi doppi']);   // pari conteggio: ordine alfabetico
    expect(R.campi(voci)[0]).toEqual({ nome: 'Titolo', n: 2 });
  });
});

describe('decisioni', () => {
  it('imposta su più id senza modificare l\'originale', () => {
    const d = R.imposta(vuote, ['a', 'b', 'c'], 'respingi');
    expect(d.passi).toEqual({ a: 'respingi', b: 'respingi', c: 'respingi' }); expect(vuote.passi).toEqual({});
    expect(R.imposta(d, ['a'], 'azzera').passi).toEqual({ b: 'respingi', c: 'respingi' });
  });
  it('scrivi mette il valore a mano; vuoto è un errore', () => {
    expect(R.scrivi(vuote, 'c', 'Testo').mano).toEqual({ c: 'Testo' });
    expect(() => R.scrivi(vuote, 'c', '   ')).toThrow(/Lascia com/);
    expect(R.togliMano(R.scrivi(vuote, 'c', 'T'), 'c').mano).toEqual({});
  });
  it('la storia annulla l\'ultima azione, poi quella prima; vuota = null', () => {
    const s = R.nuovaStoria(); expect(s.annulla()).toBeNull();
    const d1 = R.imposta(vuote, ['a'], 'respingi'); s.salva(vuote); const d2 = R.imposta(d1, ['b'], 'respingi'); s.salva(d1);
    expect(s.annulla()).toBe(d1); expect(s.annulla()).toBe(vuote); expect(s.annulla()).toBeNull(); void d2;
  });
  it('le pagine sono di 200 voci e n resta nei limiti', () => {
    const tante = Array.from({ length: 450 }, (_, i) => voce(String(i), 'forma'));
    expect(R.pagina(tante, 0).voci).toHaveLength(200); expect(R.pagina(tante, 2).voci).toHaveLength(50);
    expect(R.pagina(tante, 9)).toMatchObject({ pagine: 3, n: 2 }); expect(R.pagina([], 0)).toMatchObject({ pagine: 1, n: 0, voci: [] });
  });
});

describe('velocità su un foglio grande', () => {
  it('30000 voci: conteggi e filtri sotto i 300 ms', () => {
    const voci = Array.from({ length: 30000 }, (_, i) => voce(String(i), i % 3 ? 'forma' : 'contenuto', i % 2 ? 'Titolo' : 'Lingua', `Tipo ${i % 12}`));
    const t = performance.now(); R.conteggi(voci, vuote); R.filtra(voci, vuote, { filtro: 'validare', campo: 'Titolo', tipo: 'Tipo 3', cerca: 'a b' }); R.tipi(voci); R.campi(voci);
    expect(performance.now() - t).toBeLessThan(300);
  });
});


describe('come in R: spunta per correzione, per busta, tutte le mostrate', () => {
  const sg = (b: number, f: number) => `Archivio di Stato, Inquisizione, b.${b}, f.${f}`;
  const voci = R.conBuste([
    voce('1', 'forma', 'Titolo', 'Spazi doppi', { segnatura: sg(1, 1) }), voce('2', 'contenuto', 'Soggetto produttore', 'Santi', { segnatura: sg(1, 2) }),
    voce('3', 'contenuto', 'Titolo', 'Santi', { segnatura: sg(2, 1) }), voce('4', 'decidere', 'Luoghi', 'Luoghi', { segnatura: sg(10, 1) }), voce('5', 'forma', 'Lingua', 'Lingua', { segnatura: 'solo nome' }),
  ]);
  it('la busta si ricava dalla segnatura; senza busta c\'è un gruppo apposta', () => {
    expect(R.bustaDi(sg(2, 1))).toBe('b.2'); expect(R.bustaDi('Archivio, Fondo, Busta 3, fasc. 1')).toBe('Busta 3'); expect(R.bustaDi('solo nome')).toBe('Senza busta');
    expect(R.bustaDi('Registro dei processi, Inquisizione, b.4, f.1')).toBe('b.4');   // «Registro» nel nome del fondo non è la busta
  });
  it('elenco delle buste in ordine naturale con i conti (b.2 prima di b.10)', () => {
    expect(R.buste(voci)).toEqual([{ nome: 'b.1', n: 2 }, { nome: 'b.2', n: 1 }, { nome: 'b.10', n: 1 }, { nome: 'Senza busta', n: 1 }].sort((a, b) => a.nome.localeCompare(b.nome, 'it', { numeric: true })));
  });
  it('gruppi: sicure = di forma, da controllare = il resto; poi campo, tipo, busta, ricerca', () => {
    expect(R.contaR(voci)).toEqual({ tutte: 5, sicure: 2, controllare: 3 });
    expect(R.filtraR(voci, { gruppo: 'sicure' }).map((v: { id: string }) => v.id)).toEqual(['1', '5']);
    expect(R.filtraR(voci, { gruppo: 'controllare', busta: 'b.1' }).map((v: { id: string }) => v.id)).toEqual(['2']);
    expect(R.filtraR(voci, { campo: 'Titolo' }).length).toBe(2); expect(R.filtraR(voci, { cerca: 'inquisizione' }).length).toBe(4);
  });
  it('spunta e toglie: le sicure tolte sono respinte, le altre tornano da validare; i casi da decidere non si spuntano', () => {
    const su = R.spunta(vuote, voci, true);
    expect(Object.keys(su.passi).sort()).toEqual(['1', '2', '3', '5']);
    expect(R.contaSpunte(voci, su)).toEqual({ spuntate: 4, totale: 4 });
    const giu = R.spunta(su, voci, false);
    expect(giu.passi).toEqual({ 1: 'respingi', 5: 'respingi' });
    expect(R.contaSpunte(voci, giu)).toEqual({ spuntate: 0, totale: 4 });
    expect(R.spuntata(voci[0], vuote)).toBe(true); expect(R.spuntata(voci[1], vuote)).toBe(false); expect(R.spuntata(voci[3], vuote)).toBe(false);
  });
  it('«importa com\'è» non applica nulla', () => {
    const d = R.comeSta(voci);
    for (const v of voci.filter((x: { classe: string }) => x.classe !== 'decidere')) expect(R.stato(v, d)).toBe('respinta');
    expect(d.mano).toEqual({});
  });
  it('etichette: Sicura/Esclusa, Inclusa/Da controllare, Decisa/Da decidere', () => {
    expect(R.pillola(voci[0], vuote)[1]).toBe('Sicura'); expect(R.pillola(voci[0], R.spunta(vuote, [voci[0]], false))[1]).toBe('Esclusa');
    expect(R.pillola(voci[1], vuote)[1]).toBe('Da controllare'); expect(R.pillola(voci[1], R.spunta(vuote, [voci[1]], true))[1]).toBe('Inclusa');
    expect(R.pillola(voci[3], vuote)[1]).toBe('Da decidere');
  });
  it('le voci si raggruppano per busta mantenendo l\'ordine', () => {
    expect(R.perBusta(voci).map((g: { busta: string; voci: unknown[] }) => [g.busta, g.voci.length])).toEqual([['b.1', 2], ['b.2', 1], ['b.10', 1], ['Senza busta', 1]]);
  });
});

describe('colori delle pillole', () => {
  const C = new Function(`${readFileSync(new URL('../interfaccia/colori-logica.js', import.meta.url), 'utf8')}; return ColoriLogica;`)();
  it('i reati hanno i colori di R, senza badare a maiuscole', () => {
    expect(C.colore('reato', 'Eresia')).toEqual(['#983D9F', '#E964B7']); expect(C.colore('reato', ' eresia ')).toEqual(C.colore('reato', 'Eresia'));
  });
  it('ogni reato di R ha un colore diverso e uno stabile di riserva per gli altri', () => {
    expect(new Set(Object.values(C.REATI).map((x: unknown) => (x as string[])[0])).size).toBe(11);
    expect(C.colore('reato', 'Altro reato')).toEqual(C.colore('reato', 'altro  reato'));
  });
  it('i luoghi: stesso nome, stesso colore; nomi diversi in genere colori diversi', () => {
    expect(C.colore('luogo', 'Napoli')).toEqual(C.colore('luogo', ' napoli '));
    const tinte = new Set(['Napoli', 'Roma', 'Venezia', 'Milano', 'Torino', 'Palermo'].map(l => C.colore('luogo', l)[0]));
    expect(tinte.size).toBeGreaterThanOrEqual(4);
  });
  it('altri campi non hanno colore', () => expect(C.colore('lingua', 'latino')).toBeNull());
});

describe('messaggio alla consegna del foglio', () => {
  it('con correzioni e difformità: i due fogli con i conti', () => {
    expect(R.messaggioConsegna(12, 5)).toBe('Il file contiene un foglio con le correzioni apportate (12) in rapporto agli errori riscontrati e uno con ciò che resta da correggere (5).');
  });
  it('senza difformità da correggere lo dice', () => {
    expect(R.messaggioConsegna(12, 0)).toBe('Il file contiene un foglio con le correzioni apportate (12) in rapporto agli errori riscontrati e nessuna difformità da correggere.');
  });
  it('con una sola correzione e una sola difformità usa il singolare', () => {
    expect(R.messaggioConsegna(1, 1)).toBe('Il file contiene un foglio con la correzione apportata (1 correzione) in rapporto agli errori riscontrati e uno con ciò che resta da correggere (1 difformità).');
  });
});

describe('stato di difformità, filtro per stato e per tipo', () => {
  const vv = [
    voce('f', 'forma', 'Titolo', 'Spazi doppi'),
    voce('c', 'contenuto', 'Titolo', 'Santi sciolti («S.»)'),
    voce('d', 'decidere', 'Luoghi citati o indicizzati', 'Luoghi', { dopo: null }),
    voce('a', 'decidere', 'Estremo remoto', 'Date', { dopo: null }),
    voce('s', 'decidere', 'Segnatura', 'Da decidere', { dopo: null }),
  ];
  it('nelFoglio: le proposte senza scelta (date, segnaposto, segnatura) non si decidono nel programma', () => {
    expect(vv.map(v => R.nelFoglio(v))).toEqual([false, false, false, true, true]);
  });
  it('statoD: corretta, da validare, da decidere, da correggere nel foglio', () => {
    expect(vv.map(v => R.statoD(v, vuote))).toEqual(['corretta', 'da validare', 'da decidere', 'da correggere nel foglio', 'da correggere nel foglio']);
    expect(R.statoD(vv[1], { passi: { c: 'applica' }, mano: {} })).toBe('corretta');
    expect(R.statoD(vv[0], { passi: { f: 'respingi' }, mano: {} })).toBe('da validare');
  });
  it('filtraR per stato', () => {
    expect(R.filtraR(vv, { stato: 'da correggere nel foglio', dec: vuote }).map((v: { id: string }) => v.id)).toEqual(['a', 's']);
    expect(R.filtraR(vv, { stato: 'corretta', dec: vuote }).map((v: { id: string }) => v.id)).toEqual(['f']);
  });
  it('contaStato conta i quattro stati', () => {
    expect(R.contaStato(vv, vuote)).toEqual({ corretta: 1, 'da validare': 1, 'da decidere': 1, 'da correggere nel foglio': 2 });
  });
  it('tipi: i tipi di difformità con il loro numero, i più numerosi prima', () => {
    expect(R.tipi(vv).map((t: { nome: string }) => t.nome)).toContain('Date');
  });
  it('spunta e togli la spunta non toccano le voci da correggere nel foglio né quelle da decidere', () => {
    expect(R.spunta(vuote, [vv[2], vv[3], vv[4]], true)).toEqual(vuote);
    expect(R.spunta(vuote, [vv[2], vv[3], vv[4]], false)).toEqual(vuote);
  });
  it('perRiga: tutte le voci della stessa riga', () => {
    const x = [voce('1', 'forma', 'Titolo', 'a', { riga: 3 }), voce('2', 'contenuto', 'Luoghi', 'b', { riga: 3 }), voce('3', 'forma', 'Titolo', 'a', { riga: 4 })];
    expect(R.perRiga(x, 3).map((v: { id: string }) => v.id)).toEqual(['1', '2']);
  });
  it('statoTre: tutte spuntate, nessuna, alcune', () => {
    const x = [vv[0], vv[1]];
    expect(R.statoTre(x, vuote)).toBe('alcune');
    expect(R.statoTre(x, { passi: { c: 'applica' }, mano: {} })).toBe('tutte');
    expect(R.statoTre(x, { passi: { f: 'respingi' }, mano: {} })).toBe('nessuna');
    expect(R.statoTre([vv[2]], vuote)).toBe('nessuna');
  });
});
