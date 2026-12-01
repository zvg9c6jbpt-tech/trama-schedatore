// Gli argomenti dei canali: controllati con funzioni piccole e provabili senza Electron.
import { describe, expect, it } from 'vitest';
import { tipoRecap, ambitoFondi, campoVocabolario, booleanoOpz, bozzaDaPagina, nuovoFondoDaPagina, esportaFondoDaPagina } from '../src/argomenti.js';

describe('argomenti dei canali', () => {
  it('tipoRecap accetta i tre tipi e rifiuta ogni altro valore', () => {
    for (const t of ['inquisiti', 'persone', 'luoghi']) expect(tipoRecap(t)).toBe(t);
    for (const x of [undefined, 1, null, 'Persone', 'altro', '']) expect(() => tipoRecap(x)).toThrow('Richiesta non valida.');
  });
  it('ambitoFondi accetta un testo, un elenco di testi, niente; rifiuta il resto', () => {
    expect(ambitoFondi('a')).toBe('a');
    expect(ambitoFondi(['a', 'b'])).toEqual(['a', 'b']);
    expect(ambitoFondi(undefined)).toBeUndefined();
    expect(ambitoFondi(null)).toBeUndefined();
    expect(ambitoFondi('')).toBeUndefined();
    expect(() => ambitoFondi([1])).toThrow('Richiesta non valida.');
    expect(() => ambitoFondi({})).toThrow('Richiesta non valida.');
    expect(() => ambitoFondi(3)).toThrow('Richiesta non valida.');
  });
  it('campoVocabolario ammette solo i cinque campi', () => {
    for (const c of ['reato', 'supporto', 'definizione', 'tipologia_documentaria', 'luogo']) expect(campoVocabolario(c)).toBe(c);
    expect(() => campoVocabolario('persona')).toThrow('Richiesta non valida.');
    expect(() => campoVocabolario(5)).toThrow('Richiesta non valida.');
  });
  it('booleanoOpz: vero, falso o niente; il resto no', () => {
    expect(booleanoOpz(true)).toBe(true); expect(booleanoOpz(false)).toBe(false); expect(booleanoOpz(undefined)).toBeUndefined();
    expect(() => booleanoOpz('sì')).toThrow('Richiesta non valida.'); expect(() => booleanoOpz(1)).toThrow('Richiesta non valida.');
  });
  it('bozzaDaPagina: numeri interi o niente, suffissi testo, liste di testi; il resto no', () => {
    const ok = { busta: 1, fascicolo: 2, bustaSuffisso: '', fascicoloSuffisso: 'bis', reati: ['A'], persone: [], luoghi: [], lingue: [], produttori: ['X'], extra: {} };
    expect(bozzaDaPagina(ok)).toBe(ok);
    expect(() => bozzaDaPagina({ ...ok, busta: '1' })).toThrow('Richiesta non valida.');
    expect(() => bozzaDaPagina({ ...ok, fascicolo: 1.5 })).toThrow('Richiesta non valida.');
    expect(() => bozzaDaPagina({ ...ok, bustaSuffisso: 3 })).toThrow('Richiesta non valida.');
    expect(() => bozzaDaPagina({ ...ok, reati: 'A' })).toThrow('Richiesta non valida.');
    expect(() => bozzaDaPagina({ ...ok, extra: [] })).toThrow('Richiesta non valida.');
    expect(() => bozzaDaPagina(null)).toThrow('Richiesta non valida.');
  });
});

describe('nuovoFondoDaPagina', () => {
  it('accetta serie e fonte assenti o testo', () => {
    expect(nuovoFondoDaPagina({ archivio: 'A', denominazione: 'F' })).toEqual({ archivio: 'A', denominazione: 'F' });
    expect(nuovoFondoDaPagina({ archivio: 'A', denominazione: 'F', serie: 'S', fonte: 'X' })).toEqual({ archivio: 'A', denominazione: 'F', serie: 'S', fonte: 'X' });
  });
  it('rifiuta tutto il resto', () => {
    for (const x of [null, [], 'x', { archivio: 1, denominazione: 'F' }, { archivio: 'A' }, { archivio: 'A', denominazione: 'F', serie: 3 }, { archivio: 'A', denominazione: 'F', fonte: {} }])
      expect(() => nuovoFondoDaPagina(x)).toThrow('Richiesta non valida.');
  });
});

describe('esportaFondoDaPagina', () => {
  it('accetta xlsx e csv', () => { expect(esportaFondoDaPagina('f', 'csv')).toEqual({ fondoId: 'f', formato: 'csv' }); expect(esportaFondoDaPagina('f', 'xlsx').formato).toBe('xlsx'); });
  it('rifiuta formato o id non validi', () => { for (const [a, b] of [['f', 'pdf'], [1, 'csv'], ['f', undefined], [null, 'xlsx']]) expect(() => esportaFondoDaPagina(a, b)).toThrow('Richiesta non valida.'); });
});
