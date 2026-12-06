(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  var FORMAS = [
    { id: "dinheiro", nome: "Dinheiro", cls: "" },
    { id: "pix", nome: "Pix", cls: "fill-info" },
    { id: "debito", nome: "Débito", cls: "fill-accent" },
    { id: "credito", nome: "Crédito", cls: "fill-accent" },
    { id: "fiado", nome: "Fiado", cls: "fill-warn" }
  ];

  function somarDiasISO(dias) {
    var d = new Date();
    d.setDate(d.getDate() + dias);
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var dia = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + dia;
  }

  async function render(container) {
    var el = MF.ui.el;
    var ic = MF.ui.icone;
    var nucleo = MF.nucleo;
    var vendas = await MF.db.listar("vendas");
    var produtos = await MF.db.listarAtivos("produtos");
    var clientes = await MF.db.listar("clientes");

    var hoje = MF.ui.hojeISO();
    var deISO = hoje;
    var ateISO = hoje;
    var presetAtivo = "hoje";

    container.appendChild(el("div", { class: "page-header" }, [
      el("div", { class: "page-title-wrap" }, [
        el("h2", {}, [ic("relatorios"), "Relatórios Gerenciais"]),
        el("p", { class: "page-subtitle", text: "Faturamento, lucro estimado, distribuição por pagamento e alertas" })
      ])
    ]));

    var inDe = el("input", { type: "date", value: deISO, id: "rel-de" });
    var inAte = el("input", { type: "date", value: ateISO, id: "rel-ate" });
    var btnHoje = el("button", { class: "btn btn-sm btn-primary", type: "button", text: "Hoje" });
    var btn7d = el("button", { class: "btn btn-sm", type: "button", text: "7 dias" });
    var btnMes = el("button", { class: "btn btn-sm", type: "button", text: "Este mês" });
    var btnFiltrar = el("button", { class: "btn btn-sm btn-accent", type: "button" }, [
      ic("search", { class: "icon-sm" }),
      "Aplicar"
    ]);

    function atualizarPresetsVisuais() {
      btnHoje.className = "btn btn-sm " + (presetAtivo === "hoje" ? "btn-primary" : "");
      btn7d.className = "btn btn-sm " + (presetAtivo === "7d" ? "btn-primary" : "");
      btnMes.className = "btn btn-sm " + (presetAtivo === "mes" ? "btn-primary" : "");
    }

    container.appendChild(el("div", { class: "card" }, [
      el("div", { style: "display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;" }, [
        el("div", { class: "field", style: "margin:0;min-width:160px;" }, [el("label", { text: "De" }), inDe]),
        el("div", { class: "field", style: "margin:0;min-width:160px;" }, [el("label", { text: "Até" }), inAte]),
        btnFiltrar,
        btnHoje,
        btn7d,
        btnMes
      ])
    ]));

    var corpoRel = el("div", {});
    container.appendChild(corpoRel);

    function desenhar() {
      corpoRel.innerHTML = "";
      var rep = nucleo.agregarRelatorio(vendas, deISO, ateISO);

      var estoqueCustoCents = 0;
      var estoqueVendaCents = 0;
      var alertasEst = [];
      produtos.forEach(function (p) {
        var est = Number(p.estoque || 0);
        if (est > 0) {
          estoqueCustoCents += Math.round(est * (p.precoCustoCents || 0));
          estoqueVendaCents += Math.round(est * (p.precoVendaCents || 0));
        }
        var baixo = nucleo.estoqueBaixo(p);
        var sv = nucleo.statusValidade(p.validade, hoje);
        if (baixo || sv === "vence" || sv === "vencido") {
          alertasEst.push({
            produto: p,
            baixo: baixo,
            validadeStatus: sv
          });
        }
      });

      var fiadoEmAberto = clientes.filter(function (c) { return (c.saldoDevedorCents || 0) > 0; });
      var totalFiadoCents = fiadoEmAberto.reduce(function (a, c) { return a + (c.saldoDevedorCents || 0); }, 0);

      corpoRel.appendChild(el("div", { class: "grid-4", style: "margin-bottom:16px;" }, [
        el("div", { class: "stat-box stat-ok" }, [
          el("div", { class: "stat-label" }, ["Vendas (" + rep.quantidadeVendas + ")", ic("pdv", { class: "icon-sm" })]),
          el("div", { class: "stat-value text-ok", text: nucleo.formatarMoeda(rep.totalCents) })
        ]),
        el("div", { class: "stat-box stat-ok" }, [
          el("div", { class: "stat-label" }, ["Lucro Bruto Estimado", ic("relatorios", { class: "icon-sm" })]),
          el("div", { class: "stat-value text-ok", text: nucleo.formatarMoeda(rep.lucroBrutoCents) })
        ]),
        el("div", { class: "stat-box " + (totalFiadoCents > 0 ? "stat-warn" : "stat-info") }, [
          el("div", { class: "stat-label" }, ["Fiado em Aberto", ic("fiado", { class: "icon-sm" })]),
          el("div", { class: "stat-value text-warn", text: nucleo.formatarMoeda(totalFiadoCents) })
        ]),
        el("div", { class: "stat-box stat-info" }, [
          el("div", { class: "stat-label" }, ["Estoque (Custo / Venda)", ic("estoque", { class: "icon-sm" })]),
          el("div", { class: "stat-value", style: "font-size:1.12rem;", text: nucleo.formatarMoeda(estoqueCustoCents) + " / " + nucleo.formatarMoeda(estoqueVendaCents) })
        ])
      ]));

      // 1. Formas de pagamento com barras visuais proporcionais
      var btnCsvPag = el("button", { class: "btn btn-sm", type: "button" }, [
        ic("download", { class: "icon-sm" }),
        "Exportar CSV"
      ]);
      btnCsvPag.addEventListener("click", function () {
        MF.ui.exportarCSV(
          "vendas-formas-" + deISO + "-a-" + ateISO + ".csv",
          ["Forma de Pagamento", "Total (R$)"],
          FORMAS.map(function (f) { return [f.nome, nucleo.formatarMoeda(rep.porForma[f.id] || 0)]; })
        );
      });

      var totalFormas = FORMAS.reduce(function (s, f) { return s + (rep.porForma[f.id] || 0); }, 0);
      var bodyPag = el("tbody", {});
      FORMAS.forEach(function (f) {
        var val = rep.porForma[f.id] || 0;
        var pct = totalFormas > 0 ? Math.round((val / totalFormas) * 100) : 0;
        bodyPag.appendChild(el("tr", {}, [
          el("td", {}, [
            el("div", { style: "font-weight:600;", text: f.nome }),
            el("div", { class: "progress-track", style: "margin-top:4px;max-width:190px;" }, [
              el("div", { class: "progress-fill " + f.cls, style: "width:" + pct + "%;" })
            ])
          ]),
          el("td", { class: "text-right muted num", text: pct + "%" }),
          el("td", { class: "text-right num", style: "font-weight:700;", text: nucleo.formatarMoeda(val) })
        ]));
      });

      // 2. Top 10 com barras proporcionais
      var btnCsvTop = el("button", { class: "btn btn-sm", type: "button" }, [
        ic("download", { class: "icon-sm" }),
        "Exportar CSV"
      ]);
      btnCsvTop.addEventListener("click", function () {
        MF.ui.exportarCSV(
          "top10-produtos-" + deISO + "-a-" + ateISO + ".csv",
          ["Posição", "Produto", "Quantidade", "Unidade", "Faturamento (R$)"],
          rep.top10.map(function (it, i) {
            return [String(i + 1), it.nome, String(it.qtd), it.unidade, nucleo.formatarMoeda(it.totalCents)];
          })
        );
      });
      var bodyTop = el("tbody", {});
      if (!rep.top10.length) {
        bodyTop.appendChild(el("tr", {}, [el("td", { colspan: "3", class: "muted", text: "Sem vendas concluídas no período." })]));
      } else {
        var maxTopCents = rep.top10[0].totalCents || 1;
        rep.top10.forEach(function (it, idx) {
          var pctTop = Math.max(4, Math.round((it.totalCents / maxTopCents) * 100));
          bodyTop.appendChild(el("tr", {}, [
            el("td", {}, [
              el("div", { style: "font-weight:600;", text: String(idx + 1) + ". " + it.nome }),
              el("div", { class: "progress-track", style: "margin-top:4px;max-width:210px;" }, [
                el("div", { class: "progress-fill", style: "width:" + pctTop + "%;" })
              ])
            ]),
            el("td", { class: "text-right num", text: (it.unidade === "kg" ? Number(it.qtd).toFixed(3) : String(it.qtd)) + " " + it.unidade }),
            el("td", { class: "text-right num", style: "font-weight:700;", text: nucleo.formatarMoeda(it.totalCents) })
          ]));
        });
      }

      corpoRel.appendChild(el("div", { class: "grid-2" }, [
        el("div", { class: "card table-wrap" }, [
          el("div", { class: "card-head" }, [
            el("h3", {}, [ic("caixa"), "Vendas por Forma de Pagamento"]),
            btnCsvPag
          ]),
          el("table", {}, [
            el("thead", {}, [el("tr", {}, [el("th", { text: "Forma" }), el("th", { class: "text-right", text: "%" }), el("th", { class: "text-right", text: "Valor" })])]),
            bodyPag
          ])
        ]),
        el("div", { class: "card table-wrap" }, [
          el("div", { class: "card-head" }, [
            el("h3", {}, [ic("produtos"), "Top 10 Produtos Mais Vendidos"]),
            btnCsvTop
          ]),
          el("table", {}, [
            el("thead", {}, [el("tr", {}, [el("th", { text: "Produto" }), el("th", { class: "text-right", text: "Qtd" }), el("th", { class: "text-right", text: "Total" })])]),
            bodyTop
          ])
        ])
      ]));

      // 3. Fiado em aberto
      var btnCsvFiado = el("button", { class: "btn btn-sm", type: "button" }, [
        ic("download", { class: "icon-sm" }),
        "Exportar CSV"
      ]);
      btnCsvFiado.addEventListener("click", function () {
        MF.ui.exportarCSV(
          "fiado-em-aberto-" + hoje + ".csv",
          ["Cliente", "Telefone", "Limite (R$)", "Saldo Devedor (R$)"],
          fiadoEmAberto.map(function (c) {
            return [c.nome, c.telefone || "-", nucleo.formatarMoeda(c.limiteCents), nucleo.formatarMoeda(c.saldoDevedorCents)];
          })
        );
      });
      var bodyFiado = el("tbody", {});
      if (!fiadoEmAberto.length) {
        bodyFiado.appendChild(el("tr", {}, [el("td", { colspan: "3", class: "muted", text: "Nenhum cliente com saldo em aberto." })]));
      } else {
        fiadoEmAberto.forEach(function (c) {
          bodyFiado.appendChild(el("tr", {}, [
            el("td", { text: c.nome }),
            el("td", { class: "num", text: c.telefone || "-" }),
            el("td", { class: "text-right text-warn num", text: nucleo.formatarMoeda(c.saldoDevedorCents) })
          ]));
        });
      }

      // 4. Estoque baixo e validade
      var btnCsvEst = el("button", { class: "btn btn-sm", type: "button" }, [
        ic("download", { class: "icon-sm" }),
        "Exportar CSV"
      ]);
      btnCsvEst.addEventListener("click", function () {
        MF.ui.exportarCSV(
          "alertas-estoque-validade-" + hoje + ".csv",
          ["Produto", "Estoque Atual", "Mínimo", "Validade", "Situação"],
          alertasEst.map(function (a) {
            var sit = [];
            if (a.baixo) sit.push("Estoque Baixo");
            if (a.validadeStatus === "vencido") sit.push("Vencido");
            if (a.validadeStatus === "vence") sit.push("Vence em breve");
            return [
              a.produto.nome,
              String(a.produto.estoque),
              String(a.produto.estoqueMinimo),
              a.produto.validade || "-",
              sit.join(" / ")
            ];
          })
        );
      });
      var bodyEst = el("tbody", {});
      if (!alertasEst.length) {
        bodyEst.appendChild(el("tr", {}, [el("td", { colspan: "4", class: "muted", text: "Nenhum alerta de estoque ou validade." })]));
      } else {
        alertasEst.forEach(function (a) {
          var p = a.produto;
          var txtSit = [];
          if (a.baixo) txtSit.push("Estoque baixo");
          if (a.validadeStatus === "vencido") txtSit.push("Vencido");
          else if (a.validadeStatus === "vence") txtSit.push("Vence logo");
          bodyEst.appendChild(el("tr", {}, [
            el("td", { text: p.nome }),
            el("td", { class: "num", text: String(p.estoque) + " " + p.unidade }),
            el("td", { class: "num", text: p.validade ? MF.ui.formatarData(p.validade) : "-" }),
            el("td", {}, [el("span", { class: "badge badge-danger", text: txtSit.join(" / ") })])
          ]));
        });
      }

      corpoRel.appendChild(el("div", { class: "grid-2" }, [
        el("div", { class: "card table-wrap" }, [
          el("div", { class: "card-head" }, [
            el("h3", {}, [ic("fiado"), "Fiado em Aberto"]),
            btnCsvFiado
          ]),
          el("table", {}, [
            el("thead", {}, [el("tr", {}, [el("th", { text: "Cliente" }), el("th", { text: "Telefone" }), el("th", { class: "text-right", text: "Saldo" })])]),
            bodyFiado
          ])
        ]),
        el("div", { class: "card table-wrap" }, [
          el("div", { class: "card-head" }, [
            el("h3", {}, [ic("alert"), "Estoque Baixo e Validade"]),
            btnCsvEst
          ]),
          el("table", {}, [
            el("thead", {}, [el("tr", {}, [el("th", { text: "Produto" }), el("th", { text: "Atual" }), el("th", { text: "Validade" }), el("th", { text: "Alerta" })])]),
            bodyEst
          ])
        ])
      ]));
    }

    btnFiltrar.addEventListener("click", function () {
      deISO = inDe.value;
      ateISO = inAte.value;
      presetAtivo = "custom";
      atualizarPresetsVisuais();
      desenhar();
    });
    btnHoje.addEventListener("click", function () {
      deISO = hoje;
      ateISO = hoje;
      inDe.value = deISO;
      inAte.value = ateISO;
      presetAtivo = "hoje";
      atualizarPresetsVisuais();
      desenhar();
    });
    btn7d.addEventListener("click", function () {
      deISO = somarDiasISO(-6);
      ateISO = hoje;
      inDe.value = deISO;
      inAte.value = ateISO;
      presetAtivo = "7d";
      atualizarPresetsVisuais();
      desenhar();
    });
    btnMes.addEventListener("click", function () {
      deISO = hoje.slice(0, 8) + "01";
      ateISO = hoje;
      inDe.value = deISO;
      inAte.value = ateISO;
      presetAtivo = "mes";
      atualizarPresetsVisuais();
      desenhar();
    });

    atualizarPresetsVisuais();
    desenhar();
  }

  MF.paginas.relatorios = { render: render };
})();
