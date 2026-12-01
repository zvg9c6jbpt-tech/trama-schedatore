// Gli argomenti che la pagina manda ai canali, controllati prima di toccare il database. Niente Electron qui: si provano a parte.
import type { NuovoFondo } from 'trama-nucleo/archivio/struttura.js';
import type { CampoVocabolario } from 'trama-nucleo/archivio/vocabolariScheda.js';

export const NON_VALIDA = 'Richiesta non valida.';
export const testo = (x: unknown): string => { if (typeof x !== 'string') throw new Error(NON_VALIDA); return x; };
export const testoOpz = (x: unknown): string | undefined => (x === undefined || x === null ? undefined : testo(x));
export const numero = (x: unknown): number => { if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error(NON_VALIDA); return x; };
export const elenco = (x: unknown): string[] => { if (!Array.isArray(x) || x.some(v => typeof v !== 'string')) throw new Error(NON_VALIDA); return x as string[]; };
export const oggetto = <T extends object>(x: unknown): T => { if (x === null || typeof x !== 'object' || Array.isArray(x)) throw new Error(NON_VALIDA); return x as T; };
/** Il fondo, o i fondi di un archivio: la pagina manda un testo, un elenco di testi o niente («tutti»). */
export const ambitoFondi = (x: unknown): string | string[] | undefined => (x === undefined || x === null || x === '' ? undefined : Array.isArray(x) ? elenco(x) : testo(x));
const CAMPI_VOCABOLARIO: readonly string[] = ['reato', 'supporto', 'definizione', 'tipologia_documentaria', 'luogo'];
export const campoVocabolario = (x: unknown): CampoVocabolario => { if (typeof x !== 'string' || !CAMPI_VOCABOLARIO.includes(x)) throw new Error(NON_VALIDA); return x as CampoVocabolario; };
const TIPI_RECAP: readonly string[] = ['inquisiti', 'persone', 'luoghi'];
export const tipoRecap = (x: unknown): 'inquisiti' | 'persone' | 'luoghi' => { if (typeof x !== 'string' || !TIPI_RECAP.includes(x)) throw new Error(NON_VALIDA); return x as 'inquisiti' | 'persone' | 'luoghi'; };
export const booleanoOpz = (x: unknown): boolean | undefined => { if (x === undefined) return undefined; if (typeof x !== 'boolean') throw new Error(NON_VALIDA); return x; };
/** La bozza che la pagina manda a «crea»: i tipi dei campi che il database userebbe alla cieca. */
export const nuovoFondoDaPagina = (x: unknown): NuovoFondo => {
  const o = oggetto<Record<string, unknown>>(x);
  const r: NuovoFondo = { archivio: testo(o.archivio), denominazione: testo(o.denominazione) };
  const serie = testoOpz(o.serie), fonte = testoOpz(o.fonte);
  if (serie !== undefined) r.serie = serie;
  if (fonte !== undefined) r.fonte = fonte;
  return r;
};

export const esportaFondoDaPagina = (fondoId: unknown, formato: unknown): { fondoId: string; formato: 'xlsx' | 'csv' } => {
  if (formato !== 'xlsx' && formato !== 'csv') throw new Error(NON_VALIDA);
  return { fondoId: testo(fondoId), formato };
};

export const bozzaDaPagina = <T extends object>(x: unknown): T => {
  const b = oggetto<Record<string, unknown>>(x);
  for (const k of ['busta', 'fascicolo']) if (b[k] != null && !Number.isInteger(b[k])) throw new Error(NON_VALIDA);
  for (const k of ['bustaSuffisso', 'fascicoloSuffisso']) if (b[k] != null && typeof b[k] !== 'string') throw new Error(NON_VALIDA);
  for (const k of ['reati', 'persone', 'luoghi', 'lingue', 'produttori']) if (b[k] !== undefined) elenco(b[k]);
  if (b.extra !== undefined) oggetto(b.extra);
  return b as T;
};
