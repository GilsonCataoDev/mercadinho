(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  MF.paginas = MF.paginas || {};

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

  function toast(msg, tipo) {
    var stack = document.getElementById("toast-stack");
    if (!stack) return;
    var item = el("div", { class: "toast " + (tipo || "ok"), text: msg });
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

    var btnFechar = el("button", { class: "btn btn-sm", type: "button", text: "Fechar (Esc)" });
    btnFechar.addEventListener("click", fecharModal);

    var cardClass = "modal-card" + (extraClass ? (" " + extraClass) : "");
    var card = el("div", { class: cardClass }, [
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
    toast: toast,
    abrirModal: abrirModal,
    fecharModal: fecharModal,
    formatarDataHora: formatarDataHora,
    formatarData: formatarData,
    hojeISO: hojeISO,
    exportarCSV: exportarCSV
  };
})();
