import pg from "pg";
const db = new pg.Client({connectionString:process.env.DATABASE_URL});
await db.connect();
try {
  await db.query('GRANT SELECT (codigo, nome, unidade, quantidade, "estoqueMinimo", ativo) ON "Insumo" TO imperial_leitura');
  const {rows} = await db.query(`SELECT (EXISTS(SELECT FROM "Usuario") OR EXISTS(SELECT FROM "Insumo") OR EXISTS(SELECT FROM "receitas")) AS preenchido`);
  console.log(rows[0].preenchido ? 'existente' : 'novo');
} finally { await db.end(); }
