// Lo Schedatore come app a sé: nessun percorso personale, parte da una cartella dei dati sua, mostra tutto ciò che il foglio contiene.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const leggi = (p: string) => readFileSync(p, 'utf8');
const principale = leggi('src/principale.ts'), html = leggi('interfaccia/index.html'), app = leggi('interfaccia/app.js');

describe('avvio', () => {
  it('non porta percorsi personali né la scelta della vecchia interfaccia', () => {
    for (const parola of ['homedir', 'Desktop', 'TRAMA_UI', 'interfaccia-nuova']) expect(principale, parola).not.toContain(parola);
  });
  it('tiene i dati in «Documenti/Trama Lite», salvo TRAMA_DATI', () => {
    expect(principale).toContain("process.env.TRAMA_DATI ?? join(app.getPath('documents'), 'Trama Lite')");
  });
  it('si chiama Trama Schedatore e carica la sua interfaccia e i file condivisi', () => {
    expect(principale).toContain("const cartellaUi = 'interfaccia'"); expect(principale).toContain("title: 'Trama Schedatore'");
    expect(html).toContain('<title>Trama Schedatore</title>'); expect(html).toContain('<div class="marca">Trama Schedatore</div>');
    for (const f of ['condiviso/stile.css', 'condiviso/fonti.css', 'condiviso/contenuto-foglio.css', 'condiviso/revisione-stato.js', 'condiviso/contenuto-foglio.js', 'condiviso/traduci.js']) expect(html, f).toContain(f);
  });
  it('legge i dizionari inglesi che esistono, compreso quello dell\'elenco delle schede', () => {
    for (const f of ['condiviso/trama-en.json', 'condiviso/trama-en-ts.json', 'condiviso/trama-en-contenuto.json']) expect(principale, f).toContain(f);
  });
});

describe('contenuto del foglio', () => {
  it('il processo principale manda l\'elenco di tutte le righe, con l\'esito di ciascuna (nuova, già nel database, fuori)', () => {
    expect(principale).toContain("from 'trama-nucleo/foglio/elenco.js'");
    expect(principale).toContain('elencoDelFoglio(righe, { fuori, note })');
    expect(principale).toContain("'nuova'"); expect(principale).toContain('già nel database (non si tocca)');
    expect(principale).toMatch(/voci, mancanze: contaMancanze\(righe\), elenco,/);
  });
  it('la pagina lo mostra appena il foglio è letto e di nuovo dopo l\'importazione', () => {
    expect(app.match(/ContenutoFoglio\.html\(r\.elenco, \{ esc, bollo \}\)/g)).toHaveLength(2);
    expect(app.indexOf('ContenutoFoglio.html(r.elenco')).toBeLessThan(app.indexOf('function mostraRevisione'));
  });
});
