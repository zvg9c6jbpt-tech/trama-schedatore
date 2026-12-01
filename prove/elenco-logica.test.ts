import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const E = new Function(`${readFileSync(new URL('../interfaccia/elenco-logica.js', import.meta.url), 'utf8')}; return ElencoLogica;`)();
const riga = (i: number, completezza = 4) => ({ id: `s${i}`, completezza });
const RIGHE = [riga(1), riga(2, 2), riga(3, 0), riga(4)];

describe('elenco-logica', () => {
  it('filtri: Tutti, Da completare, Con errori', () => {
    expect(E.FILTRI).toEqual(['Tutti', 'Da completare', 'Con errori']);
    expect(E.filtra(RIGHE, { filtro: 'Tutti' })).toHaveLength(4);
    expect(E.filtra(RIGHE, { filtro: 'Da completare' }).map((r: { id: string }) => r.id)).toEqual(['s2', 's3']);
    expect(E.filtra(RIGHE, { filtro: 'Con errori', errori: new Set(['s4', 's1']) }).map((r: { id: string }) => r.id)).toEqual(['s1', 's4']);
    expect(E.filtra(RIGHE, { filtro: 'Con errori' })).toEqual([]);
  });
  it('conti su 600 righe: le conta tutte', () => {
    const molte = Array.from({ length: 600 }, (_, i) => riga(i, i < 100 ? 1 : 4));
    expect(E.conti(molte, new Set(['s5', 's6']))).toEqual({ tutti: 600, daCompletare: 100, conErrori: 2 });
    expect(E.conti([])).toEqual({ tutti: 0, daCompletare: 0, conErrori: 0 });
  });
  it('selezione: alterna, tutte, nessuna; non perde gli id al cambio del filtro; non modifica l\'originale', () => {
    const a = E.alterna(E.nessuna(), 's2'); const b = E.alterna(a, 's9');
    expect(E.quante(a)).toBe(1); expect(E.quante(b)).toBe(2); expect(a.has('s9')).toBe(false);
    expect(E.alterna(b, 's2').has('s2')).toBe(false);
    expect(E.quante(E.tutte(E.filtra(RIGHE, { filtro: 'Da completare' })))).toBe(2);
    expect(E.frase(E.nessuna())).toBe('0 schede selezionate'); expect(E.frase(a)).toBe('1 scheda selezionata'); expect(E.frase(b)).toBe('2 schede selezionate');
  });
  it('frase delle azioni in blocco', () => expect(E.FRASE_BLOCCO).toBe('Sposta ed elimina in blocco arrivano con la gestione.'));
});
