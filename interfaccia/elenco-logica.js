// La logica dell'elenco delle schede (filtri, conti, selezione multipla), senza toccare la pagina.
// Funzioni pure: non modificano mai ciò che ricevono. Provate da prove/elenco-logica.test.ts.
const ElencoLogica = (() => {
  const FILTRI = ['Tutti', 'Da completare', 'Con errori'];
  const FRASE_BLOCCO = 'Sposta ed elimina in blocco arrivano con la gestione.';
  const haErrori = (r, errori) => (errori ? errori.has(r.id) : false);

  const filtra = (righe, { filtro = 'Tutti', errori = null } = {}) => righe.filter(r =>
    filtro === 'Da completare' ? r.completezza < 4 : filtro === 'Con errori' ? haErrori(r, errori) : true);

  const conti = (righe, errori = null) => ({
    tutti: righe.length, daCompletare: righe.filter(r => r.completezza < 4).length, conErrori: righe.filter(r => haErrori(r, errori)).length,
  });

  // La selezione è un insieme di id: non si perde quando cambia il filtro.
  const alterna = (sel, id) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); return n; };
  const tutte = righe => new Set(righe.map(r => r.id));
  const nessuna = () => new Set();
  const quante = sel => sel.size;
  const frase = sel => (sel.size === 1 ? '1 scheda selezionata' : `${sel.size} schede selezionate`);

  return { FILTRI, FRASE_BLOCCO, filtra, conti, alterna, tutte, nessuna, quante, frase };
})();
