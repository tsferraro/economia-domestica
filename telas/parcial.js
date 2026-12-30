/* parcial.js · o mês em andamento no topo do Painel (D146: «Sempre mostre Novembro atualizado parcialmente com Boursorama!», Tobia 30/12). Escrito à mão.
 *
 * Lê `v8.parcial` (CONTRATO «Painel», campo mes_parcial), que o motor publica: os meses depois do último mês fechado, com o que o livro já tem.
 * Nenhum número é calculado aqui: soma, contagem, bloco e o total «a classificar» vêm do motor; a tela só escolhe o que mostrar e formata.
 * Mês sem nenhuma linha (nem no livro, nem na fila): sem cartão. Sem `v8.parcial` (rodada antiga): sem cartão, o Painel fica como era.
 * «Mês fechado» não muda: segue sendo o do chip do topo, que exige o Oráculo VERDE (D142).
 * «Esconder valores»: só o valor em moeda some (o money mascara); contagem e data ficam (.fr-int, como nas frases).
 */
(function (raiz, fabrica) {
  var P = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = P;
  else raiz.Parcial = P;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function cont(x, um, varios) { return '<span class="fr-int">' + x + '</span> ' + (x === 1 ? um : varios); }

  // os meses que têm o que mostrar, na ordem publicada (do mais antigo ao mais novo)
  function meses(P) {
    if (!P || !Array.isArray(P.meses)) return [];
    return P.meses.filter(function (m) {
      var a = (m && m.a_classificar) || {}, fl = a.fila || {};
      return m && (n(m.n_lanc) > 0 || n(fl.n) > 0);
    });
  }

  function aClassificar(m, f) {
    var a = m.a_classificar || {}, fl = a.fila, nl = n(a.livro_n);
    if (fl === null || fl === undefined) {
      return '<p class="pc-acl">' + (nl ? '<b>A classificar:</b> ' + cont(nl, 'lançamento', 'lançamentos') + ' do livro · ' + f.money(n(a.livro_eur), 'EUR') + '. ' : '') +
        '<span class="apoio">A fila «a classificar» não foi lida nesta rodada.</span></p>';
    }
    var tot = n(a.n);
    if (!tot) return '<p class="pc-acl"><b>A classificar:</b> nenhum lançamento.</p>';
    var resp = n(fl.n_respondidas);
    return '<p class="pc-acl"><b>A classificar:</b> ' + cont(tot, 'lançamento', 'lançamentos') + ' · saídas ' + f.money(n(a.saidas_eur), 'EUR') +
      (resp ? ' <span class="apoio">(' + cont(resp, 'já respondido entra', 'já respondidos entram') + ' na próxima rodada)</span>' : '') +
      ' <a class="pc-ir" href="#rotina">classificar na Rotina</a></p>';
  }

  function mes(m, P, f) {
    var bl = (m.blocos || []).filter(function (b) { return n(b.n_lanc) > 0; });
    // a data é a da última linha da Bourso NO LIVRO (não a da coleta); quem diz se o mês tem Bourso é o motor (`n_lanc_bourso`). Campo ausente (rodada antiga): não afirma nada
    var bo = P.bourso || {}, sub = [];
    if (m.n_lanc_bourso === 0) sub.push('a Bourso deste mês ainda não entrou no livro');
    else if (m.n_lanc_bourso > 0 && bo.ultima_data_no_livro) sub.push('atualizado em <span class="fr-int">' + esc(f.dataBr(bo.ultima_data_no_livro)) + '</span> (Bourso)');
    if (m.ultima_data) sub.push('lançamentos até <span class="fr-int">' + esc(f.dataBr(m.ultima_data)) + '</span>');
    sub.push(cont(n(m.n_lanc), 'lançamento no livro', 'lançamentos no livro'));
    var linhas = bl.map(function (b) {
      return '<li><span class="pc-nome">' + esc(b.nome) + '</span><span class="pc-v"><b>' + f.money(n(b.realizado_eur), 'EUR') + '</b> <span class="apoio">' + cont(n(b.n_lanc), 'lanç.', 'lanç.') + '</span></span></li>';
    }).join('');
    return '<article class="pc-mes" aria-label="' + esc(m.rotulo || m.mes) + ', parcial">' +
      '<h2 class="pc-t"><span class="fr-int">' + esc(m.rotulo || m.mes) + '</span> ' + f.pil('ambar peq', 'parcial', 'o mês ainda não fechou: os números mudam a cada rodada') + '</h2>' +
      '<p class="apoio pc-sub">' + sub.join(' · ') + '</p>' +
      (linhas ? '<ul class="pc-bl">' + linhas + '</ul>' : '') +
      '<p class="pc-tot"><b>Saídas já classificadas:</b> ' + f.money(n(m.saidas_classificadas_eur), 'EUR') + '</p>' +
      aClassificar(m, f) + '</article>';
  }

  // o cartão inteiro; '' quando não há mês parcial com linha
  function cartao(D, f) {
    var P = D && D.v8 && D.v8.parcial, L = meses(P);
    if (!L.length) return '';
    var fechado = P.ultimo_mes_fechado ? f.mesPt(P.ultimo_mes_fechado) : '';
    return '<section class="parcial" aria-label="Mês em andamento">' + L.map(function (m) { return mes(m, P, f); }).join('') +
      '<p class="apoio pc-nota">Parcial: o que o livro já tem, pelo mês do lançamento. O mês só fecha quando o Oráculo conferir todas as fontes' +
      (fechado ? '; até lá o mês fechado segue <span class="fr-int">' + esc(fechado) + '</span>' : '') + '.</p></section>';
  }

  return { cartao: cartao, meses: meses };
});
