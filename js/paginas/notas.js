(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  function badgeStatusNfce(nfce) {
    if (!nfce) return { cls: "badge", txt: "Sem NFC-e" };
    if (nfce.status === "autorizada") return { cls: "badge badge-ok", txt: "Autorizada" };
    if (nfce.status === "pendente_contingencia") return { cls: "badge badge-warn", txt: "Contingência" };
    if (nfce.status === "rejeitada") return { cls: "badge badge-danger", txt: "Rejeitada" };
    if (nfce.status === "cancelada") return { cls: "badge badge-danger", txt: "Cancelada" };
    return { cls: "badge", txt: nfce.status || "-" };
  }

  function abreviarChave(chave) {
    if (!chave) return "-";
    var s = String(chave);
    if (s.length <= 22) return s;
    return s.slice(0, 10) + "..." + s.slice(-8);
  }

  async function render(container) {
    var el = MF.ui.el;
    var ic = MF.ui.icone;
    var nucleo = MF.nucleo;
    var vendas = await MF.db.listar("vendas");
    var produtos = await MF.db.listar("produtos");
    var loja = (await MF.db.getConfig("loja")) || { nome: "Mercadinho do Bairro" };
    var statusSvc = MF.fiscal ? await MF.fiscal.obterStatus() : { online: false, ambiente: "offline" };
    var filtroStatus = "todas";

    var comNotaOuValidas = vendas.filter(function (v) {
      return v.nfce || v.status !== "cancelada";
    }).slice().reverse();

    var autorizadas = vendas.filter(function (v) { return v.nfce && v.nfce.status === "autorizada"; });
    var contingencias = vendas.filter(function (v) { return v.nfce && v.nfce.status === "pendente_contingencia"; });
    var rejeitadas = vendas.filter(function (v) { return v.nfce && v.nfce.status === "rejeitada"; });
    var canceladas = vendas.filter(function (v) { return v.nfce && v.nfce.status === "cancelada"; });

    var btnTransmitir = el("button", {
      class: "btn btn-primary",
      id: "btn-transmitir-contingencia",
      type: "button",
      disabled: contingencias.length === 0
    }, [ic("upload"), "Transmitir Pendentes (" + contingencias.length + ")"]);

    var btnCsvFiscal = el("button", {
      class: "btn",
      id: "btn-csv-fiscal",
      type: "button"
    }, [ic("download"), "Exportar CSV Fiscal"]);

    container.appendChild(el("div", { class: "page-header" }, [
      el("div", { class: "page-title-wrap" }, [
        el("h2", {}, [ic("notas"), "Notas Fiscais (NFC-e)"]),
        el("p", { class: "page-subtitle", text: "Monitoramento de emissão, contingência offline, DANFE 80 mm e XMLs" })
      ]),
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;" }, [btnTransmitir, btnCsvFiscal])
    ]));

    container.appendChild(el("div", { class: "grid-4", style: "margin-bottom:16px;" }, [
      el("div", { class: "stat-box stat-ok" }, [
        el("div", { class: "stat-label" }, ["Autorizadas", ic("check", { class: "icon-sm" })]),
        el("div", { class: "stat-value text-ok", text: String(autorizadas.length) })
      ]),
      el("div", { class: "stat-box stat-warn" }, [
        el("div", { class: "stat-label" }, ["Contingência Pendente", ic("alert", { class: "icon-sm" })]),
        el("div", { class: "stat-value text-warn", text: String(contingencias.length) })
      ]),
      el("div", { class: "stat-box stat-danger" }, [
        el("div", { class: "stat-label" }, ["Rejeitadas", ic("close", { class: "icon-sm" })]),
        el("div", { class: "stat-value text-danger", text: String(rejeitadas.length) })
      ]),
      el("div", { class: "stat-box stat-info" }, [
        el("div", { class: "stat-label" }, ["Canceladas", ic("trash", { class: "icon-sm" })]),
        el("div", { class: "stat-value", text: String(canceladas.length) })
      ])
    ]));

    container.appendChild(el("div", { class: "card", style: "display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;" }, [
      el("div", {}, [
        el("strong", { text: "Serviço Fiscal Local: " }),
        el("span", {
          class: statusSvc.online ? "text-ok" : "text-danger",
          text: statusSvc.online
            ? ("Conectado (" + statusSvc.provedor + " — modo " + statusSvc.ambiente + ")")
            : "Desconectado — inicie via scripts/servir.ps1 para emitir ou cancelar notas."
        })
      ]),
      el("span", { class: "pill " + (statusSvc.online ? "pill-ok" : "pill-danger") }, [
        el("span", { class: "status-dot", "aria-hidden": "true" }),
        statusSvc.online ? ("Online • " + statusSvc.ambiente) : "Offline"
      ])
    ]));

    btnTransmitir.addEventListener("click", async function () {
      btnTransmitir.disabled = true;
      var okCount = 0;
      for (var i = 0; i < contingencias.length; i++) {
        var v = contingencias[i];
        var res = await MF.fiscal.emitirVenda(v, loja, produtos);
        v.nfce = res;
        await MF.db.salvar("vendas", v);
        if (res.status === "autorizada") okCount++;
      }
      MF.ui.toast(okCount + " de " + contingencias.length + " nota(s) transmitida(s)!", okCount > 0 ? "ok" : "warn");
      await MF.app.navegar();
    });

    btnCsvFiscal.addEventListener("click", function () {
      var comNfce = comNotaOuValidas.filter(function (v) { return Boolean(v.nfce); });
      MF.ui.exportarCSV(
        "relatorio-fiscal-nfce-" + MF.ui.hojeISO() + ".csv",
        ["Venda", "Numero", "Serie", "Data", "Status", "Chave", "CPF", "Total (R$)"],
        comNfce.map(function (v) {
          var n = v.nfce || {};
          return [
            "#" + v.id,
            n.numero || "-",
            n.serie || "-",
            MF.ui.formatarDataHora(v.data),
            n.status || "-",
            n.chave || "-",
            v.cpfNota || "-",
            nucleo.formatarMoeda(v.totalCents)
          ];
        })
      );
    });

    var filtrosWrap = el("div", { class: "segmented" });
    var tabelaCard = el("div", { class: "card table-wrap" });

    var abas = [
      { id: "todas", label: "Todas (" + comNotaOuValidas.length + ")" },
      { id: "autorizada", label: "Autorizadas (" + autorizadas.length + ")" },
      { id: "pendente_contingencia", label: "Contingência (" + contingencias.length + ")" },
      { id: "rejeitada", label: "Rejeitadas (" + rejeitadas.length + ")" },
      { id: "cancelada", label: "Canceladas (" + canceladas.length + ")" }
    ];

    function desenharAbas() {
      filtrosWrap.innerHTML = "";
      abas.forEach(function (a) {
        var b = el("button", {
          type: "button",
          class: "btn btn-sm " + (filtroStatus === a.id ? "btn-primary" : ""),
          text: a.label
        });
        b.addEventListener("click", function () {
          filtroStatus = a.id;
          desenharAbas();
          desenharTabela();
        });
        filtrosWrap.appendChild(b);
      });
    }

    function desenharTabela() {
      tabelaCard.innerHTML = "";
      var filtradas = comNotaOuValidas.filter(function (v) {
        if (filtroStatus === "todas") return true;
        return v.nfce && v.nfce.status === filtroStatus;
      });

      if (!filtradas.length) {
        tabelaCard.appendChild(MF.ui.estadoVazio({
          icone: "notas",
          titulo: comNotaOuValidas.length ? "Nenhuma nota com este status" : "Nenhuma venda ou nota fiscal registrada",
          texto: comNotaOuValidas.length
            ? "Selecione outra aba para ver os documentos emitidos."
            : "As NFC-e geradas no PDV ficarão disponíveis aqui para emissão, DANFE e XML."
        }));
        return;
      }

      var tbody = el("tbody", {});
      filtradas.forEach(function (v) {
        var n = v.nfce;
        var st = badgeStatusNfce(n);
        var acoes = [];

        if (!n || n.status === "pendente_contingencia" || n.status === "rejeitada") {
          var btnEmitir = el("button", {
            class: "btn btn-sm btn-primary",
            type: "button"
          }, [ic("upload", { class: "icon-sm" }), n ? "Reenviar NFC-e" : "Emitir NFC-e"]);
          btnEmitir.addEventListener("click", async function () {
            var res = await MF.fiscal.emitirVenda(v, loja, produtos);
            v.nfce = res;
            await MF.db.salvar("vendas", v);
            MF.ui.toast(res.status === "autorizada" ? "NFC-e autorizada!" : ("Resultado: " + res.mensagemSefaz), res.status === "autorizada" ? "ok" : "danger");
            await MF.app.navegar();
          });
          acoes.push(btnEmitir);
        }

        if (n && n.status === "autorizada") {
          var btnDanfe = el("button", { class: "btn btn-sm", type: "button" }, [
            ic("printer", { class: "icon-sm" }),
            "DANFE"
          ]);
          btnDanfe.addEventListener("click", async function () {
            if (MF.fiscalUI) {
              await MF.fiscalUI.montarCupom(v);
              MF.fiscalUI.abrirModalCupom(v);
            }
          });
          acoes.push(btnDanfe);

          var linkXml = el("a", {
            class: "btn btn-sm",
            href: MF.fiscal.urlXml(n.ref),
            download: n.ref + ".xml"
          }, [ic("download", { class: "icon-sm" }), "XML"]);
          acoes.push(linkXml);

          var btnCanc = el("button", { class: "btn btn-sm btn-danger", type: "button", text: "Cancelar NFC-e" });
          btnCanc.addEventListener("click", async function () {
            var just = prompt("Informe a justificativa de cancelamento (15 a 255 caracteres):", "Erro operacional na emissão da nota");
            if (just === null) return;
            just = just.trim();
            if (just.length < 15 || just.length > 255) {
              MF.ui.toast("A justificativa precisa ter entre 15 e 255 caracteres.", "danger");
              return;
            }
            var resC = await MF.fiscal.cancelarNota(v, just);
            if (!resC.ok) {
              MF.ui.toast(resC.erro, "danger");
              return;
            }
            v.nfce.status = "cancelada";
            v.nfce.mensagemSefaz = resC.mensagemSefaz || "Cancelada";
            v.nfce.justificativaCancelamento = just;
            v.nfce.protocoloCancelamento = resC.protocoloCancelamento;
            await MF.db.salvar("vendas", v);
            if (v.status !== "cancelada") {
              await MF.db.cancelarVenda(v.id);
            }
            MF.ui.toast("NFC-e #" + n.numero + " cancelada!", "warn");
            await MF.app.navegar();
          });
          acoes.push(btnCanc);
        }

        tbody.appendChild(el("tr", {}, [
          el("td", { class: "mono", text: "#" + v.id }),
          el("td", { class: "num", text: n && n.numero ? (n.numero + " / " + (n.serie || 1)) : "-" }),
          el("td", { text: MF.ui.formatarDataHora(v.data) }),
          el("td", { class: "num", style: "font-weight:700;", text: nucleo.formatarMoeda(v.totalCents) }),
          el("td", {}, [
            el("span", { class: st.cls, text: st.txt }),
            n && n.mensagemSefaz && n.status !== "autorizada"
              ? el("div", { class: "muted", style: "font-size:0.78rem;margin-top:3px;", text: n.mensagemSefaz })
              : null
          ]),
          el("td", {
            class: "mono",
            title: n && n.chave ? n.chave : "",
            text: abreviarChave(n && n.chave)
          }),
          el("td", {}, [el("div", { style: "display:flex;gap:6px;flex-wrap:wrap;" }, acoes)])
        ]));
      });

      tabelaCard.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Venda" }),
            el("th", { text: "Nº / Série" }),
            el("th", { text: "Data" }),
            el("th", { text: "Total" }),
            el("th", { text: "Status Fiscal" }),
            el("th", { text: "Chave de Acesso" }),
            el("th", { text: "Ações" })
          ])
        ]),
        tbody
      ]));
    }

    container.appendChild(filtrosWrap);
    container.appendChild(tabelaCard);
    desenharAbas();
    desenharTabela();
  }

  MF.paginas.notas = { render: render };
})();
