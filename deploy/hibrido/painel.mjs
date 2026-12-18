import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import pg from 'pg';
if (!process.env.READ_KEY || !/^[a-f0-9]{64}$/.test(process.env.PANEL_KEY ?? '')) throw Error('Configure as chaves da consulta.');
const senha = Buffer.from('Basic '+Buffer.from('imperial:'+process.env.PANEL_KEY).toString('base64'));
const pool = new pg.Pool({host:'127.0.0.1',port:15434,database:'imperial_erp',user:'imperial_leitura',
  password:process.env.READ_KEY,connectionTimeoutMillis:3000,statement_timeout:5000,max:3});
pool.on('error',()=>console.error('Conexão de leitura interrompida.'));
const html = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const numero = x=>Number(x).toLocaleString('pt-BR');
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");
  res.setHeader('Content-Type','text/html; charset=utf-8');
  const token = Buffer.from(req.headers.authorization ?? '');
  if (senha.length !== token.length || !timingSafeEqual(senha,token)) {
    res.writeHead(401,{'WWW-Authenticate':'Basic realm="Imperial"'});return res.end('Acesso restrito.');
  }
  try {
    const {rows:[info]} = await pool.query('SELECT pg_is_in_recovery() replica, pg_last_xact_replay_timestamp() data');
    if (!info.replica) throw Error();
    const {rows} = await pool.query('SELECT codigo,nome,quantidade,unidade,"estoqueMinimo" AS minimo FROM "Insumo" WHERE ativo ORDER BY (quantidade < "estoqueMinimo") DESC,nome');
    res.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Imperial Parma · Estoque</title>
    <style>body{font:16px system-ui;background:#faf8f4;color:#302323;max-width:960px;margin:4vh auto;padding:12px}h1,b{color:#791620}table{width:100%;background:white;border-collapse:collapse}td,th{text-align:left;padding:12px 6px;border-bottom:1px solid #eee}small{display:block;color:#666}</style>
    <h1>Imperial Parma · Estoque</h1><b>Somente consulta · ${rows.filter(r=>+r.quantidade<+r.minimo).length} abaixo do mínimo</b>
    <p>Última transação replicada em Brasília · ${info.data?.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}) ?? 'sem registro'}. Pode haver lançamentos pendentes.</p>
    <table><tr><th>Produto</th><th>Saldo</th><th>Mínimo</th></tr>${rows.map(r=>`<tr><td>${html(r.nome)}<small>${html(r.codigo)}</small></td><td>${+r.quantidade<+r.minimo?'<b>↓</b> ':''}${numero(r.quantidade)} ${html(r.unidade)}</td><td>${numero(r.minimo)}</td></tr>`).join('')}</table></html>`);
  } catch { res.writeHead(503); res.end('Réplica indisponível. Confira a conexão e tente novamente.'); }
}).listen(13101,'127.0.0.1');
