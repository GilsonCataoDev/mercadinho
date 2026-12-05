(function (root) {
  "use strict";

  var MF = root.MF = root.MF || {};

  function formatarMoeda(cents) {
    var valor = (Number(cents) || 0) / 100;
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL"
    }).format(valor);
  }

  function parseMoeda(texto) {
    if (typeof texto === "number" && !isNaN(texto)) {
      return Math.round(texto * 100);
    }
    var s = String(texto || "").trim();
    if (!s) return 0;
    s = s.replace(/[^\d,.-]/g, "");
    if (!s) return 0;

    if (s.indexOf(",") !== -1) {
      s = s.replace(/\./g, "").replace(",", ".");
    }
    var num = parseFloat(s);
    if (isNaN(num)) return 0;
    return Math.round(num * 100);
  }

  function calcularSubtotal(itens) {
    if (!Array.isArray(itens)) return 0;
    return itens.reduce(function (acc, item) {
      var qtd = Number(item.qtd) || 0;
      var preco = Number(item.precoCents) || 0;
      return acc + Math.round(qtd * preco);
    }, 0);
  }

  function aplicarDesconto(subtotalCents, desconto) {
    var sub = Math.max(0, Math.round(Number(subtotalCents) || 0));
    if (!desconto || !desconto.valor) {
      return { descontoCents: 0, totalCents: sub };
    }
    var tipo = String(desconto.tipo || "valor").toLowerCase();
    var valor = Number(desconto.valor) || 0;
    if (valor <= 0) {
      return { descontoCents: 0, totalCents: sub };
    }

    var desc = 0;
    if (tipo === "percentual" || tipo === "%" || tipo === "pct") {
      desc = Math.round((sub * valor) / 100);
    } else {
      desc = Math.round(valor);
    }

    if (desc > sub) desc = sub;
    if (desc < 0) desc = 0;

    return {
      descontoCents: desc,
      totalCents: sub - desc
    };
  }

  function somarPagamentos(pagamentos) {
    var soma = 0;
    var somaDinheiro = 0;
    var lista = Array.isArray(pagamentos) ? pagamentos : [];
    lista.forEach(function (p) {
      var v = Math.round(Number(p && p.valorCents) || 0);
      if (v > 0) {
        soma += v;
        if (p.forma === "dinheiro") somaDinheiro += v;
      }
    });
    return { soma: soma, somaDinheiro: somaDinheiro };
  }

  function calcularTroco(totalCents, pagamentos) {
    var total = Math.max(0, Math.round(Number(totalCents) || 0));
    var r = somarPagamentos(pagamentos);
    if (r.soma <= total || r.somaDinheiro <= 0) return 0;
    return r.soma - total;
  }

  function validarPagamentos(totalCents, pagamentos) {
    var total = Math.max(0, Math.round(Number(totalCents) || 0));
    var r = somarPagamentos(pagamentos);
    if (r.soma < total) {
      return {
        valido: false,
        erro: "Valor pago insuficiente para fechar o total da venda.",
        trocoCents: 0
      };
    }
    var excedente = r.soma - total;
    if (excedente > 0 && r.somaDinheiro <= 0) {
      return {
        valido: false,
        erro: "Troco só é permitido quando há pagamento em dinheiro.",
        trocoCents: 0
      };
    }
    if (excedente > r.somaDinheiro) {
      return {
        valido: false,
        erro: "O excedente não pode ser maior que o valor recebido em dinheiro.",
        trocoCents: 0
      };
    }
    return {
      valido: true,
      erro: "",
      trocoCents: excedente
    };
  }

  function esperadoCaixa(caixa, vendas) {
    if (!caixa) return 0;
    var inicial = Math.round(Number(caixa.valorInicialCents) || 0);
    var movs = Array.isArray(caixa.movs) ? caixa.movs : [];
    var suprimentos = 0;
    var sangrias = 0;
    movs.forEach(function (m) {
      var v = Math.round(Number(m.valorCents) || 0);
      if (m.tipo === "suprimento") suprimentos += v;
      else if (m.tipo === "sangria") sangrias += v;
    });

    var vendasDinheiro = 0;
    var totalTroco = 0;
    var listaVendas = Array.isArray(vendas) ? vendas : [];
    listaVendas.forEach(function (v) {
      if (!v || v.status === "cancelada") return;
      if (caixa.id !== undefined && v.caixaId !== undefined && v.caixaId !== caixa.id) return;
      totalTroco += Math.round(Number(v.trocoCents) || 0);
      var pags = Array.isArray(v.pagamentos) ? v.pagamentos : [];
      pags.forEach(function (p) {
        if (p.forma === "dinheiro") {
          vendasDinheiro += Math.round(Number(p.valorCents) || 0);
        }
      });
    });

    return inicial + vendasDinheiro - totalTroco + suprimentos - sangrias;
  }

  function statusValidade(dataISO, hojeISO) {
    if (!dataISO || !/^\d{4}-\d{2}-\d{2}$/.test(dataISO)) return "ok";
    var baseHoje = hojeISO && /^\d{4}-\d{2}-\d{2}$/.test(hojeISO)
      ? hojeISO
      : new Date().toISOString().slice(0, 10);

    var dVal = Date.parse(dataISO + "T00:00:00Z");
    var dHoje = Date.parse(baseHoje + "T00:00:00Z");
    if (isNaN(dVal) || isNaN(dHoje)) return "ok";

    var diffDias = Math.round((dVal - dHoje) / 86400000);
    if (diffDias < 0) return "vencido";
    if (diffDias <= 7) return "vence";
    return "ok";
  }

  function estoqueBaixo(produto) {
    if (!produto || produto.ativo === false) return false;
    return Number(produto.estoque || 0) <= Number(produto.estoqueMinimo || 0);
  }

  function agregarRelatorio(vendas, deISO, ateISO) {
    var porForma = {
      dinheiro: 0,
      pix: 0,
      debito: 0,
      credito: 0,
      fiado: 0
    };
    var totalCents = 0;
    var lucroBrutoCents = 0;
    var quantidadeVendas = 0;
    var mapaProdutos = {};

    var lista = Array.isArray(vendas) ? vendas : [];
    lista.forEach(function (v) {
      if (!v || v.status === "cancelada") return;
      var dia = String(v.data || "").slice(0, 10);
      if (deISO && dia && dia < deISO) return;
      if (ateISO && dia && dia > ateISO) return;

      quantidadeVendas++;
      totalCents += Math.round(Number(v.totalCents) || 0);

      var trocoRestante = Math.round(Number(v.trocoCents) || 0);
      var pags = Array.isArray(v.pagamentos) ? v.pagamentos : [];
      pags.forEach(function (p) {
        var val = Math.round(Number(p.valorCents) || 0);
        if (p.forma === "dinheiro" && trocoRestante > 0) {
          var descontado = Math.min(val, trocoRestante);
          val -= descontado;
          trocoRestante -= descontado;
        }
        if (porForma[p.forma] !== undefined) {
          porForma[p.forma] += val;
        } else {
          porForma[p.forma] = val;
        }
      });

      var itens = Array.isArray(v.itens) ? v.itens : [];
      itens.forEach(function (it) {
        var qtd = Number(it.qtd) || 0;
        var preco = Number(it.precoCents) || 0;
        var custo = Number(it.custoCents) || 0;
        lucroBrutoCents += Math.round((preco - custo) * qtd);

        var key = String(it.produtoId || it.nome);
        if (!mapaProdutos[key]) {
          mapaProdutos[key] = {
            produtoId: it.produtoId,
            nome: it.nome || "Produto",
            unidade: it.unidade || "un",
            qtd: 0,
            totalCents: 0
          };
        }
        mapaProdutos[key].qtd += qtd;
        mapaProdutos[key].totalCents += Math.round(preco * qtd);
      });
    });

    var top10 = Object.keys(mapaProdutos)
      .map(function (k) { return mapaProdutos[k]; })
      .sort(function (a, b) { return b.qtd - a.qtd; })
      .slice(0, 10);

    return {
      quantidadeVendas: quantidadeVendas,
      totalCents: totalCents,
      lucroBrutoCents: lucroBrutoCents,
      porForma: porForma,
      top10: top10
    };
  }

  MF.nucleo = {
    formatarMoeda: formatarMoeda,
    parseMoeda: parseMoeda,
    calcularSubtotal: calcularSubtotal,
    aplicarDesconto: aplicarDesconto,
    calcularTroco: calcularTroco,
    validarPagamentos: validarPagamentos,
    esperadoCaixa: esperadoCaixa,
    statusValidade: statusValidade,
    estoqueBaixo: estoqueBaixo,
    agregarRelatorio: agregarRelatorio
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
