// Lo Schedatore davanti a un archivio vuoto, senza finestre: la pagina vera in un DOM simulato con un ponte che risponde
// come un archivio appena nato (nessun fondo, nessuna scheda). La Home deve invitare a cominciare, senza errori.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = fileURLToPath(new URL('..', import.meta.url));
const attendi = async (f: () => boolean, ms = 15000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) throw new Error('Tempo scaduto'); await new Promise(r => setTimeout(r, 25)); } };

let dom: JSDOM, doc: Document; const errori: string[] = [], chiamate: string[] = [];

beforeAll(async () => {
  const dizionari = ['condiviso/trama-en.json', 'condiviso/trama-en-ts.json', 'condiviso/trama-en-contenuto.json'].map(f => JSON.parse(readFileSync(join(radice, 'interfaccia', f), 'utf8')));
  const console_ = new VirtualConsole(); console_.on('jsdomError', e => errori.push(String(e.message))); console_.on('error', (...a) => errori.push(a.join(' ')));
  dom = await JSDOM.fromFile(join(radice, 'interfaccia', 'index.html'), {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: console_,
    beforeParse(w) {
      const win = w as unknown as Record<string, unknown>;
      win.CSS = { escape: (s: string) => String(s).replace(/[^\w-]/g, c => `\\${c}`) };
      (w.Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
      (w.HTMLDialogElement.prototype as unknown as { showModal: () => void }).showModal ??= function () { (this as HTMLElement).setAttribute('open', ''); };
      // Un archivio appena nato: ogni elenco è vuoto; ciò che non è un elenco non serve alla Home.
      const vuoti = new Set(['fondi', 'qualita', 'luoghiFuori', 'importazioni', 'backupElenco', 'recapElenco', 'schede']);
      win.trama = new Proxy({ nativo: true, dizionarioEn: async () => dizionari }, {
        get: (t, k: string) => k in t ? (t as Record<string, unknown>)[k] : async () => { chiamate.push(k); return vuoti.has(k) ? [] : undefined; },
      });
    },
  });
  doc = dom.window.document;
  await attendi(() => !!doc.getElementById('h-pagina')?.textContent?.includes('Comincia da qui'));
});
afterAll(() => dom?.window.close());

describe('archivio vuoto', () => {
  it('la Home invita a cominciare e offre le due porte', () => {
    const t = doc.getElementById('h-pagina')!.textContent!;
    expect(t).toContain('Comincia da qui'); expect(t).toContain('Non c\'è ancora nessun fondo');
    const bottoni = [...doc.querySelectorAll('#h-pagina button')].map(b => b.textContent);
    expect(bottoni).toContain('Crea il primo fondo'); expect(bottoni).toContain('Importa un foglio');
  });
  it('si chiama Trama Schedatore e non mostra nessun fondo né scheda', () => {
    expect(doc.title).toBe('Trama Schedatore');
    expect(doc.querySelector('.marca')!.textContent).toBe('Trama Schedatore');
    expect(doc.getElementById('c-qualita')!.hidden).toBe(true); expect(doc.getElementById('c-recap')!.hidden).toBe(true);
  });
  it('nessun errore nella pagina e nessuna richiesta di schede senza fondo', () => {
    expect(errori).toEqual([]);
    expect(chiamate).not.toContain('scheda'); expect(chiamate).not.toContain('creaScheda');
  });
  it('«Importa» porta al primo passo, con il foglio da scegliere', async () => {
    (doc.querySelector('nav [data-sez="importa"]') as HTMLElement).click();
    await attendi(() => !doc.getElementById('p-foglio')!.hidden);
    expect(doc.getElementById('scegli')).not.toBeNull();
    expect(doc.getElementById('p-revisione')!.hidden).toBe(true);
  });
});
