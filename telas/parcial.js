/* parcial.js · o mês em andamento no topo do Painel (D146: «Sempre mostre Novembro atualizado parcialmente com Boursorama!», Tobia 30/12). Escrito à mão.
 *
 * Lê `v8.parcial` (CONTRATO «Painel», campo mes_parcial), que o motor publica: os meses depois do último mês fechado, com o que o livro já tem.
 * Nenhum número é calculado aqui: soma, contagem, bloco e o total «a classificar» vêm do motor; a tela só escolhe o que mostrar e formata.
 * Mês sem nenhuma linha (nem no livro, nem na fila): sem cartão. Sem `v8.parcial` (rodada antiga): sem cartão, o Painel fica como era.
 * «Mês fechado» não muda: segue sendo o do chip do topo, que exige o Oráculo VERDE (D142).
 * «Esconder valores»: só o valor em moeda some (o money mascara); contagem e data ficam (.fr-int, como nas frases).
 * Conserto desenho r1 (CRITICA-parcial-desenho-r1-2): classe própria `.pc-cartao` (a `.parcial` vazava para a coluna do gráfico, G1);
 * «Bourso no livro até» no lugar de «atualizado em» (G2); negrito no valor, não no rótulo; método no ⓘ, nunca no rodapé nem só no title;
 * link numa linha própria de 48 px; mês no formato do app («nov/26»).
 * Conserto desenho r1, fase 1 (itens 8–10 e 3 do pacote): blocos em grade de 4 a partir de 768 px, com «n · nome» na cor do bloco (no celular, a lista
 * com o «n ·» e a cor); mês sem Bourso no livro (`n_lanc_bourso === 0`) numa linha só, sem a lista; o link para a Rotina uma vez por cartão;
 * «lançamentos» por extenso e «atualização» no lugar de «rodada»; o valor «a classificar» em âmbar (processo, DESIGN).
 * Fase 2 (itens 6, 7 e 11; campos do motor, todos opcionais): `n_classificados` no sub (fecha com «a classificar» embaixo), `saidas_ate_agora_eur` ao lado do título,
 * `orcado_mes_eur` no bloco 2 sem semáforo (o mês não acabou) e `bourso_ate` do mês no lugar da data global. Campo ausente: o cartão de antes; nulo: não diz nada.
 */
(function (raiz, fabrica) {
  var P = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = P;
  else raiz.Parcial = P;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function cont(x, um, varios) { return '<span class="fr-int">' + x + '</span> ' + (x === 1 ? um : varios); }

  // os meses que têm o que mostrar, na ordem publicada (do mais antigo ao mais novo)
  function meses(P) {
    if (!P || !Array.isArray(P.meses)) return [];
    return P.meses.filter(function (m) {
      var a = (m && m.a_classificar) || {}, fl = a.fila || {};
      return m && (n(m.n_lanc) > 0 || n(fl.n) > 0);
    });
  }

  var ROT_ACL = '<span class="pc-rot">A classificar:</span> ';
  // a fila foi lida e tem linha: só aí o cartão leva o link para a Rotina (uma vez por cartão, no fim)
  function temFila(m) { var a = (m && m.a_classificar) || {}, fl = a.fila; return !!fl && n(a.n) > 0; }
  // M1 (crítica r2): linha da lista em moeda sem câmbio não entra em euro; a contagem dela vai ao lado do total, nunca calada
  function semValor(m) { var fl = (m.a_classificar || {}).fila, k = fl ? n(fl.n_sem_valor) : 0; return k > 0 ? 'sem ' + cont(k, 'lançamento', 'lançamentos') + ' em outra moeda' : ''; }
  function aClassificar(m, f) {
    var a = m.a_classificar || {}, fl = a.fila, nl = n(a.livro_n);
    if (fl === null || fl === undefined) {
      return '<p class="pc-acl">' + (nl ? ROT_ACL + cont(nl, 'lançamento', 'lançamentos') + ' do livro · <b>' + f.money(n(a.livro_eur), 'EUR') + '</b>. ' : '') +
        '<span class="apoio">A lista «a classificar» não foi lida nesta atualização.</span></p>';
    }
    var tot = n(a.n);
    if (!tot) return '<p class="pc-acl">' + ROT_ACL + 'nenhum lançamento.</p>';
    var resp = n(fl.n_respondidas);
    var sv = semValor(m);
    return '<p class="pc-acl">' + ROT_ACL + cont(tot, 'lançamento', 'lançamentos') + ' · saídas <b>' + f.money(n(a.saidas_eur), 'EUR') + '</b>' + (sv ? ' · <span class="apoio pc-sv">' + sv + '</span>' : '') +
      (resp ? ' <span class="apoio">(' + cont(resp, 'já respondido entra', 'já respondidos entram') + ' na próxima atualização)</span>' : '') + '</p>';
  }
  // a mesma leitura, curta, para o mês que sai numa linha só
  function aClassificarCurto(m, f) {
    var a = m.a_classificar || {}, fl = a.fila, nl = n(a.livro_n);
    if (fl === null || fl === undefined) return (nl ? cont(nl, 'a classificar no livro', 'a classificar no livro') + ' · ' : '') + 'lista «a classificar» não lida nesta atualização';
    if (!n(a.n)) return 'nada a classificar';
    var sv = semValor(m);
    return cont(n(a.n), 'a classificar', 'a classificar') + ' <b class="pc-am">' + f.money(n(a.saidas_eur), 'EUR') + '</b>' + (sv ? ' (' + sv + ')' : '');
  }

  // a cor do bloco é a do resto do app (token `--cN-t`); bloco sem número conhecido fica no texto principal
  function corBloco(id) { return /^[1-6]$/.test(String(id)) ? 'var(--c' + id + '-t)' : 'var(--txt-1)'; }
  function blocoLi(b, f) {
    var id = String(b.id == null ? '' : b.id);
    return '<li style="--ct:' + corBloco(id) + '"><span class="pc-nome">' + (id ? '<span class="pc-nb">' + esc(id) + ' ·</span> ' : '') + esc(b.nome) + '</span>' +
      '<b class="pc-val">' + f.money(n(b.realizado_eur), 'EUR') + '</b><span class="pc-n">' + cont(n(b.n_lanc), 'lançamento', 'lançamentos') + '</span>' +
      // item 11: o orçado do mês ao lado do realizado parcial, só no Cotidiano e sem semáforo (o mês não acabou; o chip mentiria)
      (id === '2' && num(b.orcado_mes_eur) ? '<span class="pc-orc">orçado do mês <b>' + f.money(b.orcado_mes_eur, 'EUR') + '</b></span>' : '') + '</li>';
  }

  // o mês no formato do resto do app («nov/26»); o rótulo do motor só quando o código do mês não vier
  function rotMes(m, f) { return /^\d{4}-\d{2}$/.test(String(m.mes || '')) && f.mesPt ? f.mesPt(m.mes) : String(m.rotulo || m.mes || ''); }

  // o método do cartão mora no ⓘ (DESIGN v7: texto de método fora da tela; nunca só no hover)
  var METODO = '<b>Parcial:</b> o mês ainda não fechou, e os números mudam a cada atualização. É o que o livro já tem, pelo mês do lançamento. ' +
    'O mês só fecha quando o Oráculo conferir todas as fontes. <b>Saiu até agora</b> soma o que já está classificado e o que ainda falta classificar. ' +
    'O orçado do mês do Cotidiano aparece sem semáforo: com o mês andando, a cor diria «abaixo do orçado» antes da hora.';

  function titulo(rot, f) {
    return '<h2 class="pc-t"><span class="fr-int">' + esc(rot) + '</span> ' + f.pil('ambar peq', 'parcial') + (f.pop ? f.pop(METODO, 'o que quer dizer «parcial»') : '') + '</h2>';
  }

  // mês sem nenhuma linha da Bourso no livro (o motor diz: `n_lanc_bourso === 0`): uma linha só, sem a lista dos blocos (item 9)
  function mesCurto(m, f) {
    var rot = rotMes(m, f);
    return '<article class="pc-mes pc-curto" aria-label="' + esc(rot) + ', parcial">' + titulo(rot, f) +
      '<p class="pc-linha"><span class="pc-seg">a Bourso deste mês ainda não entrou no livro</span> · <span class="pc-seg"><b>' + f.money(n(m.saidas_classificadas_eur), 'EUR') + '</b> em saídas classificadas</span> · ' +
      '<span class="pc-seg">' + aClassificarCurto(m, f) + '</span></p></article>';
  }

  function mes(m, P, f) {
    if (m.n_lanc_bourso === 0) return mesCurto(m, f);
    var bl = (m.blocos || []).filter(function (b) { return n(b.n_lanc) > 0; });
    // a data é a da última linha da Bourso NO LIVRO (não a da coleta); quem diz se o mês tem Bourso é o motor (`n_lanc_bourso`). Campo ausente (rodada antiga): não afirma nada
    // G2 (desenho r1): a data é a do último lançamento da Bourso que já está no livro, não a de uma «atualização»; «lançamentos até» só quando diz outra coisa
    // `bourso_ate` (fase 2) é a data DAQUELE mês; rodada sem o campo segue com a data global
    var bo = P.bourso || {}, sub = [], boData = ('bourso_ate' in m) ? m.bourso_ate : bo.ultima_data_no_livro, boAte = m.n_lanc_bourso > 0 && boData ? boData : '';
    if (boAte) sub.push('Bourso no livro até <span class="fr-int">' + esc(f.dataBr(boAte)) + '</span>');
    if (m.ultima_data && m.ultima_data !== boAte) sub.push('lançamentos até <span class="fr-int">' + esc(f.dataBr(m.ultima_data)) + '</span>');
    // item 6: com `n_classificados`, a contagem é a dos classificados, e fecha com o «a classificar» logo abaixo
    sub.push(num(m.n_classificados) ? cont(m.n_classificados, 'lançamento classificado', 'lançamentos classificados') : cont(n(m.n_lanc), 'lançamento no livro', 'lançamentos no livro'));
    var linhas = bl.map(function (b) { return blocoLi(b, f); }).join('');
    var rot = rotMes(m, f);
    // item 7: quanto já saiu no mês, publicado pela rodada; os dois totais de baixo são a composição dele
    var sv = semValor(m), ja = num(m.saidas_ate_agora_eur) ? '<p class="pc-ja">saiu até agora <b>' + f.money(m.saidas_ate_agora_eur, 'EUR') + '</b>' + (sv ? ' <span class="apoio pc-sv">' + sv + '</span>' : '') + '</p>' : '';
    return '<article class="pc-mes" aria-label="' + esc(rot) + ', parcial">' + (ja ? '<div class="pc-cab">' + titulo(rot, f) + ja + '</div>' : titulo(rot, f)) +
      '<p class="apoio pc-sub">' + sub.join(' · ') + '</p>' +
      (linhas ? '<ul class="pc-bl" aria-label="Por bloco">' + linhas + '</ul>' : '') +
      '<p class="pc-tot"><span class="pc-rot">Saídas já classificadas:</span> <b>' + f.money(n(m.saidas_classificadas_eur), 'EUR') + '</b></p>' +
      aClassificar(m, f) + '</article>';
  }

  // BACKLOG 573: os totais que somam o livro inteiro (ano em Anos, «já assumido» e «a receber» do bloco 4, Fluxo, termômetro) já contam
  // os meses parciais com linha no livro. A frase diz quais, ano a ano, pela lista do motor; nenhuma conta, só a escolha do texto.
  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function porAno(P) {
    var g = [], idx = {};
    (P && Array.isArray(P.meses) ? P.meses : []).forEach(function (m) {
      var r = /^(\d{4})-(\d{2})$/.exec(String(m && m.mes || ''));
      if (!r || !(n(m.n_lanc) > 0) || !MESES[+r[2] - 1]) return;
      if (!(r[1] in idx)) { idx[r[1]] = g.length; g.push({ ano: r[1], meses: [] }); }
      g[idx[r[1]]].meses.push(MESES[+r[2] - 1]);
    });
    return g;
  }
  function lista(ms) { return (ms.length > 1 ? ms.slice(0, -1).join(', ') + ' e ' + ms[ms.length - 1] : ms[0]) + (ms.length > 1 ? ' parciais' : ' parcial'); }
  function inclui(D, rota) {
    var g = porAno(D && D.v8 && D.v8.parcial);
    if (!g.length) return '';
    var todos = [].concat.apply([], g.map(function (x) { return x.meses; }));
    // G3 (crítica r2): no Painel o acumulado do ano vai até o mês fechado; o que conta os parciais ali é só o «já assumido» do bloco 4 (RETORNO-bourso-dez-parcial).
    // o mês fechado não se repete (ele está no chip do topo, D142)
    var t = rota === 'anos' ? esc(g.map(function (x) { return 'O total de ' + x.ano + ' inclui ' + lista(x.meses) + '.'; }).join(' '))
      // M4 (r2): no Fluxo o parcial entra pelo reembolso de gastos daqueles meses, ainda por entrar
      : rota === 'fluxo' ? esc('O «a receber» já conta o reembolso de gastos de ' + lista(todos).replace(/ parcia(l|is)$/, '') + ', ' + (todos.length > 1 ? 'meses que ainda não fecharam' : 'mês que ainda não fechou') + '.')
      : rota === 'painel' ? esc('O «já assumido» do bloco 4 já conta ' + lista(todos) + '. O acumulado deste Painel vai até o mês fechado (o do topo); o ano com os parciais está em ') + '<a href="#anos">Anos</a>.'
      : '';
    return t ? '<p class="apoio pc-inclui">' + t + '</p>' : '';
  }

  // o cartão inteiro; '' quando não há mês parcial com linha
  function cartao(D, f) {
    var P = D && D.v8 && D.v8.parcial, L = meses(P);
    if (!L.length) return '';
    // o mês fechado já está no chip do topo (D142): o cartão não o repete; o link para a Rotina sai uma vez, no fim
    return '<section class="pc-cartao" aria-label="Mês em andamento">' + L.map(function (m) { return mes(m, P, f); }).join('') +
      inclui(D, 'painel') + (L.some(temFila) ? '<p class="pc-acao"><a class="pc-ir" href="#rotina">classificar na Rotina</a></p>' : '') + '</section>';
  }

  return { cartao: cartao, meses: meses, inclui: inclui };
});
