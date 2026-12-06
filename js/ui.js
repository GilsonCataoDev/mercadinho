(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

  var ICONES_SVG = {
    pdv: '<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M6 20h12M8 8h4M8 12h8M15 8h1"/>',
    caixa: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h2M13 15h4"/>',
    produtos: '<path d="M12 2L3 7v10l9 5 9-5V7l-9-5z"/><path d="M3 7l9 5 9-5M12 22V12"/>',
    estoque: '<path d="M4 20h16V8l-8-4-8 4v12z"/><path d="M9 20v-6h6v6M9 10h6"/>',
    fornecedores: '<rect x="1" y="6" width="14" height="11" rx="1"/><path d="M15 9h4l3 3v5h-7V9z"/><circle cx="6.5" cy="18.5" r="2"/><circle cx="17.5" cy="18.5" r="2"/>',
    fiado: '<path d="M4 4h12a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2V4z"/><path d="M8 9h6M8 13h4"/>',
    notas: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    relatorios: '<path d="M4 20h16"/><rect x="6" y="12" width="3" height="6" rx="0.5"/><rect x="11" y="8" width="3" height="10" rx="0.5"/><rect x="16" y="4" width="3" height="14" rx="0.5"/>',
    config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c0 .69.4 1.32 1.03 1.59.15.06.31.1.48.1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    barcode: '<path d="M3 5v14M7 5v14M10 5v14M14 5v14M17 5v14M21 5v14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    printer: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.5"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    sparkles: '<path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>'
  };

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "class") node.className = attrs[k];
        else if (k === "text") node.textContent = attrs[k];
        else if (k === "html") node.innerHTML = attrs[k];
        else if (k.indexOf("on") === 0 && typeof attrs[k] === "function") {
          node.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
        } else if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== false) {
          node.setAttribute(k, attrs[k] === true ? "" : String(attrs[k]));
        }
      });
    }
    if (Array.isArray(children)) {
      children.forEach(function (c) {
        if (c === null || c === undefined) return;
        if (typeof c === "string") node.appendChild(document.createTextNode(c));
        else node.appendChild(c);
      });
    }
    return node;
  }

  function icone(nome, attrs) {
    var path = ICONES_SVG[nome] || ICONES_SVG.tag;
    var spanAttrs = Object.assign({ "aria-hidden": "true" }, attrs || {});
    spanAttrs.class = "icon" + (spanAttrs.class ? (" " + spanAttrs.class) : "");
    spanAttrs.html = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + "</svg>";
    return el("span", spanAttrs);
  }

  function estadoVazio(opcoes) {
    var cfg = opcoes || {};
    var filhos = [
      el("div", { class: "empty-state-icon" }, [icone(cfg.icone || "produtos", { class: "icon-lg" })]),
      el("div", { class: "empty-state-title", text: cfg.titulo || "Nada por aqui ainda" })
    ];
    if (cfg.texto) {
      filhos.push(el("p", { class: "empty-state-text", text: cfg.texto }));
    }
    if (cfg.acao) {
      filhos.push(el("div", { class: "empty-state-actions" }, [cfg.acao]));
    }
    return el("div", { class: "empty-state" + (cfg.compacto ? " empty-state-compact" : "") }, filhos);
  }

  function toast(msg, tipo) {
    var stack = document.getElementById("toast-stack");
    if (!stack) return;
    var t = tipo || "ok";
    var icNome = t === "ok" ? "check" : "alert";
    var item = el("div", { class: "toast " + t }, [
      icone(icNome, { class: "toast-icon" }),
      el("span", { class: "toast-msg", text: msg })
    ]);
    stack.appendChild(item);
    setTimeout(function () {
      if (item.parentNode) item.parentNode.removeChild(item);
    }, 3600);
  }

  function fecharModal() {
    var root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
  }

  function abrirModal(titulo, corpoNode, extraClass) {
    var root = document.getElementById("modal-root");
    if (!root) return;
    root.innerHTML = "";

    var btnFechar = el("button", { class: "btn btn-sm modal-close", type: "button", title: "Fechar (Esc)" }, [
      icone("close"),
      el("kbd", { class: "kbd", text: "Esc" })
    ]);
    btnFechar.addEventListener("click", fecharModal);

    var cardClass = "modal-card" + (extraClass ? (" " + extraClass) : "");
    var card = el("div", { class: cardClass, role: "dialog", "aria-modal": "true", "aria-label": titulo }, [
      el("div", { class: "modal-head" }, [
        el("h3", { text: titulo }),
        btnFechar
      ]),
      corpoNode
    ]);

    var backdrop = el("div", { class: "modal-backdrop" }, [card]);
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) fecharModal();
    });

    root.appendChild(backdrop);
  }

  function formatarDataHora(iso) {
    if (!iso) return "-";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString("pt-BR");
  }

  function formatarData(iso) {
    if (!iso) return "-";
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      var p = iso.split("-");
      return p[2] + "/" + p[1] + "/" + p[0];
    }
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("pt-BR");
  }

  function hojeISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var dia = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + dia;
  }

  function exportarCSV(nomeArquivo, cabecalhos, linhas) {
    var escapar = function (val) {
      var s = String(val === null || val === undefined ? "" : val).replace(/"/g, '""');
      return '"' + s + '"';
    };
    var conteudo = [cabecalhos.map(escapar).join(";")]
      .concat(linhas.map(function (l) { return l.map(escapar).join(";"); }))
      .join("\r\n");

    var blob = new Blob(["\uFEFF" + conteudo], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = nomeArquivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  MF.ui = {
    el: el,
    icone: icone,
    estadoVazio: estadoVazio,
    toast: toast,
    abrirModal: abrirModal,
    fecharModal: fecharModal,
    formatarDataHora: formatarDataHora,
    formatarData: formatarData,
    hojeISO: hojeISO,
    exportarCSV: exportarCSV
  };
})();
