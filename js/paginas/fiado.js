(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  async function render(container) {
    var el = MF.ui.el;
    var nucleo = MF.nucleo;
    var clientes = await MF.db.listar("clientes");

    var totalReceber = clientes.reduce(function (acc, c) {
      return acc + (c.saldoDevedorCents || 0);
    }, 0);

    container.appendChild(el("div", { class: "page-header" }, [
      el("h2", { text: "Fiado / Caderneta de Clientes" }),
      el("button", { class: "btn btn-primary", id: "btn-novo-cliente", type: "button", text: "+ Novo Cliente" })
    ]));

    container.appendChild(el("div", { class: "grid-2", style: "margin-bottom:16px;" }, [
      el("div", { class: "stat-box" }, [
        el("div", { class: "stat-label", text: "Clientes Cadastrados" }),
        el("div", { class: "stat-value", text: String(clientes.length) })
      ]),
      el("div", { class: "stat-box" }, [
        el("div", { class: "stat-label", text: "Total em Fiado a Receber" }),
        el("div", { class: "stat-value text-warn", text: nucleo.formatarMoeda(totalReceber) })
      ])
    ]));

    var cardLista = el("div", { class: "card table-wrap" });

    function abrirFormCliente(cli) {
      var editando = Boolean(cli && cli.id);
      var inNome = el("input", { type: "text", required: true, value: cli ? cli.nome : "" });
      var inTel = el("input", { type: "text", value: cli ? (cli.telefone || "") : "", placeholder: "(00) 00000-0000" });
      var inLim = el("input", { type: "text", value: cli ? (cli.limiteCents / 100).toFixed(2).replace(".", ",") : "200,00" });

      var form = el("form", {}, [
        el("div", { class: "field" }, [el("label", { text: "Nome *" }), inNome]),
        el("div", { class: "field" }, [el("label", { text: "Telefone" }), inTel]),
        el("div", { class: "field" }, [el("label", { text: "Limite de crédito (R$)" }), inLim]),
        el("button", { class: "btn btn-primary", type: "submit", text: editando ? "Salvar alterações" : "Cadastrar Cliente" })
      ]);

      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var nome = inNome.value.trim();
        if (!nome) {
          MF.ui.toast("Informe o nome do cliente.", "danger");
          return;
        }
        var reg = {
          nome: nome,
          telefone: inTel.value.trim(),
          limiteCents: Math.max(0, nucleo.parseMoeda(inLim.value)),
          saldoDevedorCents: editando ? (cli.saldoDevedorCents || 0) : 0
        };
        if (editando) reg.id = cli.id;
        await MF.db.salvar("clientes", reg);
        MF.ui.fecharModal();
        MF.ui.toast(editando ? "Cliente atualizado!" : "Cliente cadastrado!", "ok");
        await MF.app.navegar();
      });

      MF.ui.abrirModal(editando ? "Editar Cliente" : "Novo Cliente", form);
    }

    function abrirModalPagamento(cli) {
      var inVal = el("input", {
        type: "text",
        value: ((cli.saldoDevedorCents || 0) / 100).toFixed(2).replace(".", ",")
      });
      var inObs = el("input", { type: "text", placeholder: "Ex.: Pix / Dinheiro no balcão" });

      var form = el("form", {}, [
        el("p", { text: "Cliente: " + cli.nome }),
        el("p", { text: "Saldo devedor atual: " + nucleo.formatarMoeda(cli.saldoDevedorCents) }),
        el("div", { class: "field" }, [el("label", { text: "Valor recebido (R$) *" }), inVal]),
        el("div", { class: "field" }, [el("label", { text: "Observação" }), inObs]),
        el("button", { class: "btn btn-primary", type: "submit", text: "Confirmar Recebimento" })
      ]);

      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var v = nucleo.parseMoeda(inVal.value);
        if (v <= 0) {
          MF.ui.toast("Informe um valor maior que zero.", "danger");
          return;
        }
        if (v > (cli.saldoDevedorCents || 0)) {
          MF.ui.toast("O valor não pode ser maior que o saldo devedor atual.", "danger");
          return;
        }
        await MF.db.registrarPagamentoFiado(cli.id, v, inObs.value.trim());
        MF.ui.fecharModal();
        MF.ui.toast("Pagamento de " + nucleo.formatarMoeda(v) + " registrado!", "ok");
        await MF.app.navegar();
      });

      MF.ui.abrirModal("Receber Pagamento de Fiado", form);
    }

    async function abrirHistorico(cli) {
      var movs = await MF.db.listarMovsCliente(cli.id);
      var wrap = el("div", { class: "table-wrap" });
      if (!movs.length) {
        wrap.appendChild(el("p", { class: "muted", text: "Sem movimentações para este cliente." }));
      } else {
        var tbody = el("tbody", {});
        movs.slice().reverse().forEach(function (m) {
          var tipoLabel = m.tipo === "compra" ? "Compra Fiado" : (m.tipo === "pagamento" ? "Pagamento" : "Estorno");
          tbody.appendChild(el("tr", {}, [
            el("td", { text: MF.ui.formatarDataHora(m.data) }),
            el("td", { text: tipoLabel }),
            el("td", {
              class: m.tipo === "compra" ? "text-danger" : "text-ok",
              text: (m.tipo === "compra" ? "+" : "-") + nucleo.formatarMoeda(m.valorCents)
            }),
            el("td", { text: m.obs || "-" })
          ]));
        });
        wrap.appendChild(el("table", {}, [
          el("thead", {}, [
            el("tr", {}, [
              el("th", { text: "Data/Hora" }),
              el("th", { text: "Tipo" }),
              el("th", { text: "Valor" }),
              el("th", { text: "Observação" })
            ])
          ]),
          tbody
        ]));
      }
      MF.ui.abrirModal("Histórico — " + cli.nome, wrap);
    }

    if (!clientes.length) {
      cardLista.appendChild(el("p", { class: "muted", text: "Nenhum cliente cadastrado." }));
    } else {
      var tbody = el("tbody", {});
      clientes.forEach(function (c) {
        var estourou = (c.saldoDevedorCents || 0) > (c.limiteCents || 0);
        var btnPagar = el("button", {
          class: "btn btn-sm btn-primary",
          type: "button",
          text: "Receber",
          disabled: !(c.saldoDevedorCents > 0)
        });
        btnPagar.addEventListener("click", function () { abrirModalPagamento(c); });

        var btnHist = el("button", { class: "btn btn-sm", type: "button", text: "Histórico" });
        btnHist.addEventListener("click", function () { abrirHistorico(c); });

        var btnEdit = el("button", { class: "btn btn-sm", type: "button", text: "Editar" });
        btnEdit.addEventListener("click", function () { abrirFormCliente(c); });

        tbody.appendChild(el("tr", {}, [
          el("td", {}, [el("strong", { text: c.nome })]),
          el("td", { text: c.telefone || "-" }),
          el("td", { text: nucleo.formatarMoeda(c.limiteCents) }),
          el("td", {
            class: estourou ? "text-danger" : (c.saldoDevedorCents > 0 ? "text-warn" : "text-ok"),
            text: nucleo.formatarMoeda(c.saldoDevedorCents)
          }),
          el("td", {}, [
            el("div", { style: "display:flex;gap:6px;flex-wrap:wrap;" }, [btnPagar, btnHist, btnEdit])
          ])
        ]));
      });

      cardLista.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Cliente" }),
            el("th", { text: "Telefone" }),
            el("th", { text: "Limite" }),
            el("th", { text: "Saldo Devedor" }),
            el("th", { text: "Ações" })
          ])
        ]),
        tbody
      ]));
    }

    container.appendChild(cardLista);
    document.getElementById("btn-novo-cliente").addEventListener("click", function () {
      abrirFormCliente(null);
    });
  }

  MF.paginas.fiado = { render: render };
})();
