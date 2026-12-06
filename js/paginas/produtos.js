(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  async function render(container) {
    var el = MF.ui.el;
    var nucleo = MF.nucleo;
    var produtos = await MF.db.listarAtivos("produtos");
    var fornecedores = await MF.db.listar("fornecedores");
    var filtro = "";

    var header = el("div", { class: "page-header" }, [
      el("h2", { text: "Produtos" }),
      el("button", { class: "btn btn-primary", id: "btn-novo-produto", type: "button", text: "+ Novo Produto" })
    ]);

    var buscaInput = el("input", {
      type: "text",
      id: "busca-produtos",
      placeholder: "Filtrar por código de barras, nome ou categoria..."
    });

    var cardBusca = el("div", { class: "card" }, [buscaInput]);
    var tabelaWrap = el("div", { class: "card table-wrap", id: "tabela-produtos-wrap" });

    container.appendChild(header);
    container.appendChild(cardBusca);
    container.appendChild(tabelaWrap);

    function desenharTabela() {
      tabelaWrap.innerHTML = "";
      var q = filtro.trim().toLowerCase();
      var filtrados = produtos.filter(function (p) {
        if (!q) return true;
        return (p.nome || "").toLowerCase().indexOf(q) !== -1 ||
          (p.codigoBarras || "").toLowerCase().indexOf(q) !== -1 ||
          (p.categoria || "").toLowerCase().indexOf(q) !== -1;
      });

      if (!filtrados.length) {
        tabelaWrap.appendChild(el("p", { class: "muted", text: "Nenhum produto cadastrado." }));
        return;
      }

      var hoje = MF.ui.hojeISO();
      var tbody = el("tbody", {});

      filtrados.forEach(function (p) {
        var sv = nucleo.statusValidade(p.validade, hoje);
        var baixo = nucleo.estoqueBaixo(p);
        var estText = p.unidade === "kg" ? Number(p.estoque || 0).toFixed(3) + " kg" : String(p.estoque || 0) + " un";

        var badges = [];
        if (Number(p.estoque) < 0) badges.push(el("span", { class: "badge badge-danger", text: "Negativo" }));
        else if (baixo) badges.push(el("span", { class: "badge badge-warn", text: "Baixo" }));

        if (sv === "vencido") badges.push(el("span", { class: "badge badge-danger", text: "Vencido" }));
        else if (sv === "vence") badges.push(el("span", { class: "badge badge-warn", text: "Vence logo" }));

        var btnEdit = el("button", { class: "btn btn-sm", type: "button", text: "Editar" });
        btnEdit.addEventListener("click", function () { abrirFormulario(p); });

        var btnDesat = el("button", { class: "btn btn-sm btn-danger", type: "button", text: "Inativar" });
        btnDesat.addEventListener("click", async function () {
          if (!confirm('Deseja inativar o produto "' + p.nome + '"?')) return;
          p.ativo = false;
          await MF.db.salvar("produtos", p);
          MF.ui.toast("Produto inativado.", "warn");
          await MF.app.navegar();
        });

        var tr = el("tr", {}, [
          el("td", { text: p.codigoBarras || "-" }),
          el("td", {}, [
            el("strong", { text: p.nome }),
            el("div", { class: "muted", text: p.categoria || "Geral" })
          ]),
          el("td", { text: nucleo.formatarMoeda(p.precoCustoCents) }),
          el("td", { text: nucleo.formatarMoeda(p.precoVendaCents) }),
          el("td", {
            class: Number(p.estoque) < 0 ? "text-danger" : (baixo ? "text-warn" : ""),
            text: estText
          }),
          el("td", { text: p.validade ? MF.ui.formatarData(p.validade) : "-" }),
          el("td", {}, badges),
          el("td", {}, [
            el("div", { style: "display:flex;gap:6px;" }, [btnEdit, btnDesat])
          ])
        ]);
        tbody.appendChild(tr);
      });

      var table = el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Código" }),
            el("th", { text: "Produto" }),
            el("th", { text: "Custo" }),
            el("th", { text: "Venda" }),
            el("th", { text: "Estoque" }),
            el("th", { text: "Validade" }),
            el("th", { text: "Alertas" }),
            el("th", { text: "Ações" })
          ])
        ]),
        tbody
      ]);
      tabelaWrap.appendChild(table);
    }

    function abrirFormulario(prod) {
      var editando = Boolean(prod && prod.id);
      var form = el("form", {});

      var inCod = el("input", { type: "text", id: "prod-codigo", value: prod ? (prod.codigoBarras || "") : "", placeholder: "Ex.: 7896102501605" });
      var btnBuscarEan = el("button", { class: "btn btn-sm", id: "btn-buscar-ean", type: "button", style: "white-space:nowrap;min-height:42px;", text: "Buscar EAN" });
      var statusEan = el("div", { id: "status-busca-ean", class: "muted", style: "font-size:0.8rem;margin-top:4px;" });
      var inNome = el("input", { type: "text", required: true, value: prod ? prod.nome : "" });
      var inCat = el("input", { type: "text", value: prod ? (prod.categoria || "") : "", placeholder: "Mercearia, Bebidas, Padaria..." });
      var selUn = el("select", {}, [
        el("option", { value: "un", text: "Unidade (un)", selected: !prod || prod.unidade === "un" }),
        el("option", { value: "kg", text: "Quilograma (kg)", selected: prod && prod.unidade === "kg" })
      ]);
      var inCusto = el("input", { type: "text", value: prod ? (prod.precoCustoCents / 100).toFixed(2).replace(".", ",") : "0,00" });
      var inVenda = el("input", { type: "text", required: true, value: prod ? (prod.precoVendaCents / 100).toFixed(2).replace(".", ",") : "" });
      var inEst = el("input", { type: "number", step: "0.001", value: prod ? String(prod.estoque) : "0" });
      var inMin = el("input", { type: "number", step: "0.001", value: prod ? String(prod.estoqueMinimo) : "5" });
      var inVal = el("input", { type: "date", value: prod ? (prod.validade || "") : "" });

      var inNcm = el("input", { type: "text", maxlength: "8", value: prod ? (prod.ncm || "") : "", placeholder: "8 dígitos (ex.: 10063021)" });
      var inCfop = el("input", { type: "text", maxlength: "4", value: prod ? (prod.cfop || "5102") : "5102", placeholder: "5102 ou 5405" });
      var selCsosn = el("select", {}, [
        { v: "102", l: "102 - Tributada SN sem crédito" },
        { v: "500", l: "500 - ICMS cobrado por ST" },
        { v: "101", l: "101 - Tributada SN com crédito" },
        { v: "103", l: "103 - Isenção ICMS faixa" },
        { v: "300", l: "300 - Imune" },
        { v: "400", l: "400 - Não tributada SN" },
        { v: "900", l: "900 - Outros" }
      ].map(function (o) {
        return el("option", { value: o.v, text: o.l, selected: (prod && prod.csosn ? prod.csosn : "102") === o.v });
      }));
      var selOrigem = el("select", {}, [
        el("option", { value: "0", text: "0 - Nacional", selected: !prod || (prod.origem || "0") === "0" }),
        el("option", { value: "1", text: "1 - Estrangeira (import. direta)", selected: prod && prod.origem === "1" }),
        el("option", { value: "2", text: "2 - Estrangeira (adq. mercado interno)", selected: prod && prod.origem === "2" })
      ]);

      var optsForn = [el("option", { value: "", text: "(Nenhum)" })];
      fornecedores.forEach(function (f) {
        optsForn.push(el("option", {
          value: String(f.id),
          text: f.nome,
          selected: prod && String(prod.fornecedorId) === String(f.id)
        }));
      });
      var selForn = el("select", {}, optsForn);

      var avisoMargem = el("p", { class: "text-warn", style: "margin:6px 0;" });

      function checarMargem() {
        var c = nucleo.parseMoeda(inCusto.value);
        var v = nucleo.parseMoeda(inVenda.value);
        if (v > 0 && c > 0 && v < c) {
          avisoMargem.textContent = "Aviso: o preço de venda está menor que o preço de custo.";
        } else {
          avisoMargem.textContent = "";
        }
      }
      inCusto.addEventListener("input", checarMargem);
      inVenda.addEventListener("input", checarMargem);
      checarMargem();

      async function executarBuscaEan() {
        var cod = inCod.value.trim().replace(/\D/g, "");
        if (cod.length < 8 || cod.length > 14) {
          statusEan.className = "text-danger";
          statusEan.textContent = "Informe um código de barras de 8 a 14 dígitos.";
          return;
        }
        if (!MF.fiscal || !MF.fiscal.buscarEAN) return;

        btnBuscarEan.disabled = true;
        btnBuscarEan.textContent = "Buscando...";
        statusEan.className = "muted";
        statusEan.textContent = "Consultando catálogo local e bases online...";

        var res = await MF.fiscal.buscarEAN(cod);
        btnBuscarEan.disabled = false;
        btnBuscarEan.textContent = "Buscar EAN";

        if (!res.encontrado || !res.produto) {
          statusEan.className = "text-warn";
          statusEan.textContent = res.erro || "Não encontrado; preencha manualmente.";
          return;
        }

        var p = res.produto;
        inCod.value = p.codigoBarras || cod;
        if (p.nome) inNome.value = p.nome;
        if (p.categoria) inCat.value = p.categoria;
        if (p.unidade) selUn.value = p.unidade;
        if (p.ncm) inNcm.value = p.ncm;
        if (p.cfop) inCfop.value = p.cfop;
        if (p.csosn) selCsosn.value = p.csosn;
        if (p.origem) selOrigem.value = p.origem;

        statusEan.className = res.ncmEstimado ? "text-warn" : "text-ok";
        statusEan.textContent = "Preenchido via " + res.fonte +
          (res.ncmEstimado ? " — NCM sugerido; confira antes de emitir NFC-e." : " (NCM confirmado).");
        MF.ui.toast("Dados preenchidos via " + res.fonte + "!", res.ncmEstimado ? "warn" : "ok");
        inCusto.focus();
      }

      btnBuscarEan.addEventListener("click", executarBuscaEan);
      inCod.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          var dig = inCod.value.trim().replace(/\D/g, "");
          if (dig.length >= 8 && dig.length <= 14) {
            e.preventDefault();
            executarBuscaEan();
          }
        }
      });

      form.appendChild(el("div", { class: "grid-2" }, [
        el("div", { class: "field" }, [
          el("label", { text: "Código de barras" }),
          el("div", { style: "display:flex;gap:6px;align-items:center;" }, [inCod, btnBuscarEan]),
          statusEan
        ]),
        el("div", { class: "field" }, [el("label", { text: "Nome *" }), inNome])
      ]));
      form.appendChild(el("div", { class: "grid-2" }, [
        el("div", { class: "field" }, [el("label", { text: "Categoria" }), inCat]),
        el("div", { class: "field" }, [el("label", { text: "Unidade" }), selUn])
      ]));
      form.appendChild(el("div", { class: "grid-2" }, [
        el("div", { class: "field" }, [el("label", { text: "Preço de custo (R$)" }), inCusto]),
        el("div", { class: "field" }, [el("label", { text: "Preço de venda (R$) *" }), inVenda])
      ]));
      form.appendChild(avisoMargem);
      form.appendChild(el("div", { class: "grid-3" }, [
        el("div", { class: "field" }, [el("label", { text: "Estoque atual" }), inEst]),
        el("div", { class: "field" }, [el("label", { text: "Estoque mínimo" }), inMin]),
        el("div", { class: "field" }, [el("label", { text: "Validade" }), inVal])
      ]));
      form.appendChild(el("div", { class: "grid-2" }, [
        el("div", { class: "field" }, [el("label", { text: "NCM (8 dígitos p/ NFC-e)" }), inNcm]),
        el("div", { class: "field" }, [el("label", { text: "CFOP (4 dígitos)" }), inCfop])
      ]));
      form.appendChild(el("div", { class: "grid-2" }, [
        el("div", { class: "field" }, [el("label", { text: "CSOSN (Simples Nacional)" }), selCsosn]),
        el("div", { class: "field" }, [el("label", { text: "Origem da Mercadoria" }), selOrigem])
      ]));
      form.appendChild(el("div", { class: "field" }, [el("label", { text: "Fornecedor padrão" }), selForn]));

      form.appendChild(el("div", { style: "display:flex;justify-content:flex-end;gap:8px;margin-top:12px;" }, [
        el("button", { class: "btn btn-primary", type: "submit", text: editando ? "Salvar alterações" : "Cadastrar produto" })
      ]));

      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var cod = inCod.value.trim();
        var nome = inNome.value.trim();
        var custoCents = nucleo.parseMoeda(inCusto.value);
        var vendaCents = nucleo.parseMoeda(inVenda.value);

        if (!nome) {
          MF.ui.toast("Informe o nome do produto.", "danger");
          return;
        }
        if (vendaCents <= 0) {
          MF.ui.toast("O preço de venda deve ser maior que zero.", "danger");
          return;
        }
        if (cod) {
          var dup = produtos.find(function (x) {
            return x.codigoBarras === cod && (!editando || x.id !== prod.id);
          });
          if (dup) {
            MF.ui.toast("Código de barras já usado em outro produto ativo (" + dup.nome + ").", "danger");
            return;
          }
        }

        var ncmVal = inNcm.value.trim().replace(/\D/g, "");
        var cfopVal = inCfop.value.trim().replace(/\D/g, "");
        if (ncmVal && !nucleo.validarNCM(ncmVal)) {
          MF.ui.toast("NCM inválido: informe exatamente 8 dígitos numéricos.", "danger");
          return;
        }
        if (cfopVal && !nucleo.validarCFOP(cfopVal)) {
          MF.ui.toast("CFOP inválido: informe 4 dígitos iniciando em 5 ou 6.", "danger");
          return;
        }

        var registro = {
          codigoBarras: cod,
          nome: nome,
          categoria: inCat.value.trim() || "Geral",
          unidade: selUn.value,
          precoCustoCents: custoCents,
          precoVendaCents: vendaCents,
          estoque: Number(inEst.value || 0),
          estoqueMinimo: Number(inMin.value || 0),
          validade: inVal.value || "",
          ncm: ncmVal,
          cfop: cfopVal || "5102",
          csosn: selCsosn.value || "102",
          origem: selOrigem.value || "0",
          fornecedorId: selForn.value ? Number(selForn.value) : null,
          ativo: true
        };
        if (editando) registro.id = prod.id;

        await MF.db.salvar("produtos", registro);
        MF.ui.fecharModal();
        MF.ui.toast(editando ? "Produto atualizado!" : "Produto cadastrado!", vendaCents < custoCents ? "warn" : "ok");
        await MF.app.navegar();
      });

      MF.ui.abrirModal(editando ? "Editar Produto" : "Novo Produto", form);
    }

    document.getElementById("btn-novo-produto").addEventListener("click", function () {
      abrirFormulario(null);
    });

    buscaInput.addEventListener("input", function () {
      filtro = buscaInput.value;
      desenharTabela();
    });

    desenharTabela();
  }

  MF.paginas.produtos = { render: render };
})();
