(function () {
  "use strict";

  var MF = window.MF = window.MF || {};

  async function obterStatus() {
    try {
      var resp = await fetch("/api/fiscal/status", { cache: "no-store" });
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      return await resp.json();
    } catch (err) {
      return {
        online: false,
        ambiente: "offline",
        erro: err.message || "Serviço fiscal local não encontrado"
      };
    }
  }

  async function emitirVenda(venda, loja, produtosLista) {
    var produtosMap = {};
    (produtosLista || []).forEach(function (p) {
      produtosMap[p.id] = p;
    });

    var payload = MF.nucleo.montarPayloadFocusNFCe(venda, loja, produtosMap);
    var ref = (venda.nfce && venda.nfce.ref) ? venda.nfce.ref : ("mf-venda-" + venda.id + "-" + Date.now());

    try {
      var resp = await fetch("/api/fiscal/nfce/emitir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ref: ref,
          uf: (loja && loja.uf) || "SP",
          payload: payload
        })
      });
      var data = await resp.json();
      if (resp.status === 503 || data.contingencia) {
        return {
          ref: ref,
          status: "pendente_contingencia",
          mensagemSefaz: data.motivo || "Serviço fiscal indisponível; emitida em contingência.",
          tentativaEm: new Date().toISOString()
        };
      }
      if (!resp.ok || data.status === "erro_validacao" || data.status === "rejeitada") {
        return {
          ref: ref,
          status: "rejeitada",
          statusSefaz: data.status_sefaz || String(resp.status),
          mensagemSefaz: data.mensagem_sefaz || data.erro || "Falha na validação fiscal.",
          tentativaEm: new Date().toISOString()
        };
      }
      return {
        ref: ref,
        status: data.status === "autorizado" ? "autorizada" : (data.status || "autorizada"),
        ambiente: data.ambiente || "simulacao",
        numero: data.numero,
        serie: data.serie || 1,
        chave: data.chave_nfe,
        protocolo: data.protocolo,
        qrcodeUrl: data.qrcode_url,
        statusSefaz: data.status_sefaz || "100",
        mensagemSefaz: data.mensagem_sefaz || "Autorizado o uso da NFC-e",
        emitidaEm: data.data_emissao || new Date().toISOString()
      };
    } catch (err) {
      return {
        ref: ref,
        status: "pendente_contingencia",
        mensagemSefaz: "Sem conexão com o serviço fiscal local (" + (err.message || "offline") + ").",
        tentativaEm: new Date().toISOString()
      };
    }
  }

  async function cancelarNota(venda, justificativa) {
    if (!venda || !venda.nfce || !venda.nfce.ref) {
      return { ok: false, erro: "Referência fiscal da nota não encontrada." };
    }
    try {
      var resp = await fetch("/api/fiscal/nfce/cancelar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ref: venda.nfce.ref,
          justificativa: justificativa
        })
      });
      var data = await resp.json();
      if (!resp.ok) {
        return { ok: false, erro: data.erro || data.mensagem_sefaz || "Erro ao cancelar NFC-e." };
      }
      return {
        ok: true,
        protocoloCancelamento: data.numero_protocolo || "",
        mensagemSefaz: data.mensagem_sefaz || "Cancelada"
      };
    } catch (err) {
      return { ok: false, erro: "Falha de comunicação ao cancelar NFC-e: " + err.message };
    }
  }

  function urlXml(ref) {
    return "/api/fiscal/nfce/" + encodeURIComponent(ref) + "/xml";
  }

  async function buscarEAN(codigo) {
    var limpo = String(codigo || "").replace(/\D/g, "");
    if (!limpo) {
      return { encontrado: false, erro: "Informe um código de barras." };
    }
    try {
      var resp = await fetch("/api/catalogo/ean/" + encodeURIComponent(limpo), { cache: "no-store" });
      var data = await resp.json();
      if (!resp.ok || !data.encontrado) {
        return {
          encontrado: false,
          erro: data.erro || "Produto não encontrado nas bases consultadas."
        };
      }
      return data;
    } catch (err) {
      return {
        encontrado: false,
        erro: "Serviço local offline para consulta de código de barras."
      };
    }
  }

  async function buscarCNPJ(cnpj) {
    var limpo = String(cnpj || "").replace(/\D/g, "");
    if (!limpo) {
      return { encontrado: false, erro: "Informe um CNPJ." };
    }
    try {
      var resp = await fetch("/api/catalogo/cnpj/" + encodeURIComponent(limpo), { cache: "no-store" });
      var data = await resp.json();
      if (!resp.ok || !data.encontrado) {
        return {
          encontrado: false,
          erro: data.erro || "CNPJ não encontrado."
        };
      }
      return data;
    } catch (err) {
      return {
        encontrado: false,
        erro: "Serviço local offline para consulta de CNPJ."
      };
    }
  }

  MF.fiscal = {
    obterStatus: obterStatus,
    emitirVenda: emitirVenda,
    cancelarNota: cancelarNota,
    urlXml: urlXml,
    buscarEAN: buscarEAN,
    buscarCNPJ: buscarCNPJ
  };
})();
