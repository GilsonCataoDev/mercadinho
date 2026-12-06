(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  async function render(container) {
    var el = MF.ui.el;
    var nucleo = MF.nucleo;
    var fornecedores = await MF.db.listar("fornecedores");
    var produtos = await MF.db.listarAtivos("produtos");
    var entradas = await MF.db.listar("entradas");

    container.appendChild(el("div", { class: "page-header" }, [
      el("h2", { text: "Fornecedores e Entrada de Mercadorias" }),
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;" }, [
        el("button", { class: "btn", id: "btn-novo-fornecedor", type: "button", text: "+ Novo Fornecedor" }),
        el("button", { class: "btn btn-primary", id: "btn-nova-entrada", type: "button", text: "+ Nova Entrada" })
      ])
    ]));

    function abrirFormFornecedor(forn) {
      var editando = Boolean(forn && forn.id);
      var inCnpj = el("input", { type: "text", id: "forn-cnpj", value: forn ? (forn.cnpj || "") : "", placeholder: "00.000.000/0001-00" });
      var btnBuscarCnpj = el("button", { class: "btn btn-sm", id: "btn-buscar-cnpj-forn", type: "button", style: "white-space:nowrap;min-height:42px;", text: "Buscar CNPJ" });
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
        btnBuscarCnpj.textContent = "Buscar CNPJ";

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
        el("button", { class: "btn btn-primary", type: "submit", text: editando ? "Salvar" : "Cadastrar Fornecedor" })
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
      var totalLabel = el("p", { style: "font-weight:700;" });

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

          var btnDel = el("button", { class: "btn btn-sm btn-danger", type: "button", text: "X" });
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

      var btnMaisItem = el("button", { class: "btn btn-sm", type: "button", text: "+ Adicionar Item" });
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
        el("button", { class: "btn btn-primary", type: "submit", text: "Confirmar Entrada e Atualizar Estoque" })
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

    var cardForn = el("div", { class: "card table-wrap" }, [el("h3", { text: "Fornecedores Cadastrados" })]);
    if (!fornecedores.length) {
      cardForn.appendChild(el("p", { class: "muted", text: "Nenhum fornecedor cadastrado." }));
    } else {
      var tbodyF = el("tbody", {});
      fornecedores.forEach(function (f) {
        var btnEd = el("button", { class: "btn btn-sm", type: "button", text: "Editar" });
        btnEd.addEventListener("click", function () { abrirFormFornecedor(f); });
        tbodyF.appendChild(el("tr", {}, [
          el("td", {}, [
            el("strong", { text: f.nome }),
            f.endereco ? el("div", { class: "muted", text: f.endereco }) : null
          ]),
          el("td", { text: f.cnpj || "-" }),
          el("td", { text: f.telefone || "-" }),
          el("td", { text: f.contato || "-" }),
          el("td", {}, [btnEd])
        ]));
      });
      cardForn.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Nome" }),
            el("th", { text: "CNPJ" }),
            el("th", { text: "Telefone" }),
            el("th", { text: "Contato" }),
            el("th", { text: "Ações" })
          ])
        ]),
        tbodyF
      ]));
    }

    var cardEnt = el("div", { class: "card table-wrap" }, [el("h3", { text: "Histórico de Entradas" })]);
    if (!entradas.length) {
      cardEnt.appendChild(el("p", { class: "muted", text: "Nenhuma entrada registrada ainda." }));
    } else {
      var tbodyE = el("tbody", {});
      entradas.slice().reverse().forEach(function (en) {
        var forn = fornecedores.find(function (f) { return f.id === en.fornecedorId; });
        tbodyE.appendChild(el("tr", {}, [
          el("td", { text: "#" + en.id }),
          el("td", { text: MF.ui.formatarDataHora(en.data) }),
          el("td", { text: forn ? forn.nome : "Não informado" }),
          el("td", { text: en.numeroNota || "-" }),
          el("td", { text: String((en.itens || []).length) + " item(ns)" }),
          el("td", { text: nucleo.formatarMoeda(en.totalCents) })
        ]));
      });
      cardEnt.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "ID" }),
            el("th", { text: "Data" }),
            el("th", { text: "Fornecedor" }),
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

    document.getElementById("btn-novo-fornecedor").addEventListener("click", function () {
      abrirFormFornecedor(null);
    });
    document.getElementById("btn-nova-entrada").addEventListener("click", abrirModalEntrada);
  }

  MF.paginas.fornecedores = { render: render };
})();
