# Imperial Parma | Compras e operação híbrida

## Operação na loja

Em **Compras → Cotações**, abra a previsão de cada produto para conferir consumo, entregas e saldo projetado. A quantidade é editável. O botão **Usar sugestão** remove o ajuste manual. O total estimado usa o último preço disponível. Salvar cria a cotação sem enviar mensagens por padrão. Para enviar depois, abra a rodada. Não há reenvio automático.

Em **Pedidos**, confirme a data combinada com o fornecedor ou reagende. Só o recebimento efetivo deve alterar o saldo físico. A confirmação atualiza o planejamento e a auditoria. Pedidos cancelados, recebidos, em divergência, com recebimento parcial, atrasados ou sem data precisam de conferência manual e não reduzem a sugestão. A lista de pedidos do painel mantém o limite anterior de 50 registros.

### Interpretação dos números

- Janela de sete dias a partir de hoje em Brasília. A referência é a queda de saldo por produção, venda ou saída manual nos últimos 28 dias. Produções estornadas por cancelamento ficam fora. Produtos finais vinculados a receitas ativas ficam na cozinha.
- Dias com algum consumo registrado na loja a partir do primeiro uso do item entram na média. Sem histórico suficiente (sete dias de operação e três de consumo do produto), vale a reserva mínima. Com duas observações do mesmo dia da semana, usa-se a média desse dia. O consumo já lançado hoje é abatido da previsão de hoje.
- Reserva final igual ao mínimo cadastrado. O cálculo considera o pior déficit diário antes das entregas futuras e arredonda para cima nas unidades inteiras reconhecidas. Uma entrega prevista conta no início daquele dia. Confira a hora da entrega, validade dos lotes e estoque físico.
- O comparador avalia preços por unidade, ajustes por fornecedor, pedido mínimo e frete. Nenhum item é repartido. Acima de 20 mil combinações ou 100 linhas, compara apenas fornecedores individuais e os menores preços por item. Verifique impostos, condições comerciais, disponibilidade e prazos antes da aprovação. As saídas manuais podem incluir perdas. A estimativa não importa vendas do Sischef nem usa clima.

## Instalação isolada no Windows

Use uma cópia completa desta branch e Docker Desktop com contêineres Linux e Compose v2. Na raiz, em PowerShell, execute:

~~~powershell
.\deploy\hibrido\local.ps1
~~~

A primeira instalação precisa de internet. Ela cria o projeto separado imperial-hibrido, o banco PostgreSQL 17 e um atalho para http://localhost:3100. O servidor usa o mesmo endereço para a interface e a API. Configure o Docker para iniciar com o Windows. O ERP funciona sem internet enquanto o servidor local estiver ativo. O atalho abre o navegador. Não é um instalador nativo.

O script inicializa cadastros de referência somente se usuários, estoque e receitas estiverem vazios. Guarde a senha inicial mostrada no terminal. As chaves ficam em %LOCALAPPDATA%\ImperialParma\servidor.env. Proteja a pasta, o disco e a cópia das chaves. Não versione esse arquivo. Não execute db:seed sobre uma base existente, pois ele altera saldos e credenciais.

A base nova não contém as movimentações reais. Para migrar uma base existente, interrompa gravações, faça backup, restaure primeiro em ambiente de teste, preserve a chave anterior de criptografia das integrações e reconcilie saldos, pedidos, contas e usuários antes de trocar de servidor. Evite operar duas bases de produção.

### Backup e atualização

~~~powershell
.\deploy\hibrido\local.ps1 -Backup
.\deploy\hibrido\local.ps1 -Atualizar
~~~

O backup gera um arquivo .dump na pasta local e confere o catálogo com pg_restore. Agende a primeira linha no Agendador de Tarefas com o mesmo usuário. Copie os arquivos para armazenamento criptografado separado. Teste a recuperação com pg_restore --no-owner --no-acl em um banco vazio de homologação. Uma réplica também reproduz exclusões. Não use docker compose down -v na instalação em uso.

## Servidor Linux na nuvem

Pré-requisitos: servidor privado com Docker Compose v2, arquitetura compatível com a máquina local, mesma versão principal e imagem PostgreSQL, armazenamento persistente e acesso SSH por chave. O servidor conterá uma cópia integral dos dados. Use disco criptografado, conta dedicada e controle de acesso. Restrinja o encaminhamento remoto às portas de loopback 15433 e 13100, com GatewayPorts desativado. Não publique portas de banco.

1. Depois de verificar a identidade SSH do servidor, inicie no Windows o túnel de saída com a chave da conta dedicada. O processo precisa permanecer ativo. Para reconectar após reinicialização, agende a execução no logon.
2. Na nuvem, com a mesma branch, crie fora do repositório um arquivo ~/imperial.env com permissão 600. Transfira por canal seguro apenas REPL_KEY e READ_KEY do arquivo local. Acrescente PANEL_KEY com uma chave independente de 64 caracteres hexadecimais minúsculos. Use openssl rand -hex 32 para gerá-la.
3. Com o túnel ativo, inicie a réplica. A primeira transferência usa pg_basebackup e pode levar tempo. Os registros de transações seguintes são enviados de forma assíncrona. A janela local de retenção configurada é de 1 GB de WAL. Se uma queda durar além do WAL disponível, preserve o volume antigo e refaça a cópia inicial em volume novo. Nunca promova automaticamente a réplica.
4. Para acessar de outro computador, use uma conta SSH de leitura com encaminhamento local restrito. Abra o endereço 3100 para o ERP completo ou 3101 para a consulta de estoque com usuário imperial e a PANEL_KEY. A consulta informa a data da última transação replicada. Atualize a página para conferir mudanças.

~~~powershell
.\deploy\hibrido\tunel.ps1 -Destino usuario@servidor
~~~

~~~bash
cd deploy/hibrido
docker compose --env-file ~/imperial.env -f nuvem.yml up -d --build
docker compose --env-file ~/imperial.env -f nuvem.yml logs --tail 30 replica
~~~

~~~bash
ssh -NT -L 3100:127.0.0.1:13100 -L 3101:127.0.0.1:13101 leitura@servidor
~~~

O ERP completo acessa a loja pelo túnel. Se a loja desligar ou perder conexão, a consulta de estoque na nuvem continua com a última cópia. O banco da loja permanece o único autorizado a gravar. Não existe edição simultânea em duas bases desconectadas. Nenhum serviço recebe tráfego externo por padrão.

Para formulários externos, configure HTTPS com domínio próprio e proxy direcionado ao túnel, limitado a /cotacao/, /assets/ e /api/cotacoes-publicas/. Configure PUBLIC_APP_URL no arquivo local, reinicie a aplicação e valide um formulário de teste. Sem o túnel, as respostas externas ficam indisponíveis. O WhatsApp depende das credenciais e permissões da integração existente.

## Verificação antes do uso real

Execute node --test tests/compras-hibridas.test.mjs na raiz com Node 24, npm run db:generate com DATABASE_URL de teste, npm run build e npm run typecheck. Em uma instalação isolada, confira a autenticação, teste um pedido confirmado e cancelado e valide um recebimento. Interrompa a internet, registre uma saída de teste, reconecte e confira o mesmo saldo na nuvem sem relançar. Teste o backup e a restauração antes da migração.
