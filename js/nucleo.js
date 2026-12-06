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

  var CSOSN_VALIDOS = ["101", "102", "103", "300", "400", "500", "900"];

  function validarNCM(ncm) {
    return /^\d{8}$/.test(String(ncm || "").trim());
  }

  function validarCFOP(cfop) {
    return /^[56]\d{3}$/.test(String(cfop || "").trim());
  }

  function validarCSOSN(csosn) {
    return CSOSN_VALIDOS.indexOf(String(csosn || "").trim()) !== -1;
  }

  function validarCPF(cpf) {
    var s = String(cpf || "").replace(/\D/g, "");
    if (!/^\d{11}$/.test(s)) return false;
    if (/^(\d)\1{10}$/.test(s)) return false;
    var soma = 0;
    for (var i = 0; i < 9; i++) soma += Number(s[i]) * (10 - i);
    var resto = (soma * 10) % 11;
    if (resto === 10) resto = 0;
    if (resto !== Number(s[9])) return false;

    soma = 0;
    for (var j = 0; j < 10; j++) soma += Number(s[j]) * (11 - j);
    resto = (soma * 10) % 11;
    if (resto === 10) resto = 0;
    return resto === Number(s[10]);
  }

  function calcularDigitoChaveNFe(chave43) {
    var s = String(chave43 || "").replace(/\D/g, "");
    if (s.length !== 43) return "";
    var soma = 0;
    var peso = 2;
    for (var i = s.length - 1; i >= 0; i--) {
      soma += Number(s[i]) * peso;
      peso = peso === 9 ? 2 : peso + 1;
    }
    var resto = soma % 11;
    return (resto === 0 || resto === 1) ? "0" : String(11 - resto);
  }

  function formatarDecimal(valor, casas) {
    return (Number(valor) || 0).toFixed(casas);
  }

  function montarPayloadFocusNFCe(venda, loja, produtosMap) {
    var mapaFormas = {
      dinheiro: "01",
      credito: "03",
      debito: "04",
      fiado: "05",
      pix: "17"
    };

    var cnpjLimpo = String((loja && loja.cnpj) || "").replace(/\D/g, "");
    var ieLimpa = String((loja && loja.inscricaoEstadual) || "").replace(/\D/g, "");
    var itensOrig = Array.isArray(venda && venda.itens) ? venda.itens : [];
    var subtotalCents = Math.max(0, Math.round(Number(venda && venda.subtotalCents) || calcularSubtotal(itensOrig)));
    var descontoTotal = Math.max(0, Math.min(subtotalCents, Math.round(Number(venda && venda.descontoCents) || 0)));

    var descontoDistribuido = 0;
    var items = itensOrig.map(function (it, idx) {
      var prod = (produtosMap && produtosMap[it.produtoId]) || {};
      var qtd = Number(it.qtd) || 0;
      var precoCents = Math.round(Number(it.precoCents) || 0);
      var brutoCents = Math.round(qtd * precoCents);
      var descItem = 0;
      if (descontoTotal > 0 && subtotalCents > 0) {
        if (idx === itensOrig.length - 1) {
          descItem = descontoTotal - descontoDistribuido;
        } else {
          descItem = Math.round((brutoCents * descontoTotal) / subtotalCents);
          descontoDistribuido += descItem;
        }
      }

      var itemObj = {
        numero_item: idx + 1,
        codigo_produto: String(it.produtoId || idx + 1),
        descricao: String(it.nome || "PRODUTO").slice(0, 120),
        ncm: String(it.ncm || prod.ncm || ""),
        cfop: String(it.cfop || prod.cfop || "5102"),
        unidade_comercial: String(it.unidade || "un").toUpperCase(),
        quantidade_comercial: formatarDecimal(qtd, it.unidade === "kg" ? 3 : 2),
        valor_unitario_comercial: formatarDecimal(precoCents / 100, 2),
        valor_bruto: formatarDecimal(brutoCents / 100, 2),
        icms_origem: String(it.origem || prod.origem || "0"),
        icms_situacao_tributaria: String(it.csosn || prod.csosn || "102")
      };
      if (descItem > 0) {
        itemObj.valor_desconto = formatarDecimal(descItem / 100, 2);
      }
      return itemObj;
    });

    var formas = (Array.isArray(venda && venda.pagamentos) ? venda.pagamentos : []).map(function (p) {
      return {
        forma_pagamento: mapaFormas[p.forma] || "99",
        valor_pagamento: formatarDecimal((Number(p.valorCents) || 0) / 100, 2)
      };
    });

    var payload = {
      cnpj_emitente: cnpjLimpo,
      inscricao_estadual_emitente: ieLimpa,
      data_emissao: (venda && venda.data) || new Date().toISOString(),
      modalidade_frete: "9",
      local_destino: "1",
      presenca_comprador: "1",
      natureza_operacao: "VENDA AO CONSUMIDOR",
      items: items,
      formas_pagamento: formas
    };

    if (venda && venda.trocoCents > 0) {
      payload.valor_troco = formatarDecimal(venda.trocoCents / 100, 2);
    }

    var cpfLimpo = String((venda && venda.cpfNota) || "").replace(/\D/g, "");
    if (cpfLimpo && validarCPF(cpfLimpo)) {
      payload.cpf_destinatario = cpfLimpo;
    }

    return payload;
  }

  function validarEAN(codigo) {
    var s = String(codigo || "").replace(/\D/g, "");
    if ([8, 12, 13, 14].indexOf(s.length) === -1) return false;
    var soma = 0;
    var peso = 3;
    for (var i = s.length - 2; i >= 0; i--) {
      soma += Number(s[i]) * peso;
      peso = peso === 3 ? 1 : 3;
    }
    var dv = (10 - (soma % 10)) % 10;
    return dv === Number(s[s.length - 1]);
  }

  function validarCNPJ(cnpj) {
    var s = String(cnpj || "").replace(/\D/g, "");
    if (!/^\d{14}$/.test(s)) return false;
    if (/^(\d)\1{13}$/.test(s)) return false;
    var calc = function (pesos) {
      var soma = 0;
      for (var i = 0; i < pesos.length; i++) soma += Number(s[i]) * pesos[i];
      var r = soma % 11;
      return r < 2 ? 0 : 11 - r;
    };
    if (calc([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) !== Number(s[12])) return false;
    return calc([6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(s[13]);
  }

  function formatarCNPJ(cnpj) {
    var s = String(cnpj || "").replace(/\D/g, "");
    if (s.length !== 14) return String(cnpj || "");
    return s.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  }

  var STORES_BACKUP = ["produtos", "clientes", "fiadoMovs", "fornecedores", "entradas", "vendas", "caixas", "config"];

  function validarBackupDados(payload) {
    var erroMsg = "Arquivo de backup inválido ou incompatível com o MercaFácil.";
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return { valido: false, erro: erroMsg };
    }
    if (payload.sistema !== "MercaFacil" || !payload.dados || typeof payload.dados !== "object" || Array.isArray(payload.dados)) {
      return { valido: false, erro: erroMsg };
    }
    var dados = payload.dados;
    var algumaConhecida = false;
    for (var i = 0; i < STORES_BACKUP.length; i++) {
      var st = STORES_BACKUP[i];
      if (Object.prototype.hasOwnProperty.call(dados, st)) {
        algumaConhecida = true;
        if (!Array.isArray(dados[st])) {
          return { valido: false, erro: erroMsg };
        }
      }
    }
    if (!algumaConhecida) {
      return { valido: false, erro: erroMsg };
    }
    return {
      valido: true,
      resumo: {
        produtos: Array.isArray(dados.produtos) ? dados.produtos.length : 0,
        clientes: Array.isArray(dados.clientes) ? dados.clientes.length : 0,
        vendas: Array.isArray(dados.vendas) ? dados.vendas.length : 0,
        fornecedores: Array.isArray(dados.fornecedores) ? dados.fornecedores.length : 0,
        caixas: Array.isArray(dados.caixas) ? dados.caixas.length : 0
      }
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
    agregarRelatorio: agregarRelatorio,
    validarNCM: validarNCM,
    validarCFOP: validarCFOP,
    validarCSOSN: validarCSOSN,
    validarCPF: validarCPF,
    validarEAN: validarEAN,
    validarCNPJ: validarCNPJ,
    formatarCNPJ: formatarCNPJ,
    validarBackupDados: validarBackupDados,
    calcularDigitoChaveNFe: calcularDigitoChaveNFe,
    montarPayloadFocusNFCe: montarPayloadFocusNFCe
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
