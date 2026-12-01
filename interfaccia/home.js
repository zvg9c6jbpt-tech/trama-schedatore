// La Home: dove si lavora, che cosa fare ora, le porte e lo stato delle buste. Tutto da HomeLogica.statoHome.
const Home = (() => {
  let H;
  const el = (tag, classe, testo) => { const e = document.createElement(tag); if (classe) e.className = classe; if (testo !== undefined) e.textContent = testo; return e; };
  const bottone = (testo, onclick, secondario = true) => { const b = el('button', secondario ? 'secondario' : '', testo); b.type = 'button'; b.onclick = H.guarda(onclick); return b; };
  const data = x => (x ? new Date(x).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : null);
  const scheda = r => `${r.busta == null ? '' : `b.${r.busta}`}${r.fascicolo == null ? '' : ` f.${r.fascicolo}`}`.trim() || 'senza numeri';
  const barra = (valore, massimo, testo) => { const w = el('div', 'h-barra'); const m = el('meter'); m.value = valore; m.max = Math.max(massimo, 1); m.setAttribute('aria-label', testo); w.append(m, el('span', 'sotto', testo)); return w; };
  const blocco = (titolo, ...figli) => { const c = el('section', 'h-blocco'); c.append(el('h3', '', titolo), ...figli); return c; };

  async function carica() {
    const dest = H.$('h-pagina'); const fondi = H.fondi(), s = H.selezione();
    let d = { fondi, selezione: s, schede: [], qualita: [], luoghiFuori: [], importazioni: [], backup: [], ultimaScheda: null }, recap = null;
    if (fondi.length) {
      const f = s.fondoId || null;
      const [schede, qualita, luoghiFuori, importazioni, backup] = await Promise.all([H.T.schede({ fondoId: f ?? undefined, limite: HomeLogica.LIMITE_SCHEDE }), H.T.qualita(f), H.T.luoghiFuori(f), H.T.importazioni(), H.T.backupElenco()]);
      let ultima = null; try { ultima = JSON.parse(localStorage.getItem('trama.ultimaScheda')); } catch { /* è solo una comodità */ }
      d = { ...d, schede, qualita, luoghiFuori, importazioni, backup, ultimaScheda: ultima };
      const [persone, luoghi] = await Promise.all([H.T.recapElenco('persone', f), H.T.recapElenco('luoghi', f)]);
      recap = { persone: persone.totale, luoghi: luoghi.totale };
    }
    disegna(dest, HomeLogica.statoHome(d), recap);
  }

  function vuota(dest) {
    const c = blocco('Comincia da qui', el('p', 'sotto', 'Non c\'è ancora nessun fondo. Se ne può creare uno a mano o importare un foglio: il fondo nasce con il foglio.'));
    const az = el('div', 'azioni-revisione');
    az.append(bottone('Crea il primo fondo', async () => Selettore.nuovo('archivio'), false), bottone('Importa un foglio', async () => H.vai('importa')));
    c.append(az); dest.append(c);
  }

  function disegna(dest, st, recap) {
    dest.textContent = '';
    if (st.vuoto) return vuota(dest);
    const f = st.fondo;
    // Fondo di lavoro
    const intesta = el('div', 'h-riga'); const nome = el('div'); nome.append(el('span', 'sotto', `${f.archivio} · `), el('b', '', f.nome));
    intesta.append(nome, bottone('Cambia…', async () => Selettore.apri()));
    const bloccoFondo = blocco('Fondo di lavoro', intesta, el('p', 'sotto', `${f.schede} ${f.schede === 1 ? 'scheda' : 'schede'} in ${f.buste} ${f.buste === 1 ? 'busta' : 'buste'} · ${f.schede - f.complete} da completare`), barra(f.complete, f.schede, `${f.percento}% complete`));
    if (st.altriFondi.length) {
      const det = el('details', 'h-altri'); det.append(el('summary', '', `Cambia fondo (${st.altriFondi.length} altri)`));
      for (const o of st.altriFondi) { const r = el('div', 'h-riga'); r.append(el('span', '', `${o.archivio} · ${o.denominazione} (${o.schede} schede)`), bottone('Lavora su questo fondo', async () => { await H.sceglie(o.archivio, o.id); })); det.append(r); }
      bloccoFondo.append(det);
    }
    // Da fare ora
    const testi = { 'fondo-vuoto': 'Questo fondo non ha ancora schede.', qualita: `${st.daFare.conteggio} casi da vedere in Qualità.`, incomplete: `${st.daFare.conteggio} schede incomplete.`, luoghi: `${st.daFare.conteggio} luoghi fuori dalla lista.`, 'a-posto': 'Tutto a posto: niente da fare ora.' };
    const dafare = blocco('Da fare ora', el('p', '', testi[st.daFare.caso]));
    const vaiA = { importa: () => bottone('Importa un foglio', async () => H.vai('importa'), false), qualita: () => bottone('Apri Qualità', async () => H.vai('qualita'), false), luoghi: () => bottone('Apri il Recap dei luoghi', async () => H.apriRecapFuori(), false), schede: () => bottone('Apri la prima da completare', async () => H.apriScheda(st.porte.primaIncompleta.id), false) };
    if (st.daFare.vai) dafare.append(vaiA[st.daFare.vai]());
    const poi = [['qualita', 'in Qualità'], ['incomplete', 'schede incomplete'], ['luoghi', 'luoghi fuori lista']].filter(([k]) => st.poi[k] > 0).map(([k, t]) => `${st.poi[k]} ${t}`);
    if (poi.length) dafare.append(el('p', 'sotto', `Poi: ${poi.join(' · ')}`));
    dafare.classList.add('h-evidenza');
    // Che cosa vuoi fare?
    const p = st.porte, porte = el('div', 'h-porte');
    const porta = (titolo, nota, ...bottoni) => { const x = el('div', 'h-porta'); x.append(el('b', '', titolo), el('p', 'sotto', nota), ...bottoni); return x; };
    porte.append(
      porta('Importa', p.ultimaImportazione ? `Ultima importazione: ${data(p.ultimaImportazione)}` : 'Nessuna importazione ancora', bottone('Importa un foglio', async () => H.vai('importa'))),
      porta('Schedatura', p.incomplete ? `${p.incomplete} schede da completare` : 'Nessuna scheda da completare', ...(p.primaIncompleta ? [bottone('Apri la prima da completare', async () => H.apriScheda(p.primaIncompleta.id))] : [bottone('Apri la Schedatura', async () => H.vai('schede'))]), ...(p.riapri ? [bottone(`Riapri ${scheda(p.riapri)}`, async () => H.apriScheda(p.riapri.id))] : [])),
      porta('Recap', recap ? `${recap.persone} persone · ${recap.luoghi} luoghi` : 'Nessun nome ancora', bottone('Apri il Recap', async () => H.vai('recap'))),
      porta('Gestione', p.ultimaCopia ? `Ultima copia: ${data(p.ultimaCopia)}` : 'Nessuna copia ancora', bottone('Apri Gestione', async () => H.vai('gestione')), bottone('Fai una copia', async () => { const x = await H.T.backupFai(); H.messaggio(`Backup salvato: ${x.split(/[\\/]/).pop()}`); await carica(); })));
    // Buste
    const buste = blocco('A che punto sono le buste');
    if (!st.buste.length) buste.append(el('p', 'sotto', 'Nessuna busta con schede da completare.'));
    for (const b of st.buste) {
      const r = el('div', 'h-riga'); const seg = el('span', 'seg', `${HomeLogica.etichettaBusta({ busta: b.busta, fascicolo: null })}${b.suffisso}`);
      const x = el('button', 'h-busta'); x.type = 'button'; x.onclick = H.guarda(async () => H.apriScheda(b.primaId));
      x.append(seg, barra(b.schede - b.daCompletare, b.schede, `${b.schede} ${b.schede === 1 ? 'scheda' : 'schede'} · ${b.daCompletare} da completare`)); r.append(x); buste.append(r);
    }
    if (st.altreBuste) buste.append(el('p', 'sotto', `e altre ${st.altreBuste} buste`));
    const altre = blocco('Altre funzioni', bottone('Qualità', async () => H.vai('qualita')));
    dest.append(bloccoFondo, dafare, blocco('Che cosa vuoi fare?', porte), buste, altre);
  }

  const init = h => { H = h; };
  return { init, carica };
})();
