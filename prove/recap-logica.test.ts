import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const R = new Function(`${readFileSync(new URL('../interfaccia/recap-logica.js', import.meta.url), 'utf8')}; return RecapLogica;`)();
const v = (nome: string, menzioni = 1, extra: Record<string, unknown> = {}) => ({ nome, menzioni, annoDa: null, annoA: null, ...extra });

describe('recap-logica', () => {
  it('senzaAccenti: accenti, maiuscole e apostrofo', () => {
    expect(R.senzaAccenti('Òrsini')).toBe('orsini');
    expect(R.senzaAccenti('D’Angelo')).toBe(R.senzaAccenti("D'Angelo"));
  });
  it('ordina: az, za e per menzioni con parità per nome; non muta', () => {
    const voci = [v('Zeno', 2), v('Òrsini', 5), v('Bianchi', 2), v("D'Angelo", 5)];
    const copia = JSON.stringify(voci);
    expect(R.ordina(voci, 'az').map((x: { nome: string }) => x.nome)).toEqual(['Bianchi', "D'Angelo", 'Òrsini', 'Zeno']);
    expect(R.ordina(voci, 'za').map((x: { nome: string }) => x.nome)).toEqual(['Zeno', 'Òrsini', "D'Angelo", 'Bianchi']);
    expect(R.ordina(voci, 'menzioni').map((x: { nome: string }) => x.nome)).toEqual(["D'Angelo", 'Òrsini', 'Bianchi', 'Zeno']);
    expect(JSON.stringify(voci)).toBe(copia);
  });
  it('«Òrsini» ordina con la O, tra Neri e Rossi', () => {
    expect(R.ordina([v('Rossi'), v('Òrsini'), v('Neri')], 'az').map((x: { nome: string }) => x.nome)).toEqual(['Neri', 'Òrsini', 'Rossi']);
  });
  it('cerca: senza accenti e senza maiuscole; vuoto = tutti', () => {
    const voci = [v('Òrsini'), v('Rossi, Paolo'), v('D’Angelo')];
    expect(R.cerca(voci, 'orsi')).toHaveLength(1);
    expect(R.cerca(voci, "D'ANG")).toHaveLength(1);
    expect(R.cerca(voci, '  ')).toHaveLength(3);
    expect(R.cerca(voci, 'zzz')).toEqual([]);
  });
  it('filtraFuori tiene solo i luoghi fuori lista', () => {
    const voci = [v('A', 1, { inLista: true }), v('B', 1, { inLista: false })];
    expect(R.filtraFuori(voci, true).map((x: { nome: string }) => x.nome)).toEqual(['B']);
    expect(R.filtraFuori(voci, false)).toHaveLength(2);
  });
  it('conto', () => {
    expect(R.conto(37, 412, 'persone')).toBe('37 su 412 persone');
    expect(R.conto(412, 412, 'persone')).toBe('412 persone');
  });
  it('riepilogoRecap, anche a zero e al singolare', () => {
    expect(R.riepilogoRecap({ totale: 412, inPiuSchede: 118, inUnaSola: 294 }, 'persone')).toBe('412 persone · 118 in più di una scheda · 294 in una sola');
    expect(R.riepilogoRecap({ totale: 0, inPiuSchede: 0, inUnaSola: 0 }, 'persone')).toBe('0 persone · 0 in più di una scheda · 0 in una sola');
    expect(R.riepilogoRecap({ totale: 1, inPiuSchede: 0, inUnaSola: 1 }, 'luoghi')).toBe('1 luogo · 0 in più di una scheda · 1 in una sola');
  });
  it('piu: la menzione massima, 0 se vuoto (nessuna divisione per zero)', () => {
    expect(R.piu([v('A', 3), v('B', 9)])).toBe(9);
    expect(R.piu([])).toBe(0);
  });
  it('periodo', () => {
    expect(R.periodo({ annoDa: 1621, annoA: 1634 })).toBe('1621–1634');
    expect(R.periodo({ annoDa: 1623, annoA: 1623 })).toBe('1623');
    expect(R.periodo({ annoDa: 1623, annoA: null })).toBe('1623');
    expect(R.periodo({ annoDa: null, annoA: null })).toBe('');
  });
  it('decenniPerBarra', () => {
    expect(R.decenniPerBarra([{ decennio: 1620, n: 2 }, { decennio: 1630, n: 1 }])).toEqual([{ etichetta: '1620s', n: 2, max: 2 }, { etichetta: '1630s', n: 1, max: 2 }]);
    expect(R.decenniPerBarra([])).toEqual([]);
  });
  it('pagina: intervallo scritto, pagina fuori misura riportata dentro', () => {
    const voci = Array.from({ length: 412 }, (_, i) => v(`N${i}`));
    expect(R.pagina(voci, 0).intervallo).toBe('1–200 di 412');
    expect(R.pagina(voci, 2)).toMatchObject({ intervallo: '401–412 di 412', pagine: 3 });
    expect(R.pagina(voci, 99).n).toBe(2);
    expect(R.pagina([], 0)).toMatchObject({ voci: [], pagine: 1, intervallo: '' });
  });
  it('apertura sugli inquisiti', () => {
    expect(R.APERTURA_PERSONE).toBe('inquisiti');
    expect(R.TIPI[0].chiave).toBe('inquisiti');
    expect(R.TIPI.map((t: { etichetta: string }) => t.etichetta)).toEqual(['Inquisiti', 'Tutte le persone citate']);
  });
});
