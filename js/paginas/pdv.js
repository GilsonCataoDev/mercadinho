(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  var FORMAS_LABEL = {
    dinheiro: "Dinheiro",
    pix: "Pix",
    debito: "Débito",
    credito: "Crédito",
    fiado: "Fiado"
  };

  var carrinho = [];
  var descontoState = { tipo: "valor", valorInput: "" };
  var keyHandlerRegistrado = false;

  function registrarAtalhosGlobais() {
    if (keyHandlerRegistrado) return;
    keyHandlerRegistrado = true;
    document.addEventListener("keydown", function (e) {
      if (!document.getElementById("pdv-codigo")) return;
      if (e.key === "F2") {
        e.preventDefault();
        var btnBusca = document.getElementById("btn-pdv-buscar");
        if (btnBusca) btnBusca.click();
      } else if (e.key === "F4") {
        e.preventDefault();
        var btnFin = document.getElementById("btn-pdv-finalizar");
        if (btnFin && !btnFin.disabled) btnFin.click();
      } else if (e.key === "F8") {
        e.preventDefault();
        var btnRem = document.getElementById("btn-pdv-remover-ultimo");
        if (btnRem) btnRem.click();
      }
    });
  }

  function formatarChaveBlocos(chave) {
    return String(chave || "").replace(/(.{4})/g, "$1 ").trim();
  }

  async function montarCupom(venda) {
    var printArea = document.getElementById("print-area");
    if (!printArea) return;
    var loja = (await MF.db.getConfig("loja")) || { nome: "Mercadinho do Bairro" };
    var nucleo = MF.nucleo;

    var linhasItens = (venda.itens || []).map(function (it) {
      var sub = Math.round(it.qtd * it.precoCents);
      var qTxt = it.unidade === "kg" ? Number(it.qtd).toFixed(3) + "kg" : String(it.qtd) + "un";
      return '<div class="cupom-item">' +
        '<div>' + it.nome + '</div>' +
        '<div class="cupom-linha"><span>' + qTxt + ' x ' + nucleo.formatarMoeda(it.precoCents) + '</span><span>' + nucleo.formatarMoeda(sub) + '</span></div>' +
        '</div>';
    }).join("");

    var linhasPag = (venda.pagamentos || []).map(function (p) {
      return '<div class="cupom-linha"><span>' + (FORMAS_LABEL[p.forma] || p.forma) + '</span><span>' + nucleo.formatarMoeda(p.valorCents) + '</span></div>';
    }).join("");

    var nfce = venda.nfce || null;
    var isAutorizada = nfce && nfce.status === "autorizada";
    var rodapeFiscal = '<div class="cupom-aviso">NÃO É DOCUMENTO FISCAL</div>';

    if (isAutorizada) {
      var qrSvg = (MF.qrcode && nfce.qrcodeUrl) ? MF.qrcode.gerarSVG(nfce.qrcodeUrl, 136) : "";
      var avisoAmb = nfce.ambiente !== "producao"
        ? '<div class="cupom-aviso">AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL</div>'
        : "";
      rodapeFiscal =
        '<div class="cupom-centro"><strong>NFC-e nº ' + (nfce.numero || "-") + ' Série ' + (nfce.serie || 1) + '</strong></div>' +
        '<div class="cupom-centro">Protocolo: ' + (nfce.protocolo || "-") + '</div>' +
        avisoAmb +
        '<div class="danfe-chave">' + formatarChaveBlocos(nfce.chave) + '</div>' +
        (qrSvg ? '<div class="danfe-qr">' + qrSvg + '</div>' : '') +
        (venda.cpfNota ? '<div class="cupom-centro">Consumidor CPF: ' + venda.cpfNota + '</div>' : '<div class="cupom-centro">Consumidor não identificado</div>');
    } else if (nfce && nfce.status === "pendente_contingencia") {
      rodapeFiscal = '<div class="cupom-aviso">CONTINGÊNCIA OFFLINE — PENDENTE DE TRANSMISSÃO</div>';
    } else if (nfce && nfce.status === "cancelada") {
      rodapeFiscal = '<div class="cupom-aviso">NFC-e CANCELADA</div>';
    }

    printArea.innerHTML =
      '<div class="cupom-centro"><strong>' + (loja.nome || "Mercadinho do Bairro") + '</strong></div>' +
      (loja.endereco ? '<div class="cupom-centro">' + loja.endereco + '</div>' : '') +
      (loja.cnpj ? '<div class="cupom-centro">CNPJ: ' + loja.cnpj + (loja.inscricaoEstadual ? ' | IE: ' + loja.inscricaoEstadual : '') + '</div>' : '') +
      (loja.telefone ? '<div class="cupom-centro">Tel: ' + loja.telefone + '</div>' : '') +
      (isAutorizada ? '<div class="cupom-centro" style="font-size:10px;">DOCUMENTO AUXILIAR DA NOTA FISCAL DE CONSUMIDOR ELETRÔNICA</div>' : '') +
      '<div class="cupom-sep"></div>' +
      '<div class="cupom-linha"><span>Venda #' + (venda.id || "-") + '</span><span>' + MF.ui.formatarDataHora(venda.data) + '</span></div>' +
      '<div class="cupom-sep"></div>' +
      linhasItens +
      '<div class="cupom-sep"></div>' +
      '<div class="cupom-linha"><span>Subtotal</span><span>' + nucleo.formatarMoeda(venda.subtotalCents) + '</span></div>' +
      (venda.descontoCents > 0 ? '<div class="cupom-linha"><span>Desconto</span><span>-' + nucleo.formatarMoeda(venda.descontoCents) + '</span></div>' : '') +
      '<div class="cupom-linha"><strong>TOTAL</strong><strong>' + nucleo.formatarMoeda(venda.totalCents) + '</strong></div>' +
      '<div class="cupom-sep"></div>' +
      linhasPag +
      (venda.trocoCents > 0 ? '<div class="cupom-linha"><strong>Troco</strong><strong>' + nucleo.formatarMoeda(venda.trocoCents) + '</strong></div>' : '') +
      '<div class="cupom-sep"></div>' +
      rodapeFiscal;
  }

  function abrirModalCupom(venda) {
    var el = MF.ui.el;
    var printArea = document.getElementById("print-area");
    var preview = el("div", {
      style: "font-family:Consolas,monospace;font-size:12px;background:#ffffff;color:#000000;padding:12px;border-radius:8px;margin-bottom:12px;border:1px solid var(--border);",
      html: printArea ? printArea.innerHTML : ""
    });
    var btnImprimir = el("button", { class: "btn btn-primary", type: "button", text: "Imprimir Cupom / DANFE (80mm)" });
    btnImprimir.addEventListener("click", function () { window.print(); });
    var btnFechar = el("button", { class: "btn", type: "button", text: "Fechar" });
    btnFechar.addEventListener("click", function () {
      MF.ui.fecharModal();
      var inp = document.getElementById("pdv-codigo");
      if (inp) inp.focus();
    });

    var titulo = (venda.nfce && venda.nfce.status === "autorizada")
      ? "DANFE NFC-e — Venda #" + venda.id
      : "Cupom da Venda #" + venda.id;

    MF.ui.abrirModal(titulo, el("div", {}, [
      preview,
      el("div", { style: "display:flex;gap:8px;justify-content:flex-end;" }, [btnImprimir, btnFechar])
    ]));
  }

  MF.fiscalUI = {
    montarCupom: montarCupom,
    abrirModalCupom: abrirModalCupom
  };

  async function render(container) {
    registrarAtalhosGlobais();
    var el = MF.ui.el;
    var nucleo = MF.nucleo;
    var caixaAberto = await MF.db.getCaixaAberto();

    if (!caixaAberto) {
      container.appendChild(el("div", { class: "page-header" }, [
        el("h2", { text: "PDV / Frente de Caixa" })
      ]));
      container.appendChild(el("div", { class: "card", style: "max-width:520px;" }, [
        el("h3", { class: "text-danger", text: "Caixa Fechado" }),
        el("p", { text: "Não é possível registrar vendas sem abrir o caixa primeiro." }),
        el("a", { class: "btn btn-primary", href: "#caixa", text: "Ir para Caixa Diário e Abrir" })
      ]));
      return;
    }

    var produtos = await MF.db.listarAtivos("produtos");
    var clientes = await MF.db.listar("clientes");
    var vendasCaixa = await MF.db.listarVendasDoCaixa(caixaAberto.id);

    container.appendChild(el("div", { class: "page-header" }, [
      el("h2", { text: "PDV / Frente de Caixa" }),
      el("div", { class: "pdv-shortcuts" }, [
        el("span", { class: "shortcut-chip", text: "F2 Buscar produto" }),
        el("span", { class: "shortcut-chip", text: "F4 Finalizar venda" }),
        el("span", { class: "shortcut-chip", text: "F8 Remover último" }),
        el("span", { class: "shortcut-chip", text: "Esc Fechar janela" })
      ])
    ]));

    var inpCod = el("input", {
      type: "text",
      id: "pdv-codigo",
      placeholder: "Bipe o código de barras ou digite e aperte Enter..."
    });
    var inpQtd = el("input", {
      type: "number",
      id: "pdv-qtd",
      step: "0.001",
      min: "0.001",
      value: "1",
      style: "max-width:110px;"
    });
    var btnAdd = el("button", { class: "btn btn-primary", type: "submit", text: "Adicionar" });
    var btnBuscar = el("button", { class: "btn", id: "btn-pdv-buscar", type: "button", text: "F2 Buscar" });

    var formEntrada = el("form", {
      style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px;"
    }, [
      el("div", { style: "flex:1;min-width:210px;" }, [inpCod]),
      el("div", {}, [inpQtd]),
      btnAdd,
      btnBuscar
    ]);

    var listaCarrinhoEl = el("div", { class: "table-wrap", id: "pdv-carrinho-wrap" });

    var colEsq = el("div", { class: "card" }, [
      el("h3", { text: "Itens da Venda" }),
      formEntrada,
      listaCarrinhoEl
    ]);

    var selDescTipo = el("select", { id: "pdv-desc-tipo" }, [
      el("option", { value: "valor", text: "Desconto R$", selected: descontoState.tipo === "valor" }),
      el("option", { value: "percentual", text: "Desconto %", selected: descontoState.tipo === "percentual" })
    ]);
    var inpDescVal = el("input", {
      type: "text",
      id: "pdv-desc-valor",
      value: descontoState.valorInput,
      placeholder: "0,00"
    });

    var lblSubtotal = el("div", { class: "muted", text: "Subtotal: R$ 0,00" });
    var lblDesc = el("div", { class: "muted", text: "Desconto: R$ 0,00" });
    var lblTotal = el("div", { class: "pdv-total-value", text: "R$ 0,00" });

    var btnFinalizar = el("button", {
      class: "btn btn-primary",
      id: "btn-pdv-finalizar",
      type: "button",
      style: "width:100%;margin-bottom:8px;font-size:1.05rem;",
      text: "F4 Finalizar Venda"
    });
    var btnRemUltimo = el("button", {
      class: "btn",
      id: "btn-pdv-remover-ultimo",
      type: "button",
      text: "F8 Remover Último"
    });
    var btnLimpar = el("button", {
      class: "btn btn-danger",
      type: "button",
      text: "Limpar Carrinho"
    });

    var colDir = el("div", { class: "card" }, [
      el("div", { class: "pdv-total-box" }, [
        lblSubtotal,
        lblDesc,
        el("div", { style: "font-size:0.85rem;font-weight:700;margin-top:6px;", text: "TOTAL A PAGAR" }),
        lblTotal
      ]),
      el("div", { class: "grid-2", style: "margin-bottom:12px;" }, [
        el("div", { class: "field", style: "margin:0;" }, [el("label", { text: "Tipo de desconto" }), selDescTipo]),
        el("div", { class: "field", style: "margin:0;" }, [el("label", { text: "Valor do desconto" }), inpDescVal])
      ]),
      btnFinalizar,
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;" }, [btnRemUltimo, btnLimpar])
    ]);

    container.appendChild(el("div", { class: "pdv-grid" }, [colEsq, colDir]));

    var vendasCard = el("div", { class: "card table-wrap", style: "margin-top:16px;" });
    container.appendChild(vendasCard);

    function obterTotais() {
      var subtotal = nucleo.calcularSubtotal(carrinho);
      var valDesc = descontoState.tipo === "percentual"
        ? parseFloat(String(descontoState.valorInput || "0").replace(",", ".")) || 0
        : nucleo.parseMoeda(descontoState.valorInput);
      var res = nucleo.aplicarDesconto(subtotal, { tipo: descontoState.tipo, valor: valDesc });
      return {
        subtotalCents: subtotal,
        descontoCents: res.descontoCents,
        totalCents: res.totalCents
      };
    }

    function adicionarProduto(prod, qtdInformada) {
      var qtd = Number(qtdInformada);
      if (isNaN(qtd) || qtd <= 0) qtd = 1;
      if (prod.unidade !== "kg") qtd = Math.max(1, Math.round(qtd));
      else qtd = Number(qtd.toFixed(3));

      var existente = carrinho.find(function (c) { return c.produtoId === prod.id; });
      var novaQtd = existente ? Number((existente.qtd + qtd).toFixed(3)) : qtd;

      if (novaQtd > Number(prod.estoque || 0)) {
        MF.ui.toast('Aviso: "' + prod.nome + '" ficará com estoque negativo.', "warn");
      }

      if (existente) {
        existente.qtd = novaQtd;
      } else {
        carrinho.push({
          produtoId: prod.id,
          nome: prod.nome,
          unidade: prod.unidade,
          qtd: qtd,
          precoCents: prod.precoVendaCents,
          custoCents: prod.precoCustoCents || 0
        });
      }
      inpCod.value = "";
      inpQtd.value = "1";
      atualizarResumoECarrinho();
      inpCod.focus();
    }

    function atualizarResumoECarrinho() {
      var tot = obterTotais();
      lblSubtotal.textContent = "Subtotal: " + nucleo.formatarMoeda(tot.subtotalCents);
      lblDesc.textContent = "Desconto: -" + nucleo.formatarMoeda(tot.descontoCents);
      lblTotal.textContent = nucleo.formatarMoeda(tot.totalCents);
      btnFinalizar.disabled = carrinho.length === 0;

      listaCarrinhoEl.innerHTML = "";
      if (!carrinho.length) {
        listaCarrinhoEl.appendChild(el("p", { class: "muted", text: "Nenhum item no carrinho. Bipe um código ou pressione F2 para buscar." }));
        return;
      }

      var tbody = el("tbody", {});
      carrinho.forEach(function (it, idx) {
        var inpItemQtd = el("input", {
          type: "number",
          step: it.unidade === "kg" ? "0.001" : "1",
          min: it.unidade === "kg" ? "0.001" : "1",
          value: it.unidade === "kg" ? String(it.qtd) : String(it.qtd),
          style: "width:92px;min-height:34px;padding:4px 8px;"
        });
        inpItemQtd.addEventListener("change", function () {
          var v = parseFloat(inpItemQtd.value);
          if (isNaN(v) || v <= 0) v = it.unidade === "kg" ? 0.001 : 1;
          it.qtd = it.unidade === "kg" ? Number(v.toFixed(3)) : Math.round(v);
          var pOrig = produtos.find(function (p) { return p.id === it.produtoId; });
          if (pOrig && it.qtd > Number(pOrig.estoque || 0)) {
            MF.ui.toast('Aviso: "' + it.nome + '" excede o estoque disponível.', "warn");
          }
          atualizarResumoECarrinho();
        });

        var btnDel = el("button", { class: "btn btn-sm btn-danger", type: "button", text: "X" });
        btnDel.addEventListener("click", function () {
          carrinho.splice(idx, 1);
          atualizarResumoECarrinho();
        });

        var itemTotal = Math.round(it.qtd * it.precoCents);
        tbody.appendChild(el("tr", {}, [
          el("td", {}, [
            el("strong", { text: it.nome }),
            el("div", { class: "muted", text: nucleo.formatarMoeda(it.precoCents) + " / " + it.unidade })
          ]),
          el("td", {}, [inpItemQtd]),
          el("td", { class: "text-right", text: nucleo.formatarMoeda(itemTotal) }),
          el("td", { class: "text-right" }, [btnDel])
        ]));
      });

      listaCarrinhoEl.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Produto" }),
            el("th", { text: "Qtd" }),
            el("th", { class: "text-right", text: "Total" }),
            el("th", {})
          ])
        ]),
        tbody
      ]));
    }

    function abrirBuscaModal(termoInicial) {
      var inBusca = el("input", { type: "text", id: "pdv-busca-modal", value: termoInicial || "", placeholder: "Digite o nome do produto..." });
      var resWrap = el("div", { class: "table-wrap", style: "margin-top:10px;max-height:320px;overflow-y:auto;" });

      function filtrar() {
        resWrap.innerHTML = "";
        var q = inBusca.value.trim().toLowerCase();
        var encontrados = produtos.filter(function (p) {
          return !q || (p.nome || "").toLowerCase().indexOf(q) !== -1 || (p.codigoBarras || "").indexOf(q) !== -1;
        }).slice(0, 25);

        if (!encontrados.length) {
          resWrap.appendChild(el("p", { class: "muted", text: "Nenhum produto encontrado." }));
          return;
        }
        var tbody = el("tbody", {});
        encontrados.forEach(function (p) {
          var btnSel = el("button", { class: "btn btn-sm btn-primary", type: "button", text: "Adicionar" });
          btnSel.addEventListener("click", function () {
            var qInfo = parseFloat(inpQtd.value) || 1;
            if (p.unidade === "kg" && qInfo === 1) {
              var pesoStr = prompt("Informe o peso em kg para " + p.nome + " (ex.: 0,500):", "0,500");
              if (pesoStr === null) return;
              qInfo = parseFloat(pesoStr.replace(",", ".")) || 0;
              if (qInfo <= 0) return;
            }
            MF.ui.fecharModal();
            adicionarProduto(p, qInfo);
          });
          tbody.appendChild(el("tr", {}, [
            el("td", {}, [
              el("strong", { text: p.nome }),
              el("div", { class: "muted", text: (p.codigoBarras || "sem código") + " | Estoque: " + p.estoque + " " + p.unidade })
            ]),
            el("td", { text: nucleo.formatarMoeda(p.precoVendaCents) }),
            el("td", { class: "text-right" }, [btnSel])
          ]));
        });
        resWrap.appendChild(el("table", {}, [tbody]));
      }

      inBusca.addEventListener("input", filtrar);
      MF.ui.abrirModal("Buscar Produto (F2)", el("div", {}, [inBusca, resWrap]));
      filtrar();
      inBusca.focus();
    }

    async function abrirModalPagamento() {
      var tot = obterTotais();
      var loja = (await MF.db.getConfig("loja")) || { nome: "Mercadinho do Bairro", emitirNFCePadrao: true };
      var linhasPag = [{ forma: "dinheiro", valorStr: (tot.totalCents / 100).toFixed(2).replace(".", ",") }];
      var clienteSelecionadoId = "";

      var wrapLinhas = el("div", {});
      var inpCpf = el("input", { type: "text", id: "pdv-cpf-nota", placeholder: "000.000.000-00 (opcional)" });
      var chkNfce = el("input", {
        type: "checkbox",
        id: "pdv-emitir-nfce",
        style: "width:auto;min-height:auto;",
        checked: loja.emitirNFCePadrao !== false
      });

      var clienteWrap = el("div", { class: "field", style: "margin-top:10px;", hidden: true });
      var selCliente = el("select", { id: "pdv-fiado-cliente" }, [
        el("option", { value: "", text: "Selecione o cliente..." })
      ].concat(clientes.map(function (c) {
        return el("option", {
          value: String(c.id),
          text: c.nome + " (Saldo: " + nucleo.formatarMoeda(c.saldoDevedorCents) + " / Limite: " + nucleo.formatarMoeda(c.limiteCents) + ")"
        });
      })));
      selCliente.addEventListener("change", function () {
        clienteSelecionadoId = selCliente.value;
      });
      clienteWrap.appendChild(el("label", { text: "Cliente para Fiado *" }));
      clienteWrap.appendChild(selCliente);

      var statusPagEl = el("div", { class: "card", style: "margin:10px 0;background:var(--surface-alt);" });

      function getPagamentosParsed() {
        return linhasPag.map(function (l) {
          return { forma: l.forma, valorCents: nucleo.parseMoeda(l.valorStr) };
        });
      }

      function atualizarStatusPag() {
        var pags = getPagamentosParsed();
        var temFiado = pags.some(function (p) { return p.forma === "fiado" && p.valorCents > 0; });
        clienteWrap.hidden = !temFiado;

        var res = nucleo.validarPagamentos(tot.totalCents, pags);
        var soma = pags.reduce(function (a, b) { return a + b.valorCents; }, 0);
        statusPagEl.innerHTML = "";
        statusPagEl.appendChild(el("div", { text: "Total da venda: " + nucleo.formatarMoeda(tot.totalCents) }));
        statusPagEl.appendChild(el("div", { text: "Total informado: " + nucleo.formatarMoeda(soma) }));
        if (res.valido) {
          statusPagEl.appendChild(el("div", {
            class: "text-ok",
            text: res.trocoCents > 0 ? ("Troco a devolver: " + nucleo.formatarMoeda(res.trocoCents)) : "Pagamento completo!"
          }));
        } else {
          statusPagEl.appendChild(el("div", { class: "text-danger", text: res.erro }));
        }
      }

      function desenharLinhasPag() {
        wrapLinhas.innerHTML = "";
        linhasPag.forEach(function (l, idx) {
          var selForma = el("select", {}, Object.keys(FORMAS_LABEL).map(function (fk) {
            return el("option", { value: fk, text: FORMAS_LABEL[fk], selected: l.forma === fk });
          }));
          selForma.addEventListener("change", function () {
            l.forma = selForma.value;
            atualizarStatusPag();
          });

          var inpVal = el("input", { type: "text", value: l.valorStr, placeholder: "0,00" });
          inpVal.addEventListener("input", function () {
            l.valorStr = inpVal.value;
            atualizarStatusPag();
          });

          var btnRem = el("button", { class: "btn btn-sm btn-danger", type: "button", text: "X" });
          btnRem.addEventListener("click", function () {
            if (linhasPag.length > 1) {
              linhasPag.splice(idx, 1);
              desenharLinhasPag();
              atualizarStatusPag();
            }
          });

          wrapLinhas.appendChild(el("div", { style: "display:grid;grid-template-columns:1fr 1fr auto;gap:8px;margin-bottom:8px;" }, [
            selForma, inpVal, btnRem
          ]));
        });
      }

      var btnAddForma = el("button", { class: "btn btn-sm", type: "button", text: "+ Dividir Pagamento" });
      btnAddForma.addEventListener("click", function () {
        var pags = getPagamentosParsed();
        var soma = pags.reduce(function (a, b) { return a + b.valorCents; }, 0);
        var falta = Math.max(0, tot.totalCents - soma);
        linhasPag.push({ forma: "pix", valorStr: (falta / 100).toFixed(2).replace(".", ",") });
        desenharLinhasPag();
        atualizarStatusPag();
      });

      var btnConfirmar = el("button", { class: "btn btn-primary", type: "button", style: "width:100%;", text: "Confirmar Venda e Gerar Cupom" });
      btnConfirmar.addEventListener("click", async function () {
        var pags = getPagamentosParsed().filter(function (p) { return p.valorCents > 0; });
        var valid = nucleo.validarPagamentos(tot.totalCents, pags);
        if (!valid.valido) {
          MF.ui.toast(valid.erro, "danger");
          return;
        }

        var valorFiado = 0;
        pags.forEach(function (p) { if (p.forma === "fiado") valorFiado += p.valorCents; });

        var cliIdNum = clienteSelecionadoId ? Number(clienteSelecionadoId) : null;
        if (valorFiado > 0) {
          if (!cliIdNum) {
            MF.ui.toast("Selecione um cliente para pagamento no Fiado.", "danger");
            return;
          }
          var cli = clientes.find(function (c) { return c.id === cliIdNum; });
          if (cli && (cli.saldoDevedorCents + valorFiado) > cli.limiteCents) {
            var ok = confirm(
              'O cliente "' + cli.nome + '" ultrapassará o limite de crédito (' +
              nucleo.formatarMoeda(cli.limiteCents) + '). Novo saldo: ' +
              nucleo.formatarMoeda(cli.saldoDevedorCents + valorFiado) + '. Deseja continuar mesmo assim?'
            );
            if (!ok) return;
          }
        }

        var cpfLimpo = inpCpf.value.replace(/\D/g, "");
        if (cpfLimpo && !nucleo.validarCPF(cpfLimpo)) {
          MF.ui.toast("CPF informado na nota é inválido.", "danger");
          return;
        }

        var vendaObj = {
          caixaId: caixaAberto.id,
          data: new Date().toISOString(),
          itens: carrinho.map(function (it) { return Object.assign({}, it); }),
          subtotalCents: tot.subtotalCents,
          descontoCents: tot.descontoCents,
          totalCents: tot.totalCents,
          pagamentos: pags,
          trocoCents: valid.trocoCents,
          clienteId: cliIdNum,
          cpfNota: cpfLimpo,
          nfce: null,
          status: "concluida"
        };

        var vendaId = await MF.db.registrarVenda(vendaObj);
        vendaObj.id = vendaId;

        if (chkNfce.checked && MF.fiscal) {
          btnConfirmar.disabled = true;
          btnConfirmar.textContent = "Emitindo NFC-e...";
          var resNfce = await MF.fiscal.emitirVenda(vendaObj, loja, produtos);
          vendaObj.nfce = resNfce;
          await MF.db.salvar("vendas", vendaObj);
          if (resNfce.status === "autorizada") {
            MF.ui.toast("Venda #" + vendaId + " e NFC-e #" + resNfce.numero + " autorizadas!", "ok");
          } else if (resNfce.status === "pendente_contingencia") {
            MF.ui.toast("Venda #" + vendaId + " salva em contingência offline (transmita em Notas Fiscais).", "warn");
          } else {
            MF.ui.toast("Venda #" + vendaId + " salva, mas NFC-e rejeitada: " + resNfce.mensagemSefaz, "danger");
          }
        } else {
          MF.ui.toast("Venda #" + vendaId + " concluída!", "ok");
        }

        carrinho = [];
        descontoState = { tipo: "valor", valorInput: "" };
        await montarCupom(vendaObj);
        abrirModalCupom(vendaObj);

        produtos = await MF.db.listarAtivos("produtos");
        clientes = await MF.db.listar("clientes");
        vendasCaixa = await MF.db.listarVendasDoCaixa(caixaAberto.id);
        await MF.app.atualizarCabecalho();
        atualizarResumoECarrinho();
        desenharVendasCaixa();
      });

      desenharLinhasPag();
      atualizarStatusPag();

      MF.ui.abrirModal("Finalizar Venda", el("div", {}, [
        wrapLinhas,
        btnAddForma,
        clienteWrap,
        el("div", { class: "field", style: "margin-top:10px;" }, [el("label", { text: "CPF na Nota (opcional)" }), inpCpf]),
        el("label", { style: "display:flex;align-items:center;gap:8px;margin-bottom:8px;cursor:pointer;font-weight:600;" }, [
          chkNfce,
          "Emitir NFC-e (Nota Fiscal ao Consumidor)"
        ]),
        statusPagEl,
        btnConfirmar
      ]));
    }

    function desenharVendasCaixa() {
      vendasCard.innerHTML = "";
      vendasCard.appendChild(el("h3", { text: "Vendas do Caixa Atual (#" + caixaAberto.id + ")" }));
      if (!vendasCaixa.length) {
        vendasCard.appendChild(el("p", { class: "muted", text: "Nenhuma venda registrada neste caixa ainda." }));
        return;
      }

      var tbody = el("tbody", {});
      vendasCaixa.slice().reverse().forEach(function (v) {
        var btnReimp = el("button", { class: "btn btn-sm", type: "button", text: "Cupom" });
        btnReimp.addEventListener("click", async function () {
          await montarCupom(v);
          abrirModalCupom(v);
        });

        var btnCanc = el("button", {
          class: "btn btn-sm btn-danger",
          type: "button",
          text: "Cancelar",
          disabled: v.status === "cancelada"
        });
        btnCanc.addEventListener("click", async function () {
          if (v.nfce && v.nfce.status === "autorizada") {
            var just = prompt("Esta venda possui NFC-e autorizada. Informe a justificativa de cancelamento (15 a 255 caracteres):", "Erro de digitação no atendimento ao cliente");
            if (just === null) return;
            just = just.trim();
            if (just.length < 15 || just.length > 255) {
              MF.ui.toast("Justificativa deve ter entre 15 e 255 caracteres.", "danger");
              return;
            }
            var resCanc = await MF.fiscal.cancelarNota(v, just);
            if (!resCanc.ok) {
              MF.ui.toast(resCanc.erro, "danger");
              return;
            }
            v.nfce.status = "cancelada";
            v.nfce.mensagemSefaz = resCanc.mensagemSefaz || "Cancelada";
            v.nfce.justificativaCancelamento = just;
            v.nfce.protocoloCancelamento = resCanc.protocoloCancelamento;
            await MF.db.salvar("vendas", v);
          } else {
            if (!confirm("Cancelar a venda #" + v.id + "? Os itens voltarão para o estoque.")) return;
          }
          await MF.db.cancelarVenda(v.id);
          MF.ui.toast("Venda #" + v.id + " cancelada e estoque estornado.", "warn");
          await MF.app.navegar();
        });

        tbody.appendChild(el("tr", {}, [
          el("td", { text: "#" + v.id }),
          el("td", { text: MF.ui.formatarDataHora(v.data) }),
          el("td", { text: String((v.itens || []).length) + " item(ns)" }),
          el("td", { text: nucleo.formatarMoeda(v.totalCents) }),
          el("td", { text: (v.pagamentos || []).map(function (p) { return FORMAS_LABEL[p.forma] || p.forma; }).join(" + ") }),
          el("td", {}, [
            el("span", {
              class: "badge " + (v.status === "cancelada" ? "badge-danger" : "badge-ok"),
              text: v.status === "cancelada" ? "Cancelada" : "Concluída"
            })
          ]),
          el("td", {}, [
            el("div", { style: "display:flex;gap:6px;" }, [btnReimp, btnCanc])
          ])
        ]));
      });

      vendasCard.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "ID" }),
            el("th", { text: "Data/Hora" }),
            el("th", { text: "Itens" }),
            el("th", { text: "Total" }),
            el("th", { text: "Pagamento" }),
            el("th", { text: "Status" }),
            el("th", { text: "Ações" })
          ])
        ]),
        tbody
      ]));
    }

    formEntrada.addEventListener("submit", function (e) {
      e.preventDefault();
      var cod = inpCod.value.trim();
      if (!cod) {
        abrirBuscaModal("");
        return;
      }
      var exato = produtos.find(function (p) { return p.codigoBarras === cod; });
      if (exato) {
        adicionarProduto(exato, parseFloat(inpQtd.value) || 1);
        return;
      }
      var porNome = produtos.filter(function (p) {
        return (p.nome || "").toLowerCase().indexOf(cod.toLowerCase()) !== -1;
      });
      if (porNome.length === 1) {
        adicionarProduto(porNome[0], parseFloat(inpQtd.value) || 1);
      } else {
        abrirBuscaModal(cod);
      }
    });

    btnBuscar.addEventListener("click", function () { abrirBuscaModal(""); });
    btnFinalizar.addEventListener("click", abrirModalPagamento);
    btnRemUltimo.addEventListener("click", function () {
      if (carrinho.length) {
        carrinho.pop();
        atualizarResumoECarrinho();
      }
    });
    btnLimpar.addEventListener("click", function () {
      if (carrinho.length && confirm("Limpar todos os itens do carrinho?")) {
        carrinho = [];
        atualizarResumoECarrinho();
      }
    });

    selDescTipo.addEventListener("change", function () {
      descontoState.tipo = selDescTipo.value;
      atualizarResumoECarrinho();
    });
    inpDescVal.addEventListener("input", function () {
      descontoState.valorInput = inpDescVal.value;
      atualizarResumoECarrinho();
    });

    atualizarResumoECarrinho();
    desenharVendasCaixa();
    inpCod.focus();
  }

  MF.paginas.pdv = { render: render };
})();
