(function (root) {
  "use strict";

  var MF = root.MF = root.MF || {};

  function decodificarXml(txt) {
    return String(txt || "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
  }

  function pegarBloco(xml, tag) {
    var re = new RegExp("<(?:\\w+:)?" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:\\w+:)?" + tag + ">", "i");
    var m = re.exec(xml);
    return m ? m[1] : "";
  }

  function pegarTag(xml, tag) {
    var val = pegarBloco(xml, tag);
    return decodificarXml(val.replace(/<[^>]+>/g, "").trim());
  }

  function pegarBlocos(xml, tag) {
    var re = new RegExp("<(?:\\w+:)?" + tag + "(?:\\s[^>]*)?>[\\s\\S]*?<\\/(?:\\w+:)?" + tag + ">", "gi");
    var res = [];
    var m;
    while ((m = re.exec(xml)) !== null) {
      res.push(m[0]);
    }
    return res;
  }

  function eanValido(cod) {
    var s = String(cod || "").trim();
    if (!s || /sem\s*gtin/i.test(s)) return false;
    return /^\d{8,14}$/.test(s) && !/^0+$/.test(s);
  }

  function num(val) {
    var n = parseFloat(String(val || "0").replace(",", "."));
    return isNaN(n) ? 0 : n;
  }

  function inferirCategoria(nome) {
    var t = String(nome || "").toLowerCase();
    if (/(cerveja|chopp|refrigerante|coca|guarana|suco|agua mineral|energetico)/.test(t)) return "Bebidas";
    if (/(leite|iogurte|queijo|manteiga|margarina|requeijao)/.test(t)) return "Laticínios";
    if (/(detergente|sabao|amaciante|desinfetante|agua sanitaria)/.test(t)) return "Limpeza";
    if (/(sabonete|shampoo|creme dental|papel higienico)/.test(t)) return "Higiene";
    if (/(biscoito|bolacha|chocolate|achocolatado)/.test(t)) return "Biscoitos";
    return "Mercearia";
  }

  function formatarTelefoneSimples(tel) {
    var s = String(tel || "").replace(/\D/g, "");
    if (s.length === 10) return s.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
    if (s.length === 11) return s.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
    return String(tel || "").trim();
  }

  function formatarCNPJSafe(cnpjLimpo) {
    if (MF.nucleo && typeof MF.nucleo.formatarCNPJ === "function") {
      return MF.nucleo.formatarCNPJ(cnpjLimpo);
    }
    return cnpjLimpo.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  }

  function parseNFeXML(xmlBruto) {
    var xml = String(xmlBruto || "").replace(/^\uFEFF/, "").trim();
    if (!xml || xml.indexOf("<infNFe") === -1) {
      throw new Error("Arquivo inválido: não contém estrutura de NF-e (<infNFe>).");
    }

    var chaveMatch = xml.match(/Id=["']NFe(\d{44})["']/i);
    var chave = chaveMatch ? chaveMatch[1] : pegarTag(xml, "chNFe");

    var ideXml = pegarBloco(xml, "ide");
    var numero = pegarTag(ideXml, "nNF");
    var serie = pegarTag(ideXml, "serie") || "1";
    var dataEmissao = pegarTag(ideXml, "dhEmi") || pegarTag(ideXml, "dEmi") || new Date().toISOString();

    var totalXml = pegarBloco(xml, "total");
    var vNF = num(pegarTag(totalXml, "vNF"));

    var emitXml = pegarBloco(xml, "emit");
    var cnpjLimpo = pegarTag(emitXml, "CNPJ").replace(/\D/g, "");
    var razaoSocial = pegarTag(emitXml, "xNome");
    var nomeFantasia = pegarTag(emitXml, "xFant");
    var endXml = pegarBloco(emitXml, "enderEmit");
    var lgr = pegarTag(endXml, "xLgr");
    var nro = pegarTag(endXml, "nro");
    var bairro = pegarTag(endXml, "xBairro");
    var mun = pegarTag(endXml, "xMun");
    var uf = pegarTag(endXml, "UF");
    var endereco = [lgr + (nro ? ", " + nro : ""), bairro, mun + (uf ? "/" + uf : "")]
      .filter(function (p) { return p && p.trim(); })
      .join(" - ");
    var telefone = formatarTelefoneSimples(pegarTag(endXml, "fone"));

    var dets = pegarBlocos(xml, "det");
    if (!dets.length) {
      throw new Error("Nenhum item (<det>) encontrado nesta NF-e.");
    }

    var cfopsSt = ["5401", "5403", "5405", "6401", "6403", "6404"];
    var itens = dets.map(function (detXml, idx) {
      var prodXml = pegarBloco(detXml, "prod");
      var impXml = pegarBloco(detXml, "imposto");

      var cProd = pegarTag(prodXml, "cProd") || String(idx + 1);
      var cEAN = pegarTag(prodXml, "cEAN");
      var cEANTrib = pegarTag(prodXml, "cEANTrib");
      var codigoBarras = eanValido(cEANTrib) ? cEANTrib : (eanValido(cEAN) ? cEAN : "");

      var nome = pegarTag(prodXml, "xProd") || ("Produto " + (idx + 1));
      var ncm = pegarTag(prodXml, "NCM").replace(/\D/g, "").slice(0, 8);
      var cfopEntrada = pegarTag(prodXml, "CFOP").replace(/\D/g, "");

      var uCom = (pegarTag(prodXml, "uCom") || "UN").toUpperCase();
      var qCom = num(pegarTag(prodXml, "qCom")) || 1;
      var qTrib = num(pegarTag(prodXml, "qTrib"));

      var fatorSugerido = 1;
      if (qTrib > qCom && qCom > 0) {
        var razao = qTrib / qCom;
        var arred = Math.round(razao);
        if (arred >= 2 && Math.abs(razao - arred) < 0.001) {
          fatorSugerido = arred;
        }
      }

      var vProd = num(pegarTag(prodXml, "vProd"));
      var vDesc = num(pegarTag(prodXml, "vDesc"));
      var vFrete = num(pegarTag(prodXml, "vFrete"));
      var vOutro = num(pegarTag(prodXml, "vOutro"));
      var vIPI = num(pegarTag(impXml, "vIPI"));
      var vICMSST = num(pegarTag(impXml, "vICMSST"));

      var valorTotalItemCents = Math.max(0, Math.round((vProd - vDesc + vIPI + vICMSST + vFrete + vOutro) * 100));

      var temTagST = /<(?:ICMS60|ICMSSN500|ICMS10|ICMS70)\b/i.test(impXml);
      var temST = cfopsSt.indexOf(cfopEntrada) !== -1 || vICMSST > 0 || temTagST;
      var origem = pegarTag(impXml, "orig") || "0";

      return {
        codigoFornecedor: cProd,
        codigoBarras: codigoBarras,
        nome: nome,
        categoriaSugerida: inferirCategoria(nome),
        ncm: ncm,
        cfopEntrada: cfopEntrada,
        cfopSaida: temST ? "5405" : "5102",
        csosnSaida: temST ? "500" : "102",
        origem: origem,
        temST: temST,
        unidadeXml: uCom,
        unidadeSugerida: uCom === "KG" ? "kg" : "un",
        qtdXml: qCom,
        qtdTrib: qTrib,
        fatorSugerido: fatorSugerido,
        valorTotalItemCents: valorTotalItemCents
      };
    });

    return {
      nota: {
        chave: chave,
        numero: numero,
        serie: serie,
        dataEmissao: dataEmissao,
        totalCents: Math.round(vNF * 100)
      },
      fornecedor: {
        cnpjLimpo: cnpjLimpo,
        cnpj: cnpjLimpo.length === 14 ? formatarCNPJSafe(cnpjLimpo) : cnpjLimpo,
        razaoSocial: razaoSocial,
        nomeFantasia: nomeFantasia,
        nome: nomeFantasia || razaoSocial || "Fornecedor XML",
        telefone: telefone,
        endereco: endereco
      },
      itens: itens
    };
  }

  function sugerirPrecoVenda(custoCents, margemPct) {
    var c = Math.max(0, Math.round(Number(custoCents) || 0));
    var m = Number(margemPct) || 0;
    return Math.round(c * (1 + m / 100));
  }

  MF.nfeXml = {
    parseNFeXML: parseNFeXML,
    sugerirPrecoVenda: sugerirPrecoVenda
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
