// Usa os mesmos ajustes por fornecedor do pedido. Nunca fraciona uma linha.
export function compararCestas(cotacao, agora = Date.now()) {
  const vencida = d => d && Date.parse(d) < agora;
  const parceiros = new Map(cotacao.propostas.filter(p => p.respondeu &&
    !vencida(p.validadeProposta) && !vencida(p.dataLimitePedido) &&
    !["recusado","cancelado","vencido"].includes(p.status)).map(p => [p.id,p]));
  const opcoes = cotacao.itens.map(i => i.propostas.filter(p =>
    parceiros.has(p.participacaoId) && p.disponivel && p.precoUnitario > 0 &&
    i.quantidade >= (p.quantidadeMinima || 0) &&
    !(p.quantidadeMinimaEmbalagem > 0 && (!p.quantidadeEmbalagem ||
      i.quantidade < p.quantidadeEmbalagem * p.quantidadeMinimaEmbalagem)))
    .sort((a,b) => a.precoUnitario - b.precoUnitario));
  if (!opcoes.length || opcoes.some(o => !o.length)) return {};
  let melhor, unica;
  function avaliar(escolha) {
    const grupos = new Map();
    escolha.forEach((p,i) => grupos.set(p.participacaoId,
      (grupos.get(p.participacaoId) || 0) + p.precoUnitario * cotacao.itens[i].quantidade));
    let centavos = 0;
    for (const [id, subtotal] of grupos) {
      const f = parceiros.get(id);
      if (subtotal + 1e-8 < (f.valorMinimoPedido || 0)) return;
      const frete = f.freteGratisAcima > 0 && subtotal >= f.freteGratisAcima ? 0 : (f.freteOriginal ?? f.frete ?? 0);
      centavos += Math.round(100 * Math.max(0, subtotal + frete + (f.acrescimos || 0) - (f.desconto || 0)));
    }
    const total = centavos / 100;
    if (melhor && total >= melhor.total && (grupos.size > 1 || (unica && total >= unica.total))) return;
    const cesta = {total, fornecedores: grupos.size,
      selecoes: Object.fromEntries(escolha.map((p,i) => [cotacao.itens[i].id,p.id]))};
    if (grupos.size === 1 && (!unica || total < unica.total)) unica = cesta;
    if (!melhor || total < melhor.total) melhor = cesta;
  }
  for (const id of parceiros.keys()) {
    const todos = opcoes.map(o => o.find(p => p.participacaoId === id));
    if (todos.every(Boolean)) avaliar(todos);
  }
  const limitado = opcoes.reduce((n,o) => n*o.length,1) > 20000 || opcoes.length > 100;
  if (limitado) avaliar(opcoes.map(o => o[0]));
  else {
    const escolha = [];
    function visitar(i) {
      if (i === opcoes.length) return avaliar(escolha);
      for (const p of opcoes[i]) { escolha[i] = p; visitar(i+1); }
    }
    visitar(0);
  }
  return {melhor, unica, limitado};
}
