# MercaFácil — Sistema para Mercadinho de Bairro

Aplicação web **100% offline** para frente de caixa (PDV), controle de estoque, caixa diário, fiado, fornecedores e relatórios, sem necessidade de servidor ou mensalidade.

## Como usar no dia a dia

1. **Abra o sistema** pelo atalho configurado na área de trabalho (`index.html` ou servidor local na mesma porta/endereço).
2. *(Opcional, apenas no primeiro uso)* Vá em **Configurações** e clique em **Carregar Dados de Demonstração** para testar com 30 produtos, 3 clientes e 2 fornecedores.
3. Vá em **Caixa Diário** e clique em **Abrir Caixa** informando o fundo de troco.
4. No **PDV / Frente de Caixa**, bipe o código de barras ou use **F2** para buscar por nome.

## Atalhos de Teclado (PDV)

- **Enter** no campo de código: adiciona o produto bipado (ou abre busca se houver mais de um resultado).
- **F2**: abre a janela de busca de produto por nome.
- **F4**: abre a janela de pagamento para finalizar a venda.
- **F8**: remove o último item adicionado ao carrinho.
- **Esc**: fecha a janela/modal aberta.

## Impressora Térmica 80 mm e Gaveta de Dinheiro

- O cupom emitido traz obrigatoriamente a mensagem **"NÃO É DOCUMENTO FISCAL"** e utiliza CSS formatado para bobina de 80 mm (`css/impressao.css`).
- A **abertura automática da gaveta de dinheiro (RJ11)** é configurada diretamente nas propriedades do **driver da impressora térmica no Windows** (opção para abrir a gaveta antes ou depois da impressão).

## Cuidados Essenciais com seus Dados

- **Mesma origem/endereço:** os dados do IndexedDB (`mercafacil`) ficam vinculados ao endereço pelo qual o navegador abre o sistema. Use sempre o mesmo atalho/porta e evite limpar "dados de sites" no navegador.
- **Aviso sobre Backup:** esta versão base **não inclui módulo de backup/restauração em arquivo**. A contratação do adicional de Backup/Restauração é fortemente recomendada antes da operação definitiva na loja.
