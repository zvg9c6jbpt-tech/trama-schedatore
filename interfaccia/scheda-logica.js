// La logica pura della scheda nella pagina: che cosa è cambiato, testata, riepilogo della collocazione, navigazione.
// Funzioni pure: non modificano mai ciò che ricevono. Provate da prove/scheda-logica.test.ts (senza DOM).
const SchedaLogica = (() => {
  // Gli stessi nomi di NOMI_CAMPO (src/archivio/schede.ts): la prova li confronta.
  const NOMI = {
    titolo: 'Titolo', estremoRemoto: 'Estremo remoto', estremoRecente: 'Estremo recente', tipologiaDocumentaria: 'Tipologia documentaria', luogoConservazione: 'Luogo di conservazione',
    luogoProduzione: 'Luogo di produzione', regesto: 'Regesto', reati: 'Soggettario', persone: 'Persone citate', luoghi: 'Luoghi citati', lingue: 'Lingua', produttori: 'Soggetto produttore',
    note: 'Note libere', definizione: 'Definizione', supporto: 'Supporto', nonProcedimento: 'Opzioni della scheda', altraSegnatura: 'Altra segnatura', siglaBusta: 'Sigla della busta',
    siglaFascicolo: 'Sigla del fascicolo', serie: 'Serie', busta: 'Busta', fascicolo: 'Fascicolo', bustaSuffisso: 'Suffisso della busta', fascicoloSuffisso: 'Suffisso del fascicolo',
    titoloManuale: 'Titolo a mano', regestoManuale: 'Regesto a mano', dataNd: 'Estremo remoto: n.d.', nonConsultabile: 'Non consultabile', tortura: 'Tortura', sentenza: 'Sentenza',
    torturaEsaminata: 'Tortura esaminata', sentenzaEsaminata: 'Sentenza esaminata', reatoIgnoto: 'Reato ignoto', luogoIgnoto: 'Luogo ignoto', reatoTermini: 'Termini del soggettario', extra: 'Altri campi',
  };
  const ANNI = ['estremoRemoto', 'estremoRecente'], NUMERI = ['busta', 'fascicolo'];
  const LISTE = ['reati', 'persone', 'luoghi', 'lingue', 'produttori'];
  const BOOLEANI = ['nonProcedimento', 'titoloManuale', 'regestoManuale', 'dataNd', 'nonConsultabile', 'torturaEsaminata', 'sentenzaEsaminata', 'reatoIgnoto', 'luogoIgnoto'];
  const OGGETTI = ['reatoTermini', 'extra'];

  const voci = v => [...new Set((v ?? []).map(x => String(x).trim()).filter(Boolean))];
  const testoOVuoto = v => { if (v === null || v === undefined) return null; const t = String(v).trim(); return t === '' ? null : t; };
  const termini = o => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, voci(v)]).filter(([, v]) => v.length).sort(([a], [b]) => (a < b ? -1 : 1)));
  const extraPulito = o => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, String(v ?? '').trim()]).filter(([, v]) => v !== ''));
  const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // Il valore di un campo come lo capisce il salvataggio; `rigido` lancia sugli anni e sui numeri scritti male, altrimenti li lascia come testo (per sapere solo che sono cambiati).
  const normalizza = (k, v, rigido) => {
    if (ANNI.includes(k) || NUMERI.includes(k)) {
      const t = testoOVuoto(v); if (t === null) return null;
      if (typeof v === 'number') return v;
      if (/^\d{1,4}$/.test(t)) return Number(t);
      if (rigido) throw new Error(`${NOMI[k]}: «${t}» non è ${ANNI.includes(k) ? 'un anno' : 'un numero'}`);
      return t;
    }
    if (LISTE.includes(k)) return voci(v);
    if (BOOLEANI.includes(k)) return v === true;
    if (k === 'reatoTermini') return termini(v);
    if (k === 'extra') return extraPulito(v);
    return testoOVuoto(v);
  };

  // I campi dello stato che differiscono dall'originale, con il valore da salvare.
  const differenze = (stato, originale, rigido) => {
    const out = [];
    for (const k of Object.keys(stato)) {
      if (!(k in NOMI)) continue;
      const nuovo = normalizza(k, stato[k], rigido), vecchio = normalizza(k, originale?.[k], false);
      if (k === 'extra') {
        const parziale = {};
        for (const c of Object.keys(nuovo)) if (nuovo[c] !== vecchio[c]) parziale[c] = nuovo[c];
        for (const c of Object.keys(vecchio)) if (!(c in nuovo)) parziale[c] = '';
        if (Object.keys(parziale).length) out.push([k, parziale]);
      } else if (!uguali(nuovo, vecchio)) out.push([k, nuovo]);
    }
    return out;
  };
  const modificaDaStato = (stato, originale) => Object.fromEntries(differenze(stato, originale, true));
  const campiCambiati = (stato, originale) => differenze(stato, originale, false).map(([k]) => NOMI[k]);

  const etichetta = s => (!s || !s.id ? 'nuova' : `b.${s.busta ?? '?'}${s.bustaSuffisso ?? ''} f.${s.fascicolo ?? '?'}${s.fascicoloSuffisso ?? ''}`);

  // Archivio, fondo, produttore, conservazione, lingua e materiale: uguali al fascicolo precedente o diversi.
  const riepilogoCollocazione = (scheda, precedente) => {
    if (!precedente) return { uguale: true, diversi: [], testo: 'Primo fascicolo del fondo.' };
    const t = x => (Array.isArray(x) ? x : [x]).map(v => String(v ?? '').trim()).filter(Boolean).join(', ').toLowerCase();
    const gruppi = [['Archivio', ['archivio']], ['Fondo', ['fondo']], ['Produttore', ['produttori']], ['Conservazione', ['luogoConservazione']], ['Lingua', ['lingue']], ['Materiale', ['definizione', 'supporto']]];
    const diversi = gruppi.filter(([, cs]) => t(cs.map(c => (Array.isArray(scheda[c]) ? scheda[c].join(', ') : scheda[c]))) !== t(cs.map(c => (Array.isArray(precedente[c]) ? precedente[c].join(', ') : precedente[c])))).map(([n]) => n);
    const testo = !diversi.length ? `Uguali al fascicolo precedente (${etichetta(precedente)}).`
      : diversi.length === 1 ? '1 valore diverso dal precedente, evidenziato.' : `${diversi.length} valori diversi dal precedente, evidenziati.`;
    return { uguale: !diversi.length, diversi, testo };
  };

  const testata = (scheda, riga, posizione) => {
    const bozza = !scheda.id;
    return {
      segnatura: etichetta(scheda), completezza: `${riga.completezza} su 4`, barretta: riga.completezza,
      mancante: riga.mancanti.length ? `Manca: ${riga.mancanti.join(', ')}` : null,
      sottotitolo: bozza ? 'Bozza: non è ancora nel database' : `${scheda.fondo} · ${scheda.archivio}${posizione ? ` · scheda ${posizione.n} di ${posizione.di} nella busta` : ''}`,
      bozza,
    };
  };

  const etichetteBarra = sporco => (sporco ? { prossimo: 'Salva e prossimo', chiudi: 'Salva e chiudi' } : { prossimo: 'Prossimo', chiudi: 'Chiudi' });

  // La successiva con meno di 4 campi (non la corrente), poi dall'inizio.
  const prossimoIncompleto = (righe, correnteId) => {
    const i = righe.findIndex(r => r.id === correnteId);
    const ordine = [...righe.slice(i + 1), ...righe.slice(0, Math.max(i, 0))];
    return ordine.find(r => r.completezza < 4)?.id ?? null;
  };

  const annoDelPrecedente = (precedente, campo) => {
    const valore = precedente?.[campo] ?? null;
    return valore === null ? { valore: null, testo: null } : { valore, testo: `Usa ${valore} come il precedente (${etichetta(precedente)})` };
  };

  const messaggioSegnaturaOccupata = testo => ({ titolo: 'Non salvata', corpo: String(testo ?? '').trim() });

  return { NOMI, modificaDaStato, campiCambiati, riepilogoCollocazione, etichetta, testata, etichetteBarra, prossimoIncompleto, annoDelPrecedente, messaggioSegnaturaOccupata };
})();
