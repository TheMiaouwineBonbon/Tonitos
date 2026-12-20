// ============================================================================
// Spellaho : INFINITY — Véritable Encodeur QR Code (ISO/IEC 18004, Niveau M)
// ----------------------------------------------------------------------------
// Remplace le badge décoratif par un VRAI QR Code scannable par n'importe quel
// smartphone (iOS / Android) : mode Byte UTF-8, correction d'erreur Reed-Solomon
// sur GF(256), motifs de recherche 7x7, motifs d'alignement, lignes de timing,
// évaluation des 8 masques et codage BCH du format.
// Supporte Versions 1 à 6 (jusqu'à 106 octets en niveau M).
// ============================================================================

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (const byte of data) {
    const factor = byte ^ res[0];
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let i = 0; i < ecCount; i += 1) {
        res[i] ^= gfMul(gen[i + 1], factor);
      }
    }
  }
  return Array.from(res);
}

// Tables officielles ISO/IEC 18004 pour EC Level M (versions 1 à 6)
const VERSION_SPEC_M = {
  1: { size: 21, totalData: 16, ecPerBlock: 10, blocks: [[1, 16]], align: [] },
  2: { size: 25, totalData: 28, ecPerBlock: 16, blocks: [[1, 28]], align: [6, 18] },
  3: { size: 29, totalData: 44, ecPerBlock: 26, blocks: [[1, 44]], align: [6, 22] },
  4: { size: 33, totalData: 64, ecPerBlock: 18, blocks: [[2, 32]], align: [6, 26] },
  5: { size: 37, totalData: 86, ecPerBlock: 24, blocks: [[2, 43]], align: [6, 30] },
  6: { size: 41, totalData: 108, ecPerBlock: 16, blocks: [[4, 27]], align: [6, 34] }
};

function utf8Bytes(str) {
  if (typeof TextEncoder !== "undefined") {
    return Array.from(new TextEncoder().encode(String(str)));
  }
  return Array.from(Buffer.from(String(str), "utf8"));
}

function chooseVersion(byteLen) {
  for (let v = 1; v <= 6; v += 1) {
    // 4 bits mode + 8 bits len + 8*byteLen <= totalData*8
    const capacity = VERSION_SPEC_M[v].totalData - 2;
    if (byteLen <= capacity) return v;
  }
  return 6;
}

function encodeCodewords(bytes, version) {
  const spec = VERSION_SPEC_M[version];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >>> i) & 1);
  };

  // Mode Byte = 0100, longueur 8 bits (valide pour versions 1..9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = spec.totalData * 8;
  // Terminateur jusqu'à 4 bits 0
  for (let i = 0; i < 4 && bits.length < maxBits; i += 1) bits.push(0);
  // Alignement sur octet
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    data.push(byte);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (data.length < spec.totalData) {
    data.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  // Découpage en blocs & entrelacement Reed-Solomon
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (const [count, blockLen] of spec.blocks) {
    for (let b = 0; b < count; b += 1) {
      const slice = data.slice(offset, offset + blockLen);
      offset += blockLen;
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, spec.ecPerBlock));
    }
  }

  const interleaved = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of dataBlocks) if (i < blk.length) interleaved.push(blk[i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const blk of ecBlocks) interleaved.push(blk[i]);
  }
  return interleaved;
}

function formatBitsForMask(maskId) {
  // EC Level M = 00, mask = 3 bits -> 5 bits data
  const data = (0b00 << 3) | (maskId & 0b111);
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function applyMaskBit(maskId, r, c) {
  switch (maskId) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function penaltyScore(mat) {
  const n = mat.length;
  let score = 0;
  // Règle 1 : suites horizontales/verticales >= 5
  for (let r = 0; r < n; r += 1) {
    let runH = 1;
    let runV = 1;
    for (let c = 1; c < n; c += 1) {
      if (mat[r][c] === mat[r][c - 1]) {
        runH += 1;
        if (runH === 5) score += 3;
        else if (runH > 5) score += 1;
      } else runH = 1;
      if (mat[c][r] === mat[c - 1][r]) {
        runV += 1;
        if (runV === 5) score += 3;
        else if (runV > 5) score += 1;
      } else runV = 1;
    }
  }
  // Règle 2 : blocs 2x2 uniformes
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = mat[r][c];
      if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) score += 3;
    }
  }
  return score;
}

/**
 * Encode une chaîne de caractères (ex: URL d'invitation) en matrice QR Code ISO.
 * Retourne { version, size, modules: boolean[][] }.
 */
export function generateQrMatrix(text) {
  const bytes = utf8Bytes(text).slice(0, 106);
  const version = chooseVersion(bytes.length);
  const spec = VERSION_SPEC_M[version];
  const n = spec.size;
  const codewords = encodeCodewords(bytes, version);

  // Initialise matrice et carte des modules réservés (fonctionnels)
  const base = Array.from({ length: n }, () => new Array(n).fill(false));
  const reserved = Array.from({ length: n }, () => new Array(n).fill(false));

  const setFunc = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    base[r][c] = dark;
    reserved[r][c] = true;
  };

  // Motifs de recherche 7x7 + séparateurs blancs
  const placeFinder = (row, col) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (isBorder || isInner));
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Motifs d'alignement 5x5
  for (const rCenter of spec.align) {
    for (const cCenter of spec.align) {
      if (reserved[rCenter][cCenter]) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(rCenter + dr, cCenter + dc, dark);
        }
      }
    }
  }

  // Lignes de timing
  for (let i = 8; i < n - 8; i += 1) {
    if (!reserved[6][i]) setFunc(6, i, i % 2 === 0);
    if (!reserved[i][6]) setFunc(i, 6, i % 2 === 0);
  }

  // Module sombre obligatoire + réserve des 15 bits de format
  setFunc(n - 8, 8, true);
  for (let i = 0; i < 9; i += 1) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = n - 8; i < n; i += 1) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }

  // Placement des bits de données en zigzag
  const bitStream = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b -= 1) bitStream.push(((cw >>> b) & 1) === 1);
  }
  let bitIdx = 0;
  let upward = true;
  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col -= 1; // saute la colonne de timing
    for (let step = 0; step < n; step += 1) {
      const r = upward ? n - 1 - step : step;
      for (const dc of [0, -1]) {
        const c = col + dc;
        if (reserved[r][c]) continue;
        base[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx] : false;
        bitIdx += 1;
      }
    }
    upward = !upward;
  }

  // Évalue les 8 masques et garde le meilleur
  let bestMat = null;
  let bestScore = Infinity;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = base.map((row, r) =>
      row.map((val, c) => (reserved[r][c] ? val : (applyMaskBit(mask, r, c) ? !val : val)))
    );

    const fmt = formatBitsForMask(mask);
    const fmtBit = (i) => ((fmt >>> i) & 1) === 1;
    // Copie 1 (autour du motif haut-gauche)
    for (let i = 0; i <= 5; i += 1) candidate[8][i] = fmtBit(14 - i);
    candidate[8][7] = fmtBit(8);
    candidate[8][8] = fmtBit(7);
    candidate[7][8] = fmtBit(6);
    for (let i = 0; i <= 5; i += 1) candidate[5 - i][8] = fmtBit(5 - i);
    // Copie 2 (bas-gauche & haut-droite)
    for (let i = 0; i <= 6; i += 1) candidate[n - 1 - i][8] = fmtBit(14 - i);
    for (let i = 0; i <= 7; i += 1) candidate[8][n - 8 + i] = fmtBit(7 - i);

    const sc = penaltyScore(candidate);
    if (sc < bestScore) {
      bestScore = sc;
      bestMat = candidate;
    }
  }

  return { version, size: n, modules: bestMat };
}

/**
 * Rend un vrai QR Code SVG haute lisibilité (zone calme de 4 modules incluse,
 * indispensable pour que la caméra d'un smartphone le scanne instantanément !).
 */
export function renderQrCodeSvg(text, { pixelSize = 148, darkColor = "#140d08", lightColor = "#fff6e3" } = {}) {
  const { size, modules } = generateQrMatrix(text);
  const quiet = 4;
  const total = size + quiet * 2;
  const rects = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (modules[r][c]) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR Code d'invitation Spellaho"><rect width="${total}" height="${total}" fill="${lightColor}" rx="2"/><g fill="${darkColor}">${rects.join("")}</g></svg>`;
}
