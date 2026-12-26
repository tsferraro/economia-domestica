/* sino.js · o sino de avisos da barra do topo (estudo 17, BACKLOG 425, J13; SPEC «Sino»; CONTRATO § 3e). Escrito à mão.
 *
 * O número é `avisos_total`, como o motor publicou; a lista mostra os avisos publicados (até 7), na ordem publicada (do mais caro ao mais barato,
 * com o mais antigo primeiro no empate e os sem valor no fim: a ordem é do motor, a tela não reordena nem recalcula). Cada aviso diz o quê, quanto,
 * desde quando, e tem o botão do gesto que resolve, que leva à tela e ao trecho do aviso. Mais de 7: «+ N outros» na última linha.
 * Sem aviso: o sino fica sem número e o painel diz «Nenhum aviso agora.» Não há «lido», «adiar» nem aviso guardado: nada vai para o aparelho.
 * Sem `avisos_total` publicado (rodada de antes do sino): o botão não aparece (não se afirma «nenhum aviso» sem o motor ter contado).
 * «Esconder valores»: o € sai de `money` (que mascara) e valor em moeda no texto vira «•••»; contagem («há 86 dias»), data e o número de avisos ficam.
 */
(function (raiz, fabrica) {
  var F = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = F;
  else raiz.Sino = F;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX = 7;
  // nome da tela de destino publicado pelo motor → rota do app (as telas que existem; nenhuma rota nova)
  var ROTA_DA_TELA = { 'Painel': 'painel', 'Simulação': 'orcamento', 'Fluxo de caixa': 'fluxo', 'Livro-Caixa': 'livro', 'Viagens': 'viagens', 'Anos': 'anos', 'Rotina': 'rotina' };
  // o rótulo de cada gesto (Contrato.gs, botoes_simbolo)
  var GESTO = { abrir_bloco: 'Abrir bloco', abrir_fatura: 'Abrir fatura', abrir_conta: 'Abrir conta', abrir_reembolso: 'Abrir reembolso', abrir_viagem: 'Abrir viagem' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // o que o sino mostra, só do publicado: null quando o motor não publicou o sino
  function modelo(D) {
    if (!D || typeof D.avisos_total !== 'number' || !(D.avisos_total >= 0)) return null;
    var lista = (Array.isArray(D.avisos) ? D.avisos : []).filter(function (a) { return a && a.aviso_o_que; }).slice(0, MAX);
    var total = Math.round(D.avisos_total);
    return { total: total, lista: lista, outros: Math.max(0, total - lista.length) };
  }

  // para onde o gesto leva: {rota, ancora}, ou null quando a tela publicada não é uma tela do app (aí o botão fica «em breve», nunca um link morto)
  function destino(a) {
    var rota = ROTA_DA_TELA[a && a.aviso_destino_tela];
    return rota ? { rota: rota, ancora: a.aviso_destino_ancora || '' } : null;
  }

  // lista vazia = vazio sem número, mesmo que o total diga outra coisa (crítica r1, M5: o número e «Nenhum aviso agora.» juntos se contradizem)
  function contagem(m) { return !m || !m.total || !m.lista.length ? '' : (m.total > 99 ? '99+' : String(m.total)); }
  function rotuloBotao(m) { return !m ? 'Avisos' : (contagem(m) ? 'Avisos: ' + m.total : 'Avisos: nenhum agora'); }
  // «Esconder valores»: só o valor em moeda some; a contagem («há 86 dias») e a data ficam (crítica r1, M3). O o_que do motor não traz valor, mas se trouxer, some.
  function mascararMoeda(s) { return String(s).replace(/(€|R\$|US\$)(\s|\u00a0)?[−-]?\d[\d.,]*/g, '$1\u00a0•••'); }

  // f = formatadores da casca: money · dataBr
  function itemHtml(a, i, f) {
    var dst = destino(a), gesto = GESTO[a.aviso_gesto] || 'Abrir';
    var valor = typeof a.aviso_valor_eur === 'number' ? f.money(a.aviso_valor_eur, 'EUR') : '—';
    var desde = a.aviso_desde && /^\d{4}-\d{2}-\d{2}/.test(a.aviso_desde) ? 'desde ' + f.dataBr(a.aviso_desde) : 'desde N/D';
    var btn = dst ? '<button class="btn peq" type="button" data-econ="sino-ir" data-i="' + i + '">' + esc(gesto) + '</button>'
      : '<button class="btn peq" type="button" disabled title="esta tela chega numa próxima entrega">em breve</button>';
    return '<li class="sino-i"><div class="sino-t"><span class="sino-o">' + esc(f.oculto ? mascararMoeda(a.aviso_o_que) : a.aviso_o_que) + '</span><span class="sino-m"><b>' + valor + '</b><span>' + desde + '</span></span></div>' + btn + '</li>';
  }

  function painelHtml(m, f) {
    if (!m) return '';
    var cab = '<div class="sino-cab"><h2>Avisos</h2>' + (m.total ? '<span class="apoio">do mais caro ao mais barato</span>' : '') + '</div>';
    if (!m.lista.length) return cab + '<p class="sino-vazio">Nenhum aviso agora.</p>';
    return cab + '<ul class="sino-l">' + m.lista.map(function (a, i) { return itemHtml(a, i, f); }).join('') + '</ul>' +
      (m.outros > 0 ? '<p class="sino-mais">+ ' + m.outros + ' ' + (m.outros === 1 ? 'outro' : 'outros') + '</p>' : '');
  }

  // ---------------------------------------------------------------- no navegador
  // c = {doc, dados(), formatadores(), oculto(), irPara(rota, ancora)}
  function ligar(c) {
    var d = c.doc, b = d.getElementById('econ-sino'), pop = d.getElementById('econ-sino-pop');
    if (!b || !pop) return null;
    var m = null, chave = null;
    function badge() {
      m = modelo(c.dados());
      b.hidden = !m;
      var n = d.getElementById('econ-sino-n'), t = contagem(m);
      if (n) { n.textContent = t; n.hidden = !t; }
      b.setAttribute('aria-label', rotuloBotao(m));
      b.title = 'Avisos';
    }
    function desenhar() { chave = String(c.oculto()); pop.innerHTML = painelHtml(m, c.formatadores()); }
    function fechar(foco) { if (pop.hidden) return; pop.hidden = true; b.setAttribute('aria-expanded', 'false'); if (foco) b.focus(); }
    function abrir() { badge(); desenhar(); pop.hidden = false; b.setAttribute('aria-expanded', 'true'); var p = pop.querySelector('button:not([disabled])'); if (p) p.focus(); }
    b.addEventListener('click', function () { if (pop.hidden) abrir(); else fechar(false); });
    pop.addEventListener('click', function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest('[data-econ="sino-ir"]') : null;
      if (!t || !m) return;
      var a = m.lista[Number(t.getAttribute('data-i'))], dst = destino(a);
      if (!dst) return;
      fechar(false);
      c.irPara(dst.rota, dst.ancora);
    });
    d.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !pop.hidden) fechar(true); });
    d.addEventListener('click', function (ev) { if (!pop.hidden && !pop.contains(ev.target) && !b.contains(ev.target)) fechar(false); });
    if (d.defaultView) d.defaultView.addEventListener('hashchange', function () { fechar(false); });
    badge();
    // a casca chama depois de cada desenho: o «Esconder valores» muda o painel aberto na hora
    return { atualizar: function () { badge(); if (!pop.hidden && chave !== String(c.oculto())) desenhar(); }, fechar: fechar };
  }

  return { mascararMoeda: mascararMoeda, MAX: MAX, ROTA_DA_TELA: ROTA_DA_TELA, GESTO: GESTO, modelo: modelo, destino: destino, contagem: contagem, rotuloBotao: rotuloBotao, painelHtml: painelHtml, ligar: ligar };
});
