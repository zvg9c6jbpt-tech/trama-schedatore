import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const S = new Function(`${readFileSync(new URL('../interfaccia/struttura-logica.js', import.meta.url), 'utf8')}; return StrutturaLogica;`)();
const f = (id: string, archivio: string, denominazione: string, schede: number) => ({ id, archivio, denominazione, schede });
const ELENCO = [f('1', 'Archivio Storico Diocesano', 'Òrsini', 5), f('2', 'Archivio di Stato di Napoli', 'Sacro Regio Consiglio', 38), f('3', 'Archivio di Stato di Napoli', 'Vuoto', 0)];

describe('struttura-logica', () => {
  it('dorso: ordine delle voci e apertura', () => {
    expect(S.VOCI_DORSO.map((v: { sez: string }) => v.sez)).toEqual(['home', 'importa', 'schede', 'recap', 'qualita', 'gestione']);
    expect(S.VOCI_DORSO.map((v: { etichetta: string }) => v.etichetta)).toEqual(['Home', 'Importa', 'Schedatura', 'Recap', 'Qualità', 'Gestione']);
    expect(S.APERTURA).toBe('home');
    expect(S.FRASE_GESTIONE).toBe('Rinominare arriva con la gestione di archivi e fondi.');
  });
  it('archivi: conta fondi e schede, anche un fondo a zero schede', () => {
    expect(S.archivi(ELENCO)).toEqual([{ nome: 'Archivio di Stato di Napoli', schede: 38, fondi: 2 }, { nome: 'Archivio Storico Diocesano', schede: 5, fondi: 1 }]);
    expect(S.archivi([f('x', 'A', 'F', 0)])).toEqual([{ nome: 'A', schede: 0, fondi: 1 }]);
  });
  it('fondiDi: solo i fondi veri, mai «tutti i fondi»', () => {
    const r = S.fondiDi(ELENCO, 'Archivio di Stato di Napoli');
    expect(r.map((x: { denominazione: string }) => x.denominazione)).toEqual(['Sacro Regio Consiglio', 'Vuoto']);
    expect(JSON.stringify(r).toLowerCase()).not.toContain('tutti i fondi');
    expect(S.fondiDi(ELENCO, 'Inesistente')).toEqual([]);
  });
  it('ricerca solo oltre otto fondi, senza accenti né maiuscole', () => {
    expect(S.conRicerca(new Array(8).fill(0))).toBe(false);
    expect(S.conRicerca(new Array(9).fill(0))).toBe(true);
    expect(S.cercaFondi(S.fondiDi(ELENCO, 'Archivio Storico Diocesano'), 'orsini')).toHaveLength(1);
    expect(S.cercaFondi(ELENCO, '  ')).toHaveLength(3);
  });
  it('etichettaSelezione', () => {
    expect(S.etichettaSelezione(ELENCO, { archivio: 'Archivio di Stato di Napoli', fondoId: '2' })).toEqual({ archivio: 'Archivio di Stato di Napoli', fondo: 'Sacro Regio Consiglio' });
    expect(S.etichettaSelezione([], { archivio: '', fondoId: '' })).toEqual({ archivio: '', fondo: '' });
  });
  it('sceltaValida: un solo fondo attivo sempre', () => {
    expect(S.sceltaValida(ELENCO, { archivio: 'Archivio di Stato di Napoli', fondoId: '3' })).toEqual({ archivio: 'Archivio di Stato di Napoli', fondoId: '3' });
    expect(S.sceltaValida(ELENCO, { archivio: 'Inesistente', fondoId: '1' })).toEqual({ archivio: 'Archivio di Stato di Napoli', fondoId: '2' });
    expect(S.sceltaValida(ELENCO, { archivio: 'Archivio di Stato di Napoli', fondoId: '1' })).toEqual({ archivio: 'Archivio di Stato di Napoli', fondoId: '2' });
    expect(S.sceltaValida(ELENCO, { archivio: 'Archivio di Stato di Napoli', fondoId: '' })).toEqual({ archivio: 'Archivio di Stato di Napoli', fondoId: '2' });
    expect(S.sceltaValida([], { archivio: 'A', fondoId: 'x' })).toEqual({ archivio: '', fondoId: '' });
  });
  it('controllaModulo: stessi tre messaggi di creaFondo', () => {
    expect(S.controllaModulo({ archivio: ' ', denominazione: 'X' })).toBe('Scrivi il nome dell\'archivio (es. «Archivio di Stato di Modena»).');
    expect(S.controllaModulo({ archivio: 'A', denominazione: '' })).toBe('Scrivi il nome del fondo (es. «Inquisizione»).');
    expect(S.controllaModulo({ archivio: 'A', denominazione: 'X', fonte: 'a'.repeat(501) })).toBe('La fonte è troppo lunga: al massimo 500 caratteri.');
    expect(S.controllaModulo({ archivio: 'A', denominazione: 'X', fonte: 'a'.repeat(500) })).toBeNull();
  });
  it('non modifica gli argomenti', () => {
    const copia = JSON.stringify(ELENCO); S.archivi(ELENCO); S.fondiDi(ELENCO, 'Archivio di Stato di Napoli'); S.sceltaValida(ELENCO, { archivio: 'x', fondoId: 'y' });
    expect(JSON.stringify(ELENCO)).toBe(copia);
  });
});
