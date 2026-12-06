# MercaFácil — Sistema de PDV, Estoque e NFC-e

Sistema completo de frente de caixa (PDV), controle de estoque, fiado, importação de NF-e XML e emissão fiscal NFC-e para mercadinhos e mercearias. Desenvolvido em HTML, CSS e JavaScript puros, com armazenamento offline em IndexedDB e serviço local Node.js para integrações externas e emissão fiscal.

**Demonstração online (GitHub Pages):** https://gilsoncataodev.github.io/mercadinho/

---

## Principais Funcionalidades

- **PDV / Frente de Caixa:** leitura de código de barras (USB), busca por nome (`F2`), quantidade fracionada (`kg`), desconto por percentual ou reais, pagamento múltiplo (Dinheiro, Pix, Débito, Crédito e Fiado), cálculo de troco, CPF na nota opcional e impressão de cupom/DANFE em bobina 80 mm.
- **Emissão de NFC-e (Modelo 65):** integração com a API Focus NFe (homologação ou produção) via servidor local, geração local de QR Code SVG da DANFE NFC-e, contingência offline automática quando sem internet e tela de **Notas Fiscais** para retransmitir pendentes, cancelar dentro do prazo de 30 minutos, baixar XML e exportar CSV contábil.
- **Importação de NF-e XML (Modelo 55):** leitura de arquivo `.xml` da distribuidora com conferência em lote:
  - bloqueio automático contra reimportação da mesma chave de acesso;
  - criação ou atualização do fornecedor pelo CNPJ da nota;
  - tradução automática de impostos de entrada para saída no Simples Nacional (`5405`/`500` para itens ST);
  - cálculo de custo unitário efetivo somando frete, IPI e ICMS-ST menos descontos;
  - conversão memorizada por fornecedor + código do fornecedor + unidade (ex.: `CX` de 12 unidades → entrada em `un`);
  - sugestão de preço de venda com margem configurável.
- **Cadastro Rápido por Código de Barras (EAN):** botão de busca automática em 3 camadas (base local pré-cadastrada, Bluesoft Cosmos opcional com token e Open Food Facts / Open Products Facts) preenchendo nome, categoria, unidade, NCM e origem.
- **Cadastro Rápido por CNPJ:** busca automática de Razão Social, Nome Fantasia, telefone e endereço via BrasilAPI / Minha Receita no cadastro de **Fornecedores** e nas **Configurações da Loja**.
- **Estoque, Alertas e Validade:** controle de estoque mínimo, alertas no topo para itens em falta/baixos, vencidos e vencendo em até 7 dias, além de histórico de movimentações.
- **Caixa Diário e Fiado:** abertura com fundo de troco, sangrias, suprimentos, fechamento cego/conferido por meio de pagamento e caderneta de fiado com limite de crédito e baixa parcial ou total.
- **Relatórios e Backup:** vendas por período, lucro bruto estimado, Top 10 mais vendidos, valoração do estoque e exportação/restauração completa da base em arquivo JSON.

---

## GitHub Pages vs. Execução Local

| Recurso | GitHub Pages (Demonstração) | Servidor Local (`Node.js`) |
| --- | --- | --- |
| PDV, Produtos, Estoque, Caixa, Fiado e Relatórios | Funciona 100% offline no navegador | Funciona 100% offline no navegador |
| Importação de NF-e XML (Modelo 55) | Funciona localmente no navegador | Funciona localmente no navegador |
| Busca automática de CNPJ e EAN (APIs externas) | Indisponível sem backend local | Ativa em `/api/catalogo/cnpj` e `/api/catalogo/ean` |
| Emissão de NFC-e (Focus NFe v2) | Modo demonstração / contingência offline | Emissão real em homologação ou produção |

---

## Como Executar Localmente

Pré-requisito: **Node.js 18+** instalado (nenhum `npm install` é necessário).

### Opção 1 — Pela raiz do projeto completo (recomendado)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\servir.ps1
```

### Opção 2 — Diretamente com Node (quando usando a pasta `app/` e `servidor/`)

```bash
node servidor/servidor-fiscal.js
```

Acesse `http://localhost:3000` no navegador.

---

## Variáveis de Ambiente (`.env` na raiz do servidor)

Crie um arquivo `.env` no diretório do servidor (nunca versionado no Git) para habilitar integrações externas opcionais:

```env
PORT=3000
FOCUS_NFE_TOKEN=seu_token_focus_nfe_aqui
FOCUS_NFE_AMBIENTE=homologacao
COSMOS_TOKEN=seu_token_bluesoft_cosmos_opcional
```

- `FOCUS_NFE_TOKEN`: ativa a emissão e o cancelamento de NFC-e na Focus NFe. Sem ele, o servidor opera em modo simulado seguro para testes locais.
- `FOCUS_NFE_AMBIENTE`: `homologacao` (padrão) ou `producao`.
- `COSMOS_TOKEN`: opcional; amplia o catálogo de produtos por EAN usando a API Bluesoft Cosmos.

---

## Atalhos de Teclado no PDV

- `F2`: abrir busca rápida de produto por nome ou código
- `F4`: abrir janela para finalizar a venda atual
- `F8`: remover o último item adicionado ao carrinho
- `Esc`: fechar modais abertos

---

## Impressora Térmica e Gaveta

- A impressão usa a folha de estilos de cupom (`css/impressao.css`) configurada para bobina térmica de **80 mm** com QR Code vetorial (`SVG`) para NFC-e.
- Configure a impressora padrão no sistema operacional para papel `80 mm` e desative cabeçalhos/rodapés do navegador na janela de impressão.
- Gavetas conectadas via porta RJ11 da impressora são acionadas automaticamente pelo driver da impressora ao imprimir o cupom.

---

## Aviso Importante sobre Dados e Backup

Todos os dados operacionais do mercadinho (produtos, estoque, vendas, caixa, clientes de fiado, fornecedores e notas fiscais) ficam salvos localmente no **IndexedDB** do navegador usado no caixa. Limpar os dados do navegador ou trocar de computador apaga a base local caso não exista cópia de segurança.

Utilize regularmente a seção **Configurações > Backup e Restauração de Segurança (.json)** para exportar o arquivo JSON completo e salvá-lo em nuvem ou pendrive (e restaurá-lo quando precisar).
