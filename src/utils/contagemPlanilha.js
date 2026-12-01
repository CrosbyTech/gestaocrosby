// Planilha da contagem física: lê SÓ código, modelo, cor e tamanho. Quantidade sugerida, quantidade
// contada e saldo são ignorados de propósito: a quantidade é digitada por quem conta as peças.
const limpo = (v) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/** linhas: matriz da planilha (header: 1). Devolve [{ code, modelo, cor, tam }]. */
export function itensDaPlanilha(linhas) {
  const matriz = Array.from(linhas || [], (l) => Array.from(l || []));
  const iCab = matriz.findIndex((l) => l.some((c) => limpo(c) === 'codigo'));
  if (iCab < 0) throw new Error('Não achei a coluna "Código" na planilha');
  const cab = matriz[iCab].map(limpo);
  const [cCod, cMod, cCor, cTam] = ['codigo', 'modelo', 'cor', 'tamanho'].map((n) => cab.indexOf(n));
  const por = new Map();
  for (const l of matriz.slice(iCab + 1)) {
    const code = Number(l[cCod]);
    if (!Number.isInteger(code) || code <= 0 || por.has(code)) continue;
    const txt = (c) => (c >= 0 ? String(l[c] ?? '').trim() : '');
    por.set(code, { code, modelo: txt(cMod), cor: txt(cCor), tam: txt(cTam) });
  }
  if (!por.size) throw new Error('A planilha não tem nenhum código');
  return [...por.values()];
}
