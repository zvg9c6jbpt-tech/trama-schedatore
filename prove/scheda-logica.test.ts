// La logica pura della scheda nella pagina (modifiche, testata, riepilogo, navigazione): senza DOM, con i testi esatti degli schizzi della fetta A.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NOMI_CAMPO } from 'trama-nucleo/archivio/schede.js';

const S = new Function(`${readFileSync(new URL('../interfaccia/scheda-logica.js', import.meta.url), 'utf8')}; return SchedaLogica;`)();
const base = () => ({
  id: 'x', archivio: 'Archivio Storico Diocesano di Napoli', fondo: 'Inquisizione', serie: null, busta: 12, bustaSuffisso: '', fascicolo: 3, fascicoloSuffisso: '',
  titolo: 'Atti circa Paolo Rossi', regesto: null, note: null, estremoRemoto: 1623, estremoRecente: 1625, dataNd: false, tortura: 'n.d.', sentenza: 'n.d.',
  reati: ['Eresia'], persone: ['Rossi, Paolo'], luoghi: [], lingue: ['italiano'], produttori: ['Inquisizione di Napoli'], definizione: 'fascicolo', supporto: 'cartaceo',
  luogoConservazione: 'Napoli', reatoTermini: {}, extra: {},
});

describe('modificaDaStato', () => {
  it('nessun campo cambiato: {}', () => expect(S.modificaDaStato(base(), base())).toEqual({}));
  it('solo i campi cambiati', () => expect(S.modificaDaStato({ ...base(), titolo: 'Nuovo', luoghi: ['Napoli'] }, base())).toEqual({ titolo: 'Nuovo', luoghi: ['Napoli'] }));
  it('«  » diventa null; stringa vuota al posto di null non è una modifica', () => {
    expect(S.modificaDaStato({ ...base(), titolo: '  ' }, base())).toEqual({ titolo: null });
    expect(S.modificaDaStato({ ...base(), regesto: '', note: ' ' }, base())).toEqual({});
  });
  it('gli anni da testo a numero', () => {
    expect(S.modificaDaStato({ ...base(), estremoRemoto: '1630', estremoRecente: '' }, base())).toEqual({ estremoRemoto: 1630, estremoRecente: null });
    expect(S.modificaDaStato({ ...base(), estremoRemoto: '1623' }, base())).toEqual({});
  });
  it('un anno non numerico lancia con il nome del campo', () => {
    expect(() => S.modificaDaStato({ ...base(), estremoRemoto: '16x' }, base())).toThrow('Estremo remoto: «16x» non è un anno');
    expect(() => S.modificaDaStato({ ...base(), estremoRecente: '12345' }, base())).toThrow('Estremo recente: «12345» non è un anno');
    expect(() => S.modificaDaStato({ ...base(), busta: 'ab' }, base())).toThrow('Busta: «ab» non è un numero');
  });
  it('le liste si confrontano come liste (voci pulite, ordine conta)', () => {
    expect(S.modificaDaStato({ ...base(), reati: [' Eresia ', ''] }, base())).toEqual({});
    expect(S.modificaDaStato({ ...base(), persone: ['A', 'B'] }, { ...base(), persone: ['B', 'A'] })).toEqual({ persone: ['A', 'B'] });
  });
  it('i booleani e gli altri campi', () => expect(S.modificaDaStato({ ...base(), dataNd: true, tortura: 'sì' }, base())).toEqual({ dataNd: true, tortura: 'sì' }));
  it('i dati extra: solo le chiavi cambiate, una tolta diventa «»', () => {
    const o = { ...base(), extra: { A: '1', B: '2' } };
    expect(S.modificaDaStato({ ...o, extra: { A: '1', B: '3', C: '4' } }, o)).toEqual({ extra: { B: '3', C: '4' } });
    expect(S.modificaDaStato({ ...o, extra: { A: '1' } }, o)).toEqual({ extra: { B: '' } });
  });
  it('non modifica gli argomenti', () => {
    const s = { ...base(), estremoRemoto: '1630', reati: [' X '] }, o = base(), a = structuredClone(s), b = structuredClone(o);
    S.modificaDaStato(s, o); expect(s).toEqual(a); expect(o).toEqual(b);
  });
});

describe('campiCambiati', () => {
  it('i nomi leggibili, nell\'ordine dello stato', () => expect(S.campiCambiati({ ...base(), titolo: 'N', regesto: 'R' }, base())).toEqual(['Titolo', 'Regesto']));
  it('un anno scritto male conta come cambiato, senza lanciare', () => expect(S.campiCambiati({ ...base(), estremoRemoto: '16x' }, base())).toEqual(['Estremo remoto']));
  it('nessuna modifica: []', () => expect(S.campiCambiati(base(), base())).toEqual([]));
  it('i nomi sono quelli del processo principale (NOMI_CAMPO)', () => { for (const [k, n] of Object.entries(S.NOMI)) expect(NOMI_CAMPO[k], k).toBe(n); });
});

describe('riepilogoCollocazione', () => {
  const prec = { ...base(), fascicolo: 2 };
  it('uguali al precedente', () => expect(S.riepilogoCollocazione(base(), prec)).toEqual({ uguale: true, diversi: [], testo: 'Uguali al fascicolo precedente (b.12 f.2).' }));
  it('due valori diversi', () => expect(S.riepilogoCollocazione({ ...base(), luogoConservazione: 'Roma', lingue: ['latino'] }, prec))
    .toEqual({ uguale: false, diversi: ['Conservazione', 'Lingua'], testo: '2 valori diversi dal precedente, evidenziati.' }));
  it('un valore diverso, al singolare', () => expect(S.riepilogoCollocazione({ ...base(), supporto: 'pergamena' }, prec))
    .toEqual({ uguale: false, diversi: ['Materiale'], testo: '1 valore diverso dal precedente, evidenziato.' }));
  it('maiuscole e spazi non contano', () => expect(S.riepilogoCollocazione({ ...base(), fondo: ' inquisizione ' }, prec).uguale).toBe(true));
  it('senza precedente: primo del fondo', () => expect(S.riepilogoCollocazione(base(), null)).toEqual({ uguale: true, diversi: [], testo: 'Primo fascicolo del fondo.' }));
});

describe('etichetta', () => {
  it('con suffissi', () => { expect(S.etichetta(base())).toBe('b.12 f.3'); expect(S.etichetta({ ...base(), busta: 232, bustaSuffisso: '-bis', fascicolo: 4 })).toBe('b.232-bis f.4'); });
  it('senza id: nuova', () => { expect(S.etichetta({ ...base(), id: undefined })).toBe('nuova'); expect(S.etichetta({ ...base(), id: null })).toBe('nuova'); });
  it('numeri mancanti: ?', () => expect(S.etichetta({ ...base(), busta: null, fascicolo: null })).toBe('b.? f.?'));
});

describe('testata', () => {
  it('una scheda salvata', () => expect(S.testata(base(), { completezza: 3, mancanti: ['Luogo'] }, { n: 3, di: 41 })).toEqual({
    segnatura: 'b.12 f.3', completezza: '3 su 4', barretta: 3, mancante: 'Manca: Luogo', bozza: false,
    sottotitolo: 'Inquisizione · Archivio Storico Diocesano di Napoli · scheda 3 di 41 nella busta' }));
  it('completa: nessun «Manca», senza posizione niente «scheda n di m»', () => {
    const t = S.testata(base(), { completezza: 4, mancanti: [] }, null);
    expect(t).toMatchObject({ completezza: '4 su 4', mancante: null, sottotitolo: 'Inquisizione · Archivio Storico Diocesano di Napoli' });
  });
  it('più campi mancanti', () => expect(S.testata(base(), { completezza: 2, mancanti: ['Luogo', 'Reato'] }, null).mancante).toBe('Manca: Luogo, Reato'));
  it('una bozza non mostra la segnatura vera', () => {
    const t = S.testata({ ...base(), id: undefined }, { completezza: 1, mancanti: ['Anno', 'Luogo', 'Reato'] }, null);
    expect(t).toMatchObject({ segnatura: 'nuova', bozza: true, sottotitolo: 'Bozza: non è ancora nel database' });
    expect(t.segnatura).not.toContain('12');
  });
});

describe('etichetteBarra', () => {
  it('pulita e sporca', () => {
    expect(S.etichetteBarra(false)).toEqual({ prossimo: 'Prossimo', chiudi: 'Chiudi' });
    expect(S.etichetteBarra(true)).toEqual({ prossimo: 'Salva e prossimo', chiudi: 'Salva e chiudi' });
  });
});

describe('prossimoIncompleto', () => {
  const r = (...c: number[]) => c.map((completezza, i) => ({ id: `s${i}`, completezza }));
  it('la successiva incompleta, saltando le complete', () => expect(S.prossimoIncompleto(r(4, 2, 4, 3), 's1')).toBe('s3'));
  it('riparte dall\'inizio', () => expect(S.prossimoIncompleto(r(1, 4, 4), 's1')).toBe('s0'));
  it('tutte complete: null', () => expect(S.prossimoIncompleto(r(4, 4), 's0')).toBeNull());
  it('l\'unica incompleta è la corrente: null', () => expect(S.prossimoIncompleto(r(4, 2), 's1')).toBeNull());
  it('senza corrente: la prima incompleta', () => { expect(S.prossimoIncompleto(r(4, 2, 1), null)).toBe('s1'); expect(S.prossimoIncompleto(r(4, 2), 'altra')).toBe('s1'); });
  it('elenco vuoto', () => expect(S.prossimoIncompleto([], null)).toBeNull());
});

describe('annoDelPrecedente', () => {
  const prec = { ...base(), fascicolo: 2 };
  it('propone l\'anno del precedente', () => expect(S.annoDelPrecedente(prec, 'estremoRemoto')).toEqual({ valore: 1623, testo: 'Usa 1623 come il precedente (b.12 f.2)' }));
  it('senza precedente o senza anno: niente', () => {
    expect(S.annoDelPrecedente(null, 'estremoRemoto')).toEqual({ valore: null, testo: null });
    expect(S.annoDelPrecedente({ ...prec, estremoRecente: null }, 'estremoRecente')).toEqual({ valore: null, testo: null });
  });
});

describe('messaggioSegnaturaOccupata', () => {
  it('titolo «Non salvata» e il resto nel corpo', () => {
    const m = 'b.12 f.3 è già in uso da «Atti circa Maria Bianchi». Cambia il numero del fascicolo, oppure scrivi un suffisso (bis, ter…) nel campo accanto. Nulla è stato scritto.';
    expect(S.messaggioSegnaturaOccupata(m)).toEqual({ titolo: 'Non salvata', corpo: m });
  });
});
