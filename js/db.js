(function () {
  "use strict";

  var MF = window.MF = window.MF || {};
  var DB_NAME = "mercafacil";
  var DB_VERSION = 1;
  var dbInstance = null;

  function abrir() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains("produtos")) {
          var prod = db.createObjectStore("produtos", { keyPath: "id", autoIncrement: true });
          prod.createIndex("codigoBarras", "codigoBarras", { unique: false });
          prod.createIndex("nome", "nome", { unique: false });
        }
        if (!db.objectStoreNames.contains("clientes")) {
          db.createObjectStore("clientes", { keyPath: "id", autoIncrement: true });
        }
        if (!db.objectStoreNames.contains("fiadoMovs")) {
          var fm = db.createObjectStore("fiadoMovs", { keyPath: "id", autoIncrement: true });
          fm.createIndex("clienteId", "clienteId", { unique: false });
        }
        if (!db.objectStoreNames.contains("fornecedores")) {
          db.createObjectStore("fornecedores", { keyPath: "id", autoIncrement: true });
        }
        if (!db.objectStoreNames.contains("entradas")) {
          db.createObjectStore("entradas", { keyPath: "id", autoIncrement: true });
        }
        if (!db.objectStoreNames.contains("vendas")) {
          var vd = db.createObjectStore("vendas", { keyPath: "id", autoIncrement: true });
          vd.createIndex("data", "data", { unique: false });
          vd.createIndex("caixaId", "caixaId", { unique: false });
        }
        if (!db.objectStoreNames.contains("caixas")) {
          db.createObjectStore("caixas", { keyPath: "id", autoIncrement: true });
        }
        if (!db.objectStoreNames.contains("config")) {
          db.createObjectStore("config", { keyPath: "chave" });
        }
      };

      req.onsuccess = function (e) {
        dbInstance = e.target.result;
        resolve(dbInstance);
      };
      req.onerror = function (e) {
        reject(e.target.error);
      };
    });
  }

  function reqToPromise(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  async function listar(storeName) {
    var db = await abrir();
    var tx = db.transaction(storeName, "readonly");
    return reqToPromise(tx.objectStore(storeName).getAll());
  }

  async function listarAtivos(storeName) {
    var todos = await listar(storeName);
    return todos.filter(function (item) { return item.ativo !== false; });
  }

  async function obter(storeName, id) {
    var db = await abrir();
    var tx = db.transaction(storeName, "readonly");
    return reqToPromise(tx.objectStore(storeName).get(id));
  }

  async function salvar(storeName, obj) {
    var db = await abrir();
    var tx = db.transaction(storeName, "readwrite");
    return reqToPromise(tx.objectStore(storeName).put(obj));
  }

  async function adicionar(storeName, obj) {
    var db = await abrir();
    var tx = db.transaction(storeName, "readwrite");
    return reqToPromise(tx.objectStore(storeName).add(obj));
  }

  async function getConfig(chave) {
    var reg = await obter("config", chave);
    return reg ? reg.valor : null;
  }

  async function setConfig(chave, valor) {
    return salvar("config", { chave: chave, valor: valor });
  }

  async function getCaixaAberto() {
    var caixas = await listar("caixas");
    return caixas.find(function (c) { return c.status === "aberto"; }) || null;
  }

  async function listarVendasDoCaixa(caixaId) {
    var db = await abrir();
    var tx = db.transaction("vendas", "readonly");
    var idx = tx.objectStore("vendas").index("caixaId");
    return reqToPromise(idx.getAll(caixaId));
  }

  async function listarMovsCliente(clienteId) {
    var db = await abrir();
    var tx = db.transaction("fiadoMovs", "readonly");
    var idx = tx.objectStore("fiadoMovs").index("clienteId");
    return reqToPromise(idx.getAll(clienteId));
  }

  async function registrarVenda(vendaObj) {
    var db = await abrir();
    return new Promise(function (resolve, reject) {
      var stores = ["vendas", "produtos", "clientes", "fiadoMovs"];
      var tx = db.transaction(stores, "readwrite");

      var vendasStore = tx.objectStore("vendas");
      var prodStore = tx.objectStore("produtos");
      var cliStore = tx.objectStore("clientes");
      var movStore = tx.objectStore("fiadoMovs");

      var vendaReq = vendasStore.add(vendaObj);
      vendaReq.onsuccess = function (ev) {
        var vendaId = ev.target.result;

        vendaObj.itens.forEach(function (it) {
          var pReq = prodStore.get(it.produtoId);
          pReq.onsuccess = function () {
            var p = pReq.result;
            if (p) {
              p.estoque = Number((Number(p.estoque || 0) - Number(it.qtd || 0)).toFixed(3));
              prodStore.put(p);
            }
          };
        });

        var totalFiado = 0;
        vendaObj.pagamentos.forEach(function (pg) {
          if (pg.forma === "fiado") totalFiado += pg.valorCents;
        });

        if (totalFiado > 0 && vendaObj.clienteId) {
          var cReq = cliStore.get(vendaObj.clienteId);
          cReq.onsuccess = function () {
            var cli = cReq.result;
            if (cli) {
              cli.saldoDevedorCents = (cli.saldoDevedorCents || 0) + totalFiado;
              cliStore.put(cli);
              movStore.add({
                clienteId: cli.id,
                tipo: "compra",
                valorCents: totalFiado,
                vendaId: vendaId,
                data: vendaObj.data,
                obs: "Venda #" + vendaId
              });
            }
          };
        }

        tx.oncomplete = function () { resolve(vendaId); };
      };

      tx.onerror = function () { reject(tx.error); };
      tx.onabort = function () { reject(tx.error || new Error("Transação abortada")); };
    });
  }

  async function cancelarVenda(vendaId) {
    var db = await abrir();
    return new Promise(function (resolve, reject) {
      var stores = ["vendas", "produtos", "clientes", "fiadoMovs"];
      var tx = db.transaction(stores, "readwrite");
      var vendasStore = tx.objectStore("vendas");
      var prodStore = tx.objectStore("produtos");
      var cliStore = tx.objectStore("clientes");
      var movStore = tx.objectStore("fiadoMovs");

      var vReq = vendasStore.get(vendaId);
      vReq.onsuccess = function () {
        var v = vReq.result;
        if (!v || v.status === "cancelada") {
          reject(new Error("Venda não encontrada ou já cancelada."));
          return;
        }
        v.status = "cancelada";
        v.canceladaEm = new Date().toISOString();
        vendasStore.put(v);

        v.itens.forEach(function (it) {
          var pReq = prodStore.get(it.produtoId);
          pReq.onsuccess = function () {
            var p = pReq.result;
            if (p) {
              p.estoque = Number((Number(p.estoque || 0) + Number(it.qtd || 0)).toFixed(3));
              prodStore.put(p);
            }
          };
        });

        var totalFiado = 0;
        (v.pagamentos || []).forEach(function (pg) {
          if (pg.forma === "fiado") totalFiado += pg.valorCents;
        });

        if (totalFiado > 0 && v.clienteId) {
          var cReq = cliStore.get(v.clienteId);
          cReq.onsuccess = function () {
            var cli = cReq.result;
            if (cli) {
              cli.saldoDevedorCents = Math.max(0, (cli.saldoDevedorCents || 0) - totalFiado);
              cliStore.put(cli);
              movStore.add({
                clienteId: cli.id,
                tipo: "estorno",
                valorCents: totalFiado,
                vendaId: v.id,
                data: new Date().toISOString(),
                obs: "Estorno do cancelamento da venda #" + v.id
              });
            }
          };
        }
      };

      tx.oncomplete = function () { resolve(true); };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  async function registrarEntrada(entradaObj) {
    var db = await abrir();
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(["entradas", "produtos"], "readwrite");
      var entStore = tx.objectStore("entradas");
      var prodStore = tx.objectStore("produtos");

      var req = entStore.add(entradaObj);
      req.onsuccess = function (ev) {
        var entradaId = ev.target.result;
        entradaObj.itens.forEach(function (it) {
          var pReq = prodStore.get(it.produtoId);
          pReq.onsuccess = function () {
            var p = pReq.result;
            if (p) {
              p.estoque = Number((Number(p.estoque || 0) + Number(it.qtd || 0)).toFixed(3));
              p.precoCustoCents = it.custoCents;
              if (entradaObj.fornecedorId) p.fornecedorId = entradaObj.fornecedorId;
              prodStore.put(p);
            }
          };
        });
        tx.oncomplete = function () { resolve(entradaId); };
      };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  async function registrarPagamentoFiado(clienteId, valorCents, obs) {
    var db = await abrir();
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(["clientes", "fiadoMovs"], "readwrite");
      var cliStore = tx.objectStore("clientes");
      var movStore = tx.objectStore("fiadoMovs");

      var cReq = cliStore.get(clienteId);
      cReq.onsuccess = function () {
        var cli = cReq.result;
        if (!cli) {
          reject(new Error("Cliente não encontrado."));
          return;
        }
        cli.saldoDevedorCents = Math.max(0, (cli.saldoDevedorCents || 0) - valorCents);
        cliStore.put(cli);
        movStore.add({
          clienteId: clienteId,
          tipo: "pagamento",
          valorCents: valorCents,
          vendaId: null,
          data: new Date().toISOString(),
          obs: obs || "Pagamento de fiado"
        });
      };

      tx.oncomplete = function () { resolve(true); };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  async function importarNFeConfirmada(dados) {
    var nota = dados.nota || {};
    var forn = dados.fornecedor || {};
    var itens = dados.itensConfirmados || [];
    var convNovas = dados.conversoesSalvar || {};

    var entradasExist = await listar("entradas");
    if (nota.chave && entradasExist.some(function (e) { return e.chaveAcesso === nota.chave; })) {
      throw new Error("Esta NF-e já foi importada anteriormente (chave duplicada).");
    }

    var fornecedores = await listar("fornecedores");
    var cnpjLimpo = String(forn.cnpjLimpo || forn.cnpj || "").replace(/\D/g, "");
    var fornExist = cnpjLimpo
      ? fornecedores.find(function (f) { return String(f.cnpj || "").replace(/\D/g, "") === cnpjLimpo; })
      : null;

    var fornecedorId = null;
    var fornecedorCriado = false;
    if (fornExist) {
      fornecedorId = fornExist.id;
    } else {
      fornecedorId = await adicionar("fornecedores", {
        nome: forn.nome || forn.razaoSocial || "Fornecedor XML",
        cnpj: forn.cnpj || "",
        telefone: forn.telefone || "",
        endereco: forn.endereco || "",
        contato: ""
      });
      fornecedorCriado = true;
    }

    var novosProdutos = 0;
    var atualizados = 0;
    var itensEntrada = [];

    for (var i = 0; i < itens.length; i++) {
      var it = itens[i];
      var prodId = it.produtoIdExistente ? Number(it.produtoIdExistente) : null;
      if (prodId) {
        var existente = await obter("produtos", prodId);
        if (existente) {
          existente.estoque = Number((Number(existente.estoque || 0) + Number(it.qtdFinal || 0)).toFixed(3));
          existente.precoCustoCents = it.custoUnitCents;
          if (it.precoVendaCents > 0) existente.precoVendaCents = it.precoVendaCents;
          if (!existente.ncm && it.ncm) existente.ncm = it.ncm;
          if (!existente.cfop && it.cfop) existente.cfop = it.cfop;
          if (!existente.csosn && it.csosn) existente.csosn = it.csosn;
          if (!existente.fornecedorId && fornecedorId) existente.fornecedorId = fornecedorId;
          existente.ativo = true;
          await salvar("produtos", existente);
          atualizados++;
        } else {
          prodId = null;
        }
      }

      if (!prodId) {
        prodId = await adicionar("produtos", {
          codigoBarras: it.codigoBarras || "",
          nome: it.nome,
          categoria: it.categoria || "Mercearia",
          unidade: it.unidade || "un",
          precoCustoCents: it.custoUnitCents,
          precoVendaCents: it.precoVendaCents,
          estoque: Number((Number(it.qtdFinal || 0)).toFixed(3)),
          estoqueMinimo: 5,
          validade: "",
          ncm: it.ncm || "",
          cfop: it.cfop || "5102",
          csosn: it.csosn || "102",
          origem: it.origem || "0",
          fornecedorId: fornecedorId,
          ativo: true
        });
        novosProdutos++;
      }

      itensEntrada.push({
        produtoId: prodId,
        qtd: it.qtdFinal,
        custoCents: it.custoUnitCents
      });
    }

    var entradaId = await adicionar("entradas", {
      fornecedorId: fornecedorId,
      data: new Date().toISOString(),
      itens: itensEntrada,
      totalCents: nota.totalCents || 0,
      numeroNota: nota.numero || "",
      chaveAcesso: nota.chave || "",
      origem: "xml"
    });

    if (Object.keys(convNovas).length > 0) {
      var convAtual = (await getConfig("conversoesFornecedor")) || {};
      Object.assign(convAtual, convNovas);
      await setConfig("conversoesFornecedor", convAtual);
    }

    return {
      entradaId: entradaId,
      fornecedorCriado: fornecedorCriado,
      novosProdutos: novosProdutos,
      atualizados: atualizados
    };
  }

  var STORES_TODAS = ["produtos", "clientes", "fiadoMovs", "fornecedores", "entradas", "vendas", "caixas", "config"];

  async function exportarBackup() {
    var dados = {};
    for (var i = 0; i < STORES_TODAS.length; i++) {
      var nome = STORES_TODAS[i];
      dados[nome] = await listar(nome);
    }
    return {
      sistema: "MercaFacil",
      versao: 1,
      exportadoEm: new Date().toISOString(),
      dados: dados
    };
  }

  async function restaurarBackup(payload) {
    var valid = MF.nucleo && MF.nucleo.validarBackupDados
      ? MF.nucleo.validarBackupDados(payload)
      : { valido: Boolean(payload && payload.sistema === "MercaFacil" && payload.dados) };
    if (!valid.valido) {
      throw new Error(valid.erro || "Backup inválido.");
    }
    var db = await abrir();
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(STORES_TODAS, "readwrite");
      STORES_TODAS.forEach(function (nomeStore) {
        var st = tx.objectStore(nomeStore);
        st.clear();
        var lista = Array.isArray(payload.dados[nomeStore]) ? payload.dados[nomeStore] : [];
        lista.forEach(function (item) {
          st.put(item);
        });
      });
      tx.oncomplete = function () {
        resolve(valid.resumo || {});
      };
      tx.onerror = function () {
        reject(tx.error || new Error("Erro ao restaurar backup no IndexedDB."));
      };
      tx.onabort = function () {
        reject(tx.error || new Error("Transação de restauração abortada."));
      };
    });
  }

  MF.db = {
    abrir: abrir,
    listar: listar,
    listarAtivos: listarAtivos,
    obter: obter,
    salvar: salvar,
    adicionar: adicionar,
    getConfig: getConfig,
    setConfig: setConfig,
    getCaixaAberto: getCaixaAberto,
    listarVendasDoCaixa: listarVendasDoCaixa,
    listarMovsCliente: listarMovsCliente,
    registrarVenda: registrarVenda,
    cancelarVenda: cancelarVenda,
    registrarEntrada: registrarEntrada,
    registrarPagamentoFiado: registrarPagamentoFiado,
    importarNFeConfirmada: importarNFeConfirmada,
    exportarBackup: exportarBackup,
    restaurarBackup: restaurarBackup
  };
})();
