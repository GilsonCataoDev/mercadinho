(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  var TEMA_KEY = "mercafacil_tema";
  var SIDEBAR_KEY = "mercafacil_sidebar";

  function atualizarBotaoTema(tema) {
    var btn = document.getElementById("btn-tema");
    if (!btn) return;
    btn.innerHTML = "";
    if (MF.ui && MF.ui.icone) {
      btn.appendChild(MF.ui.icone(tema === "dark" ? "moon" : "sun", { class: "icon-sm" }));
    }
    btn.appendChild(document.createTextNode(tema === "dark" ? "Escuro" : "Claro"));
  }

  function aplicarTema(tema) {
    document.documentElement.setAttribute("data-theme", tema);
    try { localStorage.setItem(TEMA_KEY, tema); } catch (_) {}
    atualizarBotaoTema(tema);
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

  function aplicarSidebar(colapsada) {
    var shell = document.getElementById("app-shell");
    var btn = document.getElementById("btn-toggle-sidebar");
    if (shell) shell.classList.toggle("sidebar-collapsed", Boolean(colapsada));
    if (btn) btn.setAttribute("aria-expanded", colapsada ? "false" : "true");
    try { localStorage.setItem(SIDEBAR_KEY, colapsada ? "collapsed" : "expanded"); } catch (_) {}
  }

  function iniciarSidebar() {
    var salvo = "expanded";
    try { salvo = localStorage.getItem(SIDEBAR_KEY) || "expanded"; } catch (_) {}
    aplicarSidebar(salvo === "collapsed");

    var btn = document.getElementById("btn-toggle-sidebar");
    if (btn) {
      btn.addEventListener("click", function () {
        var shell = document.getElementById("app-shell");
        var atual = shell && shell.classList.contains("sidebar-collapsed");
        aplicarSidebar(!atual);
      });
    }
  }

  function definirPill(elNode, cls, texto) {
    if (!elNode) return;
    elNode.className = "pill" + (cls ? (" " + cls) : "");
    elNode.innerHTML = "";
    var dot = document.createElement("span");
    dot.className = "status-dot";
    dot.setAttribute("aria-hidden", "true");
    elNode.appendChild(dot);
    elNode.appendChild(document.createTextNode(texto));
  }

  function definirNavBadge(id, texto, tipo, pontoQuandoColapsado) {
    var b = document.getElementById(id);
    if (!b) return;
    if (!texto) {
      b.hidden = true;
      b.textContent = "";
      b.className = "nav-badge";
      return;
    }
    b.hidden = false;
    b.textContent = texto;
    b.className = "nav-badge" +
      (tipo ? (" nav-badge-" + tipo) : "") +
      (pontoQuandoColapsado ? " nav-badge-dot-collapsed" : "");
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
      definirPill(
        document.getElementById("top-caixa-status"),
        caixaAberto ? "pill-ok" : "pill-danger",
        caixaAberto ? "Caixa Aberto (#" + caixaAberto.id + ")" : "Caixa Fechado"
      );
      definirNavBadge(
        "nav-badge-caixa",
        caixaAberto ? "Aberto" : "Fechado",
        caixaAberto ? "ok" : "danger",
        true
      );

      var produtos = await MF.db.listarAtivos("produtos");
      var hoje = MF.ui.hojeISO();
      var baixoCount = 0;
      var valCount = 0;
      var estoqueAlertasUnicos = 0;

      produtos.forEach(function (p) {
        var b = MF.nucleo.estoqueBaixo(p);
        var sv = MF.nucleo.statusValidade(p.validade, hoje);
        var temVal = (sv === "vence" || sv === "vencido");
        if (b) baixoCount++;
        if (temVal) valCount++;
        if (b || temVal) estoqueAlertasUnicos++;
      });

      definirPill(
        document.getElementById("top-alerta-estoque"),
        baixoCount > 0 ? "pill-warn" : "",
        "Estoque baixo: " + baixoCount
      );
      definirPill(
        document.getElementById("top-alerta-validade"),
        valCount > 0 ? "pill-danger" : "",
        "Validade: " + valCount
      );
      definirNavBadge(
        "nav-badge-estoque",
        estoqueAlertasUnicos > 0 ? String(estoqueAlertasUnicos) : "",
        valCount > 0 ? "danger" : "warn",
        false
      );

      var clientes = await MF.db.listar("clientes");
      var fiadoAbertoCount = clientes.filter(function (c) {
        return (c.saldoDevedorCents || 0) > 0;
      }).length;
      definirNavBadge(
        "nav-badge-fiado",
        fiadoAbertoCount > 0 ? String(fiadoAbertoCount) : "",
        "warn",
        false
      );

      var vendas = await MF.db.listar("vendas");
      var notasPendCount = vendas.filter(function (v) {
        return v.nfce && (v.nfce.status === "pendente_contingencia" || v.nfce.status === "rejeitada");
      }).length;
      definirNavBadge(
        "nav-badge-notas",
        notasPendCount > 0 ? String(notasPendCount) : "",
        "warn",
        false
      );

      var topFiscal = document.getElementById("top-fiscal-status");
      if (topFiscal && MF.fiscal) {
        var st = await MF.fiscal.obterStatus();
        if (!st.online) {
          definirPill(topFiscal, "pill-danger", "NFC-e: Offline");
        } else if (st.ambiente === "producao") {
          definirPill(topFiscal, "pill-ok", "NFC-e: Produção");
        } else if (st.ambiente === "homologacao") {
          definirPill(topFiscal, "pill-warn", "NFC-e: Homologação");
        } else {
          definirPill(topFiscal, "pill-warn", "NFC-e: Simulação");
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
    iniciarSidebar();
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
