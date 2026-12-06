(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  async function render(container) {
    var el = MF.ui.el;
    var ic = MF.ui.icone;
    var nucleo = MF.nucleo;
    var fornecedores = await MF.db.listar("fornecedores");
    var produtos = await MF.db.listarAtivos("produtos");
    var entradas = await MF.db.listar("entradas");

    var totalComprasCents = entradas.reduce(function (acc, en) {
      return acc + (en.totalCents || 0);
    }, 0);

    var inpXml = el("input", {
      type: "file",
      accept: ".xml,text/xml",
      id: "input-xml-nfe",
      style: "display:none;"
    });

    container.appendChild(el("div", { class: "page-header" }, [
      el("div", { class: "page-title-wrap" }, [
        el("h2", {}, [ic("fornecedores"), "Fornecedores e Entrada de Mercadorias"]),
        el("p", { class: "page-subtitle", text: "Cadastro automático por CNPJ e importação em lote de XML da NF-e" })
      ]),
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;" }, [
        el("button", { class: "btn", id: "btn-novo-fornecedor", type: "button" }, [ic("plus"), "Novo Fornecedor"]),
        el("button", { class: "btn btn-primary", id: "btn-nova-entrada", type: "button" }, [ic("plus"), "Nova Entrada"]),
        el("button", { class: "btn btn-accent", id: "btn-importar-xml", type: "button" }, [ic("upload"), "Importar XML (NF-e)"]),
        inpXml
      ])
    ]));

    container.appendChild(el("div", { class: "grid-3", style: "margin-bottom:16px;" }, [
      el("div", { class: "stat-box stat-info" }, [
        el("div", { class: "stat-label" }, ["Fornecedores Cadastrados", ic("fornecedores", { class: "icon-sm" })]),
        el("div", { class: "stat-value", text: String(fornecedores.length) })
      ]),
      el("div", { class: "stat-box stat-ok" }, [
        el("div", { class: "stat-label" }, ["Notas / Entradas Lançadas", ic("notas", { class: "icon-sm" })]),
        el("div", { class: "stat-value", text: String(entradas.length) })
      ]),
      el("div", { class: "stat-box stat-accent" }, [
        el("div", { class: "stat-label" }, ["Volume Total em Entradas", ic("relatorios", { class: "icon-sm" })]),
        el("div", { class: "stat-value", text: nucleo.formatarMoeda(totalComprasCents) })
      ])
    ]));

    function abrirFormFornecedor(forn) {
      var editando = Boolean(forn && forn.id);
      var inCnpj = el("input", { type: "text", id: "forn-cnpj", value: forn ? (forn.cnpj || "") : "", placeholder: "00.000.000/0001-00" });
      var btnBuscarCnpj = el("button", { class: "btn btn-sm btn-accent", id: "btn-buscar-cnpj-forn", type: "button", style: "white-space:nowrap;min-height:42px;" }, [
        ic("sparkles", { class: "icon-sm" }),
        "Buscar CNPJ"
      ]);
      var statusCnpj = el("div", { id: "status-busca-cnpj-forn", class: "muted", style: "font-size:0.8rem;margin-top:4px;" });

      var inNome = el("input", { type: "text", required: true, value: forn ? forn.nome : "" });
      var inTel = el("input", { type: "text", value: forn ? (forn.telefone || "") : "" });
      var inEnd = el("input", { type: "text", value: forn ? (forn.endereco || "") : "", placeholder: "Rua, número, bairro, cidade/UF" });
      var inContato = el("input", { type: "text", value: forn ? (forn.contato || "") : "", placeholder: "Nome do vendedor/contato" });

      async function executarBuscaCnpj() {
        var limpo = inCnpj.value.replace(/\D/g, "");
        if (!nucleo.validarCNPJ(limpo)) {
          statusCnpj.className = "text-danger";
          statusCnpj.textContent = "CNPJ inválido. Confira os 14 dígitos.";
          return;
        }
        if (!MF.fiscal || !MF.fiscal.buscarCNPJ) return;

        btnBuscarCnpj.disabled = true;
        btnBuscarCnpj.textContent = "Buscando...";
        statusCnpj.className = "muted";
        statusCnpj.textContent = "Consultando dados na Receita Federal (BrasilAPI)...";

        var res = await MF.fiscal.buscarCNPJ(limpo);
        btnBuscarCnpj.disabled = false;
        btnBuscarCnpj.innerHTML = "";
        btnBuscarCnpj.appendChild(ic("sparkles", { class: "icon-sm" }));
        btnBuscarCnpj.appendChild(document.createTextNode("Buscar CNPJ"));

        if (!res.encontrado || !res.empresa) {
          statusCnpj.className = "text-warn";
          statusCnpj.textContent = res.erro || "CNPJ não encontrado; preencha manualmente.";
          return;
        }

        var emp = res.empresa;
        inCnpj.value = emp.cnpjFormatado || nucleo.formatarCNPJ(limpo);
        inNome.value = emp.nomeSugerido || emp.razaoSocial || "";
        if (emp.telefone) inTel.value = emp.telefone;
        if (emp.endereco) inEnd.value = emp.endereco;

        var ativa = !emp.situacao || emp.situacao === "ATIVA";
        statusCnpj.className = ativa ? "text-ok" : "text-warn";
        statusCnpj.textContent = "Preenchido via " + res.fonte +
          (emp.situacao ? (" — Situação: " + emp.situacao) : "") +
          (emp.razaoSocial && emp.nomeFantasia && emp.razaoSocial !== emp.nomeFantasia ? (" (" + emp.razaoSocial + ")") : "");
        MF.ui.toast("Dados do fornecedor preenchidos via " + res.fonte + "!", ativa ? "ok" : "warn");
        inContato.focus();
      }

      btnBuscarCnpj.addEventListener("click", executarBuscaCnpj);
      inCnpj.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && inCnpj.value.replace(/\D/g, "").length === 14) {
          e.preventDefault();
          executarBuscaCnpj();
        }
      });

      var form = el("form", {}, [
        el("div", { class: "field" }, [
          el("label", { text: "CNPJ (digite e clique em Buscar para preencher automático)" }),
          el("div", { style: "display:flex;gap:6px;align-items:center;" }, [inCnpj, btnBuscarCnpj]),
          statusCnpj
        ]),
        el("div", { class: "field" }, [el("label", { text: "Razão Social / Nome *" }), inNome]),
        el("div", { class: "grid-2" }, [
          el("div", { class: "field" }, [el("label", { text: "Telefone" }), inTel]),
          el("div", { class: "field" }, [el("label", { text: "Contato / Vendedor" }), inContato])
        ]),
        el("div", { class: "field" }, [el("label", { text: "Endereço" }), inEnd]),
        el("button", { class: "btn btn-primary", type: "submit" }, [
          ic("check"),
          editando ? "Salvar alterações" : "Cadastrar Fornecedor"
        ])
      ]);

      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var nome = inNome.value.trim();
        if (!nome) {
          MF.ui.toast("Informe o nome do fornecedor.", "danger");
          return;
        }
        var cnpjLimpo = inCnpj.value.replace(/\D/g, "");
        if (cnpjLimpo && !nucleo.validarCNPJ(cnpjLimpo)) {
          MF.ui.toast("CNPJ inválido. Confira os dígitos ou deixe em branco.", "danger");
          return;
        }
        var reg = {
          nome: nome,
          cnpj: cnpjLimpo ? nucleo.formatarCNPJ(cnpjLimpo) : "",
          telefone: inTel.value.trim(),
          endereco: inEnd.value.trim(),
          contato: inContato.value.trim()
        };
        if (editando) reg.id = forn.id;
        await MF.db.salvar("fornecedores", reg);
        MF.ui.fecharModal();
        MF.ui.toast(editando ? "Fornecedor atualizado!" : "Fornecedor cadastrado!", "ok");
        await MF.app.navegar();
      });

      MF.ui.abrirModal(editando ? "Editar Fornecedor" : "Novo Fornecedor", form);
    }

    function abrirModalEntrada() {
      if (!produtos.length) {
        MF.ui.toast("Cadastre pelo menos um produto antes de lançar entradas.", "warn");
        return;
      }

      var selForn = el("select", {}, [
        el("option", { value: "", text: "(Sem fornecedor específico)" })
      ].concat(fornecedores.map(function (f) {
        return el("option", { value: String(f.id), text: f.nome });
      })));
      var inNota = el("input", { type: "text", placeholder: "Ex.: NF 12345" });

      var itensEntrada = [
        {
          produtoId: produtos[0].id,
          qtd: "10",
          custoStr: ((produtos[0].precoCustoCents || 0) / 100).toFixed(2).replace(".", ",")
        }
      ];

      var itensWrap = el("div", {});
      var totalLabel = el("p", { class: "num", style: "font-weight:800;font-size:1.05rem;" });

      function calcularTotal() {
        var tot = 0;
        itensEntrada.forEach(function (it) {
          var q = parseFloat(String(it.qtd).replace(",", ".")) || 0;
          var c = nucleo.parseMoeda(it.custoStr);
          tot += Math.round(q * c);
        });
        totalLabel.textContent = "Total da entrada: " + nucleo.formatarMoeda(tot);
        return tot;
      }

      function desenharItens() {
        itensWrap.innerHTML = "";
        itensEntrada.forEach(function (it, idx) {
          var selProd = el("select", {}, produtos.map(function (p) {
            return el("option", {
              value: String(p.id),
              text: p.nome + " (" + p.unidade + ")",
              selected: Number(it.produtoId) === p.id
            });
          }));
          selProd.addEventListener("change", function () {
            it.produtoId = Number(selProd.value);
            var prod = produtos.find(function (p) { return p.id === it.produtoId; });
            if (prod) {
              it.custoStr = ((prod.precoCustoCents || 0) / 100).toFixed(2).replace(".", ",");
              desenharItens();
            }
          });

          var inQtd = el("input", { type: "number", step: "0.001", min: "0.001", value: it.qtd });
          inQtd.addEventListener("input", function () {
            it.qtd = inQtd.value;
            calcularTotal();
          });

          var inCusto = el("input", { type: "text", value: it.custoStr, placeholder: "Custo R$" });
          inCusto.addEventListener("input", function () {
            it.custoStr = inCusto.value;
            calcularTotal();
          });

          var btnDel = el("button", { class: "btn btn-sm btn-danger", type: "button", title: "Remover linha" }, [
            ic("trash", { class: "icon-sm" })
          ]);
          btnDel.addEventListener("click", function () {
            if (itensEntrada.length > 1) {
              itensEntrada.splice(idx, 1);
              desenharItens();
            }
          });

          itensWrap.appendChild(el("div", {
            style: "display:grid;grid-template-columns:1.6fr 90px 110px auto;gap:6px;margin-bottom:8px;align-items:center;"
          }, [selProd, inQtd, inCusto, btnDel]));
        });
        calcularTotal();
      }

      var btnMaisItem = el("button", { class: "btn btn-sm", type: "button" }, [
        ic("plus", { class: "icon-sm" }),
        "Adicionar Item"
      ]);
      btnMaisItem.addEventListener("click", function () {
        itensEntrada.push({
          produtoId: produtos[0].id,
          qtd: "1",
          custoStr: ((produtos[0].precoCustoCents || 0) / 100).toFixed(2).replace(".", ",")
        });
        desenharItens();
      });

      var form = el("form", {}, [
        el("div", { class: "grid-2" }, [
          el("div", { class: "field" }, [el("label", { text: "Fornecedor" }), selForn]),
          el("div", { class: "field" }, [el("label", { text: "Número da Nota" }), inNota])
        ]),
        el("div", { class: "field" }, [el("label", { text: "Produtos (Produto / Qtd / Novo Custo Unit.)" }), itensWrap, btnMaisItem]),
        totalLabel,
        el("button", { class: "btn btn-primary", type: "submit" }, [ic("check"), "Confirmar Entrada e Atualizar Estoque"])
      ]);

      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var itensFinais = [];
        for (var i = 0; i < itensEntrada.length; i++) {
          var row = itensEntrada[i];
          var q = parseFloat(String(row.qtd).replace(",", "."));
          var c = nucleo.parseMoeda(row.custoStr);
          if (isNaN(q) || q <= 0) {
            MF.ui.toast("Quantidade inválida em um dos itens.", "danger");
            return;
          }
          itensFinais.push({
            produtoId: Number(row.produtoId),
            qtd: Number(q.toFixed(3)),
            custoCents: Math.max(0, c)
          });
        }

        var entradaObj = {
          fornecedorId: selForn.value ? Number(selForn.value) : null,
          data: new Date().toISOString(),
          itens: itensFinais,
          totalCents: calcularTotal(),
          numeroNota: inNota.value.trim()
        };

        await MF.db.registrarEntrada(entradaObj);
        MF.ui.fecharModal();
        MF.ui.toast("Entrada lançada! Estoque e custos atualizados.", "ok");
        await MF.app.navegar();
      });

      desenharItens();
      MF.ui.abrirModal("Nova Entrada de Mercadoria", form);
    }

    var cardForn = el("div", { class: "card table-wrap" }, [
      el("div", { class: "card-head" }, [
        el("h3", {}, [ic("fornecedores"), "Fornecedores Cadastrados"]),
        el("span", { class: "badge", text: fornecedores.length + " ativo(s)" })
      ])
    ]);
    if (!fornecedores.length) {
      cardForn.appendChild(MF.ui.estadoVazio({
        compacto: true,
        icone: "fornecedores",
        titulo: "Nenhum fornecedor cadastrado",
        texto: "Cadastre digitando apenas o CNPJ ou importe um XML de NF-e para criar automaticamente."
      }));
    } else {
      var tbodyF = el("tbody", {});
      fornecedores.forEach(function (f) {
        var btnEd = el("button", { class: "btn btn-sm", type: "button" }, [
          ic("edit", { class: "icon-sm" }),
          "Editar"
        ]);
        btnEd.addEventListener("click", function () { abrirFormFornecedor(f); });
        tbodyF.appendChild(el("tr", {}, [
          el("td", {}, [
            el("strong", { text: f.nome }),
            f.endereco ? el("div", { class: "muted", text: f.endereco }) : null
          ]),
          el("td", { class: "mono", text: f.cnpj || "-" }),
          el("td", { class: "num", text: f.telefone || "-" }),
          el("td", { text: f.contato || "-" }),
          el("td", {}, [btnEd])
        ]));
      });
      cardForn.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Nome / Endereço" }),
            el("th", { text: "CNPJ" }),
            el("th", { text: "Telefone" }),
            el("th", { text: "Contato" }),
            el("th", { text: "Ações" })
          ])
        ]),
        tbodyF
      ]));
    }

    var cardEnt = el("div", { class: "card table-wrap" }, [
      el("div", { class: "card-head" }, [
        el("h3", {}, [ic("notas"), "Histórico de Entradas"]),
        el("span", { class: "badge", text: entradas.length + " lançamento(s)" })
      ])
    ]);
    if (!entradas.length) {
      cardEnt.appendChild(MF.ui.estadoVazio({
        compacto: true,
        icone: "upload",
        titulo: "Nenhuma entrada registrada ainda",
        texto: "Lance uma entrada manual ou importe o arquivo .xml da nota fiscal da distribuidora."
      }));
    } else {
      var tbodyE = el("tbody", {});
      entradas.slice().reverse().forEach(function (en) {
        var forn = fornecedores.find(function (f) { return f.id === en.fornecedorId; });
        var origemBadge = en.origem === "xml"
          ? el("span", { class: "badge badge-info", style: "margin-left:6px;", text: "XML NF-e" })
          : null;
        tbodyE.appendChild(el("tr", {}, [
          el("td", { class: "mono", text: "#" + en.id }),
          el("td", { text: MF.ui.formatarDataHora(en.data) }),
          el("td", {}, [
            el("span", { text: forn ? forn.nome : "Não informado" }),
            origemBadge
          ]),
          el("td", { class: "mono", text: en.numeroNota || "-" }),
          el("td", { class: "num", text: String((en.itens || []).length) + " item(ns)" }),
          el("td", { class: "num", style: "font-weight:700;", text: nucleo.formatarMoeda(en.totalCents) })
        ]));
      });
      cardEnt.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "ID" }),
            el("th", { text: "Data" }),
            el("th", { text: "Fornecedor / Origem" }),
            el("th", { text: "Nota" }),
            el("th", { text: "Itens" }),
            el("th", { text: "Total" })
          ])
        ]),
        tbodyE
      ]));
    }

    container.appendChild(cardForn);
    container.appendChild(cardEnt);

    async function abrirConferenciaXML(parsed) {
      var nota = parsed.nota;
      var fornXml = parsed.fornecedor;
      if (nota.chave && entradas.some(function (e) { return e.chaveAcesso === nota.chave; })) {
        MF.ui.toast("Esta NF-e já foi importada antes (chave " + nota.chave + ").", "danger");
        return;
      }

      var cnpjLimpo = String(fornXml.cnpjLimpo || "").replace(/\D/g, "");
      var fornExist = cnpjLimpo
        ? fornecedores.find(function (f) { return String(f.cnpj || "").replace(/\D/g, "") === cnpjLimpo; })
        : null;
      var convSalvas = (await MF.db.getConfig("conversoesFornecedor")) || {};
      var margemPadrao = 35;

      var linhas = parsed.itens.map(function (it) {
        var prodExist = it.codigoBarras
          ? produtos.find(function (p) { return p.codigoBarras === it.codigoBarras; })
          : null;
        var chaveConv = (cnpjLimpo || "semcnpj") + "::" + it.codigoFornecedor;
        var fatorInicial = convSalvas[chaveConv] ? Number(convSalvas[chaveConv]) : it.fatorSugerido;
        if (!fatorInicial || fatorInicial <= 0) fatorInicial = 1;

        var qtdFinal = Number((it.qtdXml * fatorInicial).toFixed(3));
        var custoUnit = qtdFinal > 0 ? Math.round(it.valorTotalItemCents / qtdFinal) : 0;
        var vendaInicial = prodExist
          ? prodExist.precoVendaCents
          : MF.nfeXml.sugerirPrecoVenda(custoUnit, margemPadrao);

        return {
          orig: it,
          chaveConv: chaveConv,
          produtoIdExistente: prodExist ? String(prodExist.id) : "",
          nome: prodExist ? prodExist.nome : it.nome,
          fator: fatorInicial,
          precoVendaStr: (vendaInicial / 100).toFixed(2).replace(".", ","),
          vendaEditadaManual: false
        };
      });

      var inMargem = el("input", { type: "number", id: "xml-margem", value: String(margemPadrao), min: "0", max: "500", style: "width:90px;min-height:36px;" });
      var btnAplicarMargem = el("button", { class: "btn btn-sm", type: "button", text: "Aplicar margem nos novos" });
      var tbodyWrap = el("tbody", {});

      function calcularLinha(row) {
        var f = Number(row.fator) || 1;
        if (f <= 0) f = 1;
        var qtdFinal = Number((row.orig.qtdXml * f).toFixed(3));
        var custoUnit = qtdFinal > 0 ? Math.round(row.orig.valorTotalItemCents / qtdFinal) : 0;
        var prodExist = row.produtoIdExistente
          ? produtos.find(function (p) { return String(p.id) === row.produtoIdExistente; })
          : null;
        return {
          fator: f,
          qtdFinal: qtdFinal,
          custoUnitCents: custoUnit,
          prodExist: prodExist
        };
      }

      function desenharTabelaXML() {
        tbodyWrap.innerHTML = "";
        linhas.forEach(function (row) {
          var calc = calcularLinha(row);
          var prodExist = calc.prodExist;

          var selVinc = el("select", { style: "min-height:34px;font-size:0.82rem;margin-top:4px;" }, [
            el("option", { value: "", text: "-- Cadastrar como novo --", selected: !row.produtoIdExistente })
          ].concat(produtos.map(function (p) {
            return el("option", {
              value: String(p.id),
              text: p.nome + " (" + p.unidade + ")",
              selected: row.produtoIdExistente === String(p.id)
            });
          })));
          selVinc.addEventListener("change", function () {
            row.produtoIdExistente = selVinc.value;
            var pSel = produtos.find(function (p) { return String(p.id) === row.produtoIdExistente; });
            if (pSel) {
              row.nome = pSel.nome;
              row.precoVendaStr = (pSel.precoVendaCents / 100).toFixed(2).replace(".", ",");
            } else {
              row.nome = row.orig.nome;
              row.precoVendaStr = (MF.nfeXml.sugerirPrecoVenda(calc.custoUnitCents, Number(inMargem.value) || 0) / 100).toFixed(2).replace(".", ",");
            }
            desenharTabelaXML();
          });

          var inNomeItem = el("input", { type: "text", value: row.nome, style: "min-height:34px;padding:4px 8px;font-size:0.86rem;" });
          inNomeItem.addEventListener("input", function () { row.nome = inNomeItem.value; });

          var infoEntradaEl = el("div", { style: "font-size:0.84rem;" });
          function atualizarCelulaCusto() {
            var c = calcularLinha(row);
            infoEntradaEl.innerHTML = "";
            infoEntradaEl.appendChild(el("div", { class: "num" }, [
              el("strong", { text: "+" + c.qtdFinal + " " + row.orig.unidadeSugerida }),
              " | Custo: ",
              el("strong", { text: nucleo.formatarMoeda(c.custoUnitCents) })
            ]));
            if (c.prodExist && c.prodExist.precoCustoCents > 0 && c.custoUnitCents > c.prodExist.precoCustoCents) {
              infoEntradaEl.appendChild(el("div", {
                class: "text-warn num",
                style: "font-size:0.78rem;",
                text: "Custo subiu (era " + nucleo.formatarMoeda(c.prodExist.precoCustoCents) + ")"
              }));
            }
          }

          var inVenda = el("input", {
            type: "text",
            value: row.precoVendaStr,
            style: "width:105px;min-height:34px;padding:4px 8px;font-weight:700;"
          });
          inVenda.addEventListener("input", function () {
            row.precoVendaStr = inVenda.value;
            row.vendaEditadaManual = true;
          });

          var inFator = el("input", {
            type: "number",
            step: "1",
            min: "1",
            value: String(row.fator),
            style: "width:74px;min-height:34px;padding:4px 8px;"
          });
          inFator.addEventListener("input", function () {
            var valF = parseFloat(inFator.value);
            row.fator = (!isNaN(valF) && valF > 0) ? valF : 1;
            atualizarCelulaCusto();
            if (!row.produtoIdExistente && !row.vendaEditadaManual) {
              var c2 = calcularLinha(row);
              var sug = MF.nfeXml.sugerirPrecoVenda(c2.custoUnitCents, Number(inMargem.value) || 0);
              row.precoVendaStr = (sug / 100).toFixed(2).replace(".", ",");
              inVenda.value = row.precoVendaStr;
            }
          });

          atualizarCelulaCusto();

          tbodyWrap.appendChild(el("tr", {}, [
            el("td", {}, [
              el("span", {
                class: "badge " + (prodExist ? "badge-warn" : "badge-ok"),
                text: prodExist ? "Já existe" : "Novo"
              }),
              selVinc
            ]),
            el("td", {}, [
              inNomeItem,
              el("div", { class: "muted mono", style: "font-size:0.75rem;margin-top:3px;", text: (row.orig.codigoBarras || "SEM GTIN") + " | NCM " + (row.orig.ncm || "-") + " | " + row.orig.cfopSaida + "/" + row.orig.csosnSaida + (row.orig.temST ? " (ST)" : "") })
            ]),
            el("td", { class: "num", text: row.orig.qtdXml + " " + row.orig.unidadeXml + " (" + nucleo.formatarMoeda(row.orig.valorTotalItemCents) + ")" }),
            el("td", {}, [inFator]),
            el("td", {}, [infoEntradaEl]),
            el("td", {}, [inVenda])
          ]));
        });
      }

      btnAplicarMargem.addEventListener("click", function () {
        var m = Number(inMargem.value) || 0;
        linhas.forEach(function (row) {
          if (!row.produtoIdExistente) {
            var c = calcularLinha(row);
            row.precoVendaStr = (MF.nfeXml.sugerirPrecoVenda(c.custoUnitCents, m) / 100).toFixed(2).replace(".", ",");
            row.vendaEditadaManual = false;
          }
        });
        desenharTabelaXML();
      });

      var btnConfirmarXml = el("button", {
        class: "btn btn-primary",
        id: "btn-confirmar-xml",
        type: "button"
      }, [
        ic("check"),
        "Confirmar Importação (" + linhas.length + " itens)"
      ]);

      btnConfirmarXml.addEventListener("click", async function () {
        var itensConfirmados = [];
        var conversoesSalvar = {};
        for (var i = 0; i < linhas.length; i++) {
          var r = linhas[i];
          var calc = calcularLinha(r);
          var vendaCents = nucleo.parseMoeda(r.precoVendaStr);
          if (!r.nome.trim()) {
            MF.ui.toast("Informe o nome de todos os itens.", "danger");
            return;
          }
          if (vendaCents <= 0) {
            MF.ui.toast('Informe um preço de venda maior que zero para "' + r.nome + '".', "danger");
            return;
          }
          if (calc.fator > 1) {
            conversoesSalvar[r.chaveConv] = calc.fator;
          }
          itensConfirmados.push({
            produtoIdExistente: r.produtoIdExistente ? Number(r.produtoIdExistente) : null,
            codigoBarras: r.orig.codigoBarras,
            nome: r.nome.trim(),
            categoria: r.orig.categoriaSugerida,
            unidade: r.orig.unidadeSugerida,
            qtdFinal: calc.qtdFinal,
            custoUnitCents: calc.custoUnitCents,
            precoVendaCents: vendaCents,
            ncm: r.orig.ncm,
            cfop: r.orig.cfopSaida,
            csosn: r.orig.csosnSaida,
            origem: r.orig.origem
          });
        }

        btnConfirmarXml.disabled = true;
        btnConfirmarXml.textContent = "Importando...";
        try {
          var resImp = await MF.db.importarNFeConfirmada({
            nota: nota,
            fornecedor: fornXml,
            itensConfirmados: itensConfirmados,
            conversoesSalvar: conversoesSalvar
          });
          MF.ui.fecharModal();
          MF.ui.toast(
            "NF-e #" + (nota.numero || resImp.entradaId) + " importada! " +
            resImp.novosProdutos + " novo(s), " + resImp.atualizados + " atualizado(s).",
            "ok"
          );
          await MF.app.navegar();
        } catch (err) {
          btnConfirmarXml.disabled = false;
          btnConfirmarXml.innerHTML = "";
          btnConfirmarXml.appendChild(ic("check"));
          btnConfirmarXml.appendChild(document.createTextNode("Confirmar Importação (" + linhas.length + " itens)"));
          MF.ui.toast(err.message || "Erro ao importar NF-e.", "danger");
        }
      });

      var resumoTopo = el("div", { class: "card-subtle", style: "margin-bottom:12px;" }, [
        el("div", { style: "display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center;" }, [
          el("div", {}, [
            el("div", {}, [
              el("strong", { text: "Fornecedor: " + fornXml.nome }),
              " ",
              el("span", { class: "badge " + (fornExist ? "badge-warn" : "badge-ok"), text: fornExist ? "Já cadastrado" : "Novo fornecedor" })
            ]),
            el("div", { class: "muted num", text: "CNPJ: " + (fornXml.cnpj || "-") + " | NF-e nº " + (nota.numero || "-") + " Série " + (nota.serie || "1") + " | Total: " + nucleo.formatarMoeda(nota.totalCents) })
          ]),
          el("div", { style: "display:flex;gap:8px;align-items:center;" }, [
            el("span", { class: "muted", text: "Margem novos (%):" }),
            inMargem,
            btnAplicarMargem
          ])
        ])
      ]);

      desenharTabelaXML();

      MF.ui.abrirModal("Conferência de NF-e Importada (XML)", el("div", {}, [
        resumoTopo,
        el("div", { class: "table-wrap", style: "max-height:52vh;overflow-y:auto;margin-bottom:12px;" }, [
          el("table", {}, [
            el("thead", {}, [
              el("tr", {}, [
                el("th", { text: "Situação" }),
                el("th", { text: "Produto / Fiscal" }),
                el("th", { text: "Na Nota" }),
                el("th", { text: "Un/Emb" }),
                el("th", { text: "Entrada & Custo" }),
                el("th", { text: "Preço Venda (R$)" })
              ])
            ]),
            tbodyWrap
          ])
        ]),
        el("div", { style: "display:flex;justify-content:flex-end;gap:8px;" }, [btnConfirmarXml])
      ]), "modal-wide");
    }

    document.getElementById("btn-novo-fornecedor").addEventListener("click", function () {
      abrirFormFornecedor(null);
    });
    document.getElementById("btn-nova-entrada").addEventListener("click", abrirModalEntrada);
    document.getElementById("btn-importar-xml").addEventListener("click", function () {
      inpXml.click();
    });
    inpXml.addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = async function () {
        try {
          var parsed = MF.nfeXml.parseNFeXML(String(reader.result));
          await abrirConferenciaXML(parsed);
        } catch (err) {
          MF.ui.toast(err.message || "Falha ao ler arquivo XML.", "danger");
        }
      };
      reader.readAsText(file, "UTF-8");
      inpXml.value = "";
    });
  }

  MF.paginas.fornecedores = { render: render };
})();
