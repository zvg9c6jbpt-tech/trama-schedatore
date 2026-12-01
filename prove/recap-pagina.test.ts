import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const leggi = (f: string) => readFileSync(new URL(`../interfaccia/${f}`, import.meta.url), 'utf8');
const html = leggi('index.html'), recap = leggi('recap.js'), app = leggi('app.js'), home = leggi('home.js');

describe('pagina Recap (testo dei file)', () => {
  it('il dorso ha Recap e non più Luoghi', () => {
    expect(html).toContain('data-sez="recap"'); expect(html).not.toContain('data-sez="luoghi"');
    expect(html).not.toContain('sez-luoghi'); expect(html).not.toContain('c-luoghi');
    expect(app).not.toContain('caricaLuoghi'); expect(app).not.toContain('l-esito');
  });
  it('gli id fissati esistono nella pagina o in recap.js', () => {
    for (const id of ['sez-recap', 'c-recap', 'rc-tipo', 'rc-interruttore', 'rc-riepilogo', 'rc-cerca', 'rc-ordine', 'rc-lista', 'rc-conto', 'rc-pagine', 'rc-doppioni', 'rc-nome']) expect(html, id).toContain(`id="${id}"`);
    for (const id of ['rc-tipo-persone', 'rc-tipo-luoghi', 'rc-solo-fuori']) expect(recap, id).toContain(id);
  });
  it('testi della tabella e dei filtri', () => {
    for (const t of ['Persone', 'Luoghi', 'Tutte le persone citate', 'A–Z', 'Z–A', 'Per menzioni', 'Fuori dalla lista', "'Nome'", "'Menzioni'", "'Anni'", "'meter'"]) expect(recap, t).toContain(t);
    expect(html).toContain('Cerca un nome…');
    expect(recap).toContain('L.APERTURA_PERSONE');
  });
  it('scheda del nome: sezioni, doppioni, aggiunta alla lista e collegamento alle schede', () => {
    for (const t of ['Nel tempo', 'Reati nelle sue schede', 'Citati con', 'Schede (', 'Possibili doppioni (', "H.vai('qualita')", 'Non è nel vocabolario dei luoghi', 'Aggiungi alla lista', 'T.luoghiAggiungi([s.nome])', 'H.apriScheda(x.id)', 'H.contatori()']) expect(recap, t).toContain(t);
    expect(recap).toContain("'et'");
  });
  it('nessun innerHTML né stile in linea: il DOM si costruisce con textContent', () => {
    expect(recap).not.toMatch(/innerHTML|cssText|\.style\./); expect(recap).not.toContain("addEventListener('keydown'");
  });
  it('il contatore del dorso viene dai luoghi fuori lista; il cambio di fondo e la Home ricaricano il Recap', () => {
    expect(app).toContain("$('c-recap')"); expect(app).toContain('T.luoghiFuori(ambito())');
    expect(app).toContain('recap: () => Recap.carica()');
    expect(app).toContain('Recap.init('); expect(app).toContain('apriRecapFuori');
  });
  it('la Home ha la quarta porta e porta ai luoghi fuori lista nel Recap', () => {
    expect(home).toContain("porta('Recap'"); expect(home).toContain('T.recapElenco'); expect(home).toContain('H.apriRecapFuori()');
  });
});

describe('Qualità: grafie divergenti', () => {
  it('la pagina le legge dal canale e le mostra per persone e luoghi', () => {
    expect(html).toContain('id="q-grafie"'); expect(html).toContain('Grafie divergenti');
    expect(app).toContain("T.grafieVicine('persone', ambito())"); expect(app).toContain("T.grafieVicine('luoghi', ambito())");
  });
});
