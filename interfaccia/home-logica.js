// La logica della Home, senza toccare la pagina: dallo stato dell'archivio ai blocchi da mostrare.
// Funzioni pure: non modificano mai ciò che ricevono. Provate da prove/home-logica.test.ts.
const HomeLogica = (() => {
  // Il canale `schede` ne dà 500 se non gli si dice altro: la Home le conta tutte.
  const LIMITE_SCHEDE = 100000;
  const MAX_BUSTE = 8;

  const etichettaBusta = b => (b.busta == null ? 'senza numeri' : b.fascicolo == null ? `b.${b.busta}` : `b.${b.busta} f.${b.fascicolo}`);
  const completa = s => s.completezza === 4;
  const massimo = (xs, chiave) => xs.reduce((m, x) => (m === null || x[chiave] > m ? x[chiave] : m), null);
  const riferimento = s => (s ? { id: s.id, busta: s.busta, fascicolo: s.fascicolo } : null);

  // Il fondo di lavoro è sempre uno: quello scelto, o il primo dell'archivio scelto, o il primo in assoluto.
  const fondoDiLavoro = (fondi, sel) => fondi.find(f => f.id === sel.fondoId)
    || fondi.find(f => f.archivio === sel.archivio) || fondi[0] || null;

  const buste = schede => {
    const m = new Map();
    for (const s of schede) {
      if (s.busta == null) continue;
      const k = `${s.busta}|${s.bustaSuffisso || ''}`;
      const b = m.get(k) || { busta: s.busta, suffisso: s.bustaSuffisso || '', schede: 0, daCompletare: 0, primaId: '' };
      b.schede += 1;
      if (!completa(s)) { b.daCompletare += 1; if (!b.primaId) b.primaId = s.id; }
      m.set(k, b);
    }
    return [...m.values()].filter(b => b.daCompletare > 0);
  };

  const statoHome = d => {
    const fondo = fondoDiLavoro(d.fondi, d.selezione);
    const porteVuote = { ultimaImportazione: massimo(d.importazioni, 'quando'), incomplete: 0, primaIncompleta: null, ultimaCopia: massimo(d.backup, 'data'), riapri: null };
    if (!fondo) return { vuoto: true, fondo: null, altriFondi: [], daFare: { caso: 'fondo-vuoto', conteggio: 0, vai: 'importa' }, poi: { qualita: 0, luoghi: 0, incomplete: 0 }, porte: porteVuote, buste: [], altreBuste: 0 };

    const incomplete = d.schede.filter(s => !completa(s));
    const complete = d.schede.length - incomplete.length;
    const nQualita = d.qualita.filter(r => r.gruppo === 'Da vedere' && r.casi > 0).reduce((n, r) => n + r.casi, 0);
    const nLuoghi = d.luoghiFuori.length;

    const conti = { qualita: nQualita, incomplete: incomplete.length, luoghi: nLuoghi };
    let caso, conteggio, vai;
    if (fondo.schede === 0 && d.schede.length === 0) { caso = 'fondo-vuoto'; conteggio = 0; vai = 'importa'; }
    else if (nQualita > 0) { caso = 'qualita'; conteggio = nQualita; vai = 'qualita'; }
    else if (incomplete.length > 0) { caso = 'incomplete'; conteggio = incomplete.length; vai = 'schede'; }
    else if (nLuoghi > 0) { caso = 'luoghi'; conteggio = nLuoghi; vai = 'luoghi'; }
    else { caso = 'a-posto'; conteggio = 0; vai = null; }
    const poi = caso === 'fondo-vuoto' ? { qualita: 0, luoghi: 0, incomplete: 0 } : { ...conti, [caso]: 0 };

    const tutteBuste = buste(d.schede);
    const ultima = d.ultimaScheda && d.schede.some(s => s.id === d.ultimaScheda.id) ? d.ultimaScheda : null;
    return {
      vuoto: false,
      fondo: { archivio: fondo.archivio, nome: fondo.denominazione, schede: fondo.schede, buste: new Set(d.schede.filter(s => s.busta != null).map(s => `${s.busta}|${s.bustaSuffisso || ''}`)).size, complete, percento: d.schede.length ? Math.round((complete / d.schede.length) * 100) : 0 },
      altriFondi: d.fondi.filter(f => f.id !== fondo.id),
      daFare: { caso, conteggio, vai }, poi,
      porte: { ultimaImportazione: porteVuote.ultimaImportazione, incomplete: incomplete.length, primaIncompleta: riferimento(incomplete[0]), ultimaCopia: porteVuote.ultimaCopia, riapri: riferimento(ultima) },
      buste: tutteBuste.slice(0, MAX_BUSTE), altreBuste: Math.max(0, tutteBuste.length - MAX_BUSTE),
    };
  };

  return { LIMITE_SCHEDE, statoHome, etichettaBusta };
})();
