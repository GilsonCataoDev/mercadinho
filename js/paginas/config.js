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

  function fiscalPadraoPorCategoria(categoria, nome) {
    var txt = ((categoria || "") + " " + (nome || "")).toLowerCase();
    if (txt.indexOf("cerveja") !== -1) return { ncm: "22030000", cfop: "5405", csosn: "500", origem: "0" };
    if (txt.indexOf("refrigerante") !== -1 || txt.indexOf("bebida") !== -1) return { ncm: "22021000", cfop: "5405", csosn: "500", origem: "0" };
    if (txt.indexOf("latic") !== -1 || txt.indexOf("leite") !== -1) return { ncm: "04012010", cfop: "5102", csosn: "102", origem: "0" };
    if (txt.indexOf("padaria") !== -1 || txt.indexOf("pão") !== -1) return { ncm: "19059090", cfop: "5102", csosn: "102", origem: "0" };
    if (txt.indexOf("frios") !== -1 || txt.indexOf("queijo") !== -1) return { ncm: "04061010", cfop: "5102", csosn: "102", origem: "0" };
    if (txt.indexOf("hortifruti") !== -1 || txt.indexOf("banana") !== -1 || txt.indexOf("tomate") !== -1) return { ncm: "08039000", cfop: "5102", csosn: "102", origem: "0" };
    if (txt.indexOf("limpeza") !== -1) return { ncm: "34025000", cfop: "5405", csosn: "500", origem: "0" };
    if (txt.indexOf("higiene") !== -1) return { ncm: "34011190", cfop: "5405", csosn: "500", origem: "0" };
    return { ncm: "21069090", cfop: "5102", csosn: "102", origem: "0" };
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
      { cod: "7890000000011", nome: "Arroz Tipo 1 5kg", cat: "Mercearia", un: "un", custo: 2290, venda: 2990, est: 25, min: 6, val: somarDiasISO(180), forn: f1, ncm: "10063021", cfop: "5102", csosn: "102" },
      { cod: "7890000000028", nome: "Feijão Carioca 1kg", cat: "Mercearia", un: "un", custo: 620, venda: 890, est: 30, min: 8, val: somarDiasISO(150), forn: f1, ncm: "07133329", cfop: "5102", csosn: "102" },
      { cod: "7890000000035", nome: "Açúcar Cristal 1kg", cat: "Mercearia", un: "un", custo: 380, venda: 520, est: 28, min: 6, val: somarDiasISO(200), forn: f1, ncm: "17019900", cfop: "5102", csosn: "102" },
      { cod: "7890000000042", nome: "Café Torrado e Moído 500g", cat: "Mercearia", un: "un", custo: 1450, venda: 1990, est: 18, min: 5, val: somarDiasISO(120), forn: f1, ncm: "09012100", cfop: "5102", csosn: "102" },
      { cod: "7890000000059", nome: "Óleo de Soja 900ml", cat: "Mercearia", un: "un", custo: 590, venda: 790, est: 22, min: 6, val: somarDiasISO(140), forn: f1, ncm: "15079011", cfop: "5102", csosn: "102" },
      { cod: "7890000000066", nome: "Macarrão Espaguete 500g", cat: "Mercearia", un: "un", custo: 310, venda: 460, est: 35, min: 8, val: somarDiasISO(210), forn: f1, ncm: "19021900", cfop: "5102", csosn: "102" },
      { cod: "7890000000073", nome: "Molho de Tomate 340g", cat: "Mercearia", un: "un", custo: 190, venda: 290, est: 40, min: 10, val: somarDiasISO(160), forn: f1, ncm: "21032010", cfop: "5102", csosn: "102" },
      { cod: "7890000000080", nome: "Sal Refinado 1kg", cat: "Mercearia", un: "un", custo: 180, venda: 290, est: 20, min: 5, val: somarDiasISO(365), forn: f1, ncm: "25010020", cfop: "5102", csosn: "102" },
      { cod: "7890000000097", nome: "Farinha de Trigo 1kg", cat: "Mercearia", un: "un", custo: 410, venda: 580, est: 16, min: 5, val: somarDiasISO(90), forn: f1, ncm: "11010010", cfop: "5102", csosn: "102" },
      { cod: "7890000000103", nome: "Leite Integral UHT 1L", cat: "Laticínios", un: "un", custo: 430, venda: 590, est: 4, min: 12, val: somarDiasISO(5), forn: f1, ncm: "04012010", cfop: "5102", csosn: "102" },
      { cod: "7890000000110", nome: "Iogurte Natural 170g", cat: "Laticínios", un: "un", custo: 220, venda: 350, est: 6, min: 6, val: somarDiasISO(-2), forn: f1, ncm: "04031000", cfop: "5405", csosn: "500" },
      { cod: "7890000000127", nome: "Manteiga com Sal 200g", cat: "Laticínios", un: "un", custo: 790, venda: 1090, est: 12, min: 4, val: somarDiasISO(4), forn: f1, ncm: "04051000", cfop: "5102", csosn: "102" },
      { cod: "7890000000134", nome: "Pão Francês", cat: "Padaria", un: "kg", custo: 750, venda: 1490, est: 8.5, min: 2, val: somarDiasISO(1), forn: f1, ncm: "19059090", cfop: "5102", csosn: "102" },
      { cod: "7890000000141", nome: "Queijo Mussarela Fatiado", cat: "Frios", un: "kg", custo: 3400, venda: 4690, est: 4.2, min: 1.5, val: somarDiasISO(6), forn: f1, ncm: "04061010", cfop: "5102", csosn: "102" },
      { cod: "7890000000158", nome: "Presunto Cozido Fatiado", cat: "Frios", un: "kg", custo: 2100, venda: 2990, est: 3.8, min: 1.5, val: somarDiasISO(12), forn: f1, ncm: "16024900", cfop: "5405", csosn: "500" },
      { cod: "7890000000165", nome: "Banana Prata", cat: "Hortifruti", un: "kg", custo: 420, venda: 690, est: 12.0, min: 3, val: somarDiasISO(5), forn: f1, ncm: "08039000", cfop: "5102", csosn: "102" },
      { cod: "7890000000172", nome: "Tomate Italiano", cat: "Hortifruti", un: "kg", custo: 550, venda: 890, est: 9.0, min: 3, val: somarDiasISO(4), forn: f1, ncm: "07020000", cfop: "5102", csosn: "102" },
      { cod: "7890000000189", nome: "Refrigerante Cola 2L", cat: "Bebidas", un: "un", custo: 680, venda: 990, est: 24, min: 8, val: somarDiasISO(180), forn: f2, ncm: "22021000", cfop: "5405", csosn: "500" },
      { cod: "7890000000196", nome: "Refrigerante Guaraná 2L", cat: "Bebidas", un: "un", custo: 590, venda: 890, est: 20, min: 6, val: somarDiasISO(180), forn: f2, ncm: "22021000", cfop: "5405", csosn: "500" },
      { cod: "7890000000202", nome: "Água Mineral sem Gás 500ml", cat: "Bebidas", un: "un", custo: 95, venda: 250, est: 48, min: 12, val: somarDiasISO(300), forn: f2, ncm: "22011000", cfop: "5405", csosn: "500" },
      { cod: "7890000000219", nome: "Suco de Laranja Caixa 1L", cat: "Bebidas", un: "un", custo: 520, venda: 790, est: 14, min: 5, val: somarDiasISO(60), forn: f2, ncm: "20091900", cfop: "5405", csosn: "500" },
      { cod: "7890000000226", nome: "Cerveja Pilsen Lata 350ml", cat: "Bebidas", un: "un", custo: 270, venda: 420, est: 3, min: 12, val: somarDiasISO(120), forn: f2, ncm: "22030000", cfop: "5405", csosn: "500" },
      { cod: "7890000000233", nome: "Biscoito Recheado Chocolate 130g", cat: "Biscoitos", un: "un", custo: 210, venda: 350, est: 26, min: 6, val: somarDiasISO(140), forn: f1, ncm: "19053100", cfop: "5405", csosn: "500" },
      { cod: "7890000000240", nome: "Biscoito Água e Sal 400g", cat: "Biscoitos", un: "un", custo: 420, venda: 620, est: 15, min: 5, val: somarDiasISO(140), forn: f1, ncm: "19059020", cfop: "5102", csosn: "102" },
      { cod: "7890000000257", nome: "Detergente Líquido 500ml", cat: "Limpeza", un: "un", custo: 185, venda: 290, est: 30, min: 8, val: somarDiasISO(365), forn: f2, ncm: "34025000", cfop: "5405", csosn: "500" },
      { cod: "7890000000264", nome: "Sabão em Pó 800g", cat: "Limpeza", un: "un", custo: 780, venda: 1150, est: 14, min: 4, val: somarDiasISO(365), forn: f2, ncm: "34025000", cfop: "5405", csosn: "500" },
      { cod: "7890000000271", nome: "Água Sanitária 1L", cat: "Limpeza", un: "un", custo: 260, venda: 420, est: 18, min: 6, val: somarDiasISO(240), forn: f2, ncm: "28289011", cfop: "5405", csosn: "500" },
      { cod: "7890000000288", nome: "Papel Higiênico Folha Dupla 12un", cat: "Higiene", un: "un", custo: 1350, venda: 1890, est: 11, min: 4, val: "", forn: f2, ncm: "48181000", cfop: "5405", csosn: "500" },
      { cod: "7890000000295", nome: "Sabonete 90g", cat: "Higiene", un: "un", custo: 190, venda: 320, est: 2, min: 8, val: somarDiasISO(365), forn: f2, ncm: "34011190", cfop: "5405", csosn: "500" },
      { cod: "7890000000301", nome: "Creme Dental 90g", cat: "Higiene", un: "un", custo: 310, venda: 490, est: 16, min: 5, val: somarDiasISO(300), forn: f2, ncm: "33061000", cfop: "5405", csosn: "500" }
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
        ncm: x.ncm,
        cfop: x.cfop,
        csosn: x.csosn,
        origem: "0",
        fornecedorId: x.forn,
        ativo: true
      });
    }
  }

  async function render(container) {
    var el = MF.ui.el;
    var ic = MF.ui.icone;
    var loja = (await MF.db.getConfig("loja")) || {
      nome: "Mercadinho do Bairro",
      endereco: "",
      cnpj: "",
      inscricaoEstadual: "",
      uf: "SP",
      regimeTributario: "1",
      emitirNFCePadrao: true,
      telefone: ""
    };

    var statusFiscal = MF.fiscal ? await MF.fiscal.obterStatus() : { online: false, ambiente: "offline" };
    if (!loja.cnpj && statusFiscal.emitentePadrao && statusFiscal.emitentePadrao.cnpj) {
      loja.cnpj = statusFiscal.emitentePadrao.cnpj;
    }
    if (!loja.inscricaoEstadual && statusFiscal.emitentePadrao && statusFiscal.emitentePadrao.ie) {
      loja.inscricaoEstadual = statusFiscal.emitentePadrao.ie;
    }

    var prods = await MF.db.listar("produtos");
    var clis = await MF.db.listar("clientes");
    var vends = await MF.db.listar("vendas");
    var bancoVazio = prods.length === 0 && clis.length === 0 && vends.length === 0;
    var semNcmCount = prods.filter(function (p) { return p.ativo !== false && !MF.nucleo.validarNCM(p.ncm); }).length;

    container.appendChild(el("div", { class: "page-header" }, [
      el("div", { class: "page-title-wrap" }, [
        el("h2", {}, [ic("config"), "Configurações da Loja e Fiscal (NFC-e)"]),
        el("p", { class: "page-subtitle", text: "Dados do emitente, status do serviço local e carga inicial de demonstração" })
      ])
    ]));

    var inNome = el("input", { type: "text", id: "cfg-nome", required: true, value: loja.nome || "Mercadinho do Bairro" });
    var inEnd = el("input", { type: "text", id: "cfg-end", value: loja.endereco || "", placeholder: "Rua Exemplo, 123 - Bairro" });
    var inCnpj = el("input", { type: "text", id: "cfg-cnpj", value: loja.cnpj || "", placeholder: "12.345.678/0001-99" });
    var btnBuscarCnpjLoja = el("button", { class: "btn btn-sm btn-accent", id: "btn-buscar-cnpj-loja", type: "button", style: "white-space:nowrap;min-height:42px;" }, [
      ic("sparkles", { class: "icon-sm" }),
      "Buscar CNPJ"
    ]);
    var statusCnpjLoja = el("div", { id: "status-busca-cnpj-loja", class: "muted", style: "font-size:0.8rem;margin-top:4px;" });
    var inIe = el("input", { type: "text", id: "cfg-ie", value: loja.inscricaoEstadual || "", placeholder: "Inscrição Estadual (números)" });
    var inUf = el("input", { type: "text", id: "cfg-uf", maxlength: "2", value: loja.uf || "SP" });
    var selRegime = el("select", { id: "cfg-regime" }, [
      el("option", { value: "1", text: "1 - Simples Nacional", selected: (loja.regimeTributario || "1") === "1" }),
      el("option", { value: "4", text: "4 - MEI", selected: loja.regimeTributario === "4" })
    ]);
    var inTel = el("input", { type: "text", id: "cfg-tel", value: loja.telefone || "", placeholder: "(00) 0000-0000" });
    var chkNfce = el("input", { type: "checkbox", id: "cfg-nfce-padrao", style: "width:auto;min-height:auto;", checked: loja.emitirNFCePadrao !== false });

    btnBuscarCnpjLoja.addEventListener("click", async function () {
      var limpo = inCnpj.value.replace(/\D/g, "");
      if (!MF.nucleo.validarCNPJ(limpo)) {
        statusCnpjLoja.className = "text-danger";
        statusCnpjLoja.textContent = "CNPJ inválido. Confira os 14 dígitos.";
        return;
      }
      if (!MF.fiscal || !MF.fiscal.buscarCNPJ) return;
      btnBuscarCnpjLoja.disabled = true;
      btnBuscarCnpjLoja.textContent = "Buscando...";
      statusCnpjLoja.className = "muted";
      statusCnpjLoja.textContent = "Consultando Receita Federal...";
      var res = await MF.fiscal.buscarCNPJ(limpo);
      btnBuscarCnpjLoja.disabled = false;
      btnBuscarCnpjLoja.innerHTML = "";
      btnBuscarCnpjLoja.appendChild(ic("sparkles", { class: "icon-sm" }));
      btnBuscarCnpjLoja.appendChild(document.createTextNode("Buscar CNPJ"));
      if (!res.encontrado || !res.empresa) {
        statusCnpjLoja.className = "text-warn";
        statusCnpjLoja.textContent = res.erro || "CNPJ não encontrado.";
        return;
      }
      var emp = res.empresa;
      inCnpj.value = emp.cnpjFormatado || MF.nucleo.formatarCNPJ(limpo);
      if (emp.nomeSugerido) inNome.value = emp.nomeSugerido;
      if (emp.endereco) inEnd.value = emp.endereco;
      if (emp.uf) inUf.value = emp.uf;
      if (emp.telefone) inTel.value = emp.telefone;
      statusCnpjLoja.className = (!emp.situacao || emp.situacao === "ATIVA") ? "text-ok" : "text-warn";
      statusCnpjLoja.textContent = "Dados carregados via " + res.fonte + (emp.situacao ? (" (" + emp.situacao + ")") : "") + ".";
      MF.ui.toast("Dados da loja preenchidos!", "ok");
    });

    var formLoja = el("form", { class: "card", style: "max-width:720px;" }, [
      el("h3", {}, [ic("config"), "Dados do Emitente (Cabeçalho, DANFE NFC-e e Cupom)"]),
      el("div", { class: "field" }, [el("label", { text: "Nome da Loja *" }), inNome]),
      el("div", { class: "field" }, [el("label", { text: "Endereço" }), inEnd]),
      el("div", { class: "grid-2" }, [
        el("div", { class: "field" }, [
          el("label", { text: "CNPJ (obrigatório para NFC-e)" }),
          el("div", { style: "display:flex;gap:6px;align-items:center;" }, [inCnpj, btnBuscarCnpjLoja]),
          statusCnpjLoja
        ]),
        el("div", { class: "field" }, [el("label", { text: "Inscrição Estadual (IE)" }), inIe])
      ]),
      el("div", { class: "grid-3" }, [
        el("div", { class: "field" }, [el("label", { text: "UF" }), inUf]),
        el("div", { class: "field" }, [el("label", { text: "Regime Tributário" }), selRegime]),
        el("div", { class: "field" }, [el("label", { text: "Telefone" }), inTel])
      ]),
      el("label", { style: "display:flex;align-items:center;gap:8px;margin-bottom:14px;cursor:pointer;font-weight:600;" }, [
        chkNfce,
        "Emitir NFC-e marcada por padrão ao finalizar venda no PDV"
      ]),
      el("button", { class: "btn btn-primary", id: "btn-salvar-config", type: "submit" }, [
        ic("check"),
        "Salvar Configurações"
      ])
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
        inscricaoEstadual: inIe.value.trim(),
        uf: inUf.value.trim().toUpperCase() || "SP",
        regimeTributario: selRegime.value,
        emitirNFCePadrao: chkNfce.checked,
        telefone: inTel.value.trim()
      });
      MF.ui.toast("Configurações salvas!", "ok");
      await MF.app.atualizarCabecalho();
    });

    var cardFiscal = el("div", { class: "card", style: "max-width:720px;" }, [
      el("div", { class: "card-head" }, [
        el("h3", {}, [ic("notas"), "Status do Serviço Fiscal Local (Focus NFe v2)"]),
        el("span", { class: "pill " + (statusFiscal.online ? "pill-ok" : "pill-danger") }, [
          el("span", { class: "status-dot", "aria-hidden": "true" }),
          statusFiscal.online ? statusFiscal.ambiente : "Offline"
        ])
      ]),
      el("p", {}, [
        el("strong", { text: "Conexão: " }),
        el("span", {
          class: statusFiscal.online ? "text-ok" : "text-danger",
          text: statusFiscal.online ? ("Online — Ambiente: " + statusFiscal.ambiente) : "Offline (vendas com NFC-e entram em contingência)"
        })
      ]),
      el("p", {
        class: "muted",
        style: "margin:0;",
        text: "Por segurança, o token da Focus NFe fica somente no arquivo .env na raiz do projeto (nunca dentro de app/). Use scripts/servir.ps1 para iniciar o serviço local."
      })
    ]);

    var btnPreencherFiscal = el("button", {
      class: "btn btn-primary",
      id: "btn-preencher-fiscal",
      type: "button",
      disabled: semNcmCount === 0
    }, [ic("check"), "Aplicar dados fiscais padrão nos produtos sem NCM (" + semNcmCount + ")"]);
    btnPreencherFiscal.addEventListener("click", async function () {
      var todos = await MF.db.listarAtivos("produtos");
      var atualizados = 0;
      for (var i = 0; i < todos.length; i++) {
        var p = todos[i];
        if (!MF.nucleo.validarNCM(p.ncm)) {
          var pad = fiscalPadraoPorCategoria(p.categoria, p.nome);
          p.ncm = pad.ncm;
          p.cfop = p.cfop || pad.cfop;
          p.csosn = p.csosn || pad.csosn;
          p.origem = p.origem || pad.origem;
          await MF.db.salvar("produtos", p);
          atualizados++;
        }
      }
      MF.ui.toast(atualizados + " produto(s) atualizados com NCM/CFOP/CSOSN padrão!", "ok");
      await MF.app.navegar();
    });

    var btnDemo = el("button", {
      class: "btn btn-accent",
      id: "btn-carregar-demo",
      type: "button",
      disabled: !bancoVazio
    }, [ic("sparkles"), "Carregar Dados de Demonstração"]);
    btnDemo.addEventListener("click", async function () {
      btnDemo.disabled = true;
      await carregarDadosDemo();
      MF.ui.toast("30 produtos (com NCM/CFOP), 3 clientes e 2 fornecedores carregados!", "ok");
      await MF.app.navegar();
    });

    var cardDemo = el("div", { class: "card", style: "max-width:720px;" }, [
      el("h3", {}, [ic("sparkles"), "Dados de Demonstração e Carga Fiscal"]),
      el("p", {
        class: "muted",
        text: bancoVazio
          ? "O banco está vazio. Você pode carregar 30 produtos típicos (já com NCM/CFOP/CSOSN), 3 clientes e 2 fornecedores."
          : "Botão de demonstração desabilitado porque o banco já possui registros."
      }),
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;" }, [btnDemo, btnPreencherFiscal])
    ]);

    var btnExportarBkp = el("button", {
      class: "btn btn-primary",
      id: "btn-exportar-backup",
      type: "button"
    }, [ic("download"), "Exportar Backup Completo (.json)"]);

    var inpBackupJson = el("input", {
      type: "file",
      id: "input-backup-json",
      accept: ".json,application/json",
      style: "display:none;"
    });

    var btnRestaurarBkp = el("button", {
      class: "btn",
      id: "btn-restaurar-backup",
      type: "button"
    }, [ic("upload"), "Restaurar Backup (.json)"]);

    btnExportarBkp.addEventListener("click", async function () {
      try {
        btnExportarBkp.disabled = true;
        var bkp = await MF.db.exportarBackup();
        var conteudo = JSON.stringify(bkp, null, 2);
        var blob = new Blob([conteudo], { type: "application/json;charset=utf-8;" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "backup-mercafacil-" + MF.ui.hojeISO() + ".json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        MF.ui.toast("Backup exportado com sucesso!", "ok");
      } catch (err) {
        MF.ui.toast(err.message || "Falha ao exportar backup.", "danger");
      } finally {
        btnExportarBkp.disabled = false;
      }
    });

    btnRestaurarBkp.addEventListener("click", function () {
      inpBackupJson.click();
    });

    inpBackupJson.addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = async function () {
        try {
          var parsed = JSON.parse(String(reader.result));
          var valid = MF.nucleo.validarBackupDados(parsed);
          if (!valid.valido) {
            MF.ui.toast(valid.erro, "danger");
            return;
          }
          var res = valid.resumo || {};
          var dataBkp = parsed.exportadoEm ? MF.ui.formatarDataHora(parsed.exportadoEm) : "data não informada";
          var ok = confirm(
            "Restaurar backup exportado em " + dataBkp + "?\n\n" +
            "Conteúdo: " + (res.produtos || 0) + " produto(s), " + (res.clientes || 0) + " cliente(s) e " + (res.vendas || 0) + " venda(s).\n\n" +
            "ATENÇÃO: todos os dados atuais salvos neste navegador serão substituídos."
          );
          if (!ok) return;
          await MF.db.restaurarBackup(parsed);
          MF.ui.toast("Backup restaurado com sucesso!", "ok");
          await MF.app.navegar();
        } catch (err) {
          MF.ui.toast(err.message || "Arquivo JSON inválido ou corrompido.", "danger");
        }
      };
      reader.readAsText(file, "UTF-8");
      inpBackupJson.value = "";
    });

    var cardBackup = el("div", { class: "card", style: "max-width:720px;" }, [
      el("h3", {}, [ic("download"), "Backup e Restauração de Segurança (.json)"]),
      el("p", {
        class: "muted",
        text: "Os dados ficam salvos localmente neste navegador (IndexedDB). Abra sempre pelo mesmo endereço (http://localhost:3000), não limpe os dados do site e faça cópias regulares em arquivo JSON para nuvem ou pendrive."
      }),
      el("div", { class: "card-subtle num", style: "margin-bottom:12px;" }, [
        el("strong", { text: "Base atual neste navegador: " }),
        el("span", {
          text: prods.length + " produto(s), " + clis.length + " cliente(s) e " + vends.length + " venda(s)."
        })
      ]),
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;" }, [
        btnExportarBkp,
        btnRestaurarBkp,
        inpBackupJson
      ])
    ]);

    container.appendChild(formLoja);
    container.appendChild(cardFiscal);
    container.appendChild(cardDemo);
    container.appendChild(cardBackup);
  }

  MF.paginas.config = { render: render };
})();
