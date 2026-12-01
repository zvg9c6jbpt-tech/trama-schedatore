// Il pannello per scegliere archivio e fondo: due pulsanti nel dorso aprono una finestra, sempre cliccabili.
// Il fondo di lavoro è uno solo. La logica sta in struttura-logica.js; qui solo la pagina.
const Selettore = (() => {
  let H, vista = '';   // vista = archivio di cui il pannello mostra i fondi

  const el = (tag, classe, testo) => { const e = document.createElement(tag); if (classe) e.className = classe; if (testo !== undefined) e.textContent = testo; return e; };
  const sel = () => H.selezione();

  function aggiorna() {
    const e = StrutturaLogica.etichettaSelezione(H.fondi(), sel());
    H.$('sel-archivio-nome').textContent = e.archivio; H.$('sel-fondo-nome').textContent = e.fondo;
    H.$('selettore').hidden = !H.fondi().length;
  }

  function riga(classe, nome, conta, scelto) {
    const r = el('div', `sel-riga${scelto ? ' scelto' : ''}`);
    r.append(el('span', 'sel-nome', nome));
    if (scelto) r.append(el('span', 'sel-scelto', 'Scelto'));
    if (conta !== undefined) r.append(el('span', 'sel-conta', conta));
    return r;
  }

  function disegna() {
    const elenco = H.fondi(), scelta = sel();
    if (!vista) vista = scelta.archivio;
    const archivi = H.$('sel-archivi'); archivi.textContent = '';
    for (const a of StrutturaLogica.archivi(elenco)) {
      const b = el('button', `sel-voce${a.nome === vista ? ' vista' : ''}`); b.type = 'button';
      b.append(riga('', a.nome, `${a.fondi} ${a.fondi === 1 ? 'fondo' : 'fondi'} · ${a.schede} ${a.schede === 1 ? 'scheda' : 'schede'}`, a.nome === scelta.archivio));
      b.onclick = () => { vista = a.nome; disegna(); };
      archivi.append(b);
    }
    const tutti = StrutturaLogica.fondiDi(elenco, vista);
    const cerca = H.$('sel-cerca'); cerca.hidden = !StrutturaLogica.conRicerca(tutti);
    const fondi = H.$('sel-fondi'); fondi.textContent = '';
    for (const f of StrutturaLogica.cercaFondi(tutti, cerca.hidden ? '' : cerca.value)) {
      const voce = el('div', 'sel-fondo');
      const b = el('button', 'sel-voce'); b.type = 'button';
      b.append(riga('', f.denominazione, `${f.schede} ${f.schede === 1 ? 'scheda' : 'schede'}`, f.id === scelta.fondoId && vista === scelta.archivio));
      b.onclick = async () => { if (await H.sceglie(vista, f.id)) chiudi(); };
      const m = el('details', 'sel-menu'); m.append(el('summary', '', '⋯'));
      const corpo = el('div', 'sel-menu-corpo');
      const ri = el('button', 'secondario', 'Rinomina…'); ri.type = 'button'; ri.disabled = true;
      const el1 = el('button', 'pericolo', 'Elimina il fondo…'); el1.type = 'button'; el1.onclick = () => elimina('fondo', f.id);
      corpo.append(ri, el1);
      corpo.append(el('p', 'sotto', StrutturaLogica.FRASE_GESTIONE));
      m.append(corpo); voce.append(b, m); fondi.append(voce);
    }
  }

  // Elimina fondo o archivio: la conferma, con i numeri, la chiede il processo principale; qui si ricarica tutto.
  async function elimina(che, quale) {
    try {
      const r = che === 'fondo' ? await H.T.fondoElimina(quale) : await H.T.archivioElimina(quale);
      if (!r) return;
      await H.rinfresca(); if (H.$('sel-pannello').open) { vista = sel().archivio; disegna(); }
      H.messaggio(`Eliminati ${r.fondi} ${r.fondi === 1 ? 'fondo' : 'fondi'} e ${r.schede} ${r.schede === 1 ? 'scheda' : 'schede'}. Una copia di prima è in «sicurezza».`);
    } catch (x) { H.messaggio(String(x.message || x).replace(/^Error invoking remote method '[^']*': (Error: )?/, ''), true); }
  }

  let chiamante = null;
  function apri(da) {
    chiamante = da || H.$('sel-fondo'); vista = sel().archivio;
    H.$('sel-cerca').value = ''; disegna();
    const d = H.$('sel-pannello'); if (!d.open) d.showModal();
  }
  function chiudi() { const d = H.$('sel-pannello'); if (d.open) d.close(); chiamante?.focus(); }

  async function ricarica() { await H.ricaricaFondi(); aggiorna(); if (H.$('sel-pannello').open) disegna(); }

  // «Nuovo archivio» / «Nuovo fondo»: un archivio nasce con il suo primo fondo. L'errore resta finché si chiude la finestra.
  function nuovo(modo) {
    const d = H.$('sel-nuovo-finestra'), arch = modo === 'archivio';
    d.innerHTML = `<form method="dialog" class="sel-nuovo" novalidate>
      <h2 id="sel-nuovo-titolo"></h2>
      <p class="sotto" id="sel-nuovo-sotto"></p>
      <label>Archivio <input id="nf-archivio" type="text" autocomplete="off"></label>
      <label>Fondo <input id="nf-fondo" type="text" autocomplete="off"></label>
      <label>Serie (facoltativa) <input id="nf-serie" type="text" autocomplete="off"></label>
      <label>Da dove vengono i dati (facoltativo) <input id="nf-fonte" type="text" maxlength="500" autocomplete="off"></label>
      <p id="nf-errore" class="errore" role="alert" hidden></p>
      <div class="sel-nuovo-azioni"><button type="button" id="nf-annulla" class="secondario">Annulla</button><button type="submit" id="nf-crea">Crea e lavora su questo</button></div>
    </form>`;
    H.$('sel-nuovo-titolo').textContent = arch ? 'Nuovo archivio' : 'Nuovo fondo';
    H.$('sel-nuovo-sotto').textContent = arch ? 'Un archivio nasce con il suo primo fondo.' : 'Il fondo si aggiunge a questo archivio.';
    const campo = H.$('nf-archivio'); campo.value = arch ? '' : sel().archivio; campo.readOnly = !arch;
    const errore = H.$('nf-errore'), crea = H.$('nf-crea');
    const mostra = t => { errore.textContent = t; errore.hidden = !t; };
    H.$('nf-annulla').onclick = () => d.close();
    d.querySelector('form').onsubmit = async ev => {
      ev.preventDefault(); if (crea.disabled) return;
      const v = { archivio: campo.value, denominazione: H.$('nf-fondo').value, serie: H.$('nf-serie').value, fonte: H.$('nf-fonte').value };
      const e = StrutturaLogica.controllaModulo(v); if (e) return mostra(e);
      mostra(''); crea.disabled = true;
      try {
        const { id } = await H.T.fondoCrea(v);
        await H.ricaricaFondi(); d.close();
        if (H.$('sel-pannello').open) chiudi();
        await H.sceglie(H.fondi().find(f => f.id === id)?.archivio ?? v.archivio, id);
        H.messaggio(`Fondo «${v.denominazione.trim()}» creato.`);
      } catch (x) { mostra(String(x.message || x).replace(/^Error invoking remote method '[^']*': (Error: )?/, '')); crea.disabled = false; }
    };
    d.showModal(); (arch ? campo : H.$('nf-fondo')).focus();
  }

  function init(h) {
    H = h;
    H.$('sel-archivio').onclick = e => apri(e.currentTarget);
    H.$('sel-fondo').onclick = e => apri(e.currentTarget);
    H.$('sel-chiudi').onclick = chiudi;
    H.$('sel-cerca').oninput = disegna;
    H.$('sel-pannello').addEventListener('cancel', () => { chiamante?.focus(); });
    H.$('sel-nuovo-archivio').onclick = () => nuovo('archivio');
    H.$('sel-nuovo-fondo').onclick = () => nuovo('fondo');
    H.$('sel-elimina-archivio').onclick = () => elimina('archivio', vista);
  }

  return { init, apri, chiudi, aggiorna, ricarica, nuovo };
})();
