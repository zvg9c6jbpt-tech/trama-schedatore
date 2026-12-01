// La logica del Recap, senza toccare la pagina: ordine, ricerca, conti e periodi. Funzioni pure: non modificano mai ciò che ricevono.
// Provate da prove/recap-logica.test.ts.
const RecapLogica = (() => {
  const TIPI = [{ chiave: 'inquisiti', etichetta: 'Inquisiti' }, { chiave: 'persone', etichetta: 'Tutte le persone citate' }];
  const APERTURA_PERSONE = 'inquisiti';
  const PER_PAGINA = 200;
  const SOSTANTIVI = { inquisiti: ['inquisito', 'inquisiti'], persone: ['persona', 'persone'], luoghi: ['luogo', 'luoghi'] };

  const senzaAccenti = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘ʼ]/g, "'").toLowerCase();
  const perNome = (a, b) => { const x = senzaAccenti(a.nome), y = senzaAccenti(b.nome); return x < y ? -1 : x > y ? 1 : 0; };

  const ordina = (voci, ordine) => {
    const c = [...voci];
    if (ordine === 'za') return c.sort((a, b) => perNome(b, a));
    if (ordine === 'menzioni') return c.sort((a, b) => b.menzioni - a.menzioni || perNome(a, b));
    return c.sort(perNome);
  };
  const cerca = (voci, q) => { const k = senzaAccenti(q).trim(); return k ? voci.filter(v => senzaAccenti(v.nome).includes(k)) : [...voci]; };
  const filtraFuori = (voci, soloFuori) => (soloFuori ? voci.filter(v => v.inLista === false) : [...voci]);

  const conto = (mostrate, totale, sostantivo) => (mostrate === totale ? `${totale} ${sostantivo}` : `${mostrate} su ${totale} ${sostantivo}`);
  const sostantivo = (tipo, n) => (SOSTANTIVI[tipo] ?? SOSTANTIVI.persone)[n === 1 ? 0 : 1];
  const riepilogoRecap = (e, tipo) => `${e.totale} ${sostantivo(tipo, e.totale)} · ${e.inPiuSchede} in più di una scheda · ${e.inUnaSola} in una sola`;
  const piu = voci => voci.reduce((m, v) => Math.max(m, v.menzioni), 0);
  const periodo = v => {
    const da = v.annoDa ?? null, a = v.annoA ?? null;
    if (da === null && a === null) return '';
    if (da === null || a === null || da === a) return String(da ?? a);
    return `${da}–${a}`;
  };
  const decenniPerBarra = decenni => { const max = decenni.reduce((m, d) => Math.max(m, d.n), 0); return decenni.map(d => ({ etichetta: `${d.decennio}s`, n: d.n, max })); };
  const pagina = (voci, n, per = PER_PAGINA) => {
    const pagine = Math.max(1, Math.ceil(voci.length / per)), k = Math.min(Math.max(0, n), pagine - 1);
    const da = voci.length ? k * per + 1 : 0, a = Math.min(voci.length, (k + 1) * per);
    return { voci: voci.slice(k * per, (k + 1) * per), pagine, n: k, intervallo: voci.length ? `${da}–${a} di ${voci.length}` : '' };
  };

  return { TIPI, APERTURA_PERSONE, PER_PAGINA, senzaAccenti, ordina, cerca, filtraFuori, conto, sostantivo, riepilogoRecap, piu, periodo, decenniPerBarra, pagina };
})();
