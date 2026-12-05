# MercaFácil — Sistema para Mercadinho de Bairro (com NFC-e)

Aplicação web para frente de caixa (PDV), controle de estoque, caixa diário, fiado, fornecedores, relatórios e emissão de **NFC-e** via serviço local seguro (`servidor/servidor-fiscal.js`) integrado à **Focus NFe API v2**.

## Como iniciar com suporte fiscal (NFC-e)

1. Na pasta raiz do projeto (`mercadinho`), rode:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\servir.ps1
   ```
   Ele sobe o servidor Node.js local em `http://localhost:3000`, servindo o sistema (`app/`) e a ponte fiscal (`/api/fiscal/*`) na mesma origem.
2. **Modos de operação (`.env` na raiz, nunca dentro de `app/`):**
   - `FOCUS_NFE_AMBIENTE=simulacao` (padrão sem certificado: gera chave de 44 dígitos, protocolo, XML e QR Code de teste).
   - `FOCUS_NFE_AMBIENTE=homologacao` ou `producao` + `FOCUS_NFE_TOKEN=...` (para comunicação real com a SEFAZ via Focus NFe).
3. Em **Configurações**, preencha CNPJ, Inscrição Estadual, UF e Regime Tributário do emitente. Produtos precisam de **NCM (8 dígitos)**, **CFOP** e **CSOSN** preenchidos.

## Atalhos de Teclado (PDV)

- **Enter** no campo de código: adiciona o produto bipado (ou abre busca se houver mais de um resultado).
- **F2**: abre a janela de busca de produto por nome.
- **F4**: abre a janela de pagamento para finalizar a venda (com opção de CPF na nota e emissão de NFC-e).
- **F8**: remove o último item adicionado ao carrinho.
- **Esc**: fecha a janela/modal aberta.

## Impressora Térmica 80 mm e Gaveta de Dinheiro

- O DANFE NFC-e 80 mm exibe chave de acesso, protocolo, QR Code e tarja de homologação quando em simulação/homologação. Vendas sem NFC-e emitem comprovante com `"NÃO É DOCUMENTO FISCAL"`.
- A **abertura automática da gaveta de dinheiro (RJ11)** é configurada nas propriedades do **driver da impressora térmica no Windows**.

## Cuidados Essenciais com seus Dados

- **Mesma origem/endereço:** os dados do IndexedDB (`mercafacil`) ficam vinculados a `http://localhost:3000`. Use sempre o mesmo endereço e evite limpar dados de sites no navegador.
- **Aviso sobre Backup:** esta versão base **não inclui módulo de backup/restauração em arquivo**. A contratação do adicional de Backup/Restauração é fortemente recomendada antes da operação definitiva na loja.
