const { contextBridge, ipcRenderer } = require('electron');
const v = canale => (...a) => ipcRenderer.invoke(canale, ...a);
contextBridge.exposeInMainWorld('trama', {
  nativo: true,
  dizionarioEn: v('dizionario-en'),
  scegliFoglio: v('scegli-foglio'), normalizza: v('normalizza'), importa: v('importa'), esporta: v('esporta'),
  fondi: v('fondi'), qualita: v('qualita'), qualitaSchede: v('qualita-schede'),
  schede: v('schede'), scheda: v('scheda'), salvaScheda: v('salva-scheda'), schedaBozza: v('scheda-bozza'), creaScheda: v('crea-scheda'), fondoCrea: v('fondo-crea'), fondoEsporta: v('fondo-esporta'), fondoElimina: v('fondo-elimina'), archivioElimina: v('archivio-elimina'), dbSvuota: v('db-svuota'),
  vocabolariScheda: v('vocabolari-scheda'), classificaVoci: v('classifica-voci'), vocabolarioDecidi: v('vocabolario-decidi'),
  componiScheda: v('componi-scheda'), estraiDalTitolo: v('estrai-dal-titolo'), storiaScheda: v('storia-scheda'), annullaModifica: v('annulla-modifica'),
  luoghiFuori: v('luoghi-fuori'), grafieVicine: v('grafie-vicine'), recapElenco: v('recap-elenco'), recapScheda: v('recap-scheda'), luoghiAggiungi: v('luoghi-aggiungi'),
  backupFai: v('backup-fai'), backupElenco: v('backup-elenco'), backupRipristina: v('backup-ripristina'),
  registroScheda: v('registro-scheda'), importazioni: v('importazioni'), respinteDi: v('respinte-di'),
});
