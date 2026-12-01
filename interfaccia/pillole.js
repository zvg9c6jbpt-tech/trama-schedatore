// Le pillole nella pagina: un gruppo di pulsanti veri (aria-pressed), accesi o spenti, con tastiera e voce «da decidere».
// Non conosce il ponte: riceve vocabolario, voci e funzioni dai parametri. La logica sta in pillole-logica.js (provata a parte).
const Pillole = (() => {
  const L = PilloleLogica;
  const el = (tag, classe, testo) => { const e = document.createElement(tag); if (classe) e.className = classe; if (testo !== undefined) e.textContent = testo; return e; };
  const chiave = s => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
  const DA_DECIDERE = new Set(['nuovo', 'vicino']);

  // modo: 'tutte' (tutto il vocabolario), 'rapidi' (le più usate) o 'libero' (solo le voci scritte, campo sempre aperto).
  function crea(contenitore, o) {
    let sel = [...(o.selezionate ?? [])], voc = [...(o.vocabolario ?? [])];
    let stati = new Map(), giro = 0, inSospeso = null;
    const libero = o.modo === 'libero';
    const tinta = (b, voce) => {                                     // --c-chiaro / --c-scuro: il CSS sceglie secondo il tema (setProperty è ammesso dalla CSP)
    const c = o.colori ? ColoriLogica.colore(o.colori, voce) : null; if (!c) return;
      b.classList.add('colorata'); b.style.setProperty('--c-chiaro', c[0]); b.style.setProperty('--c-scuro', c[1]);
  };
    const radice = el('div', 'pillole'); radice.setAttribute('role', 'group'); radice.setAttribute('aria-label', o.etichetta ?? o.nome ?? '');
    const riga = el('div', 'pillole-riga');
    radice.append(riga); contenitore.append(radice);

    const opzioniTesto = () => (o.autocorreggi === 'luogo' ? { luogo: true } : {});
    const cambia = nuove => { sel = nuove; disegna(); ricontrolla(); o.alCambio?.([...sel]); };

    // Il campo per una voce nuova («Altro…» lo apre, nelle pillole libere è sempre aperto).
    function campoNuovo() {
      const c = el('input', 'pillole-campo'); c.type = 'text'; c.autocomplete = 'off'; c.spellcheck = false;
      c.setAttribute('aria-label', libero ? `${o.etichetta ?? o.nome}: scrivi una voce` : `${o.etichetta ?? o.nome}: scrivi un'altra voce`);
      c.placeholder = o.suggerimento ?? (libero ? 'Scrivi e premi ; o Invio' : 'Scrivi e premi Invio');
      const consegna = () => { const v = L.dividi(c.value); c.value = ''; if (v.length) cambia(v.reduce((s, x) => L.accendi(s, x), sel)); };
      c.addEventListener('input', e => {
        if (o.autocorreggi && String(e.inputType ?? '').startsWith('insert')) { const n = L.autocorreggi(c.value, opzioniTesto()); if (n !== c.value) { c.value = n; c.setSelectionRange(n.length, n.length); } }
        const i = c.value.lastIndexOf(';');
        if (i >= 0) { const testa = c.value.slice(0, i + 1); c.value = c.value.slice(i + 1).replace(/^\s+/, ''); const v = L.dividi(testa); if (v.length) cambia(v.reduce((s, x) => L.accendi(s, x), sel)); c.focus(); }
      });
      c.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); consegna(); if (!libero) riga.querySelector('.pillola.altro')?.focus(); }
        else if (e.key === 'Escape' && !libero) { e.preventDefault(); e.stopPropagation(); c.value = ''; disegna(); riga.querySelector('.pillola.altro')?.focus(); }
      });
      c.addEventListener('blur', () => { if (c.value.trim()) consegna(); else if (!libero) setTimeout(() => { if (!radice.contains(document.activeElement)) disegna(); }, 0); });
      inSospeso = c; return c;
    }

    function disegna() {
      const era = document.activeElement, eraChiave = era && riga.contains(era) ? era.dataset.chiave ?? (era.classList.contains('altro') ? '__altro' : null) : null;
      const eraCampo = era && riga.contains(era) && era.classList?.contains('pillole-campo');
      const testoCampo = inSospeso && riga.contains(inSospeso) ? inSospeso.value : '';
      riga.textContent = ''; inSospeso = null;
      const voci = L.ordineVoci(voc, sel, o.modo);
      for (const v of voci) {
        const g = el('span', 'pillola-gruppo');
        const stato = stati.get(chiave(v.voce));
        const daDecidere = v.accesa && stato && DA_DECIDERE.has(stato.stato);
        const b = el('button', `pillola${v.accesa ? ' accesa' : ''}${daDecidere ? ' da-decidere' : ''}`); b.type = 'button';
        b.setAttribute('aria-pressed', String(v.accesa)); b.dataset.voce = v.voce; b.dataset.chiave = chiave(v.voce); b.tabIndex = -1;
        b.append(v.voce);
        tinta(b, v.voce);
        if (v.accesa) { const s = el('span', 'segno', ' ✓'); s.setAttribute('aria-hidden', 'true'); b.append(s); }
        if (daDecidere) b.append(el('span', 'parola', ' · da decidere'));
        b.title = v.accesa ? `${v.voce}: accesa. Spazio la spegne, F2 la corregge, Canc la toglie.` : `${v.voce}: spenta. Spazio la accende.`;
        g.append(b);
        if (v.accesa && (libero || v.fuoriElenco)) { const x = el('button', 'togli', '×'); x.type = 'button'; x.tabIndex = -1; x.dataset.togli = v.voce; x.setAttribute('aria-label', `Togli «${v.voce}»`); g.append(x); }
        riga.append(g);
      }
      if (libero) riga.append(campoNuovo());
      else { const a = el('button', 'pillola altro', 'Altro…'); a.type = 'button'; a.tabIndex = -1; a.setAttribute('aria-label', `${o.etichetta ?? o.nome}: scrivi un'altra voce`); riga.append(a); }
      // Una sola pillola nel giro del Tab (la tastiera interna usa le frecce); la ultima sulla quale si era.
      const pulsanti = [...riga.querySelectorAll('button.pillola')];
      const daTenere = pulsanti.find(b => b.dataset.chiave === eraChiave || (eraChiave === '__altro' && b.classList.contains('altro'))) ?? pulsanti.find(b => b.getAttribute('aria-pressed') === 'true') ?? pulsanti[0];
      if (daTenere) daTenere.tabIndex = 0;
      if (eraCampo && inSospeso) { inSospeso.value = testoCampo; inSospeso.focus(); }
      else if (eraChiave && daTenere && daTenere.dataset.chiave === eraChiave) daTenere.focus();
      else if (eraChiave === '__altro') apriAltro();
    }

    function apriAltro() {
      const a = riga.querySelector('.pillola.altro'); if (!a) return;
      const c = campoNuovo(); a.replaceWith(c); c.focus();
    }

    function correggi(g) {
      const b = g.querySelector('button.pillola'); if (!b || b.getAttribute('aria-pressed') !== 'true') return;
      const vecchia = b.dataset.voce, c = el('input', 'pillole-campo pillole-modifica'); c.type = 'text'; c.value = vecchia; c.setAttribute('aria-label', `Correggi «${vecchia}»`);
      let fatto = false;
      const chiudi = conferma => { if (fatto) return; fatto = true; if (conferma && c.value.trim() !== vecchia) cambia(L.modificaVoce(sel, vecchia, c.value)); else disegna(); };
      c.addEventListener('input', e => { if (o.autocorreggi && String(e.inputType ?? '').startsWith('insert')) { const n = L.autocorreggi(c.value, opzioniTesto()); if (n !== c.value) { c.value = n; c.setSelectionRange(n.length, n.length); } } });
      c.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); chiudi(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudi(false); } });
      c.addEventListener('blur', () => chiudi(true));
      g.replaceWith(c); c.focus(); c.select();
    }

    // ── tastiera e mouse, un solo ascoltatore per gruppo ──
    riga.addEventListener('click', e => {
      const x = e.target.closest('button.togli'); if (x) { cambia(L.spegni(sel, x.dataset.togli)); return; }
      const b = e.target.closest('button.pillola'); if (!b) return;
      if (b.classList.contains('altro')) { apriAltro(); return; }
      if (libero) return;                                            // le voci libere si tolgono con ×, non per sbaglio con un clic
      cambia(L.commuta(sel, b.dataset.voce));
    });
    riga.addEventListener('dblclick', e => { const g = e.target.closest('.pillola-gruppo'); if (g) correggi(g); });
    riga.addEventListener('keydown', e => {
      const b = e.target.closest?.('button.pillola'); if (!b || e.metaKey || e.ctrlKey || e.altKey) return;
      const tutti = [...riga.querySelectorAll('button.pillola')], i = tutti.indexOf(b);
      const vai = n => { if (!tutti[n]) return; e.preventDefault(); tutti.forEach(t => { t.tabIndex = -1; }); tutti[n].tabIndex = 0; tutti[n].focus(); };
      if (e.key === 'ArrowRight') vai(i + 1);
      else if (e.key === 'ArrowLeft') vai(i - 1);
      else if (e.key === 'Home') vai(0);
      else if (e.key === 'End') vai(tutti.length - 1);
      else if (e.key === 'F2' && !b.classList.contains('altro')) { e.preventDefault(); correggi(b.closest('.pillola-gruppo')); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && b.getAttribute('aria-pressed') === 'true' && (libero || b.closest('.pillola-gruppo').querySelector('.togli'))) {
        e.preventDefault(); const vicina = tutti[i + 1] ?? tutti[i - 1], ch = vicina?.dataset.chiave; cambia(L.spegni(sel, b.dataset.voce));
        const p = [...riga.querySelectorAll('button.pillola')].find(x => x.dataset.chiave === ch) ?? riga.querySelector('button.pillola'); if (p) { p.tabIndex = 0; p.focus(); }
      } else if (/^[1-9]$/.test(e.key) && !libero) {
        const voce = L.tastoNumerico(L.ordineVoci(voc, sel, o.modo).map(x => x.voce), e.key);
        if (voce) { e.preventDefault(); cambia(L.accendi(sel, voce)); }
      }
    });

    // ── le voci fuori elenco: la pagina le classifica; «nuovo» e «vicino» restano «da decidere» ──
    async function ricontrolla() {
      const mio = ++giro;
      if (!o.classifica || libero) return;
      const note = new Set(voc.map(chiave));
      const fuori = sel.filter(x => !note.has(chiave(x)));
      if (!fuori.length) { if (stati.size) { stati = new Map(); disegna(); } o.allaClassificazione?.([]); return; }
      let r; try { r = await o.classifica(fuori); } catch { return; }       // senza risposta le voci restano com'erano: nessun blocco
      if (mio !== giro) return;                                            // una risposta in ritardo non vale
      stati = new Map(r.map(x => [chiave(x.voce), x]));
      disegna();
      const lista = r.filter(x => DA_DECIDERE.has(x.stato));
      lista.forEach(x => o.alDaDecidere?.(x.voce, x));
      o.allaClassificazione?.(lista);
    }

    disegna(); ricontrolla();
    return {
      valori: () => [...sel],
      imposta(voci) { sel = [...voci]; stati = new Map(); disegna(); ricontrolla(); },
      metti(voce) { const n = L.accendi(sel, voce); if (n.length !== sel.length) cambia(n); },
      // Il testo scritto e non ancora chiuso con ; o Invio: va tenuto prima di salvare.
      chiudiInSospeso() { if (inSospeso?.value.trim()) { const v = L.dividi(inSospeso.value); inSospeso.value = ''; if (v.length) { sel = v.reduce((s, x) => L.accendi(s, x), sel); disegna(); ricontrolla(); o.alCambio?.([...sel]); } } },
      ricontrolla,
      daDecidere: () => [...stati.values()].filter(x => DA_DECIDERE.has(x.stato) && sel.some(s => chiave(s) === chiave(x.voce))),
      vocabolario(nuovo) { voc = [...nuovo]; disegna(); ricontrolla(); },
      fuoco() { (riga.querySelector('button.pillola[tabindex="0"]') ?? riga.querySelector('input'))?.focus(); },
    };
  }
  return { crea };
})();
