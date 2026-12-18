import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planejar } from '../apps/api/src/cotacoes/planejamento.ts';
import { compararCestas } from '../apps/web/src/cestas.mjs';
const agora = new Date('2026-12-18T17:00:00Z');
const data = i => new Date(+agora + i*86400000);
const produto = {id:'q',unidade:'kg',quantidade:12,estoqueMinimo:5};
const saida = (i,q=2) => ({insumoId:'q',criadoEm:data(i),saldoAnterior:50,saldoPosterior:50-q,origem:'PRODUCAO'});
const serie = Array.from({length:28},(_,i)=>saida(-i-1));
const entrega = (i,q=5)=>({insumoId:'q',unidade:'kg',quantidade:q,pedidoCompra:{dataPrevistaEntrega:data(i)}});
const calcular = (m=serie,p=[],item=produto,c=new Set())=>planejar(agora,m,p,c)(item);
test('sem histórico preserva o mínimo',()=>{
 const r=calcular([],[],{...produto,quantidade:1});
 assert.equal(r.consumoPrevisto,null);assert.equal(r.quantidadeSugerida,4);
});
test('com estoque acima do mínimo ainda prevê ruptura',()=>{
 const r=calcular();assert.equal(r.consumoPrevisto,14);assert.equal(r.quantidadeSugerida,7);assert.equal(r.primeiraFalta,'2026-12-24');
});
test('sexta-feira e consumo parcial de hoje',()=>{
 const r=calcular([...serie,saida(-7,8),saida(-14,8),saida(0,3)]);
 assert.equal(r.previsao[0].consumo,3);assert.equal(r.consumoPrevisto,15);
});
test('entradas, cancelamentos e dias fora da janela',()=>{
 assert.equal(calcular([...serie,saida(-1,-50),{...saida(-2,25),referenciaId:'x'},saida(-29,40)],[],produto,new Set(['x'])).consumoPrevisto,14);
});
test('desconta apenas entregas compatíveis dentro da janela',()=>{
 assert.equal(calcular(serie,[entrega(1),entrega(-1),entrega(7),{...entrega(2),unidade:'cx'}]).quantidadeSugerida,2);
});
test('uma chegada tardia não cobre uma falta anterior',()=>{
 const r=calcular(serie,[entrega(4,50)],{...produto,quantidade:2});
 assert.equal(r.quantidadeSugerida,6);assert.equal(r.primeiraFalta,'2026-12-19');
});
test('unidades indivisíveis e data civil de Brasília',()=>{
 const r=calcular(serie,[{...entrega(0),unidade:'un',pedidoCompra:{dataPrevistaEntrega:new Date('2026-12-18')}}],{...produto,unidade:'un',quantidade:11.7});
 assert.equal(r.quantidadeSugerida,3);
});
function cotacao(frete=0){
 return {propostas:[{id:'A',respondeu:true},{id:'B',respondeu:true,freteOriginal:frete}],itens:[0,1].map(i=>({id:String(i),quantidade:1,propostas:['A','B'].map((id,j)=>({id:id+i,participacaoId:id,disponivel:true,precoUnitario:i===j?5:10}))}))};
}
test('cesta dividida com frete',()=>{
 const r=compararCestas(cotacao(2));assert.equal(r.unica.total,15);assert.equal(r.melhor.total,12);
});
test('frete e mínimo podem impedir a divisão',()=>{
 const c=cotacao(8);assert.equal(compararCestas(c).melhor.total,15);
 c.propostas[1].freteGratisAcima=5;assert.equal(compararCestas(c).melhor.total,10);
 c.propostas[1].valorMinimoPedido=9;assert.equal(compararCestas(c).melhor.total,15);
});
test('propostas vencidas e indisponíveis',()=>{
 const c=cotacao();c.propostas[0].validadeProposta='2020-01-01';c.itens[1].propostas[1].disponivel=false;
 assert.equal(compararCestas(c).melhor,undefined);
});
test('limite de combinações não promete ótimo global',()=>{
 const c=cotacao();c.itens=Array.from({length:18},(_,i)=>({...c.itens[i%2],id:i}));
 assert.equal(compararCestas(c).limitado,true);
});
