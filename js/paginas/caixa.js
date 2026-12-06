(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  async function render(container) {
    var el = MF.ui.el;
    var ic = MF.ui.icone;
    var nucleo = MF.nucleo;
    var caixaAberto = await MF.db.getCaixaAberto();
    var caixas = await MF.db.listar("caixas");

    container.appendChild(el("div", { class: "page-header" }, [
      el("div", { class: "page-title-wrap" }, [
        el("h2", {}, [ic("caixa"), "Caixa Diário"]),
        el("p", { class: "page-subtitle", text: "Abertura de turno, sangrias, suprimentos e conferência de gaveta" })
      ]),
      caixaAberto
        ? el("a", { class: "btn btn-primary", href: "#pdv" }, [ic("pdv"), "Ir para o PDV"])
        : null
    ]));

    if (!caixaAberto) {
      var inInicial = el("input", { type: "text", id: "caixa-valor-inicial", value: "100,00" });
      var atalhosTroco = el("div", { class: "quick-cash-grid", style: "margin-bottom:14px;" }, [
        { label: "Sem troco", val: "0,00" },
        { label: "R$ 50", val: "50,00" },
        { label: "R$ 100", val: "100,00" },
        { label: "R$ 150", val: "150,00" },
        { label: "R$ 200", val: "200,00" }
      ].map(function (op) {
        var b = el("button", { class: "btn btn-sm", type: "button", text: op.label });
        b.addEventListener("click", function () {
          inInicial.value = op.val;
        });
        return b;
      }));

      var formAbrir = el("form", { class: "card", style: "max-width:520px;" }, [
        el("h3", {}, [ic("caixa"), "Abrir Novo Caixa"]),
        el("p", { class: "muted", text: "Para registrar vendas no PDV, informe o fundo de troco inicial disponível na gaveta." }),
        el("div", { class: "field" }, [
          el("label", { text: "Fundo de troco inicial (R$)" }),
          inInicial
        ]),
        atalhosTroco,
        el("button", { class: "btn btn-primary btn-lg", type: "submit" }, [
          ic("check"),
          "Abrir Caixa Agora"
        ])
      ]);

      formAbrir.addEventListener("submit", async function (e) {
        e.preventDefault();
        var valCents = nucleo.parseMoeda(inInicial.value);
        if (valCents < 0) {
          MF.ui.toast("Valor inicial não pode ser negativo.", "danger");
          return;
        }
        await MF.db.adicionar("caixas", {
          abertura: new Date().toISOString(),
          fechamento: "",
          valorInicialCents: valCents,
          movs: [],
          valorContadoCents: 0,
          esperadoCents: valCents,
          diferencaCents: 0,
          status: "aberto"
        });
        MF.ui.toast("Caixa aberto com " + nucleo.formatarMoeda(valCents) + "!", "ok");
        await MF.app.navegar();
      });

      container.appendChild(formAbrir);
    } else {
      var vendasCaixa = await MF.db.listarVendasDoCaixa(caixaAberto.id);
      var vendasValidas = vendasCaixa.filter(function (v) { return v.status !== "cancelada"; });
      var esperado = nucleo.esperadoCaixa(caixaAberto, vendasCaixa);

      var totVendas = 0;
      var totDinheiroLiq = 0;
      vendasValidas.forEach(function (v) {
        totVendas += v.totalCents || 0;
        var din = 0;
        (v.pagamentos || []).forEach(function (p) {
          if (p.forma === "dinheiro") din += p.valorCents || 0;
        });
        totDinheiroLiq += Math.max(0, din - (v.trocoCents || 0));
      });

      var totSupr = 0;
      var totSang = 0;
      (caixaAberto.movs || []).forEach(function (m) {
        if (m.tipo === "suprimento") totSupr += m.valorCents || 0;
        else if (m.tipo === "sangria") totSang += m.valorCents || 0;
      });

      container.appendChild(el("div", { class: "grid-4", style: "margin-bottom:16px;" }, [
        el("div", { class: "stat-box stat-info" }, [
          el("div", { class: "stat-label" }, ["Abertura (#" + caixaAberto.id + ")", ic("caixa", { class: "icon-sm" })]),
          el("div", { class: "stat-value", text: nucleo.formatarMoeda(caixaAberto.valorInicialCents) })
        ]),
        el("div", { class: "stat-box stat-ok" }, [
          el("div", { class: "stat-label" }, ["Dinheiro Líquido", ic("pdv", { class: "icon-sm" })]),
          el("div", { class: "stat-value text-ok", text: nucleo.formatarMoeda(totDinheiroLiq) })
        ]),
        el("div", { class: "stat-box stat-accent" }, [
          el("div", { class: "stat-label", text: "Suprimentos / Sangrias" }),
          el("div", { class: "stat-value", style: "font-size:1.18rem;", text: "+" + nucleo.formatarMoeda(totSupr) + " / -" + nucleo.formatarMoeda(totSang) })
        ]),
        el("div", { class: "stat-box stat-ok" }, [
          el("div", { class: "stat-label" }, ["Esperado na Gaveta", ic("check", { class: "icon-sm" })]),
          el("div", { class: "stat-value text-ok", text: nucleo.formatarMoeda(esperado) })
        ])
      ]));

      var btnSupr = el("button", { class: "btn", type: "button" }, [ic("plus"), "Suprimento"]);
      var btnSang = el("button", { class: "btn btn-accent", type: "button" }, [ic("minus"), "Sangria"]);
      var btnFechar = el("button", { class: "btn btn-danger", type: "button" }, [ic("check"), "Fechar Caixa"]);

      function abrirMovModal(tipo) {
        var isSang = tipo === "sangria";
        var inVal = el("input", { type: "text", placeholder: "Ex.: 50,00" });
        var inMot = el("input", { type: "text", placeholder: isSang ? "Ex.: Pagamento fornecedor / retirada" : "Ex.: Reforço de troco" });
        var form = el("form", {}, [
          el("div", { class: "field" }, [el("label", { text: "Valor (R$) *" }), inVal]),
          el("div", { class: "field" }, [el("label", { text: "Motivo" }), inMot]),
          el("button", { class: "btn btn-primary", type: "submit", text: isSang ? "Confirmar Sangria" : "Confirmar Suprimento" })
        ]);
        form.addEventListener("submit", async function (e) {
          e.preventDefault();
          var v = nucleo.parseMoeda(inVal.value);
          if (v <= 0) {
            MF.ui.toast("Informe um valor maior que zero.", "danger");
            return;
          }
          caixaAberto.movs = caixaAberto.movs || [];
          caixaAberto.movs.push({
            tipo: tipo,
            valorCents: v,
            motivo: inMot.value.trim() || (isSang ? "Sangria" : "Suprimento"),
            data: new Date().toISOString()
          });
          await MF.db.salvar("caixas", caixaAberto);
          MF.ui.fecharModal();
          MF.ui.toast(isSang ? "Sangria registrada!" : "Suprimento registrado!", "ok");
          await MF.app.navegar();
        });
        MF.ui.abrirModal(isSang ? "Registrar Sangria" : "Registrar Suprimento", form);
      }

      btnSupr.addEventListener("click", function () { abrirMovModal("suprimento"); });
      btnSang.addEventListener("click", function () { abrirMovModal("sangria"); });

      btnFechar.addEventListener("click", function () {
        var inContado = el("input", { type: "text", value: (esperado / 100).toFixed(2).replace(".", ",") });
        var prevDif = el("p", { style: "font-weight:700;" });

        function atualizarPrev() {
          var contado = nucleo.parseMoeda(inContado.value);
          var dif = contado - esperado;
          prevDif.className = dif === 0 ? "text-ok num" : (dif < 0 ? "text-danger num" : "text-warn num");
          prevDif.textContent = "Diferença: " + nucleo.formatarMoeda(dif) + (dif === 0 ? " (Caixa batido!)" : (dif < 0 ? " (Falta)" : " (Sobra)"));
        }
        inContado.addEventListener("input", atualizarPrev);
        atualizarPrev();

        var form = el("form", {}, [
          el("div", { class: "card-subtle", style: "margin-bottom:12px;" }, [
            el("div", { class: "num", text: "Valor esperado em dinheiro na gaveta: " + nucleo.formatarMoeda(esperado) }),
            el("div", { class: "muted num", text: "Total vendido no caixa (todas as formas): " + nucleo.formatarMoeda(totVendas) + " em " + vendasValidas.length + " venda(s)." })
          ]),
          el("div", { class: "field" }, [el("label", { text: "Valor contado na gaveta (R$) *" }), inContado]),
          prevDif,
          el("button", { class: "btn btn-danger", type: "submit", text: "Confirmar Fechamento" })
        ]);

        form.addEventListener("submit", async function (e) {
          e.preventDefault();
          var contado = nucleo.parseMoeda(inContado.value);
          caixaAberto.status = "fechado";
          caixaAberto.fechamento = new Date().toISOString();
          caixaAberto.valorContadoCents = contado;
          caixaAberto.esperadoCents = esperado;
          caixaAberto.diferencaCents = contado - esperado;
          await MF.db.salvar("caixas", caixaAberto);
          MF.ui.fecharModal();
          MF.ui.toast("Caixa #" + caixaAberto.id + " fechado!", "ok");
          await MF.app.navegar();
        });

        MF.ui.abrirModal("Fechar Caixa #" + caixaAberto.id, form);
      });

      var acoesCard = el("div", { class: "card" }, [
        el("div", { class: "card-head" }, [
          el("h3", {}, [ic("caixa"), "Operações do Caixa Aberto"]),
          el("span", { class: "badge badge-ok", text: "Aberto em " + MF.ui.formatarDataHora(caixaAberto.abertura) })
        ]),
        el("p", { class: "muted num", text: "Total vendido (todas as formas): " + nucleo.formatarMoeda(totVendas) + " em " + vendasValidas.length + " venda(s)." }),
        el("div", { style: "display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;" }, [btnSupr, btnSang, btnFechar])
      ]);

      if (caixaAberto.movs && caixaAberto.movs.length) {
        var movBody = el("tbody", {});
        caixaAberto.movs.slice().reverse().forEach(function (m) {
          movBody.appendChild(el("tr", {}, [
            el("td", { text: MF.ui.formatarDataHora(m.data) }),
            el("td", {}, [
              el("span", { class: "badge " + (m.tipo === "sangria" ? "badge-danger" : "badge-ok"), text: m.tipo === "sangria" ? "Sangria" : "Suprimento" })
            ]),
            el("td", { text: m.motivo }),
            el("td", {
              class: "num " + (m.tipo === "sangria" ? "text-danger" : "text-ok"),
              text: nucleo.formatarMoeda(m.valorCents)
            })
          ]));
        });
        acoesCard.appendChild(el("div", { class: "table-wrap" }, [
          el("table", {}, [
            el("thead", {}, [
              el("tr", {}, [
                el("th", { text: "Data/Hora" }),
                el("th", { text: "Tipo" }),
                el("th", { text: "Motivo" }),
                el("th", { text: "Valor" })
              ])
            ]),
            movBody
          ])
        ]));
      }
      container.appendChild(acoesCard);
    }

    var fechados = caixas.filter(function (c) { return c.status === "fechado"; }).reverse();
    var histCard = el("div", { class: "card table-wrap" }, [
      el("h3", {}, [ic("relatorios"), "Histórico de Caixas Fechados"])
    ]);
    if (!fechados.length) {
      histCard.appendChild(MF.ui.estadoVazio({
        compacto: true,
        icone: "caixa",
        titulo: "Nenhum caixa fechado ainda",
        texto: "Após fechar um turno, a conferência de valores ficará salva neste histórico."
      }));
    } else {
      var hBody = el("tbody", {});
      fechados.forEach(function (c) {
        var dif = Number(c.diferencaCents || 0);
        var difBadgeCls = dif === 0 ? "badge-ok" : (dif < 0 ? "badge-danger" : "badge-warn");
        var difTxt = dif === 0 ? "Exato" : (dif < 0 ? "Falta" : "Sobra");
        hBody.appendChild(el("tr", {}, [
          el("td", { class: "mono", text: "#" + c.id }),
          el("td", { text: MF.ui.formatarDataHora(c.abertura) }),
          el("td", { text: MF.ui.formatarDataHora(c.fechamento) }),
          el("td", { class: "num", text: nucleo.formatarMoeda(c.valorInicialCents) }),
          el("td", { class: "num", text: nucleo.formatarMoeda(c.esperadoCents) }),
          el("td", { class: "num", text: nucleo.formatarMoeda(c.valorContadoCents) }),
          el("td", {}, [
            el("span", {
              class: "num " + (dif === 0 ? "text-ok" : (dif < 0 ? "text-danger" : "text-warn")),
              style: "margin-right:6px;",
              text: nucleo.formatarMoeda(dif)
            }),
            el("span", { class: "badge " + difBadgeCls, text: difTxt })
          ])
        ]));
      });
      histCard.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Caixa" }),
            el("th", { text: "Abertura" }),
            el("th", { text: "Fechamento" }),
            el("th", { text: "Inicial" }),
            el("th", { text: "Esperado" }),
            el("th", { text: "Contado" }),
            el("th", { text: "Diferença" })
          ])
        ]),
        hBody
      ]));
    }
    container.appendChild(histCard);
  }

  MF.paginas.caixa = { render: render };
})();
