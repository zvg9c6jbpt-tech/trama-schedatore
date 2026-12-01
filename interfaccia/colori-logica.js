// I colori delle pillole: un colore per reato (la palette di Trama Lite in R, R/colori.R) e uno per luogo (stabile per nome).
// Il nome resta sempre scritto: il colore aiuta a ritrovare la voce, non è l'unico modo di leggerla.
const ColoriLogica = (() => {
  const REATI = {
    'eresia': ['#983D9F', '#E964B7'], 'magia': ['#5C1E60', '#CFA3E6'], 'bestemmia e miscredenza': ['#A7AA22', '#BFD408'],
    'sacramenti': ['#536A3A', '#A8BE8D'], 'giurisdizione': ['#5C564F', '#BFC1C2'], 'ebraismo': ['#EC7F4C', '#EF9B61'],
    'censura': ['#5C8F15', '#98CE47'], 'crimini sessuali': ['#BE4D70', '#D77C98'], 'santità': ['#9C916D', '#DBD2AC'],
    'clero': ['#2B2B29', '#F3E4DF'], 'islam': ['#17877B', '#97DCE2'],
  };
  const RISERVA = [['#6D5A2E', '#C9B27A'], ['#48606E', '#9FB6C4'], ['#7A4A64', '#CFA0B9'], ['#556B52', '#A9C2A4']];
  // Per i luoghi: 16 tinte distinte (chiaro, scuro). Stesso nome = stesso colore, sempre.
  const LUOGHI = [['#B4322A', '#F0877D'], ['#1F6F8B', '#7FC4DE'], ['#8A5A00', '#E3B964'], ['#2F6B4A', '#7CCBA0'], ['#6B3FA0', '#B79BE6'], ['#C2571A', '#F2A06B'],
    ['#0F766E', '#6FD6CB'], ['#A3366F', '#E58FBC'], ['#4D6B1F', '#B5D17A'], ['#3F4F86', '#A9B7F0'], ['#8C2F39', '#E39AA2'], ['#5E6B73', '#B7C4CC'],
    ['#9A7B0A', '#E8CF5B'], ['#2A5DA8', '#8DB4EE'], ['#7B4B2A', '#D6A982'], ['#1E7F5C', '#86DDB8']];
  const chiave = s => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
  const somma = s => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
  // Restituisce [chiaro, scuro] per una voce di «reato» o «luogo».
  const colore = (tipo, voce) => {
    const k = chiave(voce);
    if (tipo === 'reato') return REATI[k] ?? RISERVA[somma(k) % RISERVA.length];
    if (tipo === 'luogo') return LUOGHI[somma(k) % LUOGHI.length];
    return null;
  };
  return { REATI, LUOGHI, RISERVA, colore };
})();
