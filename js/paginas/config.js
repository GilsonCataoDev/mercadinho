(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  function somarDiasISO(dias) {
    var d = new Date();
    d.setDate(d.getDate() + dias);
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var dia = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + dia;
  }

  async function carregarDadosDemo() {
    var f1 = await MF.db.adicionar("fornecedores", {
      nome: "Distribuidora Central Alimentos",
      cnpj: "12.345.678/0001-90",
      telefone: "(11) 3344-5566",
      contato: "Carlos"
    });
    var f2 = await MF.db.adicionar("fornecedores", {
      nome: "Atacado Bebidas & Limpeza",
      cnpj: "98.765.432/0001-10",
      telefone: "(11) 3399-8877",
      contato: "Marina"
    });

    await MF.db.adicionar("clientes", {
      nome: "Maria Oliveira",
      telefone: "(11) 99111-2233",
      limiteCents: 25000,
      saldoDevedorCents: 0
    });
    await MF.db.adicionar("clientes", {
      nome: "José Santos",
      telefone: "(11) 99222-3344",
      limiteCents: 15000,
      saldoDevedorCents: 0
    });
    await MF.db.adicionar("clientes", {
      nome: "Ana Paula Costa",
      telefone: "(11) 99333-4455",
      limiteCents: 30000,
      saldoDevedorCents: 0
    });

    var itensDemo = [
      { cod: "7890000000011", nome: "Arroz Tipo 1 5kg", cat: "Mercearia", un: "un", custo: 2290, venda: 2990, est: 25, min: 6, val: somarDiasISO(180), forn: f1 },
      { cod: "7890000000028", nome: "Feijão Carioca 1kg", cat: "Mercearia", un: "un", custo: 620, venda: 890, est: 30, min: 8, val: somarDiasISO(150), forn: f1 },
      { cod: "7890000000035", nome: "Açúcar Cristal 1kg", cat: "Mercearia", un: "un", custo: 380, venda: 520, est: 28, min: 6, val: somarDiasISO(200), forn: f1 },
      { cod: "7890000000042", nome: "Café Torrado e Moído 500g", cat: "Mercearia", un: "un", custo: 1450, venda: 1990, est: 18, min: 5, val: somarDiasISO(120), forn: f1 },
      { cod: "7890000000059", nome: "Óleo de Soja 900ml", cat: "Mercearia", un: "un", custo: 590, venda: 790, est: 22, min: 6, val: somarDiasISO(140), forn: f1 },
      { cod: "7890000000066", nome: "Macarrão Espaguete 500g", cat: "Mercearia", un: "un", custo: 310, venda: 460, est: 35, min: 8, val: somarDiasISO(210), forn: f1 },
      { cod: "7890000000073", nome: "Molho de Tomate 340g", cat: "Mercearia", un: "un", custo: 190, venda: 290, est: 40, min: 10, val: somarDiasISO(160), forn: f1 },
      { cod: "7890000000080", nome: "Sal Refinado 1kg", cat: "Mercearia", un: "un", custo: 180, venda: 290, est: 20, min: 5, val: somarDiasISO(365), forn: f1 },
      { cod: "7890000000097", nome: "Farinha de Trigo 1kg", cat: "Mercearia", un: "un", custo: 410, venda: 580, est: 16, min: 5, val: somarDiasISO(90), forn: f1 },
      { cod: "7890000000103", nome: "Leite Integral UHT 1L", cat: "Laticínios", un: "un", custo: 430, venda: 590, est: 4, min: 12, val: somarDiasISO(5), forn: f1 },
      { cod: "7890000000110", nome: "Iogurte Natural 170g", cat: "Laticínios", un: "un", custo: 220, venda: 350, est: 6, min: 6, val: somarDiasISO(-2), forn: f1 },
      { cod: "7890000000127", nome: "Manteiga com Sal 200g", cat: "Laticínios", un: "un", custo: 790, venda: 1090, est: 12, min: 4, val: somarDiasISO(4), forn: f1 },
      { cod: "7890000000134", nome: "Pão Francês", cat: "Padaria", un: "kg", custo: 750, venda: 1490, est: 8.5, min: 2, val: somarDiasISO(1), forn: f1 },
      { cod: "7890000000141", nome: "Queijo Mussarela Fatiado", cat: "Frios", un: "kg", custo: 3400, venda: 4690, est: 4.2, min: 1.5, val: somarDiasISO(6), forn: f1 },
      { cod: "7890000000158", nome: "Presunto Cozido Fatiado", cat: "Frios", un: "kg", custo: 2100, venda: 2990, est: 3.8, min: 1.5, val: somarDiasISO(12), forn: f1 },
      { cod: "7890000000165", nome: "Banana Prata", cat: "Hortifruti", un: "kg", custo: 420, venda: 690, est: 12.0, min: 3, val: somarDiasISO(5), forn: f1 },
      { cod: "7890000000172", nome: "Tomate Italiano", cat: "Hortifruti", un: "kg", custo: 550, venda: 890, est: 9.0, min: 3, val: somarDiasISO(4), forn: f1 },
      { cod: "7890000000189", nome: "Refrigerante Cola 2L", cat: "Bebidas", un: "un", custo: 680, venda: 990, est: 24, min: 8, val: somarDiasISO(180), forn: f2 },
      { cod: "7890000000196", nome: "Refrigerante Guaraná 2L", cat: "Bebidas", un: "un", custo: 590, venda: 890, est: 20, min: 6, val: somarDiasISO(180), forn: f2 },
      { cod: "7890000000202", nome: "Água Mineral sem Gás 500ml", cat: "Bebidas", un: "un", custo: 95, venda: 250, est: 48, min: 12, val: somarDiasISO(300), forn: f2 },
      { cod: "7890000000219", nome: "Suco de Laranja Caixa 1L", cat: "Bebidas", un: "un", custo: 520, venda: 790, est: 14, min: 5, val: somarDiasISO(60), forn: f2 },
      { cod: "7890000000226", nome: "Cerveja Pilsen Lata 350ml", cat: "Bebidas", un: "un", custo: 270, venda: 420, est: 3, min: 12, val: somarDiasISO(120), forn: f2 },
      { cod: "7890000000233", nome: "Biscoito Recheado Chocolate 130g", cat: "Biscoitos", un: "un", custo: 210, venda: 350, est: 26, min: 6, val: somarDiasISO(140), forn: f1 },
      { cod: "7890000000240", nome: "Biscoito Água e Sal 400g", cat: "Biscoitos", un: "un", custo: 420, venda: 620, est: 15, min: 5, val: somarDiasISO(140), forn: f1 },
      { cod: "7890000000257", nome: "Detergente Líquido 500ml", cat: "Limpeza", un: "un", custo: 185, venda: 290, est: 30, min: 8, val: somarDiasISO(365), forn: f2 },
      { cod: "7890000000264", nome: "Sabão em Pó 800g", cat: "Limpeza", un: "un", custo: 780, venda: 1150, est: 14, min: 4, val: somarDiasISO(365), forn: f2 },
      { cod: "7890000000271", nome: "Água Sanitária 1L", cat: "Limpeza", un: "un", custo: 260, venda: 420, est: 18, min: 6, val: somarDiasISO(240), forn: f2 },
      { cod: "7890000000288", nome: "Papel Higiênico Folha Dupla 12un", cat: "Higiene", un: "un", custo: 1350, venda: 1890, est: 11, min: 4, val: "", forn: f2 },
      { cod: "7890000000295", nome: "Sabonete 90g", cat: "Higiene", un: "un", custo: 190, venda: 320, est: 2, min: 8, val: somarDiasISO(365), forn: f2 },
      { cod: "7890000000301", nome: "Creme Dental 90g", cat: "Higiene", un: "un", custo: 310, venda: 490, est: 16, min: 5, val: somarDiasISO(300), forn: f2 }
    ];

    for (var i = 0; i < itensDemo.length; i++) {
      var x = itensDemo[i];
      await MF.db.adicionar("produtos", {
        codigoBarras: x.cod,
        nome: x.nome,
        categoria: x.cat,
        unidade: x.un,
        precoCustoCents: x.custo,
        precoVendaCents: x.venda,
        estoque: x.est,
        estoqueMinimo: x.min,
        validade: x.val,
        fornecedorId: x.forn,
        ativo: true
      });
    }
  }

  async function render(container) {
    var el = MF.ui.el;
    var loja = (await MF.db.getConfig("loja")) || {
      nome: "Mercadinho do Bairro",
      endereco: "",
      cnpj: "",
      telefone: ""
    };

    var prods = await MF.db.listar("produtos");
    var clis = await MF.db.listar("clientes");
    var vends = await MF.db.listar("vendas");
    var bancoVazio = prods.length === 0 && clis.length === 0 && vends.length === 0;

    container.appendChild(el("div", { class: "page-header" }, [
      el("h2", { text: "Configurações da Loja" })
    ]));

    var inNome = el("input", { type: "text", required: true, value: loja.nome || "Mercadinho do Bairro" });
    var inEnd = el("input", { type: "text", value: loja.endereco || "", placeholder: "Rua Exemplo, 123 - Bairro" });
    var inCnpj = el("input", { type: "text", value: loja.cnpj || "", placeholder: "Opcional" });
    var inTel = el("input", { type: "text", value: loja.telefone || "", placeholder: "(00) 0000-0000" });

    var formLoja = el("form", { class: "card", style: "max-width:560px;" }, [
      el("h3", { text: "Dados do Estabelecimento (Cabeçalho e Cupom)" }),
      el("div", { class: "field" }, [el("label", { text: "Nome da Loja *" }), inNome]),
      el("div", { class: "field" }, [el("label", { text: "Endereço" }), inEnd]),
      el("div", { class: "grid-2" }, [
        el("div", { class: "field" }, [el("label", { text: "CNPJ (opcional)" }), inCnpj]),
        el("div", { class: "field" }, [el("label", { text: "Telefone" }), inTel])
      ]),
      el("button", { class: "btn btn-primary", type: "submit", text: "Salvar Configurações" })
    ]);

    formLoja.addEventListener("submit", async function (e) {
      e.preventDefault();
      var novoNome = inNome.value.trim();
      if (!novoNome) {
        MF.ui.toast("Informe o nome da loja.", "danger");
        return;
      }
      await MF.db.setConfig("loja", {
        nome: novoNome,
        endereco: inEnd.value.trim(),
        cnpj: inCnpj.value.trim(),
        telefone: inTel.value.trim()
      });
      MF.ui.toast("Configurações salvas!", "ok");
      await MF.app.atualizarCabecalho();
    });

    var btnDemo = el("button", {
      class: "btn btn-accent",
      id: "btn-carregar-demo",
      type: "button",
      disabled: !bancoVazio,
      text: "Carregar Dados de Demonstração"
    });
    btnDemo.addEventListener("click", async function () {
      btnDemo.disabled = true;
      await carregarDadosDemo();
      MF.ui.toast("30 produtos, 3 clientes e 2 fornecedores carregados!", "ok");
      await MF.app.navegar();
    });

    var cardDemo = el("div", { class: "card", style: "max-width:560px;" }, [
      el("h3", { text: "Dados de Demonstração" }),
      el("p", {
        class: "muted",
        text: bancoVazio
          ? "O banco está vazio. Você pode carregar 30 produtos típicos, 3 clientes e 2 fornecedores para testar o sistema."
          : "Botão desabilitado porque o banco já possui registros."
      }),
      btnDemo
    ]);

    var cardAviso = el("div", { class: "card", style: "max-width:560px;" }, [
      el("h3", { text: "Importante sobre Armazenamento Local" }),
      el("p", {
        class: "muted",
        text: "Os dados ficam salvos localmente neste navegador (IndexedDB). Abra sempre pelo mesmo endereço/atalho e não limpe os dados do site. Este pacote base não inclui módulo de backup em arquivo."
      })
    ]);

    container.appendChild(formLoja);
    container.appendChild(cardDemo);
    container.appendChild(cardAviso);
  }

  MF.paginas.config = { render: render };
})();
