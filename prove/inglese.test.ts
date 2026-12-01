import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Lo script dell'interfaccia è un file classico: lo si valuta come fa il browser (le parti del DOM non girano qui).
const T = new Function(`${readFileSync(new URL('../interfaccia/condiviso/traduci.js', import.meta.url), 'utf8')}; return Traduci;`)();
const json = (f: string) => JSON.parse(readFileSync(new URL(`../interfaccia/${f}`, import.meta.url), 'utf8'));
T.carica([json('condiviso/trama-en.json'), json('condiviso/trama-en-ts.json')]);

describe('interfaccia in inglese', () => {
  it('i testi della Revisione si traducono come in R', () => {
    expect(T.testo('Importa')).toBe('Import');
    expect(T.testo('Seleziona le mostrate')).toBe('Select shown');
    expect(T.testo('Da controllare')).toBe('To check');
    expect(T.testo('Annulla')).toBe('Cancel');
  });
  it('una frase con numeri si traduce con il modello', () => {
    expect(T.testo('12 correzioni')).toBe('12 corrections');
    expect(T.testo('1 correzione')).toBe('1 correction');
  });
  it('un testo assente resta in italiano', () => {
    expect(T.testo('Questa frase non sta in nessun dizionario')).toBe('Questa frase non sta in nessun dizionario');
  });
  it('i dizionari sono due file con la stessa forma', () => {
    for (const f of ['condiviso/trama-en.json', 'condiviso/trama-en-ts.json']) { const d = json(f); expect(typeof d.esatti).toBe('object'); expect(Array.isArray(d.modelli)).toBe(true); }
  });
});

describe('interfaccia in inglese: il Recap', () => {
  it('testi esatti e modelli', () => {
    expect(T.testo('Tutte le persone citate')).toBe('All the people cited');
    expect(T.testo('412 persone · 118 in più di una scheda · 294 in una sola')).toBe('412 people · 118 in more than one record · 294 in one only');
    expect(T.testo('Schede (4)')).toBe('Records (4)');
    expect(T.testo('37 su 412 luoghi')).toBe('37 of 412 places');
  });
});
