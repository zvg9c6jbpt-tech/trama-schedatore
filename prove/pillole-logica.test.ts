// La logica pura delle pillole (separatore, autocorrezione, accensione, tasti, ordine, termini): funzioni che non toccano la pagina né gli argomenti.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const P = new Function(`${readFileSync(new URL('../interfaccia/pillole-logica.js', import.meta.url), 'utf8')}; return PilloleLogica;`)();
const copia = <T,>(x: T): T => structuredClone(x);

describe('dividi', () => {
  it('il punto e virgola separa, la virgola sta dentro «Cognome, Nome»', () => expect(P.dividi('Rossi, Paolo; Bianchi, Maria;')).toEqual(['Rossi, Paolo', 'Bianchi, Maria']));
  it('vuoto o solo separatori: nessuna voce', () => { expect(P.dividi(' ; ;')).toEqual([]); expect(P.dividi('')).toEqual([]); });
  it('senza doppie (maiuscole e spazi non contano), ordine d\'ingresso, grafia della prima', () => {
    expect(P.dividi('a;a;A')).toEqual(['a']);
    expect(P.dividi('Rossi,  Paolo; rossi, paolo ;Verdi')).toEqual(['Rossi, Paolo', 'Verdi']);
  });
  it('%, _ e \\ passano intatti', () => expect(P.dividi('100%_vero; a\\b')).toEqual(['100%_vero', 'a\\b']));
});

describe('autocorreggi', () => {
  it('doppia maiuscola iniziale', () => { expect(P.autocorreggi('MAria')).toBe('Maria'); expect(P.autocorreggi('Rossi, MAria')).toBe('Rossi, Maria'); });
  it('apostrofo al posto dell\'accento a fine parola', () => {
    expect(P.autocorreggi('perche\'')).toBe('perché'); expect(P.autocorreggi('Citta\'')).toBe('Città'); expect(P.autocorreggi('e\' vero')).toBe('è vero');
    expect(P.autocorreggi('perche’, dunque')).toBe('perché, dunque');
  });
  it('non tocca D\'Angelo, dell\'Aquila, sigle intere, troncamenti', () => {
    for (const t of ['D\'Angelo', 'dell\'Aquila', 'ASDNa', 'ASDNA', 'un po\' di', 'Sant\'Antonio']) expect(P.autocorreggi(t), t).toBe(t);
  });
  it('spazi doppi e spazio prima della punteggiatura', () => {
    expect(P.autocorreggi('Rossi,  Paolo')).toBe('Rossi, Paolo'); expect(P.autocorreggi('Rossi , Paolo ; Verdi .')).toBe('Rossi, Paolo; Verdi.');
  });
  it('maiuscola iniziale nei luoghi, solo se richiesto', () => {
    expect(P.autocorreggi('napoli', { luogo: true })).toBe('Napoli'); expect(P.autocorreggi('napoli')).toBe('napoli');
    expect(P.autocorreggi('mAria', { luogo: true })).toBe('Maria');
  });
  it('% _ \\ intatti; testo vuoto resta vuoto', () => { expect(P.autocorreggi('100%_a\\b')).toBe('100%_a\\b'); expect(P.autocorreggi('')).toBe(''); });
});

describe('accendi, spegni, commuta', () => {
  it('accende in coda; senza maiuscole e spazi non crea doppioni; mantiene la grafia della prima', () => {
    expect(P.accendi(['Eresia'], 'Magia')).toEqual(['Eresia', 'Magia']);
    expect(P.accendi(['Eresia'], ' eresia ')).toEqual(['Eresia']);
    expect(P.accendi(['Eresia'], '')).toEqual(['Eresia']);
  });
  it('spegne', () => expect(P.spegni(['Eresia', 'Magia'], 'MAGIA')).toEqual(['Eresia']));
  it('commuta accende e spegne', () => { expect(P.commuta(['A'], 'B')).toEqual(['A', 'B']); expect(P.commuta(['A', 'B'], 'a')).toEqual(['B']); });
});

describe('modificaVoce', () => {
  it('sostituisce al posto giusto', () => expect(P.modificaVoce(['A', 'B', 'C'], 'B', 'Bb')).toEqual(['A', 'Bb', 'C']));
  it('nuova vuota: toglie', () => expect(P.modificaVoce(['A', 'B'], 'A', '  ')).toEqual(['B']));
  it('nuova uguale a un\'altra: nessun doppione', () => expect(P.modificaVoce(['A', 'B', 'C'], 'C', 'a')).toEqual(['A', 'B']));
  it('cambiare solo le maiuscole corregge la grafia', () => expect(P.modificaVoce(['napoli'], 'napoli', 'Napoli')).toEqual(['Napoli']));
  it('voce non trovata: invariato', () => expect(P.modificaVoce(['A'], 'Z', 'Y')).toEqual(['A']));
});

describe('tastoNumerico', () => {
  const voci = ['a', 'b', 'c'];
  it('1-9 danno la voce n-esima', () => { expect(P.tastoNumerico(voci, '1')).toBe('a'); expect(P.tastoNumerico(voci, '3')).toBe('c'); });
  it('oltre l\'elenco, 0, 10, lettere: null', () => { for (const t of ['4', '0', '10', 'a', '', ' ']) expect(P.tastoNumerico(voci, t), t).toBeNull(); });
});

describe('ordineVoci', () => {
  it('il vocabolario nell\'ordine dato con le accese, poi le fuori elenco', () => {
    const r = P.ordineVoci(['Eresia', 'Magia', 'Bigamia'], ['magia', 'Maleficio di piazza'], 'tutte');
    expect(r).toEqual([{ voce: 'Eresia', accesa: false, fuoriElenco: false }, { voce: 'Magia', accesa: true, fuoriElenco: false },
      { voce: 'Bigamia', accesa: false, fuoriElenco: false }, { voce: 'Maleficio di piazza', accesa: true, fuoriElenco: true }]);
  });
  it('modo rapidi: stesso ordine (le voci più usate le dà il vocabolario)', () => expect(P.ordineVoci(['Napoli', 'Roma'], ['Roma'], 'rapidi').map((x: { voce: string }) => x.voce)).toEqual(['Napoli', 'Roma']));
  it('nessuna selezionata e vocabolario vuoto', () => expect(P.ordineVoci([], [], 'tutte')).toEqual([]));
});

describe('termini', () => {
  const tutti = [{ classe: 'Eresia', termini: ['Apostasia', 'Eresia'] }, { classe: 'Magia', termini: ['Astrologia'] }, { classe: 'Bigamia', termini: [] }];
  it('terminiVisibili: solo le classi scelte, nell\'ordine del tesauro', () => expect(P.terminiVisibili(['Magia', 'eresia'], tutti)).toEqual([tutti[0], tutti[1]]));
  it('terminiValidi: i termini di una classe tolta cadono; le classi senza termini spariscono', () => {
    expect(P.terminiValidi({ Eresia: ['Apostasia'], Magia: ['Astrologia'], Bigamia: [] }, ['Eresia'])).toEqual({ Eresia: ['Apostasia'] });
  });
});

describe('purezza', () => {
  it('nessuna funzione modifica gli argomenti', () => {
    const sel = ['Eresia', 'Magia'], voc = ['Eresia', 'Magia', 'Bigamia'], tutti = [{ classe: 'Eresia', termini: ['A'] }], termini = { Eresia: ['A'], Magia: ['B'] }, scelte = ['Eresia'];
    const prima = copia({ sel, voc, tutti, termini, scelte });
    P.accendi(sel, 'X'); P.spegni(sel, 'Eresia'); P.commuta(sel, 'Magia'); P.modificaVoce(sel, 'Eresia', 'Z'); P.ordineVoci(voc, sel, 'tutte'); P.tastoNumerico(voc, '1');
    P.terminiVisibili(scelte, tutti); P.terminiValidi(termini, scelte);
    expect({ sel, voc, tutti, termini, scelte }).toEqual(prima);
  });
});
