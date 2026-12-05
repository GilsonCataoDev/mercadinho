(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  async function render(container) {
    var el = MF.ui.el;
    var nucleo = MF.nucleo;
    var produtos = await MF.db.listarAtivos("produtos");
    var hoje = MF.ui.hojeISO();
    var aba = "alertas";

    var baixos = produtos.filter(function (p) { return nucleo.estoqueBaixo(p); });
    var negativos = produtos.filter(function (p) { return Number(p.estoque) < 0; });
    var vencidos = produtos.filter(function (p) { return nucleo.statusValidade(p.validade, hoje) === "vencido"; });
    var vencendo = produtos.filter(function (p) { return nucleo.statusValidade(p.validade, hoje) === "vence"; });

    container.appendChild(el("div", { class: "page-header" }, [
      el("h2", { text: "Controle de Estoque e Validade" }),
      el("a", { class: "btn btn-primary", href: "#fornecedores", text: "Lançar Entrada de Mercadoria" })
    ]));

    container.appendChild(el("div", { class: "grid-4", style: "margin-bottom:16px;" }, [
      el("div", { class: "stat-box" }, [
        el("div", { class: "stat-label", text: "Estoque Baixo" }),
        el("div", { class: "stat-value text-warn", text: String(baixos.length) })
      ]),
      el("div", { class: "stat-box" }, [
        el("div", { class: "stat-label", text: "Estoque Negativo" }),
        el("div", { class: "stat-value text-danger", text: String(negativos.length) })
      ]),
      el("div", { class: "stat-box" }, [
        el("div", { class: "stat-label", text: "Vence em até 7 dias" }),
        el("div", { class: "stat-value text-warn", text: String(vencendo.length) })
      ]),
      el("div", { class: "stat-box" }, [
        el("div", { class: "stat-label", text: "Produtos Vencidos" }),
        el("div", { class: "stat-value text-danger", text: String(vencidos.length) })
      ])
    ]));

    var filtrosBar = el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;" });
    var cardLista = el("div", { class: "card table-wrap" });

    var botoes = [
      { id: "alertas", label: "Com Alertas" },
      { id: "baixo", label: "Estoque Baixo / Negativo" },
      { id: "validade", label: "Validade Próxima / Vencidos" },
      { id: "todos", label: "Todos os Produtos" }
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
        cardLista.appendChild(el("p", { class: "muted", text: "Nenhum item encontrado neste filtro." }));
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

        tbody.appendChild(el("tr", {}, [
          el("td", { text: p.codigoBarras || "-" }),
          el("td", { text: p.nome }),
          el("td", {
            class: Number(p.estoque) < 0 ? "text-danger" : (baixo ? "text-warn" : ""),
            text: (p.unidade === "kg" ? Number(p.estoque).toFixed(3) : p.estoque) + " " + p.unidade
          }),
          el("td", { text: String(p.estoqueMinimo) + " " + p.unidade }),
          el("td", { text: p.validade ? MF.ui.formatarData(p.validade) : "-" }),
          el("td", {}, tags)
        ]));
      });

      cardLista.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Código" }),
            el("th", { text: "Produto" }),
            el("th", { text: "Atual" }),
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
