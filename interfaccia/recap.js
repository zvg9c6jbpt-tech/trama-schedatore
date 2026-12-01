// Il Recap: persone, inquisiti e luoghi con il numero di schede in cui compaiono, e la scheda del nome scelto. La logica sta in recap-logica.js.
const Recap = (() => {
  const L = RecapLogica;
  let H;
  let tipo = 'persone', quali = L.APERTURA_PERSONE, ordine = 'az', soloFuori = false, q = '', pag = 0, nomeScelto = null, giro = 0;
  let elenco = null;       // l'ElencoRecap arrivato dal ponte
  const el = (tag, classe, testo) => { const e = document.createElement(tag); if (classe) e.className = classe; if (testo !== undefined) e.textContent = testo; return e; };
  const tipoAttivo = () => (tipo === 'luoghi' ? 'luoghi' : quali);
  const bottone = (testo, onclick, secondario = true, classe = '') => { const b = el('button', `${secondario ? 'secondario' : ''} ${classe}`.trim(), testo); b.type = 'button'; b.onclick = H.guarda(onclick); return b; };
  const barra = (valore, massimo, testo) => { const w = el('div', 'h-barra'); const m = el('meter'); m.value = valore; m.max = Math.max(massimo, 1); m.setAttribute('aria-label', testo); w.append(m, el('span', 'sotto', testo)); return w; };
  const segnatura = s => `${s.busta == null ? '' : `b.${s.busta}${s.bustaSuffisso || ''}`}${s.fascicolo == null ? '' : ` f.${s.fascicolo}${s.fascicoloSuffisso || ''}`}`.trim() || 'senza numeri';
  const IDENTIFICATORI = { persone: 'rc-tipo-persone', luoghi: 'rc-tipo-luoghi', fuori: 'rc-solo-fuori' };
  const interruttore = (dest, voci, attiva, scegli, etichetta) => {
    dest.textContent = ''; dest.setAttribute('role', 'group'); dest.setAttribute('aria-label', etichetta);
    for (const [chiave, testo] of voci) { const b = bottone(testo, async () => scegli(chiave), true, 'opzione'); b.setAttribute('aria-pressed', String(chiave === attiva)); if (IDENTIFICATORI[chiave] && !document.getElementById(IDENTIFICATORI[chiave])) b.id = IDENTIFICATORI[chiave]; dest.append(b); }
  };

  async function carica() {
    const mio = ++giro, t = tipoAttivo();
    const e = await H.T.recapElenco(t, H.ambito());
    if (mio !== giro) return;                                   // una risposta in ritardo non sovrascrive una scelta più recente
    elenco = e;
    if (nomeScelto && !e.voci.some(v => v.nome === nomeScelto)) nomeScelto = null;
    disegna(); await disegnaNome();
  }

  function disegna() {
    const t = tipoAttivo();
    interruttore(H.$('rc-tipo'), [['persone', 'Persone'], ['luoghi', 'Luoghi']], tipo, async k => { tipo = k; pag = 0; nomeScelto = null; soloFuori = false; await carica(); }, 'Che cosa vedere');
    const sel = H.$('rc-interruttore'); sel.hidden = tipo !== 'persone';
    if (tipo === 'persone') interruttore(sel, L.TIPI.map(x => [x.chiave, x.etichetta]), quali, async k => { quali = k; pag = 0; nomeScelto = null; await carica(); }, 'Quali persone');
    H.$('rc-riepilogo').textContent = L.riepilogoRecap(elenco, t);
    interruttore(H.$('rc-ordine'), [['az', 'A–Z'], ['za', 'Z–A'], ['menzioni', 'Per menzioni']], ordine, async k => { ordine = k; pag = 0; disegna(); }, 'Ordine');
    const fuori = H.$('rc-fuori'); fuori.hidden = tipo !== 'luoghi';
    if (tipo === 'luoghi') interruttore(fuori, [['tutti', 'Tutti'], ['fuori', `Fuori dalla lista (${elenco.fuoriLista ?? 0})${(elenco.fuoriLista ?? 0) > 0 ? ' ●' : ''}`]], soloFuori ? 'fuori' : 'tutti', async k => { soloFuori = k === 'fuori'; pag = 0; disegna(); }, 'Filtro dei luoghi');
    const vis = L.ordina(L.filtraFuori(L.cerca(elenco.voci, q), soloFuori), ordine), p = L.pagina(vis, pag);
    pag = p.n;
    H.$('rc-conto').textContent = L.conto(vis.length, elenco.totale, L.sostantivo(t, 2));
    const dest = H.$('rc-lista'); dest.textContent = '';
    if (!p.voci.length) { dest.append(el('p', 'vuoto', elenco.totale ? 'Nessun nome corrisponde alla ricerca.' : t === 'inquisiti' ? 'Nessun inquisito indicizzato in questo fondo: guarda «Tutte le persone citate».' : 'Qui non c\'è ancora nessun nome.')); }
    else {
      const max = L.piu(elenco.voci), tab = el('table'), th = el('thead'), r0 = el('tr');
      for (const [x, num] of [['Nome', false], ['Menzioni', true], ['Anni', false]]) { const c = el('th', num ? 'num' : '', x); c.scope = 'col'; r0.append(c); }
      th.append(r0); tab.append(th); const tb = el('tbody');
      for (const v of p.voci) {
        const tr = el('tr', v.nome === nomeScelto ? 'attiva' : ''), c1 = el('td'), b = el('button', 'link', v.nome); b.type = 'button'; b.dataset.nome = v.nome; b.onclick = H.guarda(async () => scegli(v.nome));
        c1.append(b); if (v.inLista === false) { const f = el('span', 'fuori-lista', ' ● fuori dalla lista'); f.title = 'Non è nella lista dei luoghi'; c1.append(f); }
        const c2 = el('td', 'menz'); c2.append(barra(v.menzioni, max, String(v.menzioni)));
        tr.append(c1, c2, el('td', '', L.periodo(v))); tb.append(tr);
      }
      tab.append(tb); const w = el('div', 'scroll'); w.append(tab); dest.append(w);
    }
    const pg = H.$('rc-pagine'); pg.textContent = '';
    if (p.pagine > 1) {
      const prec = bottone('‹ Prima', async () => { pag = Math.max(0, pag - 1); disegna(); }), succ = bottone('Dopo ›', async () => { pag += 1; disegna(); });
      prec.disabled = pag === 0; succ.disabled = pag >= p.pagine - 1; pg.append(prec, el('span', 'sotto', p.intervallo), succ);
    }
    const dop = H.$('rc-doppioni'); dop.textContent = '';
    if (elenco.doppioni !== null && elenco.doppioni > 0) {
      dop.append(el('span', '', `Possibili doppioni (${elenco.doppioni}): `), bottone('guardali in Qualità', async () => H.vai('qualita'), true, 'link'));
    }
  }

  async function scegli(nome) { nomeScelto = nome; disegna(); await disegnaNome(); }

  async function disegnaNome() {
    const dest = H.$('rc-nome'); dest.textContent = '';
    if (!nomeScelto) {
      dest.append(el('h3', '', 'Scegli un nome'), el('p', 'sotto', L.riepilogoRecap(elenco, tipoAttivo())), el('p', 'sotto', 'Il nome scelto mostra gli anni, i reati, chi compare con lui e le sue schede.'));
      return;
    }
    const nome = nomeScelto, s = await H.T.recapScheda(tipoAttivo(), nome, H.ambito());
    if (nome !== nomeScelto) return;                            // nel frattempo si è scelto un altro nome
    if (!s) { dest.append(el('p', 'vuoto', 'Questo nome non compare più nelle schede.')); return; }
    const testa = el('header'); testa.append(el('h3', '', s.nome), el('p', 'sotto', `${s.menzioni} ${s.menzioni === 1 ? 'scheda' : 'schede'}${L.periodo(s) ? ` · ${L.periodo(s)}` : ''}`));
    dest.append(testa);
    if (s.inLista === false) {
      const av = el('div', 'riquadro-avviso'); av.append(el('p', '', 'Non è nel vocabolario dei luoghi.'),
        bottone('Aggiungi alla lista', async () => { await H.T.luoghiAggiungi([s.nome]); H.messaggio(`«${s.nome}» è nella lista dei luoghi.`); await carica(); await H.contatori(); }, false));
      dest.append(av);
    }
    if (s.decenni.length) { const b = el('section'); b.append(el('h4', '', 'Nel tempo')); for (const d of L.decenniPerBarra(s.decenni)) { const r = el('div', 'h-riga'); r.append(el('span', 'seg', d.etichetta), barra(d.n, d.max, String(d.n))); b.append(r); } dest.append(b); }
    if (s.reati.length) { const b = el('section'); b.append(el('h4', '', 'Reati nelle sue schede')); const mx = s.reati.reduce((m, r) => Math.max(m, r.n), 0); for (const r of s.reati) { const x = el('div', 'h-riga'); x.append(el('span', '', r.reato), barra(r.n, mx, String(r.n))); b.append(x); } dest.append(b); }
    if (s.insieme.length) {
      const b = el('section'); b.append(el('h4', '', 'Citati con')); const ul = el('ul', 'lista-nomi');
      for (const i of s.insieme) { const li = el('li'), x = el('button', 'link', i.nome); x.type = 'button'; x.onclick = H.guarda(async () => scegli(i.nome)); li.append(x, el('span', 'sotto', ` · ${i.n} ${i.n === 1 ? 'scheda' : 'schede'}`)); ul.append(li); }
      b.append(ul); dest.append(b);
    }
    const b = el('section'); b.append(el('h4', '', `Schede (${s.menzioni})`)); const ul = el('ul', 'lista-schede');
    for (const x of s.schede) { const li = el('li'), l = el('button', 'link'); l.type = 'button'; l.onclick = H.guarda(async () => H.apriScheda(x.id)); l.append(el('span', 'et', segnatura(x)), document.createTextNode(` ${x.titolo ?? '(senza titolo)'}${x.estremoRemoto ? ` · ${x.estremoRemoto}` : ''}`)); li.append(l); ul.append(li); }
    b.append(ul); if (s.menzioni > s.schede.length) b.append(el('p', 'sotto', `Sono mostrate le prime ${s.schede.length}.`));
    dest.append(b);
  }

  // Dalla Home e dal contatore del dorso: apre il Recap sui luoghi fuori dalla lista.
  function apriFiltroFuori() { tipo = 'luoghi'; soloFuori = true; pag = 0; nomeScelto = null; q = ''; H.$('rc-cerca').value = ''; }

  const init = h => {
    H = h;
    H.$('rc-cerca').oninput = () => { q = H.$('rc-cerca').value; pag = 0; if (elenco) disegna(); };
  };
  return { init, carica, apriFiltroFuori };
})();
