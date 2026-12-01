const $ = id => document.getElementById(id);
const T = window.trama;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const bollo = (tipo, testo, n) => `<span class="bollo bollo--${tipo}">${n !== undefined ? `<b>${n}</b>` : ''}${esc(testo)}</span>`;
const MAX_RIGHE = 500;

// Esito di un'azione: una riga di testo. Il bollo è riservato agli stati delle schede, non alle conferme.
const messaggio = (t, errore, fisso) => { const m = $('messaggio'); m.className = errore ? 'errore' : ''; m.textContent = t || ''; m.title = t ? 'Clic per chiudere' : ''; clearTimeout(chiudiMessaggio); if (t && !errore && !fisso) chiudiMessaggio = setTimeout(() => { if (m.textContent === t) m.textContent = ''; }, 7000); };
let chiudiMessaggio;
$('messaggio').onclick = () => messaggio('');
const guarda = f => async (...a) => { try { await f(...a); } catch (e) { messaggio(e.message, true); } };
const tabella = (intest, righe, numeri = []) => `<div class="scroll"><table><thead><tr>${intest.map((h, i) => `<th scope="col"${numeri.includes(i) ? ' class="num"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${righe.join('')}</tbody></table></div>`;

const caricaHome = () => Home.carica();

// ── navigazione ──
let sezione = 'home';
function vai(sez) {
  if (sez !== 'schede' && !scartaModifiche()) return;
  sezione = sez;
  document.querySelectorAll('nav [role=tab]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.sez === sez)));
  document.querySelectorAll('main > section').forEach(s => s.hidden = s.id !== 'sez-' + sez);
  messaggio('');
  return ({ home: caricaHome, importa() {}, qualita: caricaQualita, schede: caricaSchede, recap: () => Recap.carica(), gestione: caricaGestione })[sez]()?.catch?.(e => messaggio(e.message, true));
}
document.querySelectorAll('nav [role=tab]').forEach(b => b.onclick = () => vai(b.dataset.sez));

// ── fondo di lavoro: si sceglie dal pannello, uno solo alla volta ──
const CHIAVE_SELEZIONE = 'trama.selezione';
let sel = { archivio: '', fondoId: '' };
const fondoCorrente = () => sel.fondoId;
const archivioCorrente = () => sel.archivio;
// Su che cosa filtrano Qualità, Schede e Recap: il fondo di lavoro.
const ambito = () => fondoCorrente() || null;
const selezione = () => ({ archivio: archivioCorrente() || null, fondoId: fondoCorrente() || null });
const salvaSelezione = () => { try { localStorage.setItem(CHIAVE_SELEZIONE, JSON.stringify(sel)); } catch { /* ricordare la scelta è una comodità */ } };
const selezioneSalvata = () => { try { return JSON.parse(localStorage.getItem(CHIAVE_SELEZIONE)) ?? {}; } catch { return {}; } };
let elencoFondi = [];
// Sceglie archivio e fondo; se non esistono più (database ripristinato) torna al primo archivio e al suo primo fondo.
function scegliSelezione(archivio, fondoId) {
  sel = StrutturaLogica.sceltaValida(elencoFondi, { archivio, fondoId });
  salvaSelezione(); Selettore.aggiorna();
  $('esp-fondo-nome').textContent = StrutturaLogica.etichettaSelezione(elencoFondi, sel).fondo;
  $('esporta-fondo-xlsx').disabled = $('esporta-fondo-csv').disabled = !sel.fondoId;
}
for (const [id, formato] of [['esporta-fondo-xlsx', 'xlsx'], ['esporta-fondo-csv', 'csv']]) $(id).onclick = guarda(async () => {
  const e = await T.fondoEsporta(fondoCorrente(), formato); if (e) messaggio(`${e.schede} schede esportate in ${e.file}.`);
});
async function riempiFondi() {
  const prima = archivioCorrente() ? { ...sel } : selezioneSalvata();
  elencoFondi = await T.fondi();
  scegliSelezione(prima.archivio, prima.fondoId);
}
const ricaricaSezione = async () => { await ({ home: caricaHome, qualita: caricaQualita, schede: caricaSchede, recap: () => Recap.carica() })[sezione]?.(); await contatori(); };
// Cambia il fondo di lavoro: prima chiede di non perdere una scheda modificata. Restituisce false se l'utente rinuncia (la scelta resta quella di prima).
async function cambiaSelezione(archivio, fondoId) {
  if (!scartaModifiche()) return false;
  scegliSelezione(archivio, fondoId); chiudiScheda(); filtro = null; selezionate = new Set(); filtroElenco = 'Tutti';
  try { await ricaricaSezione(); } catch (e) { messaggio(e.message, true); }
  return true;
}
// Dopo un'eliminazione: niente scheda aperta né selezione, il fondo di lavoro torna valido e la sezione si ridisegna.
async function rinfresca() { chiudiScheda(); filtro = null; selezionate = new Set(); filtroElenco = 'Tutti'; await riempiFondi(); await ricaricaSezione(); }
Selettore.init({ $, selezione: () => ({ ...sel }), fondi: () => elencoFondi, sceglie: cambiaSelezione, ricaricaFondi: riempiFondi, rinfresca, T, messaggio });
async function contatori() {
  const [q, l] = await Promise.all([T.qualita(ambito()), T.luoghiFuori(ambito())]);
  const da = q.filter(r => r.gruppo === 'Da vedere').length;
  $('c-qualita').hidden = !da; $('c-qualita').textContent = da; $('c-recap').hidden = !l.length; $('c-recap').textContent = l.length; $('c-recap').title = `${l.length} luoghi fuori dalla lista`;
  return q;
}

// ── Importa ──
const passo = n => document.querySelectorAll('.passi li').forEach(li => { const k = Number(li.dataset.passo); li.className = k < n ? 'fatto' : k === n ? 'attivo' : ''; });
const pulisci = s => s.toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
// ── Revisione: la stessa del Normalizzatore (condiviso/revisione.js); qui in più l'importazione nell'archivio ──
// Le decisioni vivono nel modulo e viaggiano con «Salva il foglio corretto» e «Importa nell'archivio»; un foglio nuovo le azzera.
Revisione.init({ $, T, esc, bollo, messaggio, guarda, passo, attiva: () => sezione === 'importa' && !$('p-revisione').hidden && !!$('r-elenco') });
const normalizzaFoglioScelto = async nome => {
  const r = await T.normalizza(nome, selezione());
  messaggio(''); mostraRevisione(r);
};
$('scegli').onclick = guarda(async () => {
  if (T.nativo) {   // nell'app Electron il foglio si sceglie con il dialogo di sistema
    const nome = await T.scegliFoglio(); if (!nome) return;
    messaggio('Normalizzo…'); return normalizzaFoglioScelto(nome);
  }
  $('file').value = ''; $('file').click();
});
$('file').onchange = guarda(async () => {
  const file = $('file').files[0]; if (!file) return;
  messaggio('Normalizzo…');
  await T.scegliFoglio(file);
  await normalizzaFoglioScelto(file.name);
});
// Sopra le correzioni: dove va il foglio, che cosa entra e che cosa resta fuori.
function intestazione(r, diverso) {
  const parla = r.destinazioni.map(d => `${esc(d.fondo)} · ${esc(d.archivio)} (${d.righe})`).join('; ') || 'nessun fondo: nessuna riga ha una Segnatura con archivio e fondo';
  const scelto = elencoFondi.find(x => x.id === fondoCorrente());
  const fuori = r.respinte.length ? `<button type="button" class="link" id="r-fuori" aria-expanded="false" aria-controls="r-fuori-elenco">${plurale(r.respinte.length, 'riga fuori', 'righe fuori')}</button>` : '0 fuori';
  return `
    <div class="dest${diverso ? ' attenzione' : ''}"><strong>Il foglio parla di:</strong> ${parla}.${diverso ? `<br>Non coincide con la selezione («${esc(scelto ? `${scelto.denominazione} · ${scelto.archivio}` : archivioCorrente())}»).` : ''}</div>
    <p class="nota">${r.righe} righe lette: ${r.nuove} schede nuove, ${r.esistenti} già nel database (non si toccano), ${fuori}.${r.sconosciute.length ? ` <button type="button" class="link" id="r-colonne" aria-expanded="false" aria-controls="r-colonne-elenco">${plurale(r.sconosciute.length, 'colonna fuori dal modello', 'colonne fuori dal modello')}</button>` : ''}</p>
    ${ContenutoFoglio.html(r.elenco, { esc, bollo })}
    ${r.sconosciute.length ? `<p id="r-colonne-elenco" class="nota r-fuori" hidden>Non entrano nei campi della scheda, ma i valori restano nel registro della scheda: <strong>${r.sconosciute.map(esc).join(', ')}</strong>.</p>` : ''}
    <div id="r-fuori-elenco" class="r-fuori" hidden><p class="nota">Righe che non entrano nell'archivio, con il motivo. Non entrano nel foglio salvato: il motivo sta nel suo foglio «Da correggere».</p>${r.respinte.length > MAX_RIGHE ? `<p class="nota">Mostrate le prime ${MAX_RIGHE} di ${r.respinte.length}.</p>` : ''}${tabella(['Riga', 'Motivo'], r.respinte.slice(0, MAX_RIGHE).map(x => `<tr><td class="mono">${x.riga}</td><td class="libero">${esc(x.motivo)}</td></tr>`))}</div>`;
}
const plurale = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`;
function mostraRevisione(r) {
  const dentro = r.nuove, diverso = r.coerenza.esito === 'diverso';
  const importaCon = async d => {
    const e = await T.importa(diverso, d); versione++; passo(4);
    const p = $('p-revisione'); p.classList.remove('revisione');
    p.innerHTML = `<div class="dest"><strong>Fatto.</strong> Importate ${e.inserite} schede; già presenti ${e.esistenti} (non toccate); respinte ${e.respinte.length}.${(e.avvisi?.nonScattate ?? 0) + (e.avvisi?.diverse ?? 0) ? ` <strong>Attenzione:</strong> ${e.avvisi.nonScattate + e.avvisi.diverse} correzioni accettate non sono entrate come nell'elenco, perché dipendevano da una che avevi respinto.` : ''}<br><span class="nota">Ogni scheda ricorda che cosa è stato cambiato e il testo di prima (si vede nella scheda). Il foglio com'è arrivato è conservato in: <span class="mono">${esc(e.copia)}</span></span></div>
      ${e.respinte.length ? tabella(['Riga', 'Motivo'], e.respinte.map(x => `<tr><td class="mono">${x.riga}</td><td class="libero">${esc(x.motivo)}</td></tr>`)) : ''}
      ${ContenutoFoglio.html(r.elenco, { esc, bollo })}
      <div class="azioni-revisione"><button id="vai-schede">Vai alle schede</button><button id="altro" class="secondario">Importa un altro foglio</button></div>`;
    $('vai-schede').onclick = () => vai('schede'); $('altro').onclick = () => Revisione.azzera();
    await riempiFondi();
    const d0 = r.destinazioni[0], f = d0 && elencoFondi.find(x => pulisci(x.archivio) === pulisci(d0.archivio) && pulisci(x.denominazione) === pulisci(d0.fondo));
    if (f) scegliSelezione(f.archivio, f.id);   // da qui si lavora sul fondo appena importato
    await contatori();
  };
  Revisione.mostra(r, {
    intestazione: intestazione(r, diverso),
    ricomincia: diverso ? 'Annulla' : 'Scegli un altro foglio',
    prima: [{ id: 'importa-cosi', testo: 'Importa com\'è, senza correggere', classe: 'secondario', titolo: 'Importa il foglio senza applicare nessuna correzione', disabilitato: !dentro, onclick: ({ senzaCorrezioni }) => importaCon(senzaCorrezioni) }],
    dopo: [{ id: 'importa', testo: `${diverso ? (r.coerenza.nuovo ? 'Importa come nuovo fondo' : 'Importa nel fondo del foglio') : 'Importa nell\'archivio'} · ${dentro} schede nuove`, disabilitato: !dentro, onclick: ({ decisioni }) => importaCon(decisioni) }],
  });
}

// ── Qualità ──
async function caricaQualita() {
  await riempiFondi();
  const q = await contatori();
  const da = q.filter(r => r.gruppo === 'Da vedere');
  $('q-riassunto').textContent = da.length ? `${da.length} controlli con casi da vedere` : 'Nessuna anomalia';
  const gruppi = [['Da vedere', 'decidere', ''], ['Lavoro di fondo, non anomalie', 'tracciata', 'piatto'], ['A posto', 'vidimata', 'piatto']];
  $('q-esito').innerHTML = gruppi.map(([g, tipo, cl]) => { const r = q.filter(x => x.gruppo === g); if (!r.length) return '';
    return `<div class="gruppo ${cl}"><h3>${bollo(tipo, g, r.length)}</h3>${r.map(x => `<div class="controllo"><span class="n">${x.casi}</span><span>${esc(x.controllo)}${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</span>${x.casi ? `<button class="secondario" data-controllo="${esc(x.controllo)}">Vedi le schede</button>` : '<span></span>'}</div>`).join('')}</div>`; }).join('');
  $('q-esito').querySelectorAll('[data-controllo]').forEach(b => b.onclick = guarda(async () => {
    const ids = await T.qualitaSchede(b.dataset.controllo, ambito());
    if (!ids) return messaggio('Questo controllo non riguarda singole schede: guarda la nota.', true);
    filtro = { controllo: b.dataset.controllo, ids: new Set(ids) }; $('s-cerca').value = ''; vai('schede');
  }));
  await caricaGrafie();
}
async function caricaGrafie() {
  const [p, l] = await Promise.all([T.grafieVicine('persone', ambito()), T.grafieVicine('luoghi', ambito())]);
  const blocco = (titolo, righe) => `<h4 class="sottotitolo">${esc(titolo)} (${righe.length})</h4>${righe.length ? tabella(['Forme', 'Quante'], righe.map(r => `<tr><td class="libero">${esc(r.forme)}</td><td class="num">${r.n}</td></tr>`), [1]) : '<p class="vuoto">Nessuna grafia divergente.</p>'}`;
  $('q-grafie').innerHTML = blocco('Persone', p) + blocco('Luoghi', l);
}
$('q-aggiorna').onclick = guarda(async () => { await caricaQualita(); await caricaGrafie(); });

// ── Schede ──
let giro = 0, filtro = null, righeVisibili = [], righeTutte = [], filtroElenco = 'Tutti', selezionate = new Set(), anomalie = new Map(), annChiave = null, versione = 0;
async function calcolaAnomalie() {
  const chiave = `${archivioCorrente()}:${fondoCorrente()}:${versione}`; if (chiave === annChiave) return;   // costa una chiamata per controllo: si rifà solo se i dati sono cambiati
  const q = await T.qualita(ambito()); anomalie = new Map();
  for (const r of q.filter(x => x.gruppo === 'Da vedere')) {
    const ids = await T.qualitaSchede(r.controllo, ambito()); if (!ids) continue;
    for (const id of ids) anomalie.set(id, [...(anomalie.get(id) ?? []), r.controllo]);
  }
  annChiave = chiave;
}
async function caricaSchede() {
  const mio = ++giro;
  await riempiFondi();
  const [r] = await Promise.all([T.schede({ fondoId: ambito() ?? undefined, cerca: $('s-cerca').value, limite: 10000 }), calcolaAnomalie()]);
  if (mio !== giro) return;   // una risposta arrivata in ritardo non sovrascrive una ricerca più recente
  righeTutte = filtro ? r.filter(x => filtro.ids.has(x.id)) : r;
  righeVisibili = ElencoLogica.filtra(righeTutte, { filtro: filtroElenco, errori: new Set(anomalie.keys()) });
  disegnaFiltri();
  $('s-filtro').hidden = !filtro;
  if (filtro) { $('s-filtro').innerHTML = `${esc(filtro.controllo)}<button type="button" aria-label="Togli il filtro">×</button>`; $('s-filtro').querySelector('button').onclick = guarda(async () => { filtro = null; await caricaSchede(); }); }
  const attiva = $('s-form').dataset.id;
  let bustaCorr = null, html = '';
  for (const x of righeVisibili) {
    if (x.busta !== bustaCorr || html === '') { bustaCorr = x.busta; const n = righeVisibili.filter(y => y.busta === bustaCorr).length; html += `<div class="busta"><span>Busta ${x.busta ?? '?'}</span><span>${n} schede</span></div>`; }
    const a = anomalie.get(x.id), p = a ? Math.min(a.length, 3) : 0;
    html += `<div class="rg${x.id === attiva ? ' attiva' : ''}" data-id="${esc(x.id)}" tabindex="0"><input type="checkbox" class="sceglie" aria-label="Seleziona la scheda b.${x.busta ?? '?'} f.${x.fascicolo ?? '?'}"${selezionate.has(x.id) ? ' checked' : ''}><span class="et">f.${x.fascicolo ?? '?'}</span><span class="t"><b title="${esc(x.titolo ?? '')}">${esc(x.titolo ?? '(senza titolo)')}</b><small>${esc([x.estremoRemoto, ...(a ?? [])].filter(v => v != null && v !== '').join(' · ')) || '&nbsp;'}</small><small class="rg-dati">Reato: ${esc(x.reati.join(', ') || '—')} · Luoghi: ${esc(x.luoghi.join(', ') || '—')}${x.completezza < 4 ? ' · da completare' : ''}</small></span>${p ? `<i class="punto p${p}" title="${esc(a.join('\n'))}"></i>` : '<i></i>'}</div>`;
  }
  $('s-elenco').innerHTML = html || '<p class="vuoto pad">Nessuna scheda.</p>';
  $('s-conto').textContent = `${righeVisibili.length} schede${r.length >= 10000 ? ' (limite raggiunto: restringi la ricerca)' : ''}${anomalie.size ? ` · ${[...anomalie.keys()].length} con anomalie` : ''}`;
  $('s-elenco').querySelectorAll('.rg').forEach(tr => { tr.onclick = guarda(() => apri(tr.dataset.id)); tr.onkeydown = e => { if (e.key === 'Enter' && e.target === tr) tr.click(); }; });
  $('s-elenco').querySelectorAll('.sceglie').forEach(c => { c.onclick = e => e.stopPropagation(); c.onchange = () => { selezionate = ElencoLogica.alterna(selezionate, c.closest('.rg').dataset.id); disegnaSelezione(); }; });
  disegnaSelezione();
  $('s-vuota').hidden = !$('s-form').hidden;
}
// Filtri (Tutti / Da completare / Con errori) e selezione multipla: la logica è in ElencoLogica, qui solo la pagina.
function disegnaFiltri() {
  const c = ElencoLogica.conti(righeTutte, new Set(anomalie.keys())), n = { Tutti: c.tutti, 'Da completare': c.daCompletare, 'Con errori': c.conErrori };
  const box = $('s-filtri'); box.textContent = '';
  for (const f of ElencoLogica.FILTRI) {
    const b = document.createElement('button'); b.type = 'button'; b.className = `chip${f === filtroElenco ? ' attivo' : ''}`; b.setAttribute('aria-pressed', String(f === filtroElenco));
    b.textContent = `${f} ${n[f]}`; b.onclick = guarda(async () => { filtroElenco = f; await caricaSchede(); }); box.append(b);
  }
}
function disegnaSelezione() {
  const n = ElencoLogica.quante(selezionate);
  $('s-selezione').hidden = !n; $('s-selezione-n').textContent = ElencoLogica.frase(selezionate); $('s-selezione-frase').textContent = ElencoLogica.FRASE_BLOCCO;
  const tutteSel = righeVisibili.length > 0 && righeVisibili.every(r => selezionate.has(r.id));
  $('s-tutte').checked = tutteSel; $('s-tutte').indeterminate = !tutteSel && righeVisibili.some(r => selezionate.has(r.id));
  $('s-elenco').querySelectorAll('.rg').forEach(tr => { const c = tr.querySelector('.sceglie'); if (c) c.checked = selezionate.has(tr.dataset.id); });
}
$('s-tutte').onchange = () => { selezionate = $('s-tutte').checked ? new Set([...selezionate, ...ElencoLogica.tutte(righeVisibili)]) : new Set([...selezionate].filter(id => !righeVisibili.some(r => r.id === id))); disegnaSelezione(); };
$('s-nuovo-fascicolo').onclick = guarda(async () => { const id = nuovaFondo(); if (!id) return messaggio('Scegli prima il fondo di lavoro.', true); await Scheda.nuova(id, 'vuota'); });
let cerca; $('s-cerca').oninput = () => { clearTimeout(cerca); cerca = setTimeout(guarda(caricaSchede), 180); };

const scartaModifiche = () => Scheda.puoiLasciare();
const chiudiScheda = () => Scheda.azzera();
const apri = (id, nuova = true) => { try { localStorage.setItem('trama.ultimaScheda', JSON.stringify(righeVisibili.find(r => r.id === id) ?? { id })); } catch { /* è solo una comodità */ } return Scheda.apri(id, righeVisibili, nuova); };
// Dalla Home: apre la Schedatura e poi la scheda (l'elenco deve essere già caricato).
async function apriScheda(id) { await vai('schede'); if (sezione === 'schede') apri(id); }
const storiaImportazione = reg => `<details class="storia"><summary>Com'è entrata: foglio «${esc(reg.file ?? '?')}», riga ${reg.riga} ${reg.modifiche.length ? bollo('tracciata', 'corretto', reg.modifiche.length) : ''} ${reg.proposte.length ? bollo('decidere', 'da decidere', reg.proposte.length) : ''} ${reg.fuori.length ? bollo('annullata', 'colonne fuori modello', reg.fuori.length) : ''}</summary>
  ${reg.modifiche.length ? tabella(['Colonna', 'Nel foglio → nella scheda', 'Regola'], reg.modifiche.map(m => `<tr><td>${esc(m.colonna)}</td><td><del>${esc(m.prima === '' ? '(vuoto)' : m.prima)}</del> → <ins>${esc(m.dopo)}</ins></td><td>${esc(m.regola)}</td></tr>`)) : ''}
  ${reg.proposte.length ? tabella(['Colonna', 'Da decidere'], reg.proposte.map(m => `<tr><td>${esc(m.colonna)}</td><td class="libero">${esc(m.testo)}</td></tr>`)) : ''}
  ${reg.fuori.length ? `<p class="nota">Colonne del foglio che non sono del modello: il valore non è nei campi della scheda, ma resta qui.</p>${tabella(['Colonna', 'Valore'], reg.fuori.map(m => `<tr><td>${esc(m.colonna)}</td><td class="libero">${esc(m.valore)}</td></tr>`))}` : ''}</details>`;
Scheda.init({ $, T, esc, messaggio, guarda, bollo, righe: () => righeVisibili, anomalie: id => anomalie.get(id) ?? [], storiaImportazione,
  dopoSalvataggio: async () => { versione++; await caricaSchede(); await contatori(); } });
// ── Menu «Nuova scheda» ──
const nuovaChiudi = () => { $('s-nuova-menu').hidden = true; $('s-nuova').setAttribute('aria-expanded', 'false'); };
const nuovaFondo = () => fondoCorrente() || $('s-nuova-fondo').value;
async function nuovaAggiorna() {
  const id = nuovaFondo();
  for (const [modo, el] of [['seguente', 's-nuova-seguente'], ['nuova-busta', 's-nuova-busta']]) $(el).textContent = id ? 'leggo i numeri…' : 'scegli prima il fondo';
  if (!id) return;
  const fmt = b => (b.busta == null ? 'senza numeri' : `b.${b.busta} f.${b.fascicolo}`);
  const [s, n] = await Promise.all([T.schedaBozza(id, 'seguente'), T.schedaBozza(id, 'nuova-busta')]);
  if (nuovaFondo() !== id) return;
  $('s-nuova-seguente').textContent = `${fmt(s)}, con gli stessi dati del fascicolo precedente`;
  $('s-nuova-busta').textContent = `${fmt(n)}, nella prima busta libera`;
}
async function nuovaApri() {
  const m = $('s-nuova-menu'), sel = $('s-nuova-fondo');
  if (!fondoCorrente()) { sel.textContent = ''; const v = document.createElement('option'); v.value = ''; v.textContent = 'Scegli il fondo…'; sel.append(v);
    for (const f of (archivioCorrente() ? elencoFondi.filter(x => x.archivio === archivioCorrente()) : elencoFondi)) { const o = document.createElement('option'); o.value = f.id; o.textContent = `${f.archivio} · ${f.denominazione}`; sel.append(o); } }
  $('s-nuova-fondo-riga').hidden = !!fondoCorrente();
  m.hidden = false; $('s-nuova').setAttribute('aria-expanded', 'true');
  (fondoCorrente() ? m.querySelector('.voce-nuova') : sel).focus();
  await nuovaAggiorna();
}
$('s-nuova').addEventListener('click', guarda(async () => { if ($('s-nuova-menu').hidden) await nuovaApri(); else nuovaChiudi(); }));
$('s-nuova-fondo').addEventListener('change', guarda(nuovaAggiorna));
for (const b of document.querySelectorAll('.voce-nuova')) b.addEventListener('click', guarda(async () => { const id = nuovaFondo(); nuovaChiudi(); await Scheda.nuova(id, b.dataset.modo); }));
$('s-nuova-menu').addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); nuovaChiudi(); $('s-nuova').focus(); return; }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const v = [...$('s-nuova-menu').querySelectorAll('select:not([hidden]), button')].filter(x => !x.closest('[hidden]') || x.closest('#s-nuova-menu') === x), i = v.indexOf(document.activeElement);
  e.preventDefault(); v[(i + (e.key === 'ArrowDown' ? 1 : -1) + v.length) % v.length]?.focus();
});
document.addEventListener('click', e => { if (!$('s-nuova-menu').hidden && !e.target.closest('.menu-nuova')) nuovaChiudi(); });

document.addEventListener('keydown', e => {
  if (sezione !== 'schede') return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (Scheda.stato().scheda) guarda(() => Scheda.salva())(); return; }
  const scrive = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if (scrive || e.metaKey || e.ctrlKey || e.altKey || !['j', 'k'].includes(e.key.toLowerCase())) return;
  if (Scheda.stato().scheda && !Scheda.stato().id) return;          // da una scheda nuova J e K non portano da nessuna parte
  const i = righeVisibili.findIndex(x => x.id === Scheda.stato().id), n = e.key.toLowerCase() === 'j' ? i + 1 : i - 1;
  if (righeVisibili[n]) { e.preventDefault(); guarda(apri)(righeVisibili[n].id); }
});

// ── Recap ──
Recap.init({ $, T, guarda, messaggio, vai, apriScheda, ambito, contatori });

// ── Gestione ──
async function caricaGestione() {
  const [b, imp] = await Promise.all([T.backupElenco(), T.importazioni()]);
  $('g-importazioni').innerHTML = imp.length ? tabella(['Quando', 'Foglio', 'Nuove', 'Già presenti', 'Respinte'], imp.map(x => `<tr><td>${new Date(x.quando).toLocaleString('it-IT')}</td><td title="${esc(x.copia ?? '')}">${esc(x.file)}</td><td class="num">${x.nuove}</td><td class="num">${x.esistenti}</td><td class="num">${x.respinte ? `<button class="secondario" data-r="${x.id}">${x.respinte} · vedi</button>` : 0}</td></tr><tr hidden id="resp-${x.id}"><td colspan="5"></td></tr>`), [2, 3, 4]) : '<p class="vuoto">Nessuna importazione ancora.</p>';
  $('g-importazioni').querySelectorAll('button[data-r]').forEach(bt => bt.onclick = guarda(async () => {
    const tr = $('resp-' + bt.dataset.r), aperto = !tr.hidden;
    if (aperto) { tr.hidden = true; return; }
    const r = await T.respinteDi(Number(bt.dataset.r));
    tr.firstChild.innerHTML = `<p class="nota">Righe rimaste fuori, con il contenuto com'era nel foglio. Il foglio intero è in «fogli-importati».</p>` + tabella(['Riga', 'Motivo', 'Segnatura', 'Titolo', 'Altri valori'], r.map(x => `<tr><td class="num">${x.riga}</td><td>${esc(x.motivo)}</td><td class="mono">${esc(x.originale.Segnatura)}</td><td>${esc(x.originale.Titolo)}</td><td class="libero">${esc(Object.entries(x.originale).filter(([k]) => k !== 'Segnatura' && k !== 'Titolo').map(([k, v]) => `${k}: ${v}`).join(' · '))}</td></tr>`), [0]);
    tr.hidden = false;
  }));
  $('g-esito').innerHTML = b.length ? tabella(['Backup', 'Quando', 'Dimensione', ''], b.map(x => `<tr><td class="mono">${esc(x.file)}</td><td>${new Date(x.data).toLocaleString('it-IT')}</td><td class="num">${(x.byte / 1048576).toFixed(1)} MB</td><td class="dx"><button class="secondario" data-f="${esc(x.file)}">Ripristina</button></td></tr>`), [2]) : '<p class="vuoto">Nessun backup ancora.</p>';
  $('g-esito').querySelectorAll('button[data-f]').forEach(bt => bt.onclick = guarda(async () => {
    if (!confirm(`Ripristinare «${bt.dataset.f}»? Prima di sostituire il database se ne salva una copia di sicurezza.`)) return;
    chiudiScheda(); await T.backupRipristina(bt.dataset.f); versione++; messaggio('Ripristinato. Il database di prima è nella cartella «sicurezza».'); await caricaGestione(); await riempiFondi(); await contatori();
  }));
}
$('g-svuota').onclick = guarda(async () => {
  const r = await T.dbSvuota(); if (!r) return;
  versione++; await rinfresca(); await caricaGestione(); messaggio(`Database svuotato: ${r.fondi} fondi e ${r.schede} schede tolti. Una copia di prima è in «sicurezza».`);
});
$('g-backup').onclick = guarda(async () => { const p = await T.backupFai(); messaggio(`Backup salvato: ${p.split(/[\\/]/).pop()}`); await caricaGestione(); });

Home.init({ $, T, guarda, messaggio, vai, apriScheda, apriRecapFuori: () => { Recap.apriFiltroFuori(); return vai('recap'); }, fondi: () => elencoFondi, selezione: () => ({ ...sel }), sceglie: cambiaSelezione });
guarda(async () => { await riempiFondi(); await contatori(); vai('home'); })();

// ── Lingua dell'interfaccia: l'italiano è l'originale, l'inglese traduce lo schermo (non il database né i fogli). La scelta si ricorda. ──
const CHIAVE_LINGUA = 'trama.lingua';
const linguaSalvata = () => { try { return localStorage.getItem(CHIAVE_LINGUA) === 'en' ? 'en' : 'it'; } catch { return 'it'; } };
const cambiaLingua = async lingua => {
  try { await Traduci.imposta(lingua); } catch (e) { messaggio(e.message, true); return; }
  $('inglese').setAttribute('aria-pressed', String(lingua === 'en'));
  try { localStorage.setItem(CHIAVE_LINGUA, lingua); } catch { /* ricordare la scelta è una comodità */ }
};
$('inglese').onclick = () => cambiaLingua($('inglese').getAttribute('aria-pressed') === 'true' ? 'it' : 'en');
if (linguaSalvata() === 'en') cambiaLingua('en');
