// La logica del dorso, del pannello archivio/fondo e del modulo «Nuovo», senza toccare la pagina.
// Funzioni pure: non modificano mai ciò che ricevono. Provate da prove/struttura-logica.test.ts.
const StrutturaLogica = (() => {
  const VOCI_DORSO = [
    { sez: 'home', etichetta: 'Home' }, { sez: 'importa', etichetta: 'Importa' }, { sez: 'schede', etichetta: 'Schedatura' },
    { sez: 'recap', etichetta: 'Recap' }, { sez: 'qualita', etichetta: 'Qualità' }, { sez: 'gestione', etichetta: 'Gestione' },
  ];
  const APERTURA = 'home';
  const FRASE_GESTIONE = 'Rinominare arriva con la gestione di archivi e fondi.';
  const FONTE_MAX = 500;

  const chiave = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ordina = (a, b) => (chiave(a) < chiave(b) ? -1 : chiave(a) > chiave(b) ? 1 : 0);

  const archivi = elenco => {
    const m = new Map();
    for (const f of elenco) {
      const x = m.get(f.archivio) || { nome: f.archivio, schede: 0, fondi: 0 };
      x.schede += f.schede; x.fondi += 1; m.set(f.archivio, x);
    }
    return [...m.values()].sort((a, b) => ordina(a.nome, b.nome));
  };

  const fondiDi = (elenco, archivio) => elenco.filter(f => f.archivio === archivio)
    .map(f => ({ id: f.id, denominazione: f.denominazione, schede: f.schede }))
    .sort((a, b) => ordina(a.denominazione, b.denominazione));

  const conRicerca = fondi => fondi.length > 8;
  const cercaFondi = (fondi, q) => { const k = chiave(q || '').trim(); return k ? fondi.filter(f => chiave(f.denominazione).includes(k)) : fondi.slice(); };

  const etichettaSelezione = (elenco, sel) => {
    const f = elenco.find(x => x.id === sel.fondoId && x.archivio === sel.archivio);
    return f ? { archivio: f.archivio, fondo: f.denominazione } : { archivio: '', fondo: '' };
  };

  // Un solo fondo attivo sempre: se l'archivio non c'è si torna al primo; se il fondo manca o è di un altro archivio, al primo dell'archivio.
  const sceltaValida = (elenco, sel) => {
    const lista = archivi(elenco);
    if (!lista.length) return { archivio: '', fondoId: '' };
    const archivio = lista.some(a => a.nome === sel.archivio) ? sel.archivio : lista[0].nome;
    const fondi = fondiDi(elenco, archivio);
    const fondoId = fondi.some(f => f.id === sel.fondoId) ? sel.fondoId : fondi[0].id;
    return { archivio, fondoId };
  };

  const controllaModulo = v => {
    if (!String(v.archivio || '').trim()) return 'Scrivi il nome dell\'archivio (es. «Archivio di Stato di Modena»).';
    if (!String(v.denominazione || '').trim()) return 'Scrivi il nome del fondo (es. «Inquisizione»).';
    if (String(v.fonte || '').length > FONTE_MAX) return 'La fonte è troppo lunga: al massimo 500 caratteri.';
    return null;
  };

  return { VOCI_DORSO, APERTURA, FRASE_GESTIONE, FONTE_MAX, archivi, fondiDi, conRicerca, cercaFondi, etichettaSelezione, sceltaValida, controllaModulo };
})();
