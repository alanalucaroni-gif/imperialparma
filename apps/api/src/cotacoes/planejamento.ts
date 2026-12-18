const diaMs = 86400000;
const local = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" });
const dia = (d: Date) => Date.parse(local.format(d)) / diaMs;
const iso = (d: number) => new Date(d * diaMs).toISOString().slice(0, 10);
const arred = (n: number) => Math.round(n * 1000) / 1000;
type Movimento = { insumoId: string; criadoEm: Date; saldoAnterior: unknown; saldoPosterior: unknown; referenciaId: string | null; origem: string };
type Entrega = { insumoId: string; unidade: string | null; quantidade: unknown; pedidoCompra: { dataPrevistaEntrega: Date | null } };
type Produto = { id: string; unidade: string; quantidade: unknown; estoqueMinimo: unknown };

export function planejar(agora: Date, movimentos: Movimento[], pedidos: Entrega[], canceladas: Set<string>, dias = 7) {
  const hoje = dia(agora);
  const historico = new Map<string, Map<number, number>>();
  const operacao = new Set<number>();
  const entradas = new Map<string, Entrega[]>();
  for (const m of movimentos) {
    if (m.origem === "PRODUCAO" && m.referenciaId && canceladas.has(m.referenciaId)) continue;
    const consumo = Number(m.saldoAnterior) - Number(m.saldoPosterior);
    const data = dia(m.criadoEm);
    if (consumo <= 0 || data < hoje - 28 || data > hoje) continue;
    const serie = historico.get(m.insumoId) ?? new Map<number, number>();
    serie.set(data, (serie.get(data) ?? 0) + consumo);
    historico.set(m.insumoId, serie);
    if (data < hoje) operacao.add(data);
  }
  for (const p of pedidos) {
    const lista = entradas.get(p.insumoId) ?? [];
    lista.push(p);
    entradas.set(p.insumoId, lista);
  }
  return (produto: Produto) => {
    const serie = historico.get(produto.id) ?? new Map<number, number>();
    // Sem evidência de operação, o dia não entra como consumo zero.
    const datas = [...operacao].filter(d => d >= Math.min(...serie.keys()));
    const amostras = datas.filter(d => serie.has(d)).length;
    const media = (ds: number[]) => ds.reduce((s,d) => s + (serie.get(d) ?? 0), 0) / ds.length;
    const suficiente = datas.length >= 7 && amostras >= 3;
    const porDia = new Map<number, number>();
    for (const p of entradas.get(produto.id) ?? []) {
      const data = p.pedidoCompra.dataPrevistaEntrega;
      if (!data || p.unidade?.trim().toLowerCase() !== produto.unidade.trim().toLowerCase()) continue;
      // Datas de formulário sem hora são gravadas à meia-noite UTC.
      const d = data.getTime() % diaMs === 0 ? data.getTime() / diaMs : dia(data);
      if (d >= hoje && d < hoje + dias) porDia.set(d, (porDia.get(d) ?? 0) + Number(p.quantidade));
    }
    let saldo = Number(produto.quantidade), consumo = 0, entregas = 0, deficit = 0;
    let falta: string | null = null;
    const previsao = Array.from({length: dias}, (_, i) => {
      const d = hoje + i;
      const iguais = datas.filter(t => (d-t)%7 === 0);
      const demanda = suficiente ? Math.max(0, media(iguais.length >= 2 ? iguais : datas) - (serie.get(d) ?? 0)) : 0;
      const entrada = porDia.get(d) ?? 0;
      saldo += entrada - demanda;
      consumo += demanda;
      entregas += entrada;
      deficit = Math.max(deficit, -saldo);
      if (arred(saldo) < 0) falta ??= iso(d);
      return {data: iso(d), consumo: arred(demanda), entrada: arred(entrada), saldo: arred(saldo)};
    });
    const necessidade = arred(Math.max(deficit, Number(produto.estoqueMinimo) - saldo));
    const inteira = /^(un|und|unid|unidades?|cx|pct|pç|pc|peças?)\.?$/i.test(produto.unidade.trim());
    return {quantidadeSugerida: inteira ? Math.ceil(necessidade) : necessidade, inteira,
      consumoPrevisto: suficiente ? arred(consumo) : null, entradasPrevistas: arred(entregas),
      primeiraFalta: falta, diasObservados: datas.length, previsao};
  };
}
