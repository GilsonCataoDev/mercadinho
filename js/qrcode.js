(function (root) {
  "use strict";

  var MF = root.MF = root.MF || {};

  // Gerador QR Code Model 2 (Byte mode, ECC Level L, Versoes 1..10, ate 271 bytes)
  var VERSOES_L = [
    null,
    { v: 1, total: 26, data: 19, ecPerBlock: 7, blocks: [19], align: [] },
    { v: 2, total: 44, data: 34, ecPerBlock: 10, blocks: [34], align: [6, 18] },
    { v: 3, total: 70, data: 55, ecPerBlock: 15, blocks: [55], align: [6, 22] },
    { v: 4, total: 100, data: 80, ecPerBlock: 20, blocks: [80], align: [6, 26] },
    { v: 5, total: 134, data: 108, ecPerBlock: 26, blocks: [108], align: [6, 30] },
    { v: 6, total: 172, data: 136, ecPerBlock: 18, blocks: [68, 68], align: [6, 34] },
    { v: 7, total: 196, data: 156, ecPerBlock: 20, blocks: [78, 78], align: [6, 22, 38] },
    { v: 8, total: 242, data: 194, ecPerBlock: 24, blocks: [97, 97], align: [6, 24, 42] },
    { v: 9, total: 292, data: 232, ecPerBlock: 30, blocks: [116, 116], align: [6, 26, 46] },
    { v: 10, total: 346, data: 274, ecPerBlock: 18, blocks: [68, 68, 69, 69], align: [6, 28, 50] }
  ];

  // Tabelas GF(256) com polinomio primitivo 0x11d
  var EXP = new Array(512);
  var LOG = new Array(256);
  (function initGF() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) {
      EXP[j] = EXP[j - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(ecCount) {
    var poly = [1];
    for (var i = 0; i < ecCount; i++) {
      var next = new Array(poly.length + 1).fill(0);
      var factor = EXP[i];
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(dataBytes, ecCount) {
    var gen = rsGenerator(ecCount);
    var res = dataBytes.slice();
    for (var i = 0; i < ecCount; i++) res.push(0);
    for (var j = 0; j < dataBytes.length; j++) {
      var coef = res[j];
      if (coef !== 0) {
        for (var k = 0; k < gen.length; k++) {
          res[j + k] ^= gfMul(gen[k], coef);
        }
      }
    }
    return res.slice(dataBytes.length);
  }

  function escolherVersao(numBytes) {
    for (var v = 1; v < VERSOES_L.length; v++) {
      var capBits = VERSOES_L[v].data * 8;
      var ccBits = v <= 9 ? 8 : 16;
      var totalBits = 4 + ccBits + numBytes * 8;
      if (totalBits <= capBits) return VERSOES_L[v];
    }
    return VERSOES_L[10];
  }

  function textoParaBytes(texto) {
    var bytes = [];
    for (var i = 0; i < texto.length; i++) {
      var code = texto.charCodeAt(i);
      if (code < 0x80) bytes.push(code);
      else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }
    return bytes;
  }

  function montarCodewords(bytes, spec) {
    var bits = [];
    function pushBits(val, len) {
      for (var i = len - 1; i >= 0; i--) {
        bits.push((val >> i) & 1);
      }
    }

    pushBits(4, 4); // Modo Byte
    var ccBits = spec.v <= 9 ? 8 : 16;
    var maxBytes = Math.floor((spec.data * 8 - 4 - ccBits) / 8);
    var payload = bytes.slice(0, maxBytes);
    pushBits(payload.length, ccBits);
    for (var i = 0; i < payload.length; i++) pushBits(payload[i], 8);

    var maxBits = spec.data * 8;
    var term = Math.min(4, maxBits - bits.length);
    for (var t = 0; t < term; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    var codewords = [];
    for (var b = 0; b < bits.length; b += 8) {
      var byte = 0;
      for (var k = 0; k < 8; k++) byte = (byte << 1) | bits[b + k];
      codewords.push(byte);
    }

    var padIdx = 0;
    while (codewords.length < spec.data) {
      codewords.push(padIdx % 2 === 0 ? 0xec : 0x11);
      padIdx++;
    }

    var dataBlocks = [];
    var ecBlocks = [];
    var offset = 0;
    for (var bi = 0; bi < spec.blocks.length; bi++) {
      var bLen = spec.blocks[bi];
      var slice = codewords.slice(offset, offset + bLen);
      offset += bLen;
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, spec.ecPerBlock));
    }

    var finalBytes = [];
    var maxDataLen = Math.max.apply(null, spec.blocks);
    for (var di = 0; di < maxDataLen; di++) {
      for (var bj = 0; bj < dataBlocks.length; bj++) {
        if (di < dataBlocks[bj].length) finalBytes.push(dataBlocks[bj][di]);
      }
    }
    for (var ei = 0; ei < spec.ecPerBlock; ei++) {
      for (var bk = 0; bk < ecBlocks.length; bk++) {
        finalBytes.push(ecBlocks[bk][ei]);
      }
    }
    return finalBytes;
  }

  function criarMatriz(spec) {
    var size = spec.v * 4 + 17;
    var mat = [];
    var fixed = [];
    for (var r = 0; r < size; r++) {
      mat.push(new Array(size).fill(0));
      fixed.push(new Array(size).fill(false));
    }

    function setMod(r, c, val, isFixed) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      mat[r][c] = val ? 1 : 0;
      if (isFixed) fixed[r][c] = true;
    }

    function drawFinder(r0, c0) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var rr = r0 + dr;
          var cc = c0 + dc;
          if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
          var on = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(rr, cc, on, true);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (var i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0, true);
      setMod(i, 6, i % 2 === 0, true);
    }

    // Alignment patterns
    var pos = spec.align;
    for (var ai = 0; ai < pos.length; ai++) {
      for (var aj = 0; aj < pos.length; aj++) {
        var ar = pos[ai];
        var ac = pos[aj];
        if (fixed[ar][ac]) continue;
        for (var dr = -2; dr <= 2; dr++) {
          for (var dc = -2; dc <= 2; dc++) {
            var on = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
            setMod(ar + dr, ac + dc, on, true);
          }
        }
      }
    }

    // Dark module & reserve format info
    setMod(size - 8, 8, 1, true);
    for (var f = 0; f < 9; f++) {
      if (f !== 6) {
        if (!fixed[8][f]) fixed[8][f] = true;
        if (!fixed[f][8]) fixed[f][8] = true;
      }
    }
    for (var f2 = size - 8; f2 < size; f2++) {
      fixed[8][f2] = true;
      fixed[f2][8] = true;
    }

    // Reserve version info for v >= 7
    if (spec.v >= 7) {
      for (var vr = 0; vr < 6; vr++) {
        for (var vc = size - 11; vc < size - 8; vc++) {
          fixed[vr][vc] = true;
          fixed[vc][vr] = true;
        }
      }
    }

    return { size: size, mat: mat, fixed: fixed };
  }

  function preencherDados(grid, codewords) {
    var size = grid.size;
    var bitIdx = 0;
    var totalBits = codewords.length * 8;
    var dirUp = true;

    for (var col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var i = 0; i < size; i++) {
        var row = dirUp ? size - 1 - i : i;
        for (var dc = 0; dc < 2; dc++) {
          var c = col - dc;
          if (!grid.fixed[row][c]) {
            var bit = 0;
            if (bitIdx < totalBits) {
              var cw = codewords[bitIdx >> 3];
              bit = (cw >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            // Mascara 0: (row + col) % 2 === 0
            if ((row + c) % 2 === 0) bit ^= 1;
            grid.mat[row][c] = bit;
          }
        }
      }
      dirUp = !dirUp;
    }

    // Format info para ECC L (01) + Mascara 0 (000) -> 15 bits: 111011111000100
    var fmt = 0x77c4; // 111011111000100
    var coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (var fi = 0; fi < 15; fi++) {
      var fBit = (fmt >> (14 - fi)) & 1;
      grid.mat[coords1[fi][0]][coords1[fi][1]] = fBit;
      if (fi < 8) {
        grid.mat[8][size - 1 - fi] = fBit;
      } else {
        grid.mat[size - 15 + fi][8] = fBit;
      }
    }

    // Version info para v >= 7 (BCH 18 bits)
    if (grid.v >= 7) {
      var VER_BITS = {
        7: 0x07c94,
        8: 0x085bc,
        9: 0x09a99,
        10: 0x0a4d3
      };
      var vb = VER_BITS[grid.v] || 0;
      for (var vi = 0; vi < 18; vi++) {
        var vBit = (vb >> vi) & 1;
        var a = Math.floor(vi / 3);
        var b = size - 11 + (vi % 3);
        grid.mat[a][b] = vBit;
        grid.mat[b][a] = vBit;
      }
    }
  }

  function gerarMatriz(texto) {
    var bytes = textoParaBytes(String(texto || ""));
    var spec = escolherVersao(bytes.length);
    var codewords = montarCodewords(bytes, spec);
    var grid = criarMatriz(spec);
    grid.v = spec.v;
    preencherDados(grid, codewords);
    return grid.mat;
  }

  function gerarSVG(texto, tamanhoPx) {
    var mat = gerarMatriz(texto);
    var n = mat.length;
    var quiet = 2;
    var total = n + quiet * 2;
    var size = tamanhoPx || 140;
    var paths = [];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (mat[r][c]) {
          paths.push("M" + (c + quiet) + "," + (r + quiet) + "h1v1h-1z");
        }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges" role="img" aria-label="QR Code NFC-e">' +
      '<rect width="100%" height="100%" fill="#ffffff"/>' +
      '<path d="' + paths.join("") + '" fill="#000000"/>' +
      "</svg>";
  }

  MF.qrcode = {
    gerarMatriz: gerarMatriz,
    gerarSVG: gerarSVG
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
