// Il guscio Electron: finestra, dialoghi dei file e ponte verso il motore (che resta TypeScript puro, collaudato in Node).
import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { apriDb } from 'trama-nucleo/archivio/db.js';
import { chiaveFondo } from 'trama-nucleo/archivio/importa.js';
import { coerenzaConSelezione, colonneFuoriModello, elencoImportazioni, importaConRegistro, previsione, registroScheda, respinteDi, type Coerenza, type Selezione } from 'trama-nucleo/archivio/registro.js';
import { NON_VALIDA, testo, testoOpz, numero, elenco, oggetto, ambitoFondi, campoVocabolario, booleanoOpz, tipoRecap, bozzaDaPagina, nuovoFondoDaPagina, esportaFondoDaPagina } from './argomenti.js';
import { recapElenco, recapScheda } from 'trama-nucleo/archivio/recap.js';
import { listaLuoghi } from 'trama-nucleo/motore/dati.js';
import { ListaDeiLuoghi } from 'trama-nucleo/motore/luoghi.js';
import type { Contesto } from 'trama-nucleo/motore/normalizza.js';
import { origineFoglio, type OrigineFoglio } from 'trama-nucleo/motore/origine.js';
import { qualita, qualitaFascicoli, grafieVicine, luoghiFuoriVocabolario, regoleDelFondo } from 'trama-nucleo/archivio/qualita.js';
import { elencoSchede, leggiScheda } from 'trama-nucleo/archivio/schede.js';
import { salvaSchedaControllata } from 'trama-nucleo/archivio/salvataggio.js';
import { creaFondo } from 'trama-nucleo/archivio/struttura.js';
import { eliminaArchivio, eliminaFondo, svuotaDb } from 'trama-nucleo/archivio/elimina.js';
import { esportaFondo, righeDelFondo } from 'trama-nucleo/archivio/esportaFondo.js';
import { bozzaScheda, creaScheda, type Bozza } from 'trama-nucleo/archivio/schedaNuova.js';
import { vocabolariScheda, classificaVoci, decidiVocabolario, type CampoVocabolario } from 'trama-nucleo/archivio/vocabolariScheda.js';
import { storiaScheda, annullaModifica } from 'trama-nucleo/archivio/storiaScheda.js';
import { componiTitoloScheda, componiRegestoScheda, type DatiComposizione } from 'trama-nucleo/motore/compone.js';
import { propostaDalTitolo } from 'trama-nucleo/motore/estrai.js';
import { aggiungiLuoghiAllaLista, preparaLista } from 'trama-nucleo/archivio/listaLuoghi.js';
import { controllaBackup, elencoBackup, faiBackup, ripristina } from 'trama-nucleo/archivio/backup.js';
import type { Db } from 'trama-nucleo/archivio/db.js';
import { leggiFoglio, normalizzaFoglio, scriviFoglio, type Riga } from 'trama-nucleo/foglio/foglio.js';
import { leggiDecisioni, vociDiRevisione, type Voce } from 'trama-nucleo/motore/revisione.js';
import { elencoDelFoglio } from 'trama-nucleo/foglio/elenco.js';
import { ricalcolaConAvvisi } from 'trama-nucleo/foglio/ricalcolo.js';
import { contaMancanze, daAvviso, difformita } from 'trama-nucleo/motore/difformita.js';

const radice = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const cartellaUi = 'interfaccia';
// I dati stanno in «Documenti/Trama Lite», una cartella dell'utente sempre scrivibile; con TRAMA_DATI si sceglie un'altra cartella (per le prove).
const cartellaDati = process.env.TRAMA_DATI ?? join(app.getPath('documents'), 'Trama Lite');
let _db: Db | null = null;
const percorsoDb = () => join(cartellaDati, 'trama.sqlite');
const db = (): Db => { if (!_db) { mkdirSync(cartellaDati, { recursive: true }); _db = apriDb(percorsoDb()); } return _db; };
const chiudiDb = () => { _db?.close(); _db = null; };
const listaPersonale = () => preparaLista(cartellaDati);
let scelto: string | null = null;   // il foglio scelto nel dialogo: l'unico che `normalizza` legge
let ultimo: { percorso: string; sorgente: string; originali: Riga[]; numeri: number[]; ctx: Contesto; voci: Voce[]; origine: OrigineFoglio; coerenza: Coerenza } | null = null;

// I backup automatici «prima-import» sono una rete di sicurezza, non un archivio: si tengono gli ultimi dieci.
const potaBackupAutomatici = (tieni = 10): void => {
  const cartella = join(cartellaDati, 'backup'); if (!existsSync(cartella)) return;
  readdirSync(cartella).filter(f => f.startsWith('prima-import-')).sort().slice(0, -tieni).forEach(f => unlinkSync(join(cartella, f)));
};

const contesto = (o: OrigineFoglio): Contesto => {
  // Archivio e fondo vengono dalle segnature del foglio. Le decisioni già prese per quel fondo e la lista personale dei luoghi valgono anche per i fogli nuovi.
  const f = o.archivio && o.fondo ? db().prepare('SELECT id FROM fondi WHERE chiave = ?').get(chiaveFondo(o.archivio, o.fondo)) as { id: string } | undefined : undefined;
  return { archivio: o.archivio ?? undefined, fondo: o.fondo ?? undefined, formatoSegnatura: o.formatoSegnatura, regole: regoleDelFondo(db(), f?.id ?? null), luoghi: new ListaDeiLuoghi(listaLuoghi(listaPersonale())) };
};

// Solo la nostra pagina può chiamare il ponte: un file trascinato nella finestra o una pagina aperta altrove non passa.
const paginaNostra = () => pathToFileURL(join(radice, cartellaUi, 'index.html')).href;
const gestisci: typeof ipcMain.handle = (canale, f) => ipcMain.handle(canale, (e, ...a) => {
  if (e.senderFrame?.url !== paginaNostra()) throw new Error('Chiamata non consentita');
  return f(e, ...a);
});

// I canali della schedatura: argomenti controllati con funzioni piccole; gli errori dei moduli sono già in italiano e passano così come sono,
// un errore del database non previsto diventa una frase senza gergo e il dettaglio va solo in console.
/** Le scelte del salvataggio: solo «togliRecenteSeUguali», e vero o falso. */
const scelteDaPagina = (x: unknown): { togliRecenteSeUguali?: boolean } | undefined => {
  if (x === undefined || x === null) return undefined;
  const o = oggetto<{ togliRecenteSeUguali?: unknown }>(x); return { togliRecenteSeUguali: booleanoOpz(o.togliRecenteSeUguali) };
};
const traduciErrore = <A extends unknown[], R>(f: (...a: A) => R) => (...a: A): R => {
  try { return f(...a); } catch (e) {
    if (e instanceof Error && /^ERR_SQLITE/.test(String((e as { code?: unknown }).code ?? ''))) { console.error(e); throw new Error('Non è stato scritto niente: il database non ha accettato la modifica.'); }
    throw e;
  }
};

function registraPonte(): void {
  // I dizionari dell'inglese: la pagina non può leggere file da sola (CSP e sandbox), glieli passa il processo principale.
  gestisci('dizionario-en', async () => ['condiviso/trama-en.json', 'condiviso/trama-en-ts.json', 'condiviso/trama-en-contenuto.json'].map(f => JSON.parse(readFileSync(join(radice, cartellaUi, f), 'utf8')) as unknown));
  gestisci('scegli-foglio', async () => {
    const r = await dialog.showOpenDialog({ title: 'Scegli il foglio', filters: [{ name: 'Foglio Excel', extensions: ['xlsx'] }], properties: ['openFile'] });
    scelto = r.canceled ? null : r.filePaths[0] ?? null;
    return scelto;
  });
  gestisci('normalizza', async (_e, _percorso: string, selezione: Selezione) => {
    if (!scelto) throw new Error('Scegli prima il foglio');
    const percorso = scelto;
    const f = await leggiFoglio(percorso);
    const origine = origineFoglio(f.righe);
    const ctx = contesto(origine);
    const righe = normalizzaFoglio(f.righe, ctx, f.numeri);   // il passaggio completo: tutte le correzioni possibili, da cui le voci
    // L'originale è il file che ha prodotto queste righe, anche se nel frattempo se ne sceglie un altro.
    const tmp = join(cartellaDati, 'tmp'); mkdirSync(tmp, { recursive: true });
    const sorgente = join(tmp, 'sorgente.xlsx'); copyFileSync(percorso, sorgente);
    // Che cosa farà davvero l'importazione: dove vanno le schede, quali restano fuori, quali ci sono già.
    const p = previsione(db(), righe);
    const coerenza = coerenzaConSelezione(db(), p.destinazioni, selezione);
    const voci = vociDiRevisione(righe);
    // Tutte le righe lette, una per una: quali entrano come nuove, quali ci sono già, quali restano fuori e perché.
    const nuove = new Set(p.nuove.map(x => x.r.numero)), fuori = new Map(p.respinte.map(x => [x.riga, x.motivo] as const));
    const note = new Map(righe.filter(r => !fuori.has(r.numero)).map(r => [r.numero, nuove.has(r.numero) ? 'nuova' : 'già nel database (non si tocca)'] as const));
    const elenco = elencoDelFoglio(righe, { fuori, note });
    ultimo = { percorso, sorgente, originali: f.righe, numeri: f.numeri, ctx, voci, origine, coerenza };
    return {
      origine, coerenza, destinazioni: p.destinazioni, nuove: p.nuove.length, esistenti: p.esistenti,
      sconosciute: f.sconosciute, righe: righe.length,
      respinte: p.respinte.map(({ riga, motivo }) => ({ riga, motivo })),
      voci, mancanze: contaMancanze(righe), elenco,
      modifiche: righe.flatMap(r => r.modifiche.map(m => ({ riga: r.numero, ...m }))),   // per la vecchia interfaccia
      proposte: righe.flatMap(r => r.proposte.map(p => ({ riga: r.numero, ...p }))),
    };
  });
  gestisci('importa', async (_e, conferma: boolean, decisioni: unknown) => {
    if (!ultimo) throw new Error('Niente da importare: normalizza prima un foglio');
    if (ultimo.coerenza.esito === 'diverso' && !conferma) throw new Error('Il foglio non coincide con il fondo selezionato: serve conferma');
    // Un archivio che ha già schede ha una copia datata prima di ogni importazione.
    if ((db().prepare('SELECT COUNT(*) AS n FROM fascicoli').get() as { n: number }).n > 0) faiBackup(db(), join(cartellaDati, 'backup'), 'prima-import');
    potaBackupAutomatici();
    // Il foglio com'è arrivato resta conservato accanto al database: è l'originale di tutto ciò che il programma ha cambiato.
    const cartella = join(cartellaDati, 'fogli-importati'); mkdirSync(cartella, { recursive: true });
    const file = basename(ultimo.percorso).replace(/[^\w .()-]/g, '_').slice(0, 80);
    const copia = join(cartella, `${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${file}`); copyFileSync(ultimo.sorgente, copia);
    const { righe, avvisi } = ricalcolaConAvvisi(ultimo, decisioni);
    return { avvisi: { nonScattate: avvisi.nonScattate.length, diverse: avvisi.diverse.length }, ...importaConRegistro(db(), righe, { file, copia, archivio: ultimo.origine.archivio ?? '', fondo: ultimo.origine.fondo ?? '', fuori: await colonneFuoriModello(ultimo.sorgente) }), copia };
  });
  gestisci('registro-scheda', (_e, id: string) => registroScheda(db(), id));
  gestisci('importazioni', () => elencoImportazioni(db()));
  gestisci('respinte-di', (_e, id: number) => respinteDi(db(), id));
  gestisci('fondi', () => db().prepare('SELECT f.id, f.archivio, f.denominazione, (SELECT COUNT(*) FROM fascicoli x WHERE x.fondo_id = f.id) AS schede FROM fondi f ORDER BY f.denominazione').all());
  gestisci('qualita', (_e, fondo: unknown) => qualita(db(), ambitoFondi(fondo) ?? null, listaPersonale()));
  gestisci('qualita-schede', (_e, controllo: unknown, fondo: unknown) => qualitaFascicoli(db(), testo(controllo), ambitoFondi(fondo) ?? null));
  gestisci('schede', (_e, o: unknown) => { const q = oggetto<{ fondoId?: unknown; cerca?: unknown; limite?: unknown }>(o ?? {}); return elencoSchede(db(), { fondoId: ambitoFondi(q.fondoId), cerca: testoOpz(q.cerca), limite: q.limite === undefined ? undefined : numero(q.limite) }); });
  gestisci('scheda', (_e, id: unknown) => leggiScheda(db(), testo(id)));
  gestisci('salva-scheda', traduciErrore((_e, id: unknown, m: unknown, atteso: unknown, scelte?: unknown) =>
    salvaSchedaControllata(db(), testo(id), oggetto(m), testo(atteso), scelteDaPagina(scelte))));
  gestisci('scheda-bozza', (_e, fondoId: unknown, modo: unknown, daId?: unknown) => {
    if (modo !== 'vuota' && modo !== 'seguente' && modo !== 'nuova-busta') throw new Error(NON_VALIDA);
    return bozzaScheda(db(), testo(fondoId), modo, testoOpz(daId));
  });
  gestisci('fondo-crea', traduciErrore((_e, o: unknown) => creaFondo(db(), nuovoFondoDaPagina(o))));
  gestisci('crea-scheda', traduciErrore((_e, fondoId: unknown, bozza: unknown) => creaScheda(db(), testo(fondoId), bozzaDaPagina<Bozza>(bozza))));
  gestisci('vocabolari-scheda', (_e, fondoId: unknown) => vocabolariScheda(db(), fondoId ? testo(fondoId) : null));
  gestisci('classifica-voci', (_e, fondoId: unknown, campo: unknown, voci: unknown) => classificaVoci(db(), fondoId ? testo(fondoId) : null, campoVocabolario(campo), elenco(voci)));
  gestisci('vocabolario-decidi', traduciErrore((_e, fondoId: unknown, campo: unknown, valore: unknown, decisione: unknown, forma?: unknown) => {
    if (decisione !== 'ammetti' && decisione !== 'variante' && decisione !== 'elimina' && decisione !== 'dimentica') throw new Error(NON_VALIDA);
    return decidiVocabolario(db(), testo(fondoId), campoVocabolario(campo), testo(valore), decisione, testoOpz(forma));
  }));
  gestisci('componi-scheda', (_e, dati: unknown, forza?: unknown) => {
    const f = oggetto<DatiComposizione>(dati), z = forza === true;
    return { titolo: componiTitoloScheda(f, z), regesto: componiRegestoScheda(f, z) };
  });
  gestisci('estrai-dal-titolo', (_e, titolo: unknown) => propostaDalTitolo(titolo === null ? null : testo(titolo)));
  gestisci('storia-scheda', (_e, id: unknown) => storiaScheda(db(), testo(id)));
  gestisci('annulla-modifica', traduciErrore((_e, id: unknown, storiaId: unknown, atteso: unknown) => annullaModifica(db(), testo(id), numero(storiaId), testo(atteso))));
  gestisci('luoghi-fuori', (_e, fondo: unknown) => luoghiFuoriVocabolario(db(), ambitoFondi(fondo) ?? null, listaPersonale()));
  gestisci('recap-elenco', (_e, tipo: unknown, fondo: unknown) => recapElenco(db(), tipoRecap(tipo), ambitoFondi(fondo) ?? null, listaPersonale()));
  gestisci('recap-scheda', (_e, tipo: unknown, nome: unknown, fondo: unknown) => recapScheda(db(), tipoRecap(tipo), testo(nome), ambitoFondi(fondo) ?? null, listaPersonale()));
  gestisci('grafie-vicine', (_e, tabella: unknown, fondo: unknown) => { const t = testo(tabella); if (t !== 'persone' && t !== 'luoghi') throw new Error(NON_VALIDA); return grafieVicine(db(), t, ambitoFondi(fondo) ?? null); });
  gestisci('luoghi-aggiungi', (_e, nomi: string[]) => aggiungiLuoghiAllaLista(nomi, listaPersonale()));
  gestisci('backup-fai', () => faiBackup(db(), join(cartellaDati, 'backup')));
  gestisci('backup-elenco', () => elencoBackup(join(cartellaDati, 'backup')).map(b => ({ ...b, data: b.data.toISOString() })));
  gestisci('backup-ripristina', (_e, file: string) => {
    const percorso = join(cartellaDati, 'backup', file.replace(/[\\/]/g, ''));
    if (!controllaBackup(percorso).ok) throw new Error('Backup non utilizzabile');
    faiBackup(db(), join(cartellaDati, 'sicurezza'), 'prima-del-ripristino');
    chiudiDb();
    return ripristina(percorso, percorsoDb(), join(cartellaDati, 'sicurezza'));
  });
  // Eliminare è definitivo: conferma nel processo principale (pulsante di default «Annulla») e copia di sicurezza prima.
  const conferma = async (messaggio: string, dettaglio: string, bottone: string): Promise<boolean> => {
    const r = await dialog.showMessageBox({ type: 'warning', message: messaggio, detail: dettaglio, buttons: ['Annulla', bottone], defaultId: 0, cancelId: 0, noLink: true });
    return r.response === 1;
  };
  const sicurezza = (): void => { faiBackup(db(), join(cartellaDati, 'sicurezza'), 'prima-elimina'); };
  const COPIA = 'Prima di eliminare si salva una copia del database nella cartella «sicurezza»: da Gestione si può ripristinare.';
  const schede = (n: number): string => `${n} ${n === 1 ? 'scheda' : 'schede'}`;
  gestisci('fondo-elimina', traduciErrore(async (_e, fondoId: unknown) => {
    const id = testo(fondoId);
    const f = db().prepare('SELECT f.denominazione, f.archivio, (SELECT COUNT(*) FROM fascicoli x WHERE x.fondo_id = f.id) AS n FROM fondi f WHERE f.id = ?').get(id) as { denominazione: string; archivio: string; n: number } | undefined;
    if (!f) throw new Error('Il fondo non esiste più.');
    if (!await conferma(`Eliminare il fondo «${f.denominazione}»?`, `Di «${f.archivio}». Si perdono ${schede(f.n)} con tutto ciò che contengono.\n\n${COPIA}`, 'Elimina il fondo')) return null;
    sicurezza(); return eliminaFondo(db(), id);
  }));
  gestisci('archivio-elimina', traduciErrore(async (_e, archivio: unknown) => {
    const nome = testo(archivio);
    const c = db().prepare('SELECT COUNT(*) AS fondi, (SELECT COUNT(*) FROM fascicoli x WHERE x.fondo_id IN (SELECT id FROM fondi WHERE archivio = ?)) AS schede FROM fondi WHERE archivio = ?').get(nome, nome) as { fondi: number; schede: number };
    if (!c.fondi) throw new Error('L\'archivio non esiste più.');
    if (!await conferma(`Eliminare l'archivio «${nome}»?`, `Si perdono ${c.fondi} ${c.fondi === 1 ? 'fondo' : 'fondi'} e ${schede(c.schede)}.\n\n${COPIA}`, 'Elimina l\'archivio')) return null;
    sicurezza(); return eliminaArchivio(db(), nome);
  }));
  gestisci('db-svuota', traduciErrore(async () => {
    const c = db().prepare('SELECT (SELECT COUNT(*) FROM fondi) AS fondi, (SELECT COUNT(*) FROM fascicoli) AS schede').get() as { fondi: number; schede: number };
    if (!await conferma('Svuotare tutto il database?', `Si perdono ${c.fondi} ${c.fondi === 1 ? 'fondo' : 'fondi'} e ${schede(c.schede)}, più importazioni e persone. Restano le impostazioni.\n\n${COPIA}`, 'Svuota tutto')) return null;
    sicurezza(); return svuotaDb(db());
  }));
  gestisci('fondo-esporta', traduciErrore(async (_e, fondoId: unknown, formato: unknown) => {
    const q = esportaFondoDaPagina(fondoId, formato);
    if (!righeDelFondo(db(), q.fondoId).length) throw new Error('Il fondo non ha schede da esportare.');
    const r = await dialog.showSaveDialog({ title: 'Salva il fondo', defaultPath: q.formato === 'xlsx' ? 'fondo.xlsx' : 'fondo.csv', filters: q.formato === 'xlsx' ? [{ name: 'Foglio Excel', extensions: ['xlsx'] }] : [{ name: 'File csv', extensions: ['csv'] }] });
    if (r.canceled || !r.filePath) return null;
    return { file: r.filePath, schede: await esportaFondo(db(), q.fondoId, q.formato, r.filePath) };
  }));
  gestisci('esporta', async (_e, decisioni: unknown) => {
    if (!ultimo) throw new Error('Niente da esportare: normalizza prima un foglio');
    const r = await dialog.showSaveDialog({ title: 'Salva il foglio normalizzato', defaultPath: 'foglio-normalizzato.xlsx', filters: [{ name: 'Foglio Excel', extensions: ['xlsx'] }] });
    if (r.canceled || !r.filePath) return null;
    const d = leggiDecisioni(decisioni);
    // L'elenco delle difformità nasce dal passaggio completo (tutto applicato); lo stato di ciascuna dalle decisioni.
    // Le correzioni accettate che non escono come l'elenco mostrava restano da validare nel foglio.
    const { righe, avvisi } = ricalcolaConAvvisi(ultimo, decisioni);
    const diff = [...difformita(normalizzaFoglio(ultimo.originali, ultimo.ctx, ultimo.numeri), d), ...avvisi.nonScattate.map(v => daAvviso(v, 'non scatta più')), ...avvisi.diverse.map(v => daAvviso(v, 'esce diversa dall\'elenco'))];
    const conti = await scriviFoglio(r.filePath, righe, diff);
    // Chi non manda decisioni (la vecchia interfaccia) si aspetta solo il percorso.
    return decisioni === undefined ? r.filePath : { file: r.filePath, avvisi: { nonScattate: avvisi.nonScattate.length, diverse: avvisi.diverse.length }, ...conti };
  });
}

async function provaDaRigaDiComando(percorso: string): Promise<void> {
  // Collaudo senza finestra: `electron . --prova foglio.xlsx` legge, normalizza e stampa i conti, poi esce.
  const f = await leggiFoglio(percorso);
  const righe = normalizzaFoglio(f.righe, contesto(origineFoglio(f.righe)));
  console.log(JSON.stringify({ righe: righe.length, respinte: righe.filter(r => r.respinta).length, modifiche: righe.reduce((n, r) => n + r.modifiche.length, 0), sqlite: typeof apriDb }));
}

if (!app.requestSingleInstanceLock() && process.argv.indexOf('--prova') < 0) app.quit();   // due finestre sullo stesso database si pesterebbero
else app.whenReady().then(async () => {
  const i = process.argv.indexOf('--prova');
  if (i >= 0) { try { await provaDaRigaDiComando(process.argv[i + 1]!); app.exit(0); } catch (e) { console.error(e); app.exit(1); } return; }
  registraPonte();
  const finestra = new BrowserWindow({ width: 1180, height: 800, title: 'Trama Schedatore', webPreferences: { preload: join(radice, cartellaUi, 'ponte.cjs'), contextIsolation: true, sandbox: true } });
  // La finestra non naviga altrove e non ne apre altre: un file trascinato sopra non diventa la pagina.
  finestra.webContents.on('will-navigate', e => e.preventDefault());
  finestra.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  await finestra.loadFile(join(radice, cartellaUi, 'index.html'));
});
app.on('window-all-closed', () => { chiudiDb(); app.quit(); });
