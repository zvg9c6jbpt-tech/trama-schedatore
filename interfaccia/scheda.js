// La maschera della scheda: testata, striscia della busta, collocazione e colonna «Contenuto e indicizzazione».
// La logica pura sta in scheda-logica.js e pillole-logica.js (provate a parte); qui c'è il disegno e il collegamento ai canali.
// Il DOM si costruisce con createElement e textContent: nessun testo arriva alla pagina senza passare di lì (o da esc).
const Scheda = (() => {
  const SL = SchedaLogica, PL = PilloleLogica;
  let H = null;
  const $ = id => H.$(id);
  const el = (tag, classe, testo) => { const e = document.createElement(tag); if (classe) e.className = classe; if (testo !== undefined && testo !== null) e.textContent = testo; return e; };
  const clone = o => JSON.parse(JSON.stringify(o));
  const chiave = s => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  const pulisciErrore = e => String(e?.message ?? e).replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');

  const EXTRA_REMOTO = 'Estremo remoto (data precisa)', EXTRA_RECENTE = 'Estremo recente (data precisa)';
  // Dove porta «Manca: …» della testata.
  const CAMPO_MANCANTE = { 'Persone o titolo': 'persone', 'Anno': 'estremoRemoto', 'Luogo': 'luoghi', 'Reato': 'reati' };

  const nuovoStato = () => ({ id: null, scheda: null, originale: null, righe: [], riga: null, posizione: null, precedente: null, voc: null, reg: null, storia: [], pillole: {}, giro: 0 });
  let st = nuovoStato();
  let giroApri = 0;
  const cacheVoc = new Map();

  const init = h => {
    H = h; $('s-form').addEventListener('submit', e => e.preventDefault());
    document.addEventListener('click', e => { const l = document.getElementById('s-altro-menu'); if (l && !l.hidden && !e.target.closest('.menu-altro')) chiudiMenu(); });
  };

  // ── stato ──
  const sporco = () => !!st.scheda && SL.campiCambiati(st.scheda, st.originale).length > 0;
  const stato = () => ({ id: st.id, sporco: sporco(), scheda: st.scheda, originale: st.originale, titoloManuale: !!st.scheda?.titoloManuale, regestoManuale: !!st.scheda?.regestoManuale });
  const puoiLasciare = () => !st.scheda || !sporco() || confirm('La scheda aperta ha modifiche non salvate. Scartarle?');

  async function vocabolari(fondoId) {
    const k = fondoId ?? '';
    if (!cacheVoc.has(k)) cacheVoc.set(k, await H.T.vocabolariScheda(fondoId));
    return cacheVoc.get(k);
  }

  // Il fascicolo precedente: nella stessa busta, quello con il numero subito minore.
  function trovaPrecedente(s, righe) {
    if (!s.busta || !s.fascicolo) return null;
    const prima = righe.filter(x => x.busta === s.busta && (x.bustaSuffisso ?? '') === (s.bustaSuffisso ?? '') && x.fascicolo != null && x.fascicolo < s.fascicolo);
    return prima.sort((a, b) => b.fascicolo - a.fascicolo)[0] ?? null;
  }

  async function apri(id, righe, nuova = true) {
    if (id !== st.id && !puoiLasciare()) return;
    const mio = ++giroApri;
    if (nuova) H.messaggio('');
    const [s, reg, storia] = await Promise.all([H.T.scheda(id), H.T.registroScheda(id), H.T.storiaScheda(id)]);
    if (!s) throw new Error('Scheda non trovata');
    const voc = await vocabolari(s.fondoId);
    const rigaPrec = trovaPrecedente(s, righe);
    const precedente = rigaPrec ? await H.T.scheda(rigaPrec.id) : null;
    if (mio !== giroApri) return;                                   // un'altra apertura è partita nel frattempo
    const stessa = righe.filter(x => x.busta === s.busta), qui = stessa.findIndex(x => x.id === id);
    st = { ...nuovoStato(), id, scheda: clone(s), originale: clone(s), righe, riga: righe.find(x => x.id === id) ?? { completezza: 0, mancanti: [] },
      posizione: qui >= 0 ? { n: qui + 1, di: stessa.length } : null, precedente, voc, reg, storia };
    monta();
  }

  // Cancella tutto: la pagina chiude la scheda.
  function azzera() {
    st = nuovoStato(); ++giroApri;
    const f = $('s-form'); f.hidden = true; f.textContent = ''; delete f.dataset.id; $('s-vuota').hidden = false;
  }

  const SCHELETRO = `<header class="testata" id="s-testata"></header>
<div id="s-striscia"></div>
<div class="corpo">
  <section class="colloca" id="s-colloca" aria-label="Collocazione e soggetti"></section>
  <div class="s-colonne">
    <section class="s-col" id="s-col-contenuto" aria-label="Contenuto e indicizzazione"></section>
    <section class="s-col" id="s-col-titolo" aria-label="Titolo, regesto e note"></section>
  </div>
  <div id="s-extra">
    <details class="storia" id="s-altri"></details>
    <details class="storia" id="s-storia"></details>
    <div id="s-importazione"></div>
  </div>
</div>
<div class="fondo-scheda" id="s-fondo">
  <div id="s-errore" class="riquadro-errore" role="alert" hidden></div>
  <div id="s-conferma" class="riquadro-conferma" role="alertdialog" aria-label="Conferma" hidden></div>
  <div id="s-avvisi" class="riquadro-avviso" role="status" hidden></div>
</div>
<dialog id="s-d30" aria-labelledby="s-d30-titolo">
  <h3 id="s-d30-titolo">Due estremi uguali</h3>
  <p id="s-d30-testo"></p>
  <p>Tolgo l'estremo recente?</p>
  <p class="sotto">Se lo tieni, la scheda si salva com'è.</p>
  <div class="conferma-azioni"><button type="button" class="secondario" id="s-d30-no">No, tieni tutti e due</button><button type="button" id="s-d30-si">Sì, togli il recente</button></div>
</dialog>`;

  function monta() {
    const f = $('s-form'); f.hidden = false; $('s-vuota').hidden = true;
    if (st.id) f.dataset.id = st.id; else delete f.dataset.id;
    f.innerHTML = SCHELETRO;
    st.pillole = {}; for (const k of Object.keys(areeTesto)) delete areeTesto[k];
    disegnaTestata(); disegnaStriscia(); disegnaCollocazione(); disegnaContenuto(); disegnaTitolo(); disegnaAltri(); disegnaStoria(); disegnaImportazione(); disegnaBarra();
    $('s-elenco').querySelectorAll('.rg').forEach(t => t.classList.toggle('attiva', !!st.id && t.dataset.id === st.id));
    $('s-elenco').querySelector('.rg.attiva')?.scrollIntoView({ block: 'nearest' });
  }

  // Un campo qualunque è cambiato: la barra, il titolo in testata e il riepilogo seguono.
  function cambiato(campi = []) {
    aggiornaBarra(); aggiornaRiepilogo(); aggiornaTitoloTestata();
    if (dopoCambio) dopoCambio(campi);
  }
  let dopoCambio = null;

  // ── testata ──
  function disegnaTestata() {
    const t = $('s-testata'); t.textContent = '';
    const s = st.scheda, th = SL.testata(s, st.riga, st.posizione);
    t.append(el('span', 'et', th.segnatura));
    const h2 = el('h2', null, s.titolo || '(senza titolo)'); h2.id = 's-testata-titolo'; t.append(h2);
    if (!th.bozza) {
      const c = el('span', 'completezza');
      const barra = el('span', 'barretta'); barra.setAttribute('role', 'img'); barra.setAttribute('aria-label', th.completezza);
      for (let i = 0; i < 4; i++) barra.append(el('i', i < th.barretta ? 'pieno' : ''));
      c.append(barra, el('b', null, th.completezza)); t.append(c);
      if (st.riga.mancanti.length) {
        const m = el('span', 'manca', 'Manca: ');
        st.riga.mancanti.forEach((nome, i) => {
          const b = el('button', 'link', nome); b.type = 'button'; b.addEventListener('click', () => vaiAlCampo(CAMPO_MANCANTE[nome] ?? nome));
          m.append(i ? ', ' : '', b);
        });
        t.append(m);
      }
    }
    t.append(el('small', null, th.sottotitolo));
    const an = st.id ? H.anomalie(st.id) : [];
    if (an.length) { const q = el('span', 'anomalie'); an.forEach(x => q.insertAdjacentHTML('beforeend', H.bollo('decidere', x) + ' ')); t.append(q); }
  }
  const aggiornaTitoloTestata = () => { const h = $('s-testata-titolo'); if (h) h.textContent = st.scheda.titolo || '(senza titolo)'; };

  // ── striscia della busta ──
  function disegnaStriscia() {
    const c = $('s-striscia'); c.textContent = '';
    if (!st.id) return;
    const stessa = st.righe.filter(x => x.busta === st.scheda.busta);
    if (stessa.length < 2 || stessa.length > 400) return;
    const g = el('div', 'striscia'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', `Schede della busta ${st.scheda.busta}`);
    stessa.forEach((x, k) => {
      const b = el('button', x.id === st.id ? 'qui' : H.anomalie(x.id).length ? 'an' : ''); b.type = 'button';
      b.title = `f.${x.fascicolo ?? '?'} · ${x.titolo ?? ''}`; b.setAttribute('aria-label', `Scheda ${k + 1}, fascicolo ${x.fascicolo ?? '?'}${x.id === st.id ? ', aperta' : H.anomalie(x.id).length ? ', con anomalie' : ''}`);
      b.addEventListener('click', H.guarda(() => apri(x.id, st.righe))); g.append(b);
    });
    c.append(g);
  }

  // ── campi: costruttori ──
  const scrivi = (nome, valore) => { st.scheda[nome] = valore; };
  function campoTesto(nome, etichetta, opzioni = {}) {
    const l = el('label', opzioni.classe); l.append(el('span', null, etichetta));
    const i = el('input', opzioni.mono ? 'mono' : ''); i.type = 'text'; i.name = nome; i.value = st.scheda[nome] ?? '';
    if (opzioni.numerico) i.inputMode = 'numeric';
    i.addEventListener('input', () => { scrivi(nome, i.value); cambiato([nome]); });
    l.append(i); return l;
  }
  function interruttore(nome, etichetta, nota) {
    const l = el('label', 'spunta'); const i = el('input'); i.type = 'checkbox'; i.name = nome; i.checked = !!st.scheda[nome];
    i.addEventListener('change', () => { scrivi(nome, i.checked); cambiato([nome]); });
    l.append(i, el('span', null, etichetta)); if (nota) l.append(el('small', null, nota)); return l;
  }
  function riga(nome, ...contenuto) { const r = el('div', 'cp'); r.dataset.campo = nome; r.append(el('span', 'nome', nome)); r.append(...contenuto); return r; }

  // Il riquadro «da decidere» sotto un gruppo di pillole: ammetti per il fondo o sostituisci.
  function riquadroDaDecidere(campoVoc, vocabolario, ref) {
    const box = el('div', 'da-decidere-box'); box.hidden = true; box.setAttribute('aria-live', 'polite');
    const disegna = lista => {
      box.textContent = ''; box.hidden = !lista.length; if (!lista.length) return;
      for (const x of lista) {
        const r = el('div', 'dd-riga');
        r.append(el('p', null, `«${x.voce}» non è ${vocabolario}.${x.stato === 'vicino' && x.forma ? ` Forse intendevi: ${x.forma}.` : ''}`));
        const az = el('div', 'dd-azioni');
        const am = el('button', 'secondario', 'Ammetti per questo fondo'); am.type = 'button';
        am.addEventListener('click', H.guarda(async () => {
          if (!st.scheda.fondoId) throw new Error('La scheda non è in un fondo.');
          await H.T.vocabolarioDecidi(st.scheda.fondoId, campoVoc, x.voce, 'ammetti'); H.messaggio(`«${x.voce}» ammessa per questo fondo.`); await ref().ricontrolla();
        }));
        const so = el('button', 'secondario', 'Sostituisci con…'); so.type = 'button';
        so.addEventListener('click', () => {
          const c = el('input', 'dd-campo'); c.type = 'text'; c.value = x.stato === 'vicino' && x.forma ? x.forma : ''; c.setAttribute('aria-label', `Al posto di «${x.voce}»`);
          const ok = el('button', null, 'Sostituisci'); ok.type = 'button'; const no = el('button', 'secondario', 'Annulla'); no.type = 'button';
          const fatto = () => { const v = c.value.trim(); if (v) { const p = ref(); p.imposta(PL.modificaVoce(p.valori(), x.voce, v)); p.chiudiInSospeso(); st.scheda[ref.campo] = ref().valori(); cambiato([ref.campo]); } else disegna(lista); };
          ok.addEventListener('click', fatto); no.addEventListener('click', () => disegna(lista));
          c.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); fatto(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); disegna(lista); } });
          az.replaceChildren(c, ok, no); c.focus(); c.select();
        });
        az.append(am, so); r.append(az); box.append(r);
      }
      box.append(el('p', 'sotto', 'La scheda si salva lo stesso; Qualità la elenca fra le voci da decidere.'));
    };
    return { box, disegna };
  }

  // Un gruppo di pillole legato a un campo-elenco della scheda.
  function gruppo(nome, etichetta, o) {
    const cont = el('div', 'gruppo-pillole'); const campo = o.campo ?? nome;
    const ref = () => st.pillole[nome]; ref.campo = campo;
    const dd = o.campoVoc ? riquadroDaDecidere(o.campoVoc, o.dove, ref) : null;
    const tutte = {
      nome, etichetta, modo: o.modo, vocabolario: o.vocabolario ?? [], selezionate: o.singolo ? (st.scheda[campo] ? [st.scheda[campo]] : []) : [...(st.scheda[campo] ?? [])],
      autocorreggi: o.autocorreggi ?? false, suggerimento: o.suggerimento, colori: o.colori,
      classifica: o.campoVoc ? voci => H.T.classificaVoci(st.scheda.fondoId, o.campoVoc, voci) : undefined,
      allaClassificazione: dd ? dd.disegna : undefined,
      alCambio: v => {
        if (o.singolo) {                                           // una sola voce: quella appena accesa vince
          const prima = st.scheda[campo];
          const nuovo = v.find(x => chiave(x) !== chiave(prima)) ?? v[0] ?? null;
          if (v.length > 1 || (nuovo && v[0] !== nuovo)) st.pillole[nome].imposta(nuovo ? [nuovo] : []);
          scrivi(campo, nuovo); cambiato([campo]);
        } else { scrivi(campo, v); if (o.allaModifica) o.allaModifica(v); cambiato([campo]); }
      },
    };
    cont.dataset.gruppo = nome;
    st.pillole[nome] = Pillole.crea(cont, tutte);
    if (dd) cont.append(dd.box);
    return cont;
  }

  // ── collocazione ──
  function disegnaCollocazione() {
    const c = $('s-colloca'); c.textContent = '';
    const testa = el('div', 'colloca-testa'); testa.append(el('h3', null, 'Collocazione e soggetti'));
    const mod = el('button', 'secondario', 'modifica ✎'); mod.type = 'button'; mod.id = 's-colloca-modifica'; mod.setAttribute('aria-expanded', 'false'); mod.setAttribute('aria-controls', 's-colloca-campi');
    testa.append(mod); c.append(testa);
    const dl = el('dl', 'riepilogo'); dl.id = 's-riepilogo'; c.append(dl);
    const testo = el('p', 'riepilogo-testo'); testo.id = 's-riepilogo-testo'; c.append(testo);
    // busta e fascicolo sono sempre in vista: sono la segnatura
    const seg = el('div', 'colloca-segnatura');
    seg.append(campoTesto('busta', 'Busta', { mono: true, numerico: true }), campoTesto('bustaSuffisso', 'Suffisso', { mono: true }),
      campoTesto('fascicolo', 'Fascicolo', { mono: true, numerico: true }), campoTesto('fascicoloSuffisso', 'Suffisso', { mono: true }));
    c.append(seg);
    const campi = el('div', 'colloca-campi'); campi.id = 's-colloca-campi'; campi.hidden = true;
    const voc = st.voc;
    campi.append(riga('Produttore', gruppo('produttori', 'Soggetto produttore', { modo: 'libero', autocorreggi: true, suggerimento: 'Un ente, per esempio «Inquisizione di Napoli»' }),
      el('small', 'sotto', 'Un ente, per esempio «Inquisizione di Napoli».')));
    campi.append(riga('Conservazione', campoTesto('luogoConservazione', 'Luogo di conservazione')));
    campi.append(riga('Lingua', gruppo('lingue', 'Lingua', { modo: 'tutte', vocabolario: voc.lingue })));
    campi.append(riga('Materiale', scelta('definizione', 'Definizione', voc.definizioni), scelta('supporto', 'Supporto', voc.supporti)));
    c.append(campi);
    const apriCampi = aperto => { campi.hidden = !aperto; mod.setAttribute('aria-expanded', String(aperto)); mod.textContent = aperto ? 'chiudi ✎' : 'modifica ✎'; };
    mod.addEventListener('click', () => apriCampi(campi.hidden));
    apriCampi(!st.id);                                             // una scheda nuova ha bisogno del produttore: i campi sono già aperti
    aggiornaRiepilogo();
  }
  function scelta(nome, etichetta, elenco) {
    const l = el('label'); l.append(el('span', null, etichetta));
    const s = el('select'); s.name = nome;
    const attuale = st.scheda[nome] ?? '';
    const opzioni = ['', ...elenco, ...(attuale && !elenco.some(x => chiave(x) === chiave(attuale)) ? [attuale] : [])];
    for (const o of opzioni) { const op = el('option', null, o === '' ? '(non indicato)' : o); op.value = o; s.append(op); }
    s.value = attuale; s.addEventListener('change', () => { scrivi(nome, s.value || null); cambiato([nome]); });
    l.append(s); return l;
  }
  function aggiornaRiepilogo() {
    const dl = $('s-riepilogo'); if (!dl) return;
    const s = st.scheda, r = SL.riepilogoCollocazione(s, st.precedente);
    const valori = [['Archivio', s.archivio], ['Fondo', s.fondo], ['Produttore', (s.produttori ?? []).join('; ')], ['Conservazione', s.luogoConservazione], ['Lingua', (s.lingue ?? []).join(', ')],
      ['Materiale', [s.definizione, s.supporto].filter(Boolean).join(', ')]];
    dl.textContent = '';
    for (const [n, v] of valori) {
      const d = el('div', r.diversi.includes(n) ? 'diverso' : ''); d.append(el('dt', null, n)); const dd = el('dd', null, v || '—');
      if (r.diversi.includes(n)) dd.append(' ', el('span', 'parola-diverso', 'diverso'));
      d.append(dd); dl.append(d);
    }
    for (const [n, tipo, voci] of [['Reati', 'reato', s.reati ?? []], ['Luoghi', 'luogo', s.luoghi ?? []]]) {
      const d = el('div'); d.append(el('dt', null, n)); const dd = el('dd', 'chips');
      if (!voci.length) dd.textContent = '—';
      for (const v of voci) { const c = ColoriLogica.colore(tipo, v); const x = el('span', 'chip colorata', v); x.style.setProperty('--c-chiaro', c[0]); x.style.setProperty('--c-scuro', c[1]); dd.append(x); }
      d.append(dd); dl.append(d);
    }
    $('s-riepilogo-testo').textContent = st.id ? r.testo : '';
  }

  // ── colonna «Contenuto e indicizzazione» ──
  const ANNI = [['estremoRemoto', 'Estremo remoto', EXTRA_REMOTO], ['estremoRecente', 'Estremo recente', EXTRA_RECENTE]];
  function disegnaContenuto() {
    const c = $('s-col-contenuto'); c.textContent = ''; const voc = st.voc;
    c.append(el('h3', null, 'Contenuto e indicizzazione'));
    c.append(estremi());
    c.append(riga('Tipologia documentaria', gruppo('tipologia', 'Tipologia documentaria', { modo: 'tutte', vocabolario: voc.tipologie, campo: 'tipologiaDocumentaria', singolo: true, campoVoc: 'tipologia_documentaria', dove: 'nell\'elenco delle tipologie' })));
    c.append(riga('Persone citate', gruppo('persone', 'Persone citate', { modo: 'libero', autocorreggi: true, suggerimento: 'Scrivi «Cognome, Nome» e premi ; o Invio' })));
    const reati = riga('Reato (Soggettario)', gruppo('reati', 'Reato (Soggettario)', { modo: 'tutte', vocabolario: voc.reati.map(x => x.classe), campoVoc: 'reato', colori: 'reato', dove: 'nel Soggettario', allaModifica: () => { potaTermini(); disegnaTermini(); } }));
    const termini = el('div', 'termini'); termini.id = 's-termini'; reati.append(termini); c.append(reati);
    c.append(riga('Luoghi citati', gruppo('luoghi', 'Luoghi citati', { modo: 'rapidi', vocabolario: voc.luoghiRapidi, autocorreggi: 'luogo', campoVoc: 'luogo', colori: 'luogo', dove: 'nell\'elenco dei luoghi' })));
    c.append(segnalazioni(), dataTopica());
    disegnaTermini();
  }
  function potaTermini() { st.scheda.reatoTermini = PL.terminiValidi(st.scheda.reatoTermini ?? {}, st.scheda.reati); }
  function disegnaTermini() {
    const t = $('s-termini'); if (!t) return; t.textContent = '';
    for (const { classe, termini } of PL.terminiVisibili(st.scheda.reati, st.voc.reati)) {
      if (!termini.length) continue;
      const f = el('fieldset', 'termini-classe'); f.append(el('legend', null, `Termini del tesauro per «${classe}»`));
      for (const termine of termini) {
        const l = el('label', 'spunta'); const i = el('input'); i.type = 'checkbox';
        i.checked = (st.scheda.reatoTermini?.[classe] ?? []).some(x => chiave(x) === chiave(termine));
        i.addEventListener('change', () => {
          const attuali = (st.scheda.reatoTermini?.[classe] ?? []).filter(x => chiave(x) !== chiave(termine));
          st.scheda.reatoTermini = { ...st.scheda.reatoTermini, [classe]: i.checked ? [...attuali, termine] : attuali };
          cambiato(['reatoTermini']);
        });
        l.append(i, el('span', null, termine)); f.append(l);
      }
      t.append(f);
    }
  }

  function estremi() {
    const box = el('div', 'cp estremi'); box.dataset.campo = 'Estremi cronologici'; box.append(el('span', 'nome', 'Estremi cronologici'));
    const corpo = el('div', 'estremi-corpo');
    const riga1 = el('div', 'insieme');
    const campiAnno = {};
    for (const [nome, etichetta] of ANNI) {
      const l = campoTesto(nome, etichetta, { mono: true, numerico: true }); campiAnno[nome] = l.querySelector('input'); riga1.append(l);
    }
    const nd = interruttore('dataNd', 'n.d.', 'la fonte non dà la data'); riga1.append(nd); corpo.append(riga1);
    const sugg = el('div', 'suggerimenti-anno');
    const bottoni = {};
    for (const [nome, , ] of ANNI) {
      const b = el('button', 'link'); b.type = 'button'; b.hidden = true;
      b.addEventListener('click', () => { const a = SL.annoDelPrecedente(st.precedente, nome); if (a.valore !== null) { campiAnno[nome].value = String(a.valore); scrivi(nome, String(a.valore)); cambiato([nome]); campiAnno[nome].focus(); } });
      bottoni[nome] = b; sugg.append(b);
    }
    corpo.append(sugg);
    const evidenzia = () => {
      const manca = (st.scheda.estremoRemoto === null || String(st.scheda.estremoRemoto ?? '').trim() === '') && !st.scheda.dataNd;
      campiAnno.estremoRemoto.classList.toggle('da-compilare', manca);
      for (const [nome] of ANNI) {
        const vuoto = String(st.scheda[nome] ?? '').trim() === '', a = SL.annoDelPrecedente(st.precedente, nome);
        bottoni[nome].hidden = !(vuoto && !st.scheda.dataNd && a.testo); bottoni[nome].textContent = a.testo ?? '';
      }
    };
    corpo.addEventListener('input', evidenzia); corpo.addEventListener('change', evidenzia); evidenzia();
    const d = el('details', 'ripiegato'); d.append(el('summary', null, 'Aggiungi mese e giorno (facoltativo)'));
    const prec = el('div', 'insieme');
    for (const [, etichetta, chiaveExtra] of ANNI) {
      const l = el('label'); l.append(el('span', null, `${etichetta}: data precisa`)); const i = el('input'); i.type = 'text'; i.placeholder = 'per esempio «12 marzo 1623»';
      const importata = `${etichetta} data precisa`;                 // la chiave con cui l'importazione ha scritto la stessa data: si legge, non si riscrive
      i.value = st.scheda.extra?.[chiaveExtra] ?? st.scheda.extra?.[importata] ?? '';
      i.addEventListener('input', () => { st.scheda.extra = { ...st.scheda.extra, [chiaveExtra]: i.value, ...(i.value.trim() === '' && importata in (st.scheda.extra ?? {}) ? { [importata]: '' } : {}) }; cambiato(['extra']); }); l.append(i); prec.append(l);
    }
    d.append(prec); d.open = ANNI.some(([, e, k]) => (st.scheda.extra?.[k] ?? st.scheda.extra?.[`${e} data precisa`] ?? '').trim() !== ''); corpo.append(d);
    box.append(corpo); return box;
  }

  function segnalazioni() {
    const s = st.scheda;
    const d = el('details', 'ripiegato segnalazioni');
    const accese = ['reatoIgnoto', 'luogoIgnoto', 'nonProcedimento'].filter(k => s[k]).length + (s.identitaImputatoDubbia ? 1 : 0);
    const sm = el('summary', null, `Segnalazioni sulla fonte · ${accese ? `${accese} accese` : 'nessuna accesa'}`); d.append(sm);
    d.append(interruttore('reatoIgnoto', 'Reato ignoto'), interruttore('luogoIgnoto', 'Luogo ignoto'), interruttore('nonProcedimento', 'Non è un procedimento'));
    if (s.identitaImputatoDubbia) d.append(el('p', 'sotto', 'Identità dell\'imputato dubbia: segnalata nel foglio, da qui non si cambia.'));
    d.open = accese > 0;
    d.addEventListener('change', () => { const n = ['reatoIgnoto', 'luogoIgnoto', 'nonProcedimento'].filter(k => st.scheda[k]).length + (s.identitaImputatoDubbia ? 1 : 0); sm.textContent = `Segnalazioni sulla fonte · ${n ? `${n} accese` : 'nessuna accesa'}`; });
    return d;
  }

  // La data topica è, di norma, la città del soggetto produttore («Inquisizione di Capua» → Capua).
  const cittaDelProduttore = () => { const p = (st.scheda.produttori ?? [])[0]; const m = p && /\sdi\s+([^,;]+)$/i.exec(p.trim()); return m ? m[1].trim() : null; };
  function dataTopica() {
    const d = el('div', 'cp data-topica'); d.dataset.campo = 'Data topica'; d.append(el('span', 'nome', 'Data topica'));
    const corpo = el('div'); d.append(corpo);
    const disegna = () => {
      corpo.textContent = ''; const v = (st.scheda.luogoProduzione ?? '').trim(), citta = cittaDelProduttore();
      const r = el('p', 'riga-topica');
      r.append(v ? `${v}${citta && chiave(citta) === chiave(v) ? ' (dal soggetto produttore)' : ' (scelta a mano)'}` : 'non indicata');
      const cambia = el('button', 'link', 'Cambia'); cambia.type = 'button'; r.append(' ', cambia);
      if (!v && citta) { const u = el('button', 'link', `Usa ${citta} (dal soggetto produttore)`); u.type = 'button'; u.addEventListener('click', () => { scrivi('luogoProduzione', citta); cambiato(['luogoProduzione']); disegna(); }); r.append(' ', u); }
      corpo.append(r);
      cambia.addEventListener('click', () => {
        const i = el('input'); i.type = 'text'; i.name = 'luogoProduzione'; i.value = st.scheda.luogoProduzione ?? ''; i.setAttribute('aria-label', 'Data topica');
        i.addEventListener('input', e => { if (String(e.inputType ?? '').startsWith('insert')) { const n = PL.autocorreggi(i.value, { luogo: true }); if (n !== i.value) { i.value = n; i.setSelectionRange(n.length, n.length); } } scrivi('luogoProduzione', i.value); cambiato(['luogoProduzione']); });
        i.addEventListener('blur', disegna); i.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); disegna(); } });
        corpo.replaceChildren(i); i.focus();
      });
    };
    disegna(); return d;
  }


  // ── conferma in linea (sopra la barra), mai una finestra ──
  let confermaAperta = null;
  function conferma(testo, si, no = 'Lascia com\'è') {
    confermaAperta?.(false);
    return new Promise(ris => {
      const c = $('s-conferma'); c.textContent = ''; c.hidden = false;
      const chiudi = v => { if (confermaAperta !== chiudi) return; confermaAperta = null; c.hidden = true; c.textContent = ''; ris(v); };
      confermaAperta = chiudi;
      const az = el('div', 'conferma-azioni'); const bs = el('button', null, si), bn = el('button', 'secondario', no); bs.type = 'button'; bn.type = 'button';
      bs.addEventListener('click', () => chiudi(true)); bn.addEventListener('click', () => chiudi(false));
      c.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudi(false); } };
      az.append(bs, bn); c.append(el('p', null, testo), az); bn.focus();
    });
  }

  // ── composizione di titolo e regesto ──
  const COMPONE = ['tipologiaDocumentaria', 'persone', 'reati', 'luoghi', 'tortura', 'sentenza', 'torturaEsaminata', 'sentenzaEsaminata', 'reatoIgnoto', 'luogoIgnoto', 'nonProcedimento'];
  const areeTesto = {};
  let timer = null, giroComp = 0;
  const datiComposizione = () => { const s = st.scheda; return {
    tipologiaDocumentaria: s.tipologiaDocumentaria ?? null, tipoTitolo: s.tipoTitolo ?? null, connettore: s.connettore ?? null, imputati: s.imputati ?? [],
    persone: s.persone ?? [], reati: s.reati ?? [], luoghi: s.luoghi ?? [], tortura: s.tortura ?? 'n.d.', sentenza: s.sentenza ?? 'n.d.',
    identitaImputatoDubbia: !!s.identitaImputatoDubbia, imputatiEsaminati: !!s.imputatiEsaminati, reatoIgnoto: !!s.reatoIgnoto, luogoIgnoto: !!s.luogoIgnoto, nonProcedimento: !!s.nonProcedimento,
    titolo: s.titolo ?? null, regesto: s.regesto ?? null, titoloManuale: !!s.titoloManuale, regestoManuale: !!s.regestoManuale }; };
  const mostraTesto = nome => { if (areeTesto[nome]) areeTesto[nome].value = st.scheda[nome] ?? ''; };
  dopoCambio = campi => { if (campi.some(c => COMPONE.includes(c))) { clearTimeout(timer); timer = setTimeout(H.guarda(() => ricomponi(false)), 150); } };
  // Riscrive titolo e regesto che non sono «scritti a mano»; un testo scritto a mano non si tocca mai.
  async function ricomponi(forza = false) {
    clearTimeout(timer);
    const s = st.scheda; if (!s) return;
    const mio = ++giroComp;
    const r = await H.T.componiScheda(datiComposizione(), forza);
    if (mio !== giroComp || st.scheda !== s) return;                  // una risposta in ritardo, o di un'altra scheda, non vale
    let cambia = false;
    for (const nome of ['titolo', 'regesto']) if (!s[nome + 'Manuale'] && r[nome] !== null && r[nome] !== s[nome]) { s[nome] = r[nome]; mostraTesto(nome); cambia = true; }
    if (cambia) cambiato([]);
  }

  const statoEsame = (valore, esaminata) => {
    const v = String(valore ?? '').toLowerCase().trim();
    if (v === 'sì' || v === 'si') return { simbolo: '●', testo: 'Sì' };
    if (v === 'no') return { simbolo: '✕', testo: 'No' };
    return esaminata ? { simbolo: '◐', testo: 'Esaminata: la fonte tace' } : { simbolo: '○', testo: 'Da esaminare' };
  };

  // ── colonna «Titolo, regesto e note» ──
  function testoComposto(nome, etichetta, altro) {
    const s = st.scheda, flag = nome + 'Manuale';
    const r = el('div', 'cp testo-composto'); r.dataset.campo = etichetta; r.append(el('span', 'nome', etichetta));
    const corpo = el('div'); r.append(corpo);
    const testa = el('div', 'composto-testa');
    const parola = el('span', 'composto-stato'); testa.append(parola);
    const sw = el('div', 'segmenti commutatore'); sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', `${etichetta}: come si scrive`);
    const bAuto = el('button', 'secondario', 'Testo automatico'), bMano = el('button', 'secondario', 'Scritto a mano'); bAuto.type = 'button'; bMano.type = 'button';
    sw.append(bAuto, bMano); testa.append(sw); corpo.append(testa);
    const t = el('textarea'); t.name = nome; t.rows = nome === 'regesto' ? 3 : 2; t.value = s[nome] ?? ''; areeTesto[nome] = t;
    t.addEventListener('input', () => { s[nome] = t.value; cambiato([nome]); });
    corpo.append(t);
    const nota = el('small', 'sotto'); corpo.append(nota);
    const extra = el('div', 'composto-extra'); corpo.append(extra);
    const mostra = () => {
      const mano = !!s[flag];
      parola.textContent = mano ? 'scritto a mano' : 'composto'; parola.classList.toggle('composto', !mano);
      bAuto.setAttribute('aria-pressed', String(!mano)); bMano.setAttribute('aria-pressed', String(mano)); t.readOnly = !mano;
      nota.textContent = mano ? '' : 'Si ricompone da solo; per scriverlo tu scegli «Scritto a mano».';
      extra.textContent = ''; altro(extra, mano);
    };
    bMano.addEventListener('click', () => { if (s[flag]) return; s[flag] = true; mostra(); cambiato([flag]); t.focus(); });
    bAuto.addEventListener('click', H.guarda(async () => {
      if (!s[flag]) return;
      const prova = await H.T.componiScheda({ ...datiComposizione(), [flag]: false }, true);
      if (st.scheda !== s) return;
      const nuovo = prova[nome];
      if (nuovo !== null && nuovo !== (s[nome] ?? '') && (s[nome] ?? '').trim() !== '' && !(await conferma(`Il testo scritto a mano sarà sostituito da: «${nuovo}»`, 'Sostituisci', 'Tieni il mio'))) return;
      s[flag] = false; if (nuovo !== null) { s[nome] = nuovo; t.value = nuovo; }
      mostra(); cambiato([flag, nome]);
    }));
    mostra(); return r;
  }
  function estraiDalTitolo(box) {
    const b = el('button', 'secondario', 'Estrai dal titolo →'); b.type = 'button'; const pannello = el('div', 'estrai'); pannello.id = 's-estrai'; pannello.setAttribute('aria-live', 'polite');
    b.addEventListener('click', H.guarda(async () => {
      const p = await H.T.estraiDalTitolo(st.scheda.titolo ?? null);
      pannello.textContent = '';
      const voci = [...p.persone.filter(x => !(st.scheda.persone ?? []).some(y => chiave(y) === chiave(x))).map(x => ['persone', 'Persona', x]),
        ...(p.luogo && !(st.scheda.luoghi ?? []).some(y => chiave(y) === chiave(p.luogo)) ? [['luoghi', 'Luogo', p.luogo]] : [])];
      if (!voci.length && !p.identitaDubbia) pannello.append(el('p', null, 'Dal titolo non ricavo niente di nuovo.'));
      for (const [gruppoNome, tipo, valore] of voci) {
        const r = el('div', 'estrai-riga'); r.append(el('span', null, `${tipo}: «${valore}»`));
        const a = el('button', 'secondario', 'Aggiungi'); a.type = 'button'; a.addEventListener('click', () => { st.pillole[gruppoNome].metti(valore); r.remove(); }); r.append(a); pannello.append(r);
      }
      if (p.identitaDubbia) pannello.append(el('p', 'sotto', 'Il titolo fa pensare a un\'identità dubbia: da segnalare nel foglio, da qui non si cambia.'));
      const c = el('button', 'secondario', 'Chiudi'); c.type = 'button'; c.addEventListener('click', () => pannello.replaceChildren()); pannello.append(c);
    }));
    box.append(b, pannello);
  }
  function disegnaTitolo() {
    const c = $('s-col-titolo'); c.textContent = ''; const s = st.scheda;
    c.append(el('h3', null, 'Titolo, regesto e note'));
    c.append(testoComposto('titolo', 'Titolo', (box, mano) => { if (mano) estraiDalTitolo(box); }));
    c.append(testoComposto('regesto', 'Regesto', box => {
      const b = el('button', 'secondario', 'Ricomponi dai campi'); b.type = 'button';
      b.addEventListener('click', H.guarda(async () => {
        const r = await H.T.componiScheda({ ...datiComposizione(), regestoManuale: false }, true); if (st.scheda !== s) return;
        if (r.regesto === null) { H.messaggio('Con i campi di adesso non si può comporre il regesto.', true); return; }
        if (s.regestoManuale && (s.regesto ?? '').trim() && r.regesto !== s.regesto && !(await conferma(`Il regesto scritto a mano sarà sostituito da: «${r.regesto}»`, 'Sostituisci', 'Tieni il mio'))) return;
        s.regestoManuale = false; s.regesto = r.regesto; disegnaTitolo(); cambiato(['regestoManuale', 'regesto']);
      }));
      box.append(b);
    }));
    c.append(torturaSentenza());
    const q = el('div', 'cp'); q.dataset.campo = 'Etichette rapide'; q.append(el('span', 'nome', 'Etichette rapide'));
    const gq = el('div', 'pillole-riga');
    const nc = el('button', 'pillola'); nc.type = 'button'; nc.name = 'nonConsultabile';
    const aggNc = () => { nc.setAttribute('aria-pressed', String(!!s.nonConsultabile)); nc.classList.toggle('accesa', !!s.nonConsultabile); nc.textContent = s.nonConsultabile ? 'Non consultabile ✓' : 'Non consultabile'; };
    nc.addEventListener('click', () => { s.nonConsultabile = !s.nonConsultabile; aggNc(); cambiato(['nonConsultabile']); }); aggNc();
    const FRASE = 'Pessimo stato di conservazione';
    const ps = el('button', 'pillola', FRASE); ps.type = 'button';
    ps.addEventListener('click', () => {
      const v = (s.note ?? '').replace(/\s+$/, ''); if (chiave(v).includes(chiave(FRASE))) { H.messaggio('La frase è già nelle note.'); return; }
      s.note = v ? v + (/[.;:]$/.test(v) ? ' ' : '. ') + FRASE + '.' : FRASE + '.';
      const n = $('s-form').querySelector('[name="note"]'); if (n) n.value = s.note; cambiato(['note']);
    });
    gq.append(nc, ps); q.append(gq); c.append(q);
    const note = el('label', 'cp'); note.dataset.campo = 'Note libere'; note.append(el('span', 'nome', 'Note libere'));
    const nt = el('textarea'); nt.name = 'note'; nt.rows = 3; nt.value = s.note ?? ''; nt.addEventListener('input', () => { s.note = nt.value; cambiato(['note']); });
    note.append(nt); c.append(note);
    ripristinaTesto = nome => { if (nome === 'titolo' || nome === 'regesto') { s[nome + 'Manuale'] = true; disegnaTitolo(); } };
  }

  function torturaSentenza() {
    const s = st.scheda;
    const d = el('details', 'ripiegato tortura-sentenza'); const sm = el('summary'); d.append(sm);
    const riassunto = () => { sm.textContent = `Tortura e sentenza · ${s.tortura ?? 'n.d.'} · ${s.sentenza ?? 'n.d.'}`; };
    for (const [nome, etichetta] of [['tortura', 'Tortura'], ['sentenza', 'Sentenza']]) {
      const r = el('div', 'esame'); r.append(el('span', 'nome', etichetta));
      const g = el('div', 'pillole-riga'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', etichetta);
      const stato = el('span', 'esame-stato');
      const bs = ['n.d.', 'sì', 'no'].map(v => { const b = el('button', 'pillola', v); b.type = 'button'; b.dataset.valore = v; b.addEventListener('click', () => { s[nome] = v; agg(); cambiato([nome]); }); g.append(b); return b; });
      const l = el('label', 'spunta'); const i = el('input'); i.type = 'checkbox'; i.name = nome + 'Esaminata'; i.checked = !!s[nome + 'Esaminata'];
      i.addEventListener('change', () => { s[nome + 'Esaminata'] = i.checked; agg(); cambiato([nome + 'Esaminata']); }); l.append(i, el('span', null, 'esaminata'));
      const agg = () => {
        for (const b of bs) { const on = b.dataset.valore === (s[nome] ?? 'n.d.'); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('accesa', on); b.textContent = on ? `${b.dataset.valore} ✓` : b.dataset.valore; }
        const e = statoEsame(s[nome], s[nome + 'Esaminata']); stato.textContent = `${e.simbolo} ${e.testo}`; riassunto();
      };
      agg(); r.append(g, l, stato); d.append(r);
    }
    d.open = (s.tortura ?? 'n.d.') !== 'n.d.' || (s.sentenza ?? 'n.d.') !== 'n.d.' || !!s.torturaEsaminata || !!s.sentenzaEsaminata;
    const wrap = el('div', 'cp'); wrap.dataset.campo = 'Tortura e sentenza'; wrap.append(d);
    return wrap;
  }

  // ── altri campi ──
  function disegnaAltri() {
    const d = $('s-altri'); d.textContent = ''; const s = st.scheda;
    const sm = el('summary'); d.append(sm);
    const extraNomi = Object.keys(s.extra ?? {}).filter(k => ![EXTRA_REMOTO, EXTRA_RECENTE, 'Estremo remoto data precisa', 'Estremo recente data precisa'].includes(k));
    const compilati = () => ['serie', 'altraSegnatura', 'siglaBusta', 'siglaFascicolo'].filter(k => String(s[k] ?? '').trim()).length + extraNomi.filter(k => String(s.extra?.[k] ?? '').trim()).length;
    const agg = () => { sm.textContent = `Altri campi · ${compilati()} compilati`; };
    const corpo = el('div', 'altri-campi');
    corpo.append(campoTesto('serie', 'Serie'), campoTesto('altraSegnatura', 'Altra segnatura'), campoTesto('siglaBusta', 'Sigla della busta'), campoTesto('siglaFascicolo', 'Sigla del fascicolo'));
    for (const k of extraNomi) {
      const l = el('label'); l.append(el('span', null, k)); const i = el('input'); i.type = 'text'; i.value = s.extra[k] ?? '';
      i.addEventListener('input', () => { s.extra = { ...s.extra, [k]: i.value }; cambiato(['extra']); }); l.append(i); corpo.append(l);
    }
    d.append(corpo); agg(); d.addEventListener('input', agg); d.open = compilati() > 0;
  }

  // ── storia ──
  const quando = q => { const d = new Date(String(q).replace(' ', 'T')); return Number.isNaN(d.getTime()) ? String(q) : d.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
  function disegnaStoria() {
    const d = $('s-storia'); d.textContent = '';
    if (!st.id) { d.hidden = true; return; }
    d.hidden = false;
    d.append(el('summary', null, `Storia · ${st.storia.length} ${st.storia.length === 1 ? 'modifica' : 'modifiche'}`));
    if (!st.storia.length) { d.append(el('p', 'sotto', 'Nessuna modifica salvata da qui.')); return; }
    const ul = el('ul', 'storia-elenco');
    st.storia.forEach((v, i) => {
      const li = el('li'); li.append(el('span', 'mono', quando(v.quando)), ' ', el('span', null, v.campi.join(' · ') || '(campi non indicati)'));
      if (!v.ripristinabile) li.append(' ', el('span', 'sotto', '(non si può annullare da qui)'));
      else if (i === 0) {
        const b = el('button', 'secondario', 'Annulla l\'ultima modifica'); b.type = 'button';
        b.addEventListener('click', H.guarda(async () => {
          if (sporco()) { H.messaggio('Prima salva o annulla le modifiche in corso.', true); return; }
          if (!(await conferma(`Annullo l'ultima modifica (${v.campi.join(' · ')})? La scheda torna com'era prima.`, 'Sì, annulla', 'No'))) return;
          const r = await H.T.annullaModifica(st.id, v.id, st.originale.modificato);
          H.messaggio(`Annullato: ${r.campi.join(', ')}`); await H.dopoSalvataggio(); await apri(st.id, H.righe(), false);
        }));
        li.append(' ', b);
      }
      ul.append(li);
    });
    d.append(ul);
  }

  // ── «Com'è entrata» e «Nel foglio: … Ripristina» ──
  // Colonna del foglio → campo della scheda, e separatore delle liste: serve a mostrare «nel foglio c'era…» sotto il campo.
  const CAMPO_DI = { 'Titolo': 'titolo', 'Regesto o descrizione sintetica': 'regesto', 'Luogo di conservazione': 'luogoConservazione', 'Luogo di produzione (data topica)': 'luogoProduzione', 'Note libere': 'note',
    'Soggettario': 'reati', 'Persone citate o indicizzate': 'persone', 'Luoghi citati o indicizzati': 'luoghi', 'Lingua': 'lingue', 'Soggetto produttore': 'produttori' };
  const SEP = { reati: '|', persone: '|', luoghi: '|', produttori: '|', lingue: ';' };
  const vociDi = (testo, sep) => String(testo ?? '').split(sep).map(x => x.trim()).filter(Boolean);
  function disegnaImportazione() {
    const x = $('s-importazione'); x.innerHTML = st.reg ? H.storiaImportazione(st.reg) : '';
    x.querySelector('details.storia')?.addEventListener('toggle', e => { if (e.target.open) e.target.scrollIntoView({ block: 'nearest' }); });
    mostraOriginali();
  }
  function mostraOriginali() {
    const f = $('s-form');
    for (const [col, prima] of Object.entries(st.reg?.prima ?? {})) {
      const nome = CAMPO_DI[col]; if (!nome) continue;
      const sep = SEP[nome], corrente = sep ? (st.scheda[nome] ?? []).join('\n') : (st.scheda[nome] ?? ''), originale = sep ? vociDi(prima, sep).join('\n') : prima;
      if (corrente === originale) continue;
      const sede = nome === 'luogoProduzione' ? f.querySelector('.data-topica') : (f.querySelector(`[data-gruppo="${nome}"], [name="${nome}"]`)?.closest('.cp') ?? null);
      if (!sede) continue;
      const r = el('span', 'orig'); r.append('Nel foglio: ', Object.assign(document.createElement('q'), { textContent: prima === '' ? '(vuoto)' : prima }), ' ');
      const b = el('button', 'link', 'Ripristina'); b.type = 'button';
      b.addEventListener('click', () => { ripristina(nome, sep ? vociDi(prima, sep) : prima); r.remove(); });
      r.append(b); sede.append(r);
    }
  }
  function ripristina(nome, valore) {
    if (Array.isArray(st.scheda[nome])) {
      st.pillole[nome].imposta(valore); scrivi(nome, [...valore]);
      if (nome === 'reati') { potaTermini(); disegnaTermini(); }
    } else {
      scrivi(nome, valore); const i = $('s-form').querySelector(`[name="${nome}"]`); if (i) i.value = valore;
      if (nome === 'luogoProduzione') disegnaContenuto();
      if (ripristinaTesto) ripristinaTesto(nome);
    }
    cambiato([nome]);
  }
  let ripristinaTesto = null;

  // ── barra in fondo, sempre visibile ──
  const FRECCE = { ArrowDown: 1, ArrowUp: -1 };
  function disegnaBarra() {
    const f = $('s-fondo');
    const b = el('div', 'azioni'); b.id = 's-barra';
    const salvaBtn = el('button', null, 'Salva la scheda'); salvaBtn.type = 'button'; salvaBtn.id = 's-salva'; salvaBtn.addEventListener('click', H.guarda(() => salva()));
    const stato = el('span', 'stato', 'Nessuna modifica'); stato.id = 'stato'; stato.setAttribute('role', 'status');
    const nav = el('span', 'nav-scheda');
    const prec = el('button', 'secondario', '‹ Precedente'), succ = el('button', 'secondario', 'Prossimo ›'); prec.type = 'button'; succ.type = 'button'; prec.id = 's-prec'; succ.id = 's-succ';
    prec.addEventListener('click', H.guarda(() => vai(-1))); succ.addEventListener('click', H.guarda(() => vai(1)));
    nav.append(prec, succ);
    const menu = el('span', 'menu-altro');
    const altro = el('button', 'secondario', 'Altro ▾'); altro.type = 'button'; altro.id = 's-altro'; altro.setAttribute('aria-haspopup', 'menu'); altro.setAttribute('aria-expanded', 'false'); altro.setAttribute('aria-controls', 's-altro-menu');
    const lista = el('div', 'menu-lista'); lista.id = 's-altro-menu'; lista.setAttribute('role', 'menu'); lista.hidden = true;
    const voce = (testo, azione) => { const v = el('button', 'secondario', testo); v.type = 'button'; v.setAttribute('role', 'menuitem'); v.addEventListener('click', H.guarda(async () => { chiudiMenu(); await azione(); })); lista.append(v); return v; };
    voce('Prossimo incompleto', () => vai('incompleto')).id = 's-incompleto'; voce('Chiudi', () => chiudi()).id = 's-chiudi'; voce('Annulla le modifiche', () => annullaModifiche()).id = 's-annulla';
    altro.addEventListener('click', () => { if (lista.hidden) apriMenu(); else chiudiMenu(true); });
    lista.addEventListener('keydown', e => {
      const voci = [...lista.querySelectorAll('button:not(:disabled)')], i = voci.indexOf(document.activeElement);
      if (e.key in FRECCE) { e.preventDefault(); e.stopPropagation(); voci[(i + FRECCE[e.key] + voci.length) % voci.length]?.focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudiMenu(true); }
      else if (e.key === 'Tab') chiudiMenu();
    });
    menu.append(altro, lista);
    const tasti = el('span', 'a-destra sotto'); tasti.insertAdjacentHTML('beforeend', '<kbd>⌘S</kbd> salva · <kbd>J</kbd><kbd>K</kbd> scheda dopo / prima');
    b.append(salvaBtn, stato, nav, menu, tasti); f.append(b);
    aggiornaBarra();
  }
  function apriMenu() { const l = $('s-altro-menu'); l.hidden = false; $('s-altro').setAttribute('aria-expanded', 'true'); l.querySelector('button:not(:disabled)')?.focus(); }
  function chiudiMenu(fuoco) { const l = $('s-altro-menu'); if (!l || l.hidden) return; l.hidden = true; $('s-altro').setAttribute('aria-expanded', 'false'); if (fuoco) $('s-altro').focus(); }
  function aggiornaBarra() {
    const s = $('stato'); if (!s || !st.scheda) return;
    const cambi = SL.campiCambiati(st.scheda, st.originale), sp = cambi.length > 0, e = SL.etichetteBarra(sp);
    s.textContent = inCorso ? 'Salvataggio in corso…' : sp ? `Modifiche non salvate: ${cambi.join(' · ')}` : st.id ? 'Nessuna modifica' : 'Bozza: non è ancora nel database';
    s.classList.toggle('sporco', sp && !inCorso);
    const bozza = !st.id;
    $('s-salva').disabled = !!inCorso; $('s-salva').textContent = inCorso ? 'Salvo…' : 'Salva la scheda';
    $('s-succ').textContent = `${e.prossimo} ›`; $('s-prec').textContent = `‹ ${sp ? 'Salva e precedente' : 'Precedente'}`;
    $('s-succ').disabled = bozza; $('s-prec').disabled = bozza; $('s-incompleto').disabled = bozza;
    $('s-chiudi').textContent = e.chiudi;
    $('s-annulla').disabled = !sp && !bozza;
  }

  // ── errore («Non salvata») e avvisi ──
  const nascondiErrore = () => { const c = $('s-errore'); if (c) { c.hidden = true; c.textContent = ''; } };
  function mostraErrore(testo) {
    const c = $('s-errore'); c.textContent = ''; c.hidden = false;
    const m = SL.messaggioSegnaturaOccupata(testo);
    c.append(el('h4', null, m.titolo));
    const p = el('p'); const occ = /^(b\.\S+(?: f\.\S+)?)( è già in uso[\s\S]*)$/.exec(m.corpo);
    if (occ) p.append(el('span', 'et', occ[1]), occ[2]); else p.append(m.corpo);
    c.append(p);
    const az = el('div', 'errore-azioni');
    const vai1 = (testoBtn, campo) => { const b = el('button', null, testoBtn); b.type = 'button'; b.addEventListener('click', () => { nascondiErrore(); vaiAlCampo(campo); }); az.append(b); };
    if (occ) vai1('Vai al numero', 'fascicolo'); else if (/estremo|anno|data/i.test(m.corpo)) vai1('Vai alle date', 'estremoRemoto');
    const ch = el('button', 'secondario', 'Chiudi'); ch.type = 'button'; ch.addEventListener('click', nascondiErrore); az.append(ch);
    c.append(az);
  }
  function mostraAvvisi(avvisi) {
    const c = $('s-avvisi'); if (!c) return; c.textContent = ''; c.hidden = !avvisi?.length; if (!avvisi?.length) return;
    c.append(el('p', null, `Salvata, con ${avvisi.length === 1 ? 'un avviso' : `${avvisi.length} avvisi`}: ${avvisi.join(' ')}`));
    const ch = el('button', 'secondario', 'Chiudi'); ch.type = 'button'; ch.addEventListener('click', () => { c.hidden = true; c.textContent = ''; }); c.append(ch);
  }

  // ── la domanda sugli estremi uguali ──
  const d30No = new Set();                                          // «No, tieni tutti e due»: per scheda e anno, finché la pagina resta aperta
  function domandaEstremiUguali(anno) {
    const d = $('s-d30'); $('s-d30-testo').textContent = `L'estremo remoto e il recente sono la stessa data (${anno}): è una data sola, scritta due volte.`;
    return new Promise(ris => {
      d.returnValue = '';
      $('s-d30-no').onclick = () => d.close('tieni'); $('s-d30-si').onclick = () => d.close('togli');
      d.onclose = () => ris(d.returnValue || null);
      d.showModal();
    });
  }

  // ── salvataggio ──
  let inCorso = null;
  function salva() {
    if (inCorso) return inCorso;                                     // doppio clic o doppio invio: una sola chiamata
    const corpo = () => document.querySelector('#s-form .corpo');
    if (corpo()) corpo().inert = true;                               // durante il salvataggio non si digita: quello che si scrive ora andrebbe perso alla riapertura
    inCorso = faiSalva().finally(() => { inCorso = null; if (corpo()) corpo().inert = false; aggiornaBarra(); });
    aggiornaBarra(); return inCorso;
  }
  async function faiSalva() {
    if (!st.scheda) return 'errore';
    const s = st.scheda;
    for (const p of Object.values(st.pillole)) p.chiudiInSospeso();
    nascondiErrore();
    try { return st.id ? await salvaEsistente() : await salvaBozza(); }
    catch (e) { if (st.scheda === s) mostraErrore(pulisciErrore(e)); return 'errore'; }
  }
  async function salvaEsistente() {
    let modifica;
    try { modifica = SL.modificaDaStato(st.scheda, st.originale); } catch (e) { mostraErrore(`${e.message}. Nulla è stato scritto.`); return 'errore'; }
    if (!Object.keys(modifica).length) { H.messaggio('Niente da salvare: nessun campo è cambiato.'); return 'salvata'; }
    const id = st.id, atteso = st.originale.modificato;
    let e = await H.T.salvaScheda(id, modifica, atteso);
    if (e.esito === 'chiede') {
      const k = `${id}:${e.anno}`; let risposta;
      if (d30No.has(k)) risposta = false;
      else {
        const r = await domandaEstremiUguali(e.anno);
        if (r === null) return 'chiede';                             // nessuna risposta: nulla è stato scritto
        risposta = r === 'togli'; if (!risposta) d30No.add(k);
      }
      e = await H.T.salvaScheda(id, modifica, atteso, { togliRecenteSeUguali: risposta });
    }
    H.messaggio(`Salvato: ${e.cambiati.join(', ')}`);
    await H.dopoSalvataggio(); await apri(id, H.righe(), false); mostraAvvisi(e.avvisi);
    return 'salvata';
  }


  // ── scheda nuova: la bozza vive solo nella pagina finché non si salva ──
  async function apriBozza(bozza) {
    if (!puoiLasciare()) return;
    const mio = ++giroApri; H.messaggio('');
    const voc = await vocabolari(bozza.fondoId);
    if (mio !== giroApri) return;
    st = { ...nuovoStato(), scheda: clone(bozza), originale: clone(bozza), righe: H.righe(), riga: { completezza: 0, mancanti: [] }, voc };
    monta();
    vaiAlCampo((bozza.produttori ?? []).length ? (bozza.busta == null ? 'busta' : 'estremoRemoto') : 'produttori');
  }
  async function nuova(fondoId, modo) {
    if (!fondoId) { H.messaggio('Scegli prima il fondo.', true); return; }
    if (!puoiLasciare()) return;
    await apriBozza(await H.T.schedaBozza(fondoId, modo));
  }
  // Lo stato della pagina come lo vuole «crea»: i campi vuoti diventano vuoti davvero, non restano quelli ereditati.
  function bozzaDaStato() {
    const b = clone(st.originale), m = SL.modificaDaStato(st.scheda, {});
    for (const k of Object.keys(SL.NOMI)) {
      if (k in m) b[k] = m[k];
      else b[k] = Array.isArray(st.originale[k]) ? [] : typeof st.originale[k] === 'boolean' ? false : (st.originale[k] && typeof st.originale[k] === 'object') ? {} : null;
    }
    return b;
  }
  const estremiUguali = b => b.estremoRemoto != null && b.estremoRemoto === b.estremoRecente && String(b.extra?.[EXTRA_REMOTO] ?? '') === String(b.extra?.[EXTRA_RECENTE] ?? '');
  async function salvaBozza() {
    let b;
    try { b = bozzaDaStato(); } catch (e) { mostraErrore(`${e.message}. Nulla è stato scritto.`); return 'errore'; }
    if (estremiUguali(b)) {
      const k = `nuova:${b.estremoRemoto}`;
      if (!d30No.has(k)) {
        const r = await domandaEstremiUguali(b.estremoRemoto);
        if (r === null) return 'chiede';
        if (r === 'togli') { b.estremoRecente = null; if (b.extra) delete b.extra[EXTRA_RECENTE]; } else d30No.add(k);
      }
    }
    const c = await H.T.creaScheda(b.fondoId, b);
    H.messaggio('Scheda creata');
    st = nuovoStato();                                               // la bozza non c'è più: aprire la scheda vera non deve chiedere di scartare nulla
    await H.dopoSalvataggio(); await apri(c.id, H.righe(), false); mostraAvvisi(c.avvisi);
    return 'salvata';
  }

  // ── navigazione ──
  async function vai(dir) {
    if (!st.id) return;                                              // una bozza non ha vicini
    const righe = H.righe(), i = righe.findIndex(r => r.id === st.id);
    const target = dir === 'incompleto' ? SL.prossimoIncompleto(righe, st.id) : righe[i + dir]?.id ?? null;
    if (!target) { H.messaggio(dir === 'incompleto' ? 'Nessun\'altra scheda incompleta.' : dir > 0 ? 'È l\'ultima scheda dell\'elenco.' : 'È la prima scheda dell\'elenco.'); return; }
    if (sporco() && (await salva()) !== 'salvata') return;           // se non si salva, si resta qui
    await apri(target, H.righe());
  }
  async function chiudi() {
    if (sporco() && (await salva()) !== 'salvata') return;
    azzera(); $('s-elenco').querySelectorAll('.rg.attiva').forEach(t => t.classList.remove('attiva'));
  }
  async function annullaModifiche() {
    if (!st.id) { if (sporco() && !(await conferma('Scarto la scheda nuova? Non è ancora nel database.', 'Sì, scarta', 'No'))) return; azzera(); return; }
    if (!sporco()) { H.messaggio('Nessuna modifica da annullare.'); return; }
    if (!(await conferma('Scarto le modifiche non salvate? La scheda torna com\'è nel database.', 'Sì, scarta', 'No'))) return;
    st.scheda = clone(st.originale); nascondiErrore(); monta();
  }

  // ── fuoco su un campo ──
  function vaiAlCampo(nome) {
    const p = st.pillole[nome]; if (p) { p.fuoco(); return; }
    const i = $('s-form').querySelector(`[name="${nome}"]`);
    if (i) { i.closest('details')?.setAttribute('open', ''); const campi = i.closest('#s-colloca-campi'); if (campi?.hidden) $('s-colloca-modifica').click(); i.focus(); }
  }

  return { init, apri, apriBozza, nuova, azzera, stato, puoiLasciare, vaiAlCampo, salva, vai, chiudi, ricomponi };
})();
