// La logica pura delle pillole (voci accese, separatore, autocorrezione, tasti, ordine, termini del soggettario), senza toccare la pagina.
// Funzioni pure: non modificano mai ciò che ricevono. Provate da prove/pillole-logica.test.ts. L'autocorrezione porta R/modulo.R::JS_AUTOCORREZIONE.
const PilloleLogica = (() => {
  // Due voci sono la stessa se differiscono solo per maiuscole e spazi.
  const chiave = s => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
  const pulita = s => String(s).replace(/\s+/g, ' ').trim();

  const dividi = testo => {
    const visti = new Set(), out = [];
    for (const parte of String(testo ?? '').split(';')) {
      const v = pulita(parte), k = chiave(v);
      if (v && !visti.has(k)) { visti.add(k); out.push(v); }
    }
    return out;
  };

  // Troncamenti che finiscono con l'apostrofo e non vogliono l'accento («un po'»).
  const TRONCHI = ['po', 'mo', 'be', 'de', 'co', 'pe', 'ne', 'fe', 'to', 'va', 'fa', 'sta', 'da', 'di'];
  const GRAVE = { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', A: 'À', E: 'È', I: 'Ì', O: 'Ò', U: 'Ù' };
  const accenta = w => {
    const l = w.toLowerCase();
    if (TRONCHI.includes(l)) return null;
    if (l === 'e') return w === 'E' ? 'È' : 'è';
    if (w.length < 2) return null;
    if (/che$/i.test(w)) return w.slice(0, -1) + (w.slice(-1) === 'E' ? 'É' : 'é');
    const u = w.slice(-1);
    return GRAVE[u] ? w.slice(0, -1) + GRAVE[u] : null;
  };
  // La prima LETTERA maiuscola (un apostrofo o uno spazio davanti restano).
  const maiuscolaIniziale = t => {
    const i = t.search(/\p{L}/u);
    return i < 0 ? t : t.slice(0, i) + t.charAt(i).toUpperCase() + t.slice(i + 1);
  };
  const autocorreggi = (testo, { luogo = false } = {}) => {
    if (typeof testo !== 'string' || !testo) return testo;
    let s = luogo ? maiuscolaIniziale(testo.replace(/^\s+/, '')) : testo;      // prima la maiuscola, poi il resto: «mAria» → «MAria» → «Maria»
    s = s.replace(/[ \t]{2,}/g, ' ').replace(/ +([,;:.!?])/g, '$1');
    s = s.replace(/(^|[^\p{L}])(\p{Lu})(\p{Lu})(\p{Ll}{2,})/gu, (m, p, a, b, c) => p + a + b.toLowerCase() + c);
    s = s.replace(/(\p{L}+)['’](?=$|[\s,;:.!?)\]»"])/gu, (m, w) => { const r = accenta(w); return r === null ? m : r; });
    return s;
  };

  const accendi = (selezionate, voce) => {
    const v = pulita(voce ?? '');
    return !v || selezionate.some(x => chiave(x) === chiave(v)) ? [...selezionate] : [...selezionate, v];
  };
  const spegni = (selezionate, voce) => selezionate.filter(x => chiave(x) !== chiave(voce ?? ''));
  const commuta = (selezionate, voce) => (selezionate.some(x => chiave(x) === chiave(voce ?? '')) ? spegni(selezionate, voce) : accendi(selezionate, voce));

  // Il doppio clic che corregge: al posto giusto; vuota toglie; uguale a un'altra voce non crea doppioni.
  const modificaVoce = (selezionate, vecchia, nuova) => {
    const i = selezionate.findIndex(x => chiave(x) === chiave(vecchia ?? ''));
    if (i < 0) return [...selezionate];
    const n = pulita(nuova ?? '');
    if (!n) return selezionate.filter((_, j) => j !== i);
    if (selezionate.some((x, j) => j !== i && chiave(x) === chiave(n))) return selezionate.filter((_, j) => j !== i);
    return selezionate.map((x, j) => (j === i ? n : x));
  };

  const tastoNumerico = (voci, tasto) => (/^[1-9]$/.test(tasto) && Number(tasto) <= voci.length ? voci[Number(tasto) - 1] : null);

  // Il vocabolario nell'ordine dato (per «rapidi» il vocabolario è già l'elenco delle più usate), poi le selezionate che non ci sono. «Altro…» lo aggiunge la pagina.
  const ordineVoci = (vocabolario, selezionate, modo) => {
    const accese = new Set(selezionate.map(chiave)), note = new Set(vocabolario.map(chiave));
    return [...vocabolario.map(voce => ({ voce, accesa: accese.has(chiave(voce)), fuoriElenco: false })),
      ...selezionate.filter(x => !note.has(chiave(x))).map(voce => ({ voce, accesa: true, fuoriElenco: true }))];
  };

  // I termini del tesauro stanno sotto le sole classi di reato scelte; quelli di una classe tolta cadono.
  const terminiVisibili = (classiScelte, tutti) => { const k = new Set(classiScelte.map(chiave)); return tutti.filter(c => k.has(chiave(c.classe))); };
  const terminiValidi = (termini, classiScelte) => {
    const k = new Set(classiScelte.map(chiave)), out = {};
    for (const [classe, v] of Object.entries(termini)) if (k.has(chiave(classe)) && v.length) out[classe] = [...v];
    return out;
  };

  return { dividi, autocorreggi, maiuscolaIniziale, accendi, spegni, commuta, modificaVoce, tastoNumerico, ordineVoci, terminiVisibili, terminiValidi };
})();
