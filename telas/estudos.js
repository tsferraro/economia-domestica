/* estudos.js · o que os estudos aprovados (D112) pedem e o mockup aprovado não tinha. Escrito à mão, não derivado (como telas/rotina.js).
 *
 * 1. O gráfico único de Anos (estudo 21, BACKLOG 427; SPEC § Anos; CONTRATO grafico_anos_*): colunas empilhadas por bloco, a linha do total por cima
 *    (o ponto da linha é a soma das partes da coluna) e as bandeiras de marco no topo; com um bloco escolhido, uma coluna só e a linha acompanha o bloco.
 *    Ano sem dado: sem ponto, nunca zero. Usa as classes das colunas do mockup (.col, .col-plot, .col-c, .col-v, .col-emp, .col-x) e o DESIGN.md.
 * 2. A regra 430 (BACKLOG 430; CONTRATO rotulo_coberto; gabarito G172): nenhum rótulo é cruzado pelo traço da linha (margem de 2 px). O rótulo que
 *    cruzaria vai para o lado livre mais perto, com fio, nunca cortado. Vale na curva do saldo (Fluxo) e na linha do total (Anos).
 *
 * `modeloAnos`, `segCruzaCaixa` e `escolherLugar` são PURAS (rodam no Node, sem DOM). `graficoAnos` só desenha o modelo; `livrarRotulos` mede e move.
 * Nada aqui recalcula número do motor: o gráfico soma as partes que vêm de anos.custo_ano (a soma é a do total, G167).
 * Peças das telas derivadas que este arquivo usa (já carregadas): esc · money · kfmt · rotAno · rampaTonal · COR · NOME · SEM · temaEscuro.
 */
"use strict";

/* ---------------------------------------------------------------- Anos: o modelo do gráfico (puro) */
// A = ANOS9 (anos.custo_ano mapeado) · MK = {ano: marco de anos.marcos_ano} · F = 'todos' ou '2'…'5' · ehMarco = palavra que é marco de vida
function modeloAnos(A, MK, F, ehMarco) {
  const modo = F === 'todos' ? 'pilha' : 'bloco_unico', blocos = modo === 'pilha' ? ['2', '3', '4', '5'] : [F];
  const anos = (A || []).map(a => {
    const b = a.blocos || {}, segs = blocos.map(n => ({n, v: Math.max(b[n] || 0, 0)}));
    const semDado = modo === 'pilha' ? a.total == null : b[F] == null;
    const m = (MK || {})[a.ano], band = m && Array.isArray(m.palavras) ? (m.palavras.find(p => !ehMarco || ehMarco(p)) || null) : null;
    return {ano: a.ano, segs, total: semDado ? null : segs.reduce((s, x) => s + x.v, 0), bandeira: band, parcial: !!(a.parcial && a.n_meses < 12),
      n_meses: a.n_meses || 12, brasil: !!a.cotidiano_brasil};
  });
  const max = Math.max(1, ...anos.map(a => a.total || 0)) * 1.04;
  return {modo, anos, max};
}

/* ---------------------------------------------------------------- Anos: o desenho */
const AN_H = 300, AN_PT = 64, AN_ROT = 26, AN_BORDA = 1.5;   // altura · faixa das bandeiras · espaço do valor sobre a coluna · borda de baixo (.col-plot)
function graficoAnos(A, MK, F, selAno, ehMarco) {
  const M = modeloAnos(A, MK, F, ehMarco), n = M.anos.length;
  if (!n) return '<p class="muted">Sem anos para mostrar.</p>';
  const gc = 'grid-template-columns:repeat(' + n + ',minmax(0,1fr))', Hc = AN_H - AN_PT - AN_BORDA, alt = v => (Hc - AN_ROT) * v / M.max;
  const corDe = (a, n_) => n_ === '2' && a.brasil ? rampaTonal(COR['2'], 3)[2] : COR[n_];
  const fv = v => kfmt(v, 'EUR');
  let cols = '', eixo = '', band = '', pts = '';
  const trechos = [[]];
  M.anos.forEach((a, i) => {
    const id = String(a.ano), sel = id === String(selAno), x = (i + .5) / n * 100;
    const tit = a.ano + ': ' + (a.total == null ? 'sem dado' : money(a.total, 'EUR')) + (a.parcial ? ' · ' + a.n_meses + ' meses' : '');
    const barra = a.total == null ? '' : '<span class="col-emp" style="height:calc((100% - ' + AN_ROT + 'px) * ' + (a.total / M.max).toFixed(4) + ')">' +
      a.segs.filter(s => s.v > 0).map(s => '<i style="flex:' + s.v.toFixed(2) + ' 0 0;background:' + corDe(a, s.n) + '" title="' + esc(s.n + ' · ' + NOME[s.n] + ': ' + fv(s.v)) + '"></i>').join('') + '</span>';
    cols += '<button class="col-c' + (sel ? ' sel' : '') + (a.parcial ? ' parcial' : '') + '" type="button" data-act="an-sel" data-v="' + esc(id) + '" aria-pressed="' + sel + '" aria-label="' + esc(tit) + '" title="' + esc(tit) + '">' +
      (a.total == null ? '' : '<span class="col-v">' + esc(fv(a.total)) + '</span>') + barra + '</button>';
    eixo += '<span' + (sel ? ' class="sel"' : '') + '>' + rotAno(id) + (a.parcial ? '<small class="col-xs">' + a.n_meses + ' meses</small>' : '') + '</span>';
    if (a.bandeira) band += '<span class="an-band' + (sel ? ' sel' : '') + '" style="left:' + x.toFixed(2) + '%" title="' + esc(a.ano + ': ' + a.bandeira) + '"><span class="t">' + esc(a.bandeira) + '</span></span>';
    if (a.total == null) { if (trechos[trechos.length - 1].length) trechos.push([]); return; }   // ano sem dado: sem ponto, e a linha se interrompe
    const y = (Hc - alt(a.total)) / Hc * 100;
    trechos[trechos.length - 1].push(x.toFixed(2) + ',' + y.toFixed(2));
    pts += '<i class="an-pt' + (sel ? ' sel' : '') + '" style="left:' + x.toFixed(2) + '%;top:' + (AN_PT + Hc * y / 100).toFixed(1) + 'px" aria-hidden="true"></i>';
  });
  const corLinha = F === 'todos' ? (temaEscuro() ? '#E6EDF5' : '#1F2937') : COR[F];
  const svg = '<svg class="an-linha" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style="top:' + AN_PT + 'px;height:' + Hc + 'px">' +
    trechos.filter(t => t.length > 1).map(t => '<polyline points="' + t.join(' ') + '" fill="none" stroke="' + corLinha + '" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>').join('') + '</svg>';
  const blocos = M.modo === 'pilha' ? ['2', '3', '4', '5'] : [F], brasil = M.anos.filter(a => a.brasil).map(a => a.ano);
  const leg = '<div class="leg-q col-leg">' + blocos.map(n_ => '<span><i style="background:' + COR[n_] + '"></i>' + n_ + ' · ' + NOME[n_] + '</span>').join('') +
    (brasil.length && blocos.indexOf('2') >= 0 ? '<span><i style="background:' + rampaTonal(COR['2'], 3)[2] + '"></i>Cotidiano no Brasil (' + brasil.join(', ') + ')</span>' : '') +
    '<span><i class="an-leg-linha" style="background:' + corLinha + '"></i>' + (M.modo === 'pilha' ? 'total do ano' : 'linha do bloco') + '</span>' +
    '<span><i style="width:14px;height:14px;border-radius:4px;background:transparent;outline:2px dashed ' + SEM.atencao + ';outline-offset:-1px"></i>ano parcial</span>' +
    (band ? '<span><i class="an-leg-band"></i>marco de vida</span>' : '') + '</div>';
  return '<figure class="col muitas an-graf" style="--an-n:' + n + '" role="group" aria-label="' + esc(M.modo === 'pilha' ? 'Gasto por ano: colunas empilhadas por bloco e a linha do total' : 'Gasto por ano de ' + NOME[F] + ': uma coluna por ano e a linha do bloco') + '">' +
    '<div class="col-plot" style="height:' + AN_H + 'px;padding-top:' + AN_PT + 'px;' + gc + '">' + cols + svg + pts + band + '</div><div class="col-x" style="' + gc + '">' + eixo + '</div></figure>' + leg;
}

/* ---------------------------------------------------------------- regra 430: geometria (pura) */
// segmento [x1, y1, x2, y2] × caixa {l, t, r, b} (já com a margem): verdadeiro se o traço toca a caixa
function segCruzaCaixa(s, c) {
  const x1 = s[0], y1 = s[1], x2 = s[2], y2 = s[3], dentro = (x, y) => x >= c.l && x <= c.r && y >= c.t && y <= c.b;
  if (dentro(x1, y1) || dentro(x2, y2)) return true;
  const cruza = (cx, cy, dx, dy) => {
    const d = (x2 - x1) * (dy - cy) - (y2 - y1) * (dx - cx); if (Math.abs(d) < 1e-9) return false;
    const u = ((cx - x1) * (dy - cy) - (cy - y1) * (dx - cx)) / d, v = ((cx - x1) * (y2 - y1) - (cy - y1) * (x2 - x1)) / d;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1;
  };
  return cruza(c.l, c.t, c.r, c.t) || cruza(c.r, c.t, c.r, c.b) || cruza(c.l, c.b, c.r, c.b) || cruza(c.l, c.t, c.l, c.b);
}
const sobrepoe = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
const moverCaixa = (c, dx, dy) => ({l: c.l + dx, r: c.r + dx, t: c.t + dy, b: c.b + dy});
// a caixa do rótulo e os candidatos [dx, dy], na ordem de preferência: devolve o 1º que nenhum traço cruza (margem m), que não cobre outro rótulo
// e que cabe nos limites; nenhum livre = o de menos cruzamentos, com coberto: true (o teste e o print acham)
function escolherLugar(caixa, candidatos, segs, ocupados, limites, m) {
  m = m == null ? 2 : m;
  let melhor = null;
  for (const [dx, dy] of candidatos) {
    const c = moverCaixa(caixa, dx, dy), cm = {l: c.l - m, r: c.r + m, t: c.t - m, b: c.b + m};
    if (limites && (c.l < limites.l || c.r > limites.r || c.t < limites.t || c.b > limites.b)) continue;
    if ((ocupados || []).some(o => sobrepoe(c, o))) continue;
    const n = segs.filter(s => segCruzaCaixa(s, cm)).length;
    if (!n) return {dx, dy, coberto: false};
    if (!melhor || n < melhor.n) melhor = {dx, dy, n};
  }
  return melhor ? {dx: melhor.dx, dy: melhor.dy, coberto: true} : {dx: 0, dy: 0, coberto: true};
}

// os lugares a tentar, do mais perto ao mais longe: o valor da coluna prefere subir (fica sobre a coluna dele); o rótulo da curva vai para qualquer
// lado livre (acima, abaixo ou ao lado do ponto). Puro: o teste confere que o 1º é ficar onde está e que há lugar dos dois lados.
function candidatos430(ehCurva, w, h) {
  const out = [[0, 0]];
  if (!ehCurva) {
    for (let dy = -8; dy >= -96; dy -= 8) out.push([0, dy]);
    [-1, 1].forEach(sx => { for (let dy = 0; dy >= -64; dy -= 16) out.push([sx * (w / 2 + 8), dy]); });
    return out;
  }
  const grade = [];
  for (let k = -8; k <= 8; k++) for (let dy = -128; dy <= 128; dy += 8) if (k || dy) grade.push([k * w / 4, dy]);
  grade.sort((a, b) => Math.hypot(a[0] * 2, a[1]) - Math.hypot(b[0] * 2, b[1]));   // andar na horizontal custa o dobro (o rótulo fica sobre o ponto dele)
  return out.concat(grade);
}

// as larguras a tentar quando o rótulo da curva não acha lado livre numa linha só: cada vez mais estreito, nunca abaixo de 88 px (o rótulo quebra
// em mais linhas, o texto é o mesmo). Puro: o teste confere que vêm em ordem decrescente e abaixo da largura de uma linha.
function largurasQuebra430(w) {
  return [0.62, 0.5, 0.4].map(f => Math.round(w * f)).filter(x => x >= 88 && x < w);
}

/* ---------------------------------------------------------------- regra 430: no desenho (posRender e a mudança de largura chamam) */
function livrarRotulos(root) {
  const doc = typeof document !== 'undefined' ? document : null; if (!doc || !doc.querySelectorAll) return;
  // crítica C6a, M3: no celular o gráfico de Anos rola de lado (cada coluna com ≥ 48 px de toque, casca.css); o ano escolhido fica no meio da janela
  (root || doc).querySelectorAll('.an-graf').forEach(g => {
    if (!(g.scrollWidth > g.clientWidth + 1)) return;
    const s = g.querySelector('button.col-c.sel') || g.querySelector('button.col-c:last-of-type'); if (!s) return;
    g.scrollLeft = Math.max(0, s.offsetLeft + s.offsetWidth / 2 - g.clientWidth / 2);
  });
  (root || doc).querySelectorAll('.curva, .an-graf .col-plot').forEach(cx => {
    cx.querySelectorAll('.r430-fio').forEach(f => f.remove());
    const R = cx.getBoundingClientRect(); if (!R.width) return;
    const segs = [];
    cx.querySelectorAll('svg').forEach(svg => {
      const Sv = svg.getBoundingClientRect(), px = (x, y) => [Sv.left - R.left + x / 100 * Sv.width, Sv.top - R.top + y / 100 * Sv.height];
      svg.querySelectorAll('polyline').forEach(pl => {
        const P = String(pl.getAttribute('points') || '').trim().split(/\s+/).map(p => p.split(',').map(Number)).filter(p => p.length === 2 && isFinite(p[0]) && isFinite(p[1]));
        for (let i = 1; i < P.length; i++) segs.push(px(P[i - 1][0], P[i - 1][1]).concat(px(P[i][0], P[i][1])));
      });
      svg.querySelectorAll('line').forEach(l => { const a = ['x1', 'y1', 'x2', 'y2'].map(k => +l.getAttribute(k)); segs.push(px(a[0], a[1]).concat(px(a[2], a[3]))); });
    });
    const caixaDe = el => { el.style.translate = ''; const r = el.getBoundingClientRect(); return {l: r.left - R.left, r: r.right - R.left, t: r.top - R.top, b: r.bottom - R.top}; };
    const ocupados = [], lim = {l: 0, r: R.width, t: 0, b: R.height};
    // bandeiras de marco: na faixa de cima, em até duas fileiras (a linha não entra nesta faixa: o topo da coluna mais alta fica abaixo dela)
    cx.querySelectorAll('.an-band').forEach(b => {
      b.style.top = '4px'; let c = caixaDe(b);
      if (ocupados.some(o => sobrepoe(c, o))) { b.style.top = '32px'; c = caixaDe(b); }
      const dx = c.l < 0 ? -c.l : c.r > R.width ? R.width - c.r : 0;   // a 1ª e a última bandeira não saem do gráfico
      if (dx) { b.style.translate = dx + 'px 0'; c = moverCaixa(c, dx, 0); }
      ocupados.push(c);
    });
    const ehCurva = cx.classList.contains('curva');
    cx.querySelectorAll(ehCurva ? '.curva-l' : '.col-v').forEach(el => {
      if (ehCurva) { el.style.whiteSpace = ''; el.style.width = ''; }   // a medida de cada desenho parte do rótulo numa linha só
      let c = caixaDe(el); if (c.r - c.l < 1) return;   // rótulo escondido (celular: só o ano escolhido mostra o valor)
      const w = c.r - c.l;
      let ax, ay;   // o ponto do dado: onde o fio encosta
      if (ehCurva) { ax = parseFloat(el.style.left) / 100 * R.width; ay = parseFloat(el.style.top) / 100 * R.height; }
      else { ax = (c.l + c.r) / 2; ay = c.b + 6; }
      const cand = candidatos430(ehCurva, w, c.b - c.t);
      let L = escolherLugar(c, cand, segs, ocupados, lim, 2);
      // crítica C5 (regra 430 a 375 px): sem lado livre, o rótulo da curva quebra em mais linhas (o MESMO texto, caixa mais estreita) e procura de novo;
      // nada se corta. Nenhuma largura livre = volta a uma linha e fica «coberto» (o print e o teste acham)
      if (L.coberto && ehCurva) {
        for (const lq of largurasQuebra430(w)) {
          el.style.whiteSpace = 'normal'; el.style.width = lq + 'px';
          const c2 = caixaDe(el), L2 = escolherLugar(c2, candidatos430(true, c2.r - c2.l, c2.b - c2.t), segs, ocupados, lim, 2);
          if (!L2.coberto) { c = c2; L = L2; break; }
        }
        if (L.coberto) { el.style.whiteSpace = ''; el.style.width = ''; c = caixaDe(el); }
      }
      const fim = moverCaixa(c, L.dx, L.dy);
      el.dataset.rotuloCoberto = L.coberto ? 'sim' : 'nao';
      ocupados.push(fim);
      if (!L.dx && !L.dy) return;
      el.style.translate = L.dx + 'px ' + L.dy + 'px';
      const bx = Math.max(fim.l, Math.min(ax, fim.r)), by = Math.max(fim.t, Math.min(ay, fim.b)), len = Math.hypot(bx - ax, by - ay);
      if (len < 4) return;
      const f = doc.createElement('i'); f.className = 'r430-fio'; f.setAttribute('aria-hidden', 'true');   // o fio: do ponto do dado à borda mais perto do rótulo
      f.style.left = ax.toFixed(1) + 'px'; f.style.top = ay.toFixed(1) + 'px'; f.style.width = len.toFixed(1) + 'px';
      f.style.transform = 'rotate(' + Math.atan2(by - ay, bx - ax).toFixed(4) + 'rad)';
      cx.appendChild(f);
    });
  });
}
if (typeof window !== 'undefined' && window.addEventListener) {
  let tR430; window.addEventListener('resize', () => { clearTimeout(tR430); tR430 = setTimeout(() => livrarRotulos(), 150); });
}

if (typeof module === 'object' && module.exports) module.exports = {modeloAnos, segCruzaCaixa, escolherLugar, candidatos430, largurasQuebra430};
