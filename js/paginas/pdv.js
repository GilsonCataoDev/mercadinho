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
  var ultimoItemInfo = null;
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
      class: "cupom-preview",
      style: "font-family:Consolas,monospace;font-size:12px;background:#ffffff;color:#0f172a;padding:16px;border-radius:10px;margin-bottom:12px;border:1px solid var(--border);max-width:340px;margin-left:auto;margin-right:auto;box-shadow:var(--shadow-sm);",
      html: printArea ? printArea.innerHTML : ""
    });
    var btnImprimir = el("button", { class: "btn btn-primary", type: "button" }, [
      MF.ui.icone("printer"),
      "Imprimir Cupom / DANFE (80mm)"
    ]);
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
    var ic = MF.ui.icone;
    var nucleo = MF.nucleo;
    var caixaAberto = await MF.db.getCaixaAberto();

    if (!caixaAberto) {
      container.appendChild(el("div", { class: "page-header" }, [
        el("div", { class: "page-title-wrap" }, [
          el("h2", {}, [ic("pdv"), "PDV / Frente de Caixa"]),
          el("p", { class: "page-subtitle", text: "Atendimento rápido no balcão com código de barras e NFC-e" })
        ])
      ]));
      container.appendChild(el("div", { class: "card", style: "max-width:560px;" }, [
        MF.ui.estadoVazio({
          icone: "caixa",
          titulo: "Caixa Fechado",
          texto: "Não é possível registrar vendas sem abrir o caixa diário primeiro.",
          acao: el("a", { class: "btn btn-primary", href: "#caixa" }, [
            ic("caixa"),
            "Ir para Caixa Diário e Abrir"
          ])
        })
      ]));
      return;
    }

    var produtos = await MF.db.listarAtivos("produtos");
    var clientes = await MF.db.listar("clientes");
    var vendasCaixa = await MF.db.listarVendasDoCaixa(caixaAberto.id);

    container.appendChild(el("div", { class: "page-header" }, [
      el("div", { class: "page-title-wrap" }, [
        el("h2", {}, [ic("pdv"), "PDV / Frente de Caixa"]),
        el("p", { class: "page-subtitle", text: "Caixa #" + caixaAberto.id + " aberto — leitura rápida e emissão de cupom" })
      ]),
      el("div", { class: "pdv-shortcuts" }, [
        el("span", { class: "shortcut-chip" }, [el("kbd", { class: "kbd", text: "F2" }), "Buscar"]),
        el("span", { class: "shortcut-chip" }, [el("kbd", { class: "kbd", text: "F4" }), "Finalizar"]),
        el("span", { class: "shortcut-chip" }, [el("kbd", { class: "kbd", text: "F8" }), "Remover último"]),
        el("span", { class: "shortcut-chip" }, [el("kbd", { class: "kbd", text: "Esc" }), "Fechar"])
      ])
    ]));

    var visorEl = el("div", { class: "pdv-visor pdv-visor-idle", id: "pdv-visor" });

    var inpCod = el("input", {
      type: "text",
      id: "pdv-codigo",
      placeholder: "Bipe o código ou digite o nome..."
    });
    var inpQtd = el("input", {
      type: "number",
      id: "pdv-qtd",
      step: "0.001",
      min: "0.001",
      value: "1",
      title: "Quantidade",
      style: "max-width:92px;"
    });
    var btnAdd = el("button", { class: "btn btn-primary", type: "submit" }, [
      ic("plus"),
      "Adicionar"
    ]);
    var btnBuscar = el("button", { class: "btn", id: "btn-pdv-buscar", type: "button" }, [
      ic("search"),
      "F2 Buscar"
    ]);

    var formEntrada = el("form", {
      style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px;"
    }, [
      el("div", { class: "input-icon-wrap", style: "flex:1;min-width:175px;" }, [
        ic("barcode"),
        inpCod
      ]),
      el("div", {}, [inpQtd]),
      btnAdd,
      btnBuscar
    ]);

    var badgeItensEl = el("span", { class: "badge badge-ok", text: "0 itens" });
    var listaCarrinhoEl = el("div", { class: "table-wrap", id: "pdv-carrinho-wrap" });

    var colEsq = el("div", { class: "card" }, [
      el("div", { class: "card-head" }, [
        el("h3", {}, [ic("barcode"), "Itens da Venda"]),
        badgeItensEl
      ]),
      visorEl,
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

    var lblSubtotal = el("div", { class: "muted num", text: "Subtotal: R$ 0,00" });
    var lblDesc = el("div", { class: "muted num", text: "Desconto: R$ 0,00" });
    var lblTotal = el("div", { class: "pdv-total-value", text: "R$ 0,00" });

    var btnFinalizar = el("button", {
      class: "btn btn-primary btn-lg",
      id: "btn-pdv-finalizar",
      type: "button",
      style: "width:100%;margin-bottom:10px;"
    }, [
      ic("check"),
      "F4 Finalizar Venda"
    ]);
    var btnRemUltimo = el("button", {
      class: "btn",
      id: "btn-pdv-remover-ultimo",
      type: "button",
      style: "flex:1;"
    }, [
      ic("minus"),
      "F8 Remover Último"
    ]);
    var btnLimpar = el("button", {
      class: "btn btn-danger",
      type: "button"
    }, [
      ic("trash"),
      "Limpar"
    ]);

    var colDir = el("div", { class: "card pdv-summary-panel" }, [
      el("div", { class: "pdv-total-box" }, [
        lblSubtotal,
        lblDesc,
        el("div", { class: "pdv-total-caption", text: "TOTAL A PAGAR" }),
        lblTotal
      ]),
      el("div", { class: "grid-2", style: "margin-bottom:14px;" }, [
        el("div", { class: "field", style: "margin:0;" }, [el("label", { text: "Tipo de desconto" }), selDescTipo]),
        el("div", { class: "field", style: "margin:0;" }, [el("label", { text: "Valor do desconto" }), inpDescVal])
      ]),
      btnFinalizar,
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;" }, [btnRemUltimo, btnLimpar])
    ]);

    container.appendChild(el("div", { class: "pdv-grid" }, [colEsq, colDir]));

    var vendasCard = el("div", { class: "card table-wrap", style: "margin-top:4px;" });
    container.appendChild(vendasCard);

    function atualizarVisor() {
      visorEl.innerHTML = "";
      if (!carrinho.length || !ultimoItemInfo) {
        visorEl.className = "pdv-visor pdv-visor-idle";
        visorEl.appendChild(el("div", {}, [
          el("div", { class: "pdv-visor-tag", style: "color:var(--text-muted);", text: "Visor do Caixa" }),
          el("div", { class: "muted", text: "Caixa livre — bipe um produto ou pressione F2 para buscar." })
        ]));
        return;
      }
      visorEl.className = "pdv-visor";
      var subItem = Math.round(ultimoItemInfo.qtd * ultimoItemInfo.precoCents);
      var qtdTxt = ultimoItemInfo.unidade === "kg"
        ? Number(ultimoItemInfo.qtd).toFixed(3) + " kg"
        : String(ultimoItemInfo.qtd) + " un";
      visorEl.appendChild(el("div", {}, [
        el("div", { class: "pdv-visor-tag", text: "Último item registrado" }),
        el("div", { class: "pdv-visor-name", text: ultimoItemInfo.nome }),
        el("div", { class: "muted num", text: qtdTxt + " × " + nucleo.formatarMoeda(ultimoItemInfo.precoCents) })
      ]));
      visorEl.appendChild(el("div", { class: "pdv-visor-price num", text: nucleo.formatarMoeda(subItem) }));
    }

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
        ultimoItemInfo = existente;
      } else {
        var novo = {
          produtoId: prod.id,
          nome: prod.nome,
          unidade: prod.unidade,
          qtd: qtd,
          precoCents: prod.precoVendaCents,
          custoCents: prod.precoCustoCents || 0
        };
        carrinho.push(novo);
        ultimoItemInfo = novo;
      }
      inpCod.value = "";
      inpQtd.value = "1";
      atualizarResumoECarrinho();
      inpCod.focus();
    }

    function alterarQtdItem(it, novaQtd) {
      var minQtd = it.unidade === "kg" ? 0.001 : 1;
      var v = parseFloat(novaQtd);
      if (isNaN(v) || v < minQtd) v = minQtd;
      it.qtd = it.unidade === "kg" ? Number(v.toFixed(3)) : Math.round(v);
      ultimoItemInfo = it;
      var pOrig = produtos.find(function (p) { return p.id === it.produtoId; });
      if (pOrig && it.qtd > Number(pOrig.estoque || 0)) {
        MF.ui.toast('Aviso: "' + it.nome + '" excede o estoque disponível.', "warn");
      }
      atualizarResumoECarrinho();
    }

    function atualizarResumoECarrinho() {
      var tot = obterTotais();
      lblSubtotal.textContent = "Subtotal: " + nucleo.formatarMoeda(tot.subtotalCents);
      lblDesc.textContent = "Desconto: -" + nucleo.formatarMoeda(tot.descontoCents);
      lblTotal.textContent = nucleo.formatarMoeda(tot.totalCents);
      btnFinalizar.disabled = carrinho.length === 0;
      badgeItensEl.textContent = carrinho.length + (carrinho.length === 1 ? " item" : " itens");
      if (!carrinho.length) ultimoItemInfo = null;
      atualizarVisor();

      listaCarrinhoEl.innerHTML = "";
      if (!carrinho.length) {
        listaCarrinhoEl.appendChild(MF.ui.estadoVazio({
          compacto: true,
          icone: "barcode",
          titulo: "Carrinho vazio",
          texto: "Bipe um código de barras acima ou pressione F2 para escolher um produto."
        }));
        return;
      }

      var tbody = el("tbody", {});
      carrinho.forEach(function (it, idx) {
        var inpItemQtd = el("input", {
          type: "number",
          step: it.unidade === "kg" ? "0.001" : "1",
          min: it.unidade === "kg" ? "0.001" : "1",
          value: String(it.qtd)
        });
        inpItemQtd.addEventListener("change", function () {
          alterarQtdItem(it, inpItemQtd.value);
        });

        var passo = it.unidade === "kg" ? 0.1 : 1;
        var btnMenos = el("button", { type: "button", title: "Diminuir quantidade" }, [ic("minus", { class: "icon-sm" })]);
        btnMenos.addEventListener("click", function () {
          alterarQtdItem(it, it.qtd - passo);
        });
        var btnMais = el("button", { type: "button", title: "Aumentar quantidade" }, [ic("plus", { class: "icon-sm" })]);
        btnMais.addEventListener("click", function () {
          alterarQtdItem(it, it.qtd + passo);
        });

        var stepper = el("div", { class: "qty-stepper" }, [btnMenos, inpItemQtd, btnMais]);

        var btnDel = el("button", { class: "btn btn-sm btn-danger", type: "button", title: "Remover item" }, [
          ic("trash", { class: "icon-sm" })
        ]);
        btnDel.addEventListener("click", function () {
          carrinho.splice(idx, 1);
          if (ultimoItemInfo === it) {
            ultimoItemInfo = carrinho.length ? carrinho[carrinho.length - 1] : null;
          }
          atualizarResumoECarrinho();
        });

        var itemTotal = Math.round(it.qtd * it.precoCents);
        tbody.appendChild(el("tr", {}, [
          el("td", {}, [
            el("strong", { text: it.nome }),
            el("div", { class: "muted num", text: nucleo.formatarMoeda(it.precoCents) + " / " + it.unidade })
          ]),
          el("td", {}, [stepper]),
          el("td", { class: "text-right num", text: nucleo.formatarMoeda(itemTotal) }),
          el("td", { class: "text-right" }, [btnDel])
        ]));
      });

      listaCarrinhoEl.appendChild(el("table", {}, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Produto" }),
            el("th", { text: "Quantidade" }),
            el("th", { class: "text-right", text: "Subtotal" }),
            el("th", {})
          ])
        ]),
        tbody
      ]));
    }

    function abrirBuscaModal(termoInicial) {
      var inBusca = el("input", { type: "text", id: "pdv-busca-modal", value: termoInicial || "", placeholder: "Digite o nome ou código de barras do produto..." });
      var resWrap = el("div", { class: "table-wrap", style: "margin-top:12px;max-height:340px;overflow-y:auto;" });

      function filtrar() {
        resWrap.innerHTML = "";
        var q = inBusca.value.trim().toLowerCase();
        var encontrados = produtos.filter(function (p) {
          return !q || (p.nome || "").toLowerCase().indexOf(q) !== -1 || (p.codigoBarras || "").indexOf(q) !== -1;
        }).slice(0, 25);

        if (!encontrados.length) {
          resWrap.appendChild(MF.ui.estadoVazio({
            compacto: true,
            icone: "search",
            titulo: "Nenhum produto encontrado",
            texto: "Tente buscar por outro termo ou código de barras."
          }));
          return;
        }
        var tbody = el("tbody", {});
        encontrados.forEach(function (p) {
          var btnSel = el("button", { class: "btn btn-sm btn-primary", type: "button" }, [
            ic("plus", { class: "icon-sm" }),
            "Adicionar"
          ]);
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
            el("td", { class: "num", text: nucleo.formatarMoeda(p.precoVendaCents) }),
            el("td", { class: "text-right" }, [btnSel])
          ]));
        });
        resWrap.appendChild(el("table", {}, [tbody]));
      }

      inBusca.addEventListener("input", filtrar);
      MF.ui.abrirModal("Buscar Produto (F2)", el("div", {}, [
        el("div", { class: "input-icon-wrap" }, [ic("search"), inBusca]),
        resWrap
      ]));
      filtrar();
      inBusca.focus();
    }

    async function abrirModalPagamento() {
      var tot = obterTotais();
      var loja = (await MF.db.getConfig("loja")) || { nome: "Mercadinho do Bairro", emitirNFCePadrao: true };
      var linhasPag = [{ forma: "dinheiro", valorStr: (tot.totalCents / 100).toFixed(2).replace(".", ",") }];
      var clienteSelecionadoId = "";

      var wrapLinhas = el("div", {});
      var quickCashWrap = el("div", { class: "quick-cash-grid" });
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

      var statusPagEl = el("div", { class: "card-subtle", style: "margin:12px 0;" });

      function getPagamentosParsed() {
        return linhasPag.map(function (l) {
          return { forma: l.forma, valorCents: nucleo.parseMoeda(l.valorStr) };
        });
      }

      function atualizarQuickCash() {
        quickCashWrap.innerHTML = "";
        if (!linhasPag.length || linhasPag[0].forma !== "dinheiro") {
          quickCashWrap.hidden = true;
          return;
        }
        quickCashWrap.hidden = false;
        var valoresRapidos = [
          { label: "Valor Exato", cents: tot.totalCents },
          { label: "R$ 10", cents: 1000 },
          { label: "R$ 20", cents: 2000 },
          { label: "R$ 50", cents: 5000 },
          { label: "R$ 100", cents: 10000 },
          { label: "R$ 200", cents: 20000 }
        ];
        valoresRapidos.forEach(function (op) {
          var b = el("button", { class: "btn btn-sm", type: "button", text: op.label });
          b.addEventListener("click", function () {
            linhasPag[0].valorStr = (op.cents / 100).toFixed(2).replace(".", ",");
            desenharLinhasPag();
            atualizarStatusPag();
          });
          quickCashWrap.appendChild(b);
        });
      }

      function atualizarStatusPag() {
        var pags = getPagamentosParsed();
        var temFiado = pags.some(function (p) { return p.forma === "fiado" && p.valorCents > 0; });
        clienteWrap.hidden = !temFiado;

        var res = nucleo.validarPagamentos(tot.totalCents, pags);
        var soma = pags.reduce(function (a, b) { return a + b.valorCents; }, 0);
        statusPagEl.innerHTML = "";
        statusPagEl.appendChild(el("div", { style: "display:flex;justify-content:space-between;", class: "num" }, [
          el("span", { class: "muted", text: "Total da venda" }),
          el("strong", { text: nucleo.formatarMoeda(tot.totalCents) })
        ]));
        statusPagEl.appendChild(el("div", { style: "display:flex;justify-content:space-between;margin-top:4px;", class: "num" }, [
          el("span", { class: "muted", text: "Total informado" }),
          el("strong", { text: nucleo.formatarMoeda(soma) })
        ]));
        if (res.valido) {
          if (res.trocoCents > 0) {
            statusPagEl.appendChild(el("div", {
              style: "margin-top:8px;padding-top:8px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;"
            }, [
              el("span", { class: "text-ok", text: "Troco a devolver" }),
              el("strong", { class: "text-ok num", style: "font-size:1.35rem;", text: nucleo.formatarMoeda(res.trocoCents) })
            ]));
          } else {
            statusPagEl.appendChild(el("div", { class: "text-ok", style: "margin-top:8px;", text: "Pagamento exato concluído!" }));
          }
        } else {
          statusPagEl.appendChild(el("div", { class: "text-danger", style: "margin-top:8px;", text: res.erro }));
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
            atualizarQuickCash();
            atualizarStatusPag();
          });

          var inpVal = el("input", { type: "text", value: l.valorStr, placeholder: "0,00" });
          inpVal.addEventListener("input", function () {
            l.valorStr = inpVal.value;
            atualizarStatusPag();
          });

          var btnRem = el("button", { class: "btn btn-sm btn-danger", type: "button", title: "Remover forma" }, [
            ic("close", { class: "icon-sm" })
          ]);
          btnRem.addEventListener("click", function () {
            if (linhasPag.length > 1) {
              linhasPag.splice(idx, 1);
              desenharLinhasPag();
              atualizarQuickCash();
              atualizarStatusPag();
            }
          });

          wrapLinhas.appendChild(el("div", { style: "display:grid;grid-template-columns:1fr 1fr auto;gap:8px;margin-bottom:8px;" }, [
            selForma, inpVal, btnRem
          ]));
        });
        atualizarQuickCash();
      }

      var btnAddForma = el("button", { class: "btn btn-sm", type: "button" }, [
        ic("plus", { class: "icon-sm" }),
        "Dividir Pagamento"
      ]);
      btnAddForma.addEventListener("click", function () {
        var pags = getPagamentosParsed();
        var soma = pags.reduce(function (a, b) { return a + b.valorCents; }, 0);
        var falta = Math.max(0, tot.totalCents - soma);
        linhasPag.push({ forma: "pix", valorStr: (falta / 100).toFixed(2).replace(".", ",") });
        desenharLinhasPag();
        atualizarStatusPag();
      });

      var btnConfirmar = el("button", { class: "btn btn-primary btn-lg", type: "button", style: "width:100%;" }, [
        ic("check"),
        "Confirmar Venda e Gerar Cupom"
      ]);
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
        ultimoItemInfo = null;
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
        quickCashWrap,
        btnAddForma,
        clienteWrap,
        el("div", { class: "field", style: "margin-top:12px;" }, [el("label", { text: "CPF na Nota (opcional)" }), inpCpf]),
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
      vendasCard.appendChild(el("div", { class: "card-head" }, [
        el("h3", {}, [ic("notas"), "Vendas do Caixa Atual (#" + caixaAberto.id + ")"]),
        el("span", { class: "badge", text: vendasCaixa.length + " registro(s)" })
      ]));
      if (!vendasCaixa.length) {
        vendasCard.appendChild(MF.ui.estadoVazio({
          compacto: true,
          icone: "notas",
          titulo: "Nenhuma venda neste caixa",
          texto: "As vendas finalizadas neste turno aparecerão aqui para reimpressão ou cancelamento."
        }));
        return;
      }

      var tbody = el("tbody", {});
      vendasCaixa.slice().reverse().forEach(function (v) {
        var btnReimp = el("button", { class: "btn btn-sm", type: "button" }, [
          ic("printer", { class: "icon-sm" }),
          "Cupom"
        ]);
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
          el("td", { class: "mono", text: "#" + v.id }),
          el("td", { text: MF.ui.formatarDataHora(v.data) }),
          el("td", { class: "num", text: String((v.itens || []).length) + " item(ns)" }),
          el("td", { class: "num", style: "font-weight:700;", text: nucleo.formatarMoeda(v.totalCents) }),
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
        ultimoItemInfo = carrinho.length ? carrinho[carrinho.length - 1] : null;
        atualizarResumoECarrinho();
      }
    });
    btnLimpar.addEventListener("click", function () {
      if (carrinho.length && confirm("Limpar todos os itens do carrinho?")) {
        carrinho = [];
        ultimoItemInfo = null;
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
