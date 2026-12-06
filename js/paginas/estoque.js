(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  async function render(container) {
    var el = MF.ui.el;
    var ic = MF.ui.icone;
    var nucleo = MF.nucleo;
    var produtos = await MF.db.listarAtivos("produtos");
    var hoje = MF.ui.hojeISO();
    var aba = "alertas";

    var baixos = produtos.filter(function (p) { return nucleo.estoqueBaixo(p); });
    var negativos = produtos.filter(function (p) { return Number(p.estoque) < 0; });
    var vencidos = produtos.filter(function (p) { return nucleo.statusValidade(p.validade, hoje) === "vencido"; });
    var vencendo = produtos.filter(function (p) { return nucleo.statusValidade(p.validade, hoje) === "vence"; });
    var comAlertas = produtos.filter(function (p) {
      var sv = nucleo.statusValidade(p.validade, hoje);
      return nucleo.estoqueBaixo(p) || sv === "vence" || sv === "vencido";
    });
    var comValidade = produtos.filter(function (p) {
      var sv = nucleo.statusValidade(p.validade, hoje);
      return sv === "vence" || sv === "vencido";
    });

    container.appendChild(el("div", { class: "page-header" }, [
      el("div", { class: "page-title-wrap" }, [
        el("h2", {}, [ic("estoque"), "Controle de Estoque e Validade"]),
        el("p", { class: "page-subtitle", text: "Monitoramento preventivo de rupturas e vencimentos próximos" })
      ]),
      el("a", { class: "btn btn-primary", href: "#fornecedores" }, [
        ic("upload"),
        "Lançar Entrada / XML"
      ])
    ]));

    container.appendChild(el("div", { class: "grid-4", style: "margin-bottom:16px;" }, [
      el("div", { class: "stat-box stat-warn" }, [
        el("div", { class: "stat-label" }, ["Estoque Baixo", ic("alert", { class: "icon-sm" })]),
        el("div", { class: "stat-value text-warn", text: String(baixos.length) })
      ]),
      el("div", { class: "stat-box stat-danger" }, [
        el("div", { class: "stat-label" }, ["Estoque Negativo", ic("alert", { class: "icon-sm" })]),
        el("div", { class: "stat-value text-danger", text: String(negativos.length) })
      ]),
      el("div", { class: "stat-box stat-warn" }, [
        el("div", { class: "stat-label" }, ["Vence em até 7 dias", ic("estoque", { class: "icon-sm" })]),
        el("div", { class: "stat-value text-warn", text: String(vencendo.length) })
      ]),
      el("div", { class: "stat-box stat-danger" }, [
        el("div", { class: "stat-label" }, ["Produtos Vencidos", ic("trash", { class: "icon-sm" })]),
        el("div", { class: "stat-value text-danger", text: String(vencidos.length) })
      ])
    ]));

    var filtrosBar = el("div", { class: "segmented" });
    var cardLista = el("div", { class: "card table-wrap" });

    var botoes = [
      { id: "alertas", label: "Com Alertas (" + comAlertas.length + ")" },
      { id: "baixo", label: "Estoque Baixo (" + baixos.length + ")" },
      { id: "validade", label: "Validade (" + comValidade.length + ")" },
      { id: "todos", label: "Todos (" + produtos.length + ")" }
    ];

    function atualizarBotoes() {
      filtrosBar.innerHTML = "";
      botoes.forEach(function (b) {
        var btn = el("button", {
          type: "button",
          class: "btn btn-sm " + (aba === b.id ? "btn-primary" : ""),
          text: b.label
        });
        btn.addEventListener("click", function () {
          aba = b.id;
          atualizarBotoes();
          desenhar();
        });
        filtrosBar.appendChild(btn);
      });
    }

    function desenhar() {
      cardLista.innerHTML = "";
      var lista = produtos.filter(function (p) {
        var baixo = nucleo.estoqueBaixo(p);
        var sv = nucleo.statusValidade(p.validade, hoje);
        var temVal = sv === "vence" || sv === "vencido";
        if (aba === "alertas") return baixo || temVal;
        if (aba === "baixo") return baixo;
        if (aba === "validade") return temVal;
        return true;
      });

      if (!lista.length) {
        cardLista.appendChild(MF.ui.estadoVazio({
          icone: "check",
          titulo: "Tudo certo por aqui!",
          texto: aba === "alertas"
            ? "Nenhum produto com estoque baixo ou validade crítica no momento."
            : "Nenhum produto encontrado neste filtro."
        }));
        return;
      }

      var tbody = el("tbody", {});
      lista.forEach(function (p) {
        var sv = nucleo.statusValidade(p.validade, hoje);
        var baixo = nucleo.estoqueBaixo(p);
        var tags = [];
        if (Number(p.estoque) < 0) tags.push(el("span", { class: "badge badge-danger", text: "Estoque Negativo" }));
        else if (baixo) tags.push(el("span", { class: "badge badge-warn", text: "Estoque Baixo" }));

        if (sv === "vencido") tags.push(el("span", { class: "badge badge-danger", text: "Vencido" }));
        else if (sv === "vence") tags.push(el("span", { class: "badge badge-warn", text: "Vence <= 7d" }));

        if (!tags.length) tags.push(el("span", { class: "badge badge-ok", text: "Normal" }));

        var estNum = Math.max(0, Number(p.estoque || 0));
        var refMin = Math.max(1, Number(p.estoqueMinimo || 1) * 2);
        var pctNivel = Math.min(100, Math.round((estNum / refMin) * 100));
        var fillCls = Number(p.estoque) < 0 ? "fill-danger" : (baixo ? "fill-warn" : "");

        tbody.appendChild(el("tr", {}, [
          el("td", { class: "mono", text: p.codigoBarras || "-" }),
          el("td", {}, [
            el("strong", { text: p.nome }),
            el("div", { class: "muted", text: p.categoria || "Geral" })
          ]),
          el("td", {}, [
            el("div", {
              class: "num " + (Number(p.estoque) < 0 ? "text-danger" : (baixo ? "text-warn" : "")),
              text: (p.unidade === "kg" ? Number(p.estoque).toFixed(3) : p.estoque) + " " + p.unidade
            }),
            el("div", { class: "progress-track", style: "max-width:120px;margin-top:4px;" }, [
              el("div", { class: "progress-fill " + fillCls, style: "width:" + pctNivel + "%;" })
            ])
          ]),
          el("td", { class: "num", text: String(p.estoqueMinimo) + " " + p.unidade }),
          el("td", { class: "num", text: p.validade ? MF.ui.formatarData(p.validade) : "-" }),
          el("td", {}, [el("div", { style: "display:flex;gap:4px;flex-wrap:wrap;" }, tags)])
        ]));
      });

      cardLista.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Código" }),
            el("th", { text: "Produto" }),
            el("th", { text: "Nível Atual" }),
            el("th", { text: "Mínimo" }),
            el("th", { text: "Validade" }),
            el("th", { text: "Situação" })
          ])
        ]),
        tbody
      ]));
    }

    container.appendChild(filtrosBar);
    container.appendChild(cardLista);
    atualizarBotoes();
    desenhar();
  }

  MF.paginas.estoque = { render: render };
})();
