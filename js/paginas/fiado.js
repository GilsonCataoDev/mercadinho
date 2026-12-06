(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  async function render(container) {
    var el = MF.ui.el;
    var ic = MF.ui.icone;
    var nucleo = MF.nucleo;
    var clientes = await MF.db.listar("clientes");
    var filtro = "";

    var totalReceber = clientes.reduce(function (acc, c) {
      return acc + (c.saldoDevedorCents || 0);
    }, 0);
    var comSaldoCount = clientes.filter(function (c) { return (c.saldoDevedorCents || 0) > 0; }).length;

    container.appendChild(el("div", { class: "page-header" }, [
      el("div", { class: "page-title-wrap" }, [
        el("h2", {}, [ic("fiado"), "Fiado / Caderneta de Clientes"]),
        el("p", { class: "page-subtitle", text: "Controle de limites de crédito, saldos em aberto e recebimentos" })
      ]),
      el("button", { class: "btn btn-primary", id: "btn-novo-cliente", type: "button" }, [
        ic("plus"),
        "Novo Cliente"
      ])
    ]));

    container.appendChild(el("div", { class: "grid-3", style: "margin-bottom:16px;" }, [
      el("div", { class: "stat-box stat-info" }, [
        el("div", { class: "stat-label" }, ["Clientes Cadastrados", ic("user", { class: "icon-sm" })]),
        el("div", { class: "stat-value", text: String(clientes.length) })
      ]),
      el("div", { class: "stat-box stat-accent" }, [
        el("div", { class: "stat-label" }, ["Com Saldo em Aberto", ic("fiado", { class: "icon-sm" })]),
        el("div", { class: "stat-value", text: String(comSaldoCount) })
      ]),
      el("div", { class: "stat-box " + (totalReceber > 0 ? "stat-warn" : "stat-ok") }, [
        el("div", { class: "stat-label" }, ["Total em Fiado a Receber", ic("alert", { class: "icon-sm" })]),
        el("div", { class: "stat-value " + (totalReceber > 0 ? "text-warn" : "text-ok"), text: nucleo.formatarMoeda(totalReceber) })
      ])
    ]));

    var inBusca = el("input", {
      type: "text",
      id: "busca-fiado",
      placeholder: "Filtrar cliente por nome ou telefone..."
    });
    container.appendChild(el("div", { class: "card" }, [
      el("div", { class: "input-icon-wrap" }, [ic("search"), inBusca])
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
        el("button", { class: "btn btn-primary", type: "submit" }, [
          ic("check"),
          editando ? "Salvar alterações" : "Cadastrar Cliente"
        ])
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
        el("div", { class: "card-subtle", style: "margin-bottom:12px;" }, [
          el("div", { style: "font-weight:700;", text: cli.nome }),
          el("div", { class: "muted num", text: "Saldo devedor atual: " + nucleo.formatarMoeda(cli.saldoDevedorCents) })
        ]),
        el("div", { class: "field" }, [el("label", { text: "Valor recebido (R$) *" }), inVal]),
        el("div", { class: "field" }, [el("label", { text: "Observação" }), inObs]),
        el("button", { class: "btn btn-primary", type: "submit" }, [ic("check"), "Confirmar Recebimento"])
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
        wrap.appendChild(MF.ui.estadoVazio({
          compacto: true,
          icone: "fiado",
          titulo: "Sem movimentações",
          texto: "Este cliente ainda não possui compras ou pagamentos no fiado."
        }));
      } else {
        var tbody = el("tbody", {});
        movs.slice().reverse().forEach(function (m) {
          var tipoLabel = m.tipo === "compra" ? "Compra Fiado" : (m.tipo === "pagamento" ? "Pagamento" : "Estorno");
          tbody.appendChild(el("tr", {}, [
            el("td", { text: MF.ui.formatarDataHora(m.data) }),
            el("td", {}, [
              el("span", {
                class: "badge " + (m.tipo === "compra" ? "badge-warn" : (m.tipo === "pagamento" ? "badge-ok" : "badge-info")),
                text: tipoLabel
              })
            ]),
            el("td", {
              class: "num " + (m.tipo === "compra" ? "text-danger" : "text-ok"),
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

    function desenharLista() {
      cardLista.innerHTML = "";
      var q = filtro.trim().toLowerCase();
      var lista = clientes.filter(function (c) {
        if (!q) return true;
        return (c.nome || "").toLowerCase().indexOf(q) !== -1 ||
          (c.telefone || "").toLowerCase().indexOf(q) !== -1;
      });

      if (!lista.length) {
        cardLista.appendChild(MF.ui.estadoVazio({
          icone: "fiado",
          titulo: clientes.length ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado ainda",
          texto: clientes.length
            ? "Ajuste o nome ou telefone pesquisado."
            : "Cadastre clientes da caderneta para vender no fiado com controle de limite.",
          acao: !clientes.length
            ? el("button", { class: "btn btn-primary", type: "button", onClick: function () { abrirFormCliente(null); } }, [
                ic("plus"),
                "Cadastrar Primeiro Cliente"
              ])
            : null
        }));
        return;
      }

      var tbody = el("tbody", {});
      lista.forEach(function (c) {
        var saldo = c.saldoDevedorCents || 0;
        var limite = c.limiteCents || 0;
        var estourou = saldo > limite;
        var pctUso = limite > 0 ? Math.min(100, Math.round((saldo / limite) * 100)) : (saldo > 0 ? 100 : 0);
        var fillCls = pctUso >= 100 ? "fill-danger" : (pctUso >= 70 ? "fill-warn" : "");

        var btnPagar = el("button", {
          class: "btn btn-sm btn-primary",
          type: "button",
          disabled: !(saldo > 0)
        }, [ic("check", { class: "icon-sm" }), "Receber"]);
        btnPagar.addEventListener("click", function () { abrirModalPagamento(c); });

        var btnHist = el("button", { class: "btn btn-sm", type: "button", text: "Histórico" });
        btnHist.addEventListener("click", function () { abrirHistorico(c); });

        var btnEdit = el("button", { class: "btn btn-sm", type: "button", title: "Editar cliente" }, [
          ic("edit", { class: "icon-sm" })
        ]);
        btnEdit.addEventListener("click", function () { abrirFormCliente(c); });

        tbody.appendChild(el("tr", {}, [
          el("td", {}, [el("strong", { text: c.nome })]),
          el("td", { class: "num", text: c.telefone || "-" }),
          el("td", { class: "num", text: nucleo.formatarMoeda(limite) }),
          el("td", {}, [
            el("div", {
              class: "num " + (estourou ? "text-danger" : (saldo > 0 ? "text-warn" : "text-ok")),
              text: nucleo.formatarMoeda(saldo) + (limite > 0 ? (" (" + pctUso + "%)") : "")
            }),
            el("div", { class: "progress-track", style: "max-width:150px;margin-top:4px;" }, [
              el("div", { class: "progress-fill " + fillCls, style: "width:" + pctUso + "%;" })
            ])
          ]),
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
            el("th", { text: "Saldo Devedor / Uso" }),
            el("th", { text: "Ações" })
          ])
        ]),
        tbody
      ]));
    }

    container.appendChild(cardLista);
    inBusca.addEventListener("input", function () {
      filtro = inBusca.value;
      desenharLista();
    });
    document.getElementById("btn-novo-cliente").addEventListener("click", function () {
      abrirFormCliente(null);
    });
    desenharLista();
  }

  MF.paginas.fiado = { render: render };
})();
