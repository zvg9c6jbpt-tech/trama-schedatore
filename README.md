# Trama Schedatore

Un archivio di schede archivistiche sul proprio computer: si crea un fondo, si importa un foglio Excel (rivedendo le correzioni a spunte) o si scrive scheda per scheda, e si tiene d'occhio che cosa manca e che cosa non torna. Tutto sta in un solo file SQLite, nella tua cartella.

*A local archive for archival description: create a fund, import a sheet after reviewing each proposed correction, edit records one by one, and check what is missing. One SQLite file on your computer. Interface in Italian, with an English switch.*

## A chi serve
A chi descrive un fondo e vuole tenerlo in ordine nel tempo: l'archivista che scheda, corregge e riprende il lavoro il giorno dopo.

## Come si usa
L'app parte vuota: nessun fondo, nessuna scheda. Dalla Home si crea il primo fondo oppure si importa un foglio (il fondo nasce con il foglio).

- Importa. Scegli un foglio `.xlsx` nel modello a 28 colonne. Appena letto, vedi tutte le buste e tutte le schede del foglio, con l'esito di ciascuna: nuova, già nel database, oppure fuori con il motivo. Poi rivedi le correzioni (le sicure sono già spuntate, le altre le spunti tu) e importi. Il foglio com'è arrivato resta conservato. Da qui si esporta anche il fondo, in Excel o csv.
- Schedatura. L'elenco delle schede del fondo e la maschera per modificarle una a una; ogni scheda ricorda che cosa è stato cambiato e il testo di prima.
- Recap. Persone e luoghi citati nel fondo, con le grafie vicine e i luoghi che non sono nella lista.
- Qualità. Ciò che nelle schede va ancora visto.
- Gestione. Copie di sicurezza e ripristino.

I dati stanno in `Documenti/Trama Lite` (il file `trama.sqlite` e la tua copia della lista dei luoghi). Per usare un'altra cartella: variabile d'ambiente `TRAMA_DATI`.

## Che cosa non fa
- Non cambia nulla nel foglio che importi.
- Non manda dati in rete e non ha un servizio: tutto resta sul tuo computer.
- Le righe del foglio che non si possono importare (per esempio una Segnatura che non si legge) restano fuori, con il motivo scritto accanto.

## Prove
```
npm install
npm run compila
npm run prova
```
Le prove leggono i file della pagina e la aprono in un DOM simulato, anche davanti a un archivio vuoto. Per avviare l'app: `npx electron .`.

## Pacchetto
`npm run pacchetto:mac` produce uno zip per Mac con Apple Silicon (senza firma). Altri sistemi non sono stati provati.

Usa [`trama-nucleo`](https://github.com/zvg9c6jbpt-tech/trama-nucleo) per le regole, la lettura dei fogli e l'archivio. Per solo normalizzare un foglio, senza archivio, c'è [Trama Normalizzatore](https://github.com/zvg9c6jbpt-tech/trama-normalizzatore). Licenza MIT.
