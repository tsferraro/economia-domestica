/* frases.js · as três frases do topo de cada tela (estudo 16, BACKLOG 423; CONTRATO «leitura_frases», RETORNO-c6b-motor). Escrito à mão.
 *
 * O motor escreve as frases e publica os números delas; a tela só põe cada número no lugar da marca {nN}, formatado pelo `formato` publicado.
 * Nenhum número é recalculado aqui. Frase 1 é o título do cartão; 2 e 3 vêm embaixo, na ordem publicada (frase_ordem).
 * Cada frase leva ao trecho da tela que a explica (frase_link_ancora): um botão que rola até lá (um href mudaria a rota).
 * Sem «leitura_frases» publicada para a tela: nenhum cartão (a tela fica como era). O Painel não tem frases (G157).
 * «Esconder valores»: só o valor em moeda some (o € sai de `money`, que mascara); contagem, data, mês e % ficam (crítica r1, M3: contagem não é valor).
 *   Por isso o cartão entra no HTML DEPOIS do `mascaraHtml` da casca (troca frases_render).
 * As âncoras que o motor cita ganham id no DOM (`marcar`, chamado pela casca a cada desenho), sem rota nova.
 */
(function (raiz, fabrica) {
  var F = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = F;
  else raiz.Frases = F;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // rota do app → tela publicada (a Simulação mora na rota «orcamento»)
  var TELA_DA_ROTA = { orcamento: 'simulacao', fluxo: 'fluxo', livro: 'livro', viagens: 'viagens', anos: 'anos', rotina: 'rotina' };
  var CHIP = { acima: ['verm', 'acima'], abaixo: ['verde', 'abaixo'], no_plano: ['azul', 'no plano'] };

  // âncora citada pelo motor → onde ela mora na tela (seletor, ou função que acha o elemento). `det`: a seção recolhível que se abre antes de rolar.
  var ANCORAS = {
    'simulacao-sobra': { sel: '#orc-bloco-6' },
    'simulacao-ja-se-sabe': { sel: '#orc-bloco-aj' },
    'simulacao-meta': { sel: '#orc-bloco-6 .res-2n' },
    'fluxo-listas': { sel: '.pend-cols' },
    'fluxo-saldo': { sel: 'section[aria-label="Linha do tempo"]' },
    'fluxo-competencia': { det: 'fx-cxc' },
    'livro-busca': { sel: '.lv-top' },
    'livro-a-classificar': { sel: '.lv-atalhos', senao: '#lv-chips' },
    'livro-total': { sel: '#lv-pe' },
    'viagens-ano': { sel: 'section.bloco[aria-label="Bloco 3 · Viagens"]' },
    'viagens-lista': { sel: 'section.secao' },
    'viagens-planejar': { sel: 'section.bloco[aria-label="Planejar o próximo verão"]' },
    'anos-grafico': { sel: 'section.bloco' },
    'anos-marco': { sel: 'aside.marco' },
    'anos-montagem': { det: 'an-tab' },
    'rotina-contas': { n: ['.rt-faixa .fx', 0] },
    'rotina-falta': { sel: '.conta-lista' },
    'rotina-proxima': { n: ['.rt-faixa .fx', 1] },
  };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // as frases publicadas da tela, na ordem; null quando não há o que mostrar (nada, ou lista que não é lista)
  function daTela(porTela, rota) {
    var t = TELA_DA_ROTA[rota], L = t && porTela ? porTela[t] : null;
    if (!Array.isArray(L)) return null;
    L = L.filter(function (f) { return f && typeof f.frase_texto === 'string' && f.frase_texto.trim(); });
    if (!L.length) return null;
    return L.slice().sort(function (a, b) { return (Number(a.frase_ordem) || 0) - (Number(b.frase_ordem) || 0); }).slice(0, 3);
  }

  // um número publicado, no formato publicado; f = os formatadores da casca (money · fmt · dataBr · mesPt), para o «Esconder valores» valer
  function numero(n, f) {
    var v = n ? n.valor : null;
    if (v == null || v === '') return 'N/D';
    switch (n.formato) {
      case 'eur': return typeof v === 'number' ? f.money(v, 'EUR') : 'N/D';
      case 'pct': return typeof v === 'number' ? (v < 0 ? '−' : '') + f.fmt(v, 0) + '\u00a0%' : 'N/D';
      case 'int': return typeof v === 'number' ? (v < 0 ? '−' : '') + f.fmt(v, 0) : 'N/D';
      case 'data': return /^\d{4}-\d{2}-\d{2}/.test(String(v)) ? f.dataBr(String(v)) : esc(v);
      case 'mes': return /^\d{4}-\d{2}/.test(String(v)) ? f.mesPt(String(v)) : esc(v);
      case 'ano': return esc(v);
      default: return esc(v);
    }
  }

  // o texto da frase com cada {nN} trocado pelo número publicado (em negrito); marca sem número publicado vira «N/D», nunca um número inventado
  function texto(fr, f) {
    var nums = {}, t = fr.frase_texto;
    if (f.oculto) t = t.replace('texto, valor, conta ou mês', 'texto, conta ou mês');   // crítica r1, M2: com os valores escondidos a busca não procura por valor, e a frase não promete
    (fr.frase_numeros || []).forEach(function (n) { if (n && n.n != null) nums[String(n.n).replace(/^n/, '')] = n; });   // o motor publica «n1» (e a marca é {n1})
    return esc(t).replace(/\{n(\d+)\}/g, function (m, k) {
      var n = nums[k], cont = n && n.formato === 'int' && typeof n.valor === 'number';   // contagem: .fr-int, que o mascararTexto da casca deixa à vista (crítica r1, M3)
      return '<b class="fr-n' + (cont ? ' fr-int' : '') + '">' + numero(n, f) + '</b>';
    });
  }

  function chip(fr, f) {
    var c = CHIP[fr.frase_chip];
    if (c) return f.pil(c[0] + ' peq', c[1]);
    if (!(fr.frase_numeros || []).length) return f.pil('neu peq', 'N/D', 'o motor não tem o número desta frase nesta rodada');
    return '';
  }

  var SETA = '<svg class="fr-ir" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  function linha(fr, f) {
    var anc = fr.frase_link_ancora ? ' data-econ="frase" data-anc="' + esc(fr.frase_link_ancora) + '"' : ' disabled';
    return '<button class="fr-l" type="button"' + anc + '><span class="fr-t">' + texto(fr, f) + ' ' + chip(fr, f) + '</span>' + SETA + '</button>';
  }

  // o cartão inteiro; '' quando a tela não tem frases publicadas
  function cartao(porTela, rota, f) {
    var L = daTela(porTela, rota);
    if (!L) return '';
    return '<section class="frases" aria-label="Leitura desta tela"><h2 class="fr-1">' + linha(L[0], f) + '</h2>' +
      (L.length > 1 ? '<ul>' + L.slice(1).map(function (fr) { return '<li>' + linha(fr, f) + '</li>'; }).join('') + '</ul>' : '') + '</section>';
  }

  // põe o cartão logo depois do cabeçalho da tela (o primeiro </header>); sem cabeçalho, no começo
  function comCartao(html, card) {
    if (!card) return html;
    var i = String(html).indexOf('</header>');
    return i < 0 ? card + html : html.slice(0, i + 9) + card + html.slice(i + 9);
  }

  // ---------------------------------------------------------------- âncoras no DOM (só no navegador)
  function achar(raizEl, anc) {
    if (!raizEl || !anc) return null;
    var d = raizEl.ownerDocument || raizEl;
    var ja = d.getElementById ? d.getElementById(anc) : null;
    if (ja) return ja;
    var a = ANCORAS[anc];
    if (!a) return null;
    if (a.sel) return raizEl.querySelector(a.sel) || (a.senao ? raizEl.querySelector(a.senao) : null);
    if (a.n) return raizEl.querySelectorAll(a.n[0])[a.n[1]] || null;
    if (a.det) { var b = raizEl.querySelector('[data-act="det"][data-k="' + a.det + '"]'); return b ? b.closest('.det') || b : null; }
    return null;
  }
  // dá a cada âncora citada que existe nesta tela o id que o motor cita (sem tirar o id que o elemento já tem: aí a âncora é achada pelo seletor)
  function marcar(raizEl) {
    if (!raizEl || !raizEl.querySelector) return 0;
    var n = 0;
    Object.keys(ANCORAS).forEach(function (anc) {
      var d = raizEl.ownerDocument || raizEl;
      if (d.getElementById(anc)) return;
      var el = achar(raizEl, anc);
      if (el && !el.id) { el.id = anc; n++; }
    });
    // as âncoras do sino em Viagens: «viagem-<tipo>» é o filtro do tipo no bloco 3 (o primeiro de cada tipo; a rosca repete o tipo)
    Array.prototype.forEach.call(raizEl.querySelectorAll('[data-act="vg-tipo"][data-v]'), function (b) {
      var id = 'viagem-' + b.getAttribute('data-v'), d = raizEl.ownerDocument || raizEl;
      if (!b.id && !d.getElementById(id)) { b.id = id; n++; }
    });
    return n;
  }

  // leva à âncora na tela que está à vista: abre o que precisa abrir (bloco do Painel, tipo de viagem, conta da Rotina, seção recolhível), rola e destaca.
  // c = {S, render, pnIr, rolarBloco, rota, doc}; devolve false quando a âncora não está nesta tela (quem chama decide se espera a tela carregar)
  function ir(anc, c) {
    var d = c.doc, main = d.getElementById('main'), m, el;
    if (!main || !anc) return false;
    if ((m = /^bloco-(\w+)$/.exec(anc))) {                       // aviso de estouro: o bloco do Painel, aberto (o mesmo gesto do menu de blocos)
      if (c.rota() !== 'painel' || !d.getElementById('pn-bloco-' + m[1])) return false;
      c.pnIr(m[1]); destacar(d.getElementById('pn-bloco-' + m[1])); return true;
    }
    if ((m = /^viagem-(.+)$/.exec(anc))) {                         // aviso de viagem: o tipo escolhido no bloco 3 de Viagens
      if (c.rota() !== 'viagens' || !achar(main, 'viagens-ano')) return false;
      if (c.S.vg && c.S.vg.tipo !== m[1] && main.querySelector('[data-act="vg-tipo"][data-v="' + m[1] + '"]')) { c.S.vg.tipo = m[1]; c.render(true); }
      var bl = achar(d.getElementById('main'), 'viagens-ano');
      if (!bl) return false;
      if (!bl.id) bl.id = 'viagens-ano';
      c.rolarBloco(bl.id); destacar(bl); return true;
    }
    if ((m = /^conta-(.+)$/.exec(anc))) {                          // aviso de extrato: a conta da Rotina, com o «o que falta» aberto
      if (c.rota() !== 'rotina' || !d.getElementById(anc)) return false;
      if (c.S.det && !c.S.det['rt-c-' + m[1]]) { c.S.det['rt-c-' + m[1]] = true; c.render(true); }
    }
    var a = ANCORAS[anc];
    if (a && a.det && c.S.det && !c.S.det[a.det] && main.querySelector('[data-act="det"][data-k="' + a.det + '"]')) { c.S.det[a.det] = true; c.render(true); }
    main = d.getElementById('main');
    el = achar(main, anc);
    if (!el) return false;
    if (!el.id) el.id = anc;
    c.rolarBloco(el.id); destacar(el); return true;
  }
  // o alvo fica marcado por um instante (contorno, sem movimento) e recebe o foco sem rolar de novo
  function destacar(el) {
    if (!el) return;
    el.classList.add('econ-alvo');
    if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.setAttribute('tabindex', '-1');
    try { el.focus({ preventScroll: true }); } catch (e) { /* sem foco: só o contorno */ }
    setTimeout(function () { el.classList.remove('econ-alvo'); }, 2400);
  }

  return { TELA_DA_ROTA: TELA_DA_ROTA, ANCORAS: ANCORAS, ir: ir, daTela: daTela, numero: numero, texto: texto, cartao: cartao, comCartao: comCartao, achar: achar, marcar: marcar };
});
