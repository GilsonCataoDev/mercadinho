(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  var TEMA_KEY = "mercafacil_tema";

  function aplicarTema(tema) {
    document.documentElement.setAttribute("data-theme", tema);
    try { localStorage.setItem(TEMA_KEY, tema); } catch (_) {}
  }

  function iniciarTema() {
    var salvo = "light";
    try { salvo = localStorage.getItem(TEMA_KEY) || "light"; } catch (_) {}
    aplicarTema(salvo);

    var btn = document.getElementById("btn-tema");
    if (btn) {
      btn.addEventListener("click", function () {
        var atual = document.documentElement.getAttribute("data-theme");
        aplicarTema(atual === "dark" ? "light" : "dark");
      });
    }
  }

  async function atualizarCabecalho() {
    if (!MF.db) return;
    try {
      var loja = await MF.db.getConfig("loja");
      var topStore = document.getElementById("top-store-name");
      if (topStore) {
        topStore.textContent = (loja && loja.nome) ? loja.nome : "Mercadinho do Bairro";
      }

      var caixaAberto = await MF.db.getCaixaAberto();
      var topCaixa = document.getElementById("top-caixa-status");
      if (topCaixa) {
        topCaixa.className = "pill " + (caixaAberto ? "pill-ok" : "pill-danger");
        topCaixa.textContent = caixaAberto
          ? "Caixa Aberto (#" + caixaAberto.id + ")"
          : "Caixa Fechado";
      }

      var produtos = await MF.db.listarAtivos("produtos");
      var hoje = MF.ui.hojeISO();
      var baixoCount = 0;
      var valCount = 0;

      produtos.forEach(function (p) {
        if (MF.nucleo.estoqueBaixo(p)) baixoCount++;
        var sv = MF.nucleo.statusValidade(p.validade, hoje);
        if (sv === "vence" || sv === "vencido") valCount++;
      });

      var topEst = document.getElementById("top-alerta-estoque");
      if (topEst) {
        topEst.className = "pill " + (baixoCount > 0 ? "pill-warn" : "");
        topEst.textContent = "Estoque baixo: " + baixoCount;
      }

      var topVal = document.getElementById("top-alerta-validade");
      if (topVal) {
        topVal.className = "pill " + (valCount > 0 ? "pill-danger" : "");
        topVal.textContent = "Validade: " + valCount;
      }

      var topFiscal = document.getElementById("top-fiscal-status");
      if (topFiscal && MF.fiscal) {
        var st = await MF.fiscal.obterStatus();
        if (!st.online) {
          topFiscal.className = "pill pill-danger";
          topFiscal.textContent = "NFC-e: Offline";
        } else if (st.ambiente === "producao") {
          topFiscal.className = "pill pill-ok";
          topFiscal.textContent = "NFC-e: Produção";
        } else if (st.ambiente === "homologacao") {
          topFiscal.className = "pill pill-warn";
          topFiscal.textContent = "NFC-e: Homologação";
        } else {
          topFiscal.className = "pill pill-warn";
          topFiscal.textContent = "NFC-e: Simulação";
        }
      }
    } catch (err) {
      console.error("Erro ao atualizar cabeçalho:", err);
    }
  }

  function rotaAtual() {
    var h = (window.location.hash || "#pdv").replace(/^#/, "");
    return MF.paginas[h] ? h : "pdv";
  }

  async function navegar() {
    var rota = rotaAtual();
    document.querySelectorAll(".nav-link").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-route") === rota);
    });

    var container = document.getElementById("app-content");
    if (!container) return;

    await atualizarCabecalho();

    var pagina = MF.paginas[rota];
    if (pagina && typeof pagina.render === "function") {
      container.innerHTML = "";
      await pagina.render(container);
    } else {
      container.innerHTML = '<div class="card"><h3>Módulo em construção</h3><p class="muted">Rota: ' + rota + "</p></div>";
    }
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      MF.ui.fecharModal();
    }
  });

  document.addEventListener("DOMContentLoaded", async function () {
    iniciarTema();
    if (MF.db && typeof MF.db.abrir === "function") {
      await MF.db.abrir();
    }
    window.addEventListener("hashchange", navegar);
    await navegar();
  });

  MF.app = {
    navegar: navegar,
    atualizarCabecalho: atualizarCabecalho
  };
})();
