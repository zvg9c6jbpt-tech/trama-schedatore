import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const H = new Function(`${readFileSync(new URL('../interfaccia/home-logica.js', import.meta.url), 'utf8')}; return HomeLogica;`)();
const FONDO = { id: 'f1', archivio: 'A', denominazione: 'Sacro Regio Consiglio', schede: 0 };
const scheda = (i: number, o: Record<string, unknown> = {}) => ({ id: `s${i}`, busta: 12, fascicolo: i, bustaSuffisso: '', completezza: 4, ...o });
const base = (o: Record<string, unknown> = {}) => ({ fondi: [{ ...FONDO, schede: 2 }], selezione: { archivio: 'A', fondoId: 'f1' }, schede: [scheda(1), scheda(2)], qualita: [], luoghiFuori: [], importazioni: [], backup: [], ultimaScheda: null, ...o });

describe('home-logica', () => {
  it('etichettaBusta', () => {
    expect(H.etichettaBusta({ busta: 12, fascicolo: 3 })).toBe('b.12 f.3');
    expect(H.etichettaBusta({ busta: 12, fascicolo: null })).toBe('b.12');
    expect(H.etichettaBusta({ busta: null, fascicolo: null })).toBe('senza numeri');
  });
  it('database senza fondi: vuoto, nessuna rottura', () => {
    const s = H.statoHome(base({ fondi: [], schede: [] }));
    expect(s.vuoto).toBe(true); expect(s.fondo).toBeNull(); expect(s.daFare.caso).toBe('fondo-vuoto');
  });
  it('fondo con 0 schede: fondo-vuoto, 0%', () => {
    const s = H.statoHome(base({ fondi: [FONDO], schede: [] }));
    expect(s.daFare).toEqual({ caso: 'fondo-vuoto', conteggio: 0, vai: 'importa' }); expect(s.fondo.percento).toBe(0); expect(s.buste).toEqual([]);
  });
  it('600 schede: le conta tutte, anche oltre la 500ª', () => {
    const schede = Array.from({ length: 600 }, (_, i) => scheda(i + 1, { completezza: i < 590 ? 4 : 2 }));
    const s = H.statoHome(base({ fondi: [{ ...FONDO, schede: 600 }], schede }));
    expect(H.LIMITE_SCHEDE).toBeGreaterThan(600);
    expect(s.fondo.schede).toBe(600); expect(s.fondo.complete).toBe(590); expect(s.fondo.percento).toBe(98); expect(s.porte.incomplete).toBe(10);
  });
  it('i casi di «Da fare ora» con la priorità giusta e «poi» senza ripetere il caso scelto', () => {
    const q = [{ controllo: 'x', casi: 3, nota: '', gruppo: 'Da vedere' }, { controllo: 'y', casi: 9, nota: '', gruppo: 'A posto' }];
    const inc = [scheda(1), scheda(2, { completezza: 1 })];
    let s = H.statoHome(base({ qualita: q, schede: inc, luoghiFuori: ['Roma'] }));
    expect(s.daFare).toEqual({ caso: 'qualita', conteggio: 3, vai: 'qualita' }); expect(s.poi).toEqual({ qualita: 0, luoghi: 1, incomplete: 1 });
    s = H.statoHome(base({ schede: inc, luoghiFuori: ['Roma'] }));
    expect(s.daFare).toEqual({ caso: 'incomplete', conteggio: 1, vai: 'schede' }); expect(s.poi).toEqual({ qualita: 0, luoghi: 1, incomplete: 0 });
    s = H.statoHome(base({ luoghiFuori: ['Roma', 'Asti'] }));
    expect(s.daFare).toEqual({ caso: 'luoghi', conteggio: 2, vai: 'luoghi' });
    s = H.statoHome(base());
    expect(s.daFare).toEqual({ caso: 'a-posto', conteggio: 0, vai: null }); expect(s.fondo.percento).toBe(100);
  });
  it('buste: solo con schede incomplete, al massimo 8, suffissi separati, senza busta escluse', () => {
    const schede = [
      ...Array.from({ length: 10 }, (_, i) => scheda(i + 1, { id: `b${i}`, busta: 100 + i, fascicolo: 1, completezza: 1 })),
      scheda(50, { id: 'x', busta: 232, bustaSuffisso: '' }), scheda(51, { id: 'y', busta: 232, bustaSuffisso: '-bis', completezza: 0 }),
      scheda(52, { id: 'z', busta: null, fascicolo: null, completezza: 0 }),
    ];
    const s = H.statoHome(base({ schede, fondi: [{ ...FONDO, schede: schede.length }] }));
    expect(s.buste).toHaveLength(8); expect(s.altreBuste).toBe(3);
    const t = H.statoHome(base({ schede: schede.slice(10) , fondi: [{ ...FONDO, schede: 3 }] }));
    expect(t.buste).toEqual([{ busta: 232, suffisso: '-bis', schede: 1, daCompletare: 1, primaId: 'y' }]);
  });
  it('ultima copia e ultima importazione: il massimo, anche se le liste non sono ordinate; null se mancano', () => {
    expect(H.statoHome(base()).porte).toMatchObject({ ultimaCopia: null, ultimaImportazione: null, riapri: null, primaIncompleta: null });
    const s = H.statoHome(base({ backup: [{ data: '2026-11-01T10:00:00Z' }, { data: '2026-11-20T10:00:00Z' }, { data: '2026-11-10T10:00:00Z' }], importazioni: [{ quando: '2026-10-01T09:00:00' }, { quando: '2026-11-24T09:00:00' }] }));
    expect(s.porte.ultimaCopia).toBe('2026-11-20T10:00:00Z'); expect(s.porte.ultimaImportazione).toBe('2026-11-24T09:00:00');
  });
  it('riapri solo se l\'ultima scheda esiste ancora; primaIncompleta nell\'ordine dell\'elenco', () => {
    const schede = [scheda(1), scheda(2, { completezza: 2 }), scheda(3, { completezza: 0 })];
    const s = H.statoHome(base({ schede, ultimaScheda: { id: 's3', busta: 12, fascicolo: 3 } }));
    expect(s.porte.riapri).toEqual({ id: 's3', busta: 12, fascicolo: 3 }); expect(s.porte.primaIncompleta).toEqual({ id: 's2', busta: 12, fascicolo: 2 });
    expect(H.statoHome(base({ schede, ultimaScheda: { id: 'sparita', busta: 1, fascicolo: 1 } })).porte.riapri).toBeNull();
  });
  it('selezione vuota o non valida: si usa il primo fondo dell\'archivio, mai «Tutti i fondi»', () => {
    const fondi = [{ id: 'f1', archivio: 'A', denominazione: 'Primo', schede: 2 }, { id: 'f2', archivio: 'A', denominazione: 'Secondo', schede: 5 }];
    const s = H.statoHome(base({ fondi, selezione: { archivio: 'A', fondoId: '' } }));
    expect(s.fondo.nome).toBe('Primo'); expect(s.altriFondi.map((f: { id: string }) => f.id)).toEqual(['f2']);
    expect(JSON.stringify(s)).not.toMatch(/tutti i fondi/i);
  });
  it('non modifica gli argomenti', () => {
    const d = base({ schede: [scheda(1, { completezza: 1 })] }); const c = JSON.stringify(d); H.statoHome(d); expect(JSON.stringify(d)).toBe(c);
  });
});
