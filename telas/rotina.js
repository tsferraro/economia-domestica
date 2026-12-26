/* rotina.js · a tela Rotina (SPEC § 5 «Rotina», § 8; CONTRATO «Rotina»). Escrita à mão, não derivada: o mockup aprovado (v11) tinha a Rotina sem
 * saldo × calculado, sem a grade conta × mês e sem o log das rodadas, que o motor passou a publicar na C4 (scripts/motor/rotina_dados.py).
 * O desenho é o do mockup e do DESIGN.md (v11 «Rotina»: 2 cartões; uma linha por conta, a que falta primeiro; o que falta como detalhe da linha;
 * log sem registro em 1 linha) e usa as peças das telas derivadas (cabTela · faixa · det · lista3 · pil · money · aviso), que já estão carregadas.
 *
 * `rtModelo(D)` é PURA (roda no Node, sem DOM): devolve o que a tela mostra, na ordem das perguntas da SPEC. `viewRotina()` só desenha o modelo.
 * Ordem: o mês fechado está completo? · que conta falta e o que trava? · o saldo do extrato bate com o calculado, conta por conta? ·
 *        quando é a próxima cobrança? · o que as últimas rodadas fizeram (Oráculo)?
 * «sem saldo no extrato» e «sem_uso» não são erro: cinza, com o porquê em 1 linha. Divergência de saldo: vermelho, com o nome da conta.
 * C5: leitor só esboçado (`leitor_estado` «esboco») nunca diz «saldo bate»: cinza «leitor não verificado» (SPEC § Rotina «Mudança», BACKLOG 545);
 *     o veredito «completo» diz quantas contas ficaram sem saldo para conferir (BACKLOG 551); a fila «a classificar» (classificarFila) vem
 *     depois das contas, com a escolha categoria → item, o palpite já marcado e o envio em lote (o estado da escolha vive em ECON.cls, app.js).
 */
"use strict";
const RT_MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const rtMesPt = m => /^\d{4}-\d{2}/.test(String(m || '')) ? RT_MES[+m.slice(5, 7) - 1] + '/' + m.slice(2, 4) : '';
const rtMais = (m, k) => { const t = +m.slice(0, 4) * 12 + (+m.slice(5, 7) - 1) + k; return String(Math.floor(t / 12)).padStart(4, '0') + '-' + String(t % 12 + 1).padStart(2, '0'); };
const RT_ESTADO = {   // estado_mes do motor → como a tela diz
  'verde': {cls:'ok', txt:'confere', pil:'verde'},
  'vermelho': {cls:'bad', txt:'não bate', pil:'verm'},
  'incompleto': {cls:'am', txt:'sem extrato completo', pil:'ambar'},
  'sem saldo no extrato': {cls:'cz', txt:'sem saldo no extrato', pil:'neu', pq:'o extrato desta conta não imprime saldo: não há o que conferir'},
  'sem_uso': {cls:'su', txt:'sem uso', pil:'neu', pq:'a conta não teve movimento no mês: não é pendência'},
  'esboco': {cls:'cz', txt:'leitor não verificado', pil:'neu', pq:'o leitor deste extrato ainda é um esboço: o saldo só se dá por batido depois de uma pessoa conferir'},
};

function rtModelo(D, hoje){
  const R = D.rotina || {}, A = (D.v4 || {}).avisos_extrato || {}, contas = R.contas || [], mtz = R.matriz_conta_mes || [];
  // o mês que a Rotina cobra: o do aviso; senão o mês antes de «cobrado desde»; senão o último da grade
  const mc = A.mes_cobrado || (R.cobrado_desde ? rtMais(R.cobrado_desde.slice(0, 7), -1) : (mtz.length ? mtz.map(x => x.mes).sort().pop() : ((D.v4 || {}).meta || {}).mes_fechado));
  const mf = A.rotulo || rtMesPt(mc);
  const prox = A.proximo && A.proximo.mes ? A.proximo : (mc ? {mes:rtMais(mc, 1), a_partir_de:rtMais(mc, 2) + '-01'} : {});
  const prazo = A.prazo || (mc ? rtMais(mc, 1) + '-05' : null);
  const vencido = typeof A.vencido === 'boolean' ? A.vencido : !!(prazo && (hoje || new Date().toISOString().slice(0, 10)) > prazo);
  // quem falta: a lista do aviso quando ela traz a conta; senão a tira da própria conta no mês cobrado (o motor publica as duas da mesma cobertura)
  const avisoPorConta = Array.isArray(A.contas) && A.contas.length && A.contas.every(x => x && x.conta) ? new Map(A.contas.map(x => [x.conta, x])) : null;
  const linhas = contas.map(c => {
    const grade = mtz.filter(x => x.conta === c.conta).sort((a, b) => a.mes < b.mes ? -1 : 1);
    const noMes = grade.find(x => x.mes === mc) || null, hist = (c.historico || []).find(x => x.mes === mc) || null;
    const em = noMes ? noMes.estado_mes : null;
    const semUso = em === 'sem_uso' || c.status === 'sem_uso';
    const falta = !semUso && (avisoPorConta ? avisoPorConta.has(c.conta) : (hist ? hist.status !== 'completo' : c.status !== 'completo'));
    const av = (avisoPorConta && avisoPorConta.get(c.conta)) || {};
    const diverge = c.saldo_confere === false || em === 'vermelho';
    const esboco = c.leitor_estado === 'esboco';   // leitor só esboçado: o «confere» vira «leitor não verificado», no mês e na tira (BACKLOG 545)
    const semBate = e => esboco && e === 'verde' ? 'esboco' : e;
    const tira = (grade.length ? grade.map(x => ({mes:x.mes, estado:x.estado_mes})) : (c.historico || []).map(x => ({mes:x.mes, estado:x.status === 'completo' ? 'verde' : (x.status === 'sem_uso' ? 'sem_uso' : 'incompleto')}))).map(x => ({mes:x.mes, estado:semBate(x.estado)}));
    return {conta:c.conta, rotulo:c.rotulo || c.conta, moeda:c.moeda || 'EUR', metodo:c.metodo || '', depois:c.depois || '', n_linhas:c.n_linhas,
      // trava o fechamento: a conta que pesa (fonte_importa) OU o aviso que diz que pesa; o detalhe de quem falta é só o do aviso, nunca o do último mês que chegou (crítica C4b, G1)
      importa:c.fonte_importa === 'S' || !!av.importa, detalhe:falta ? (av.detalhe || '') : (c.detalhe || ''), status_falta:av.status || (hist && hist.status) || c.status || 'ausente',
      falta, semUso, diverge, esboco, leitor:c.leitor_estado || null, estado:diverge ? 'vermelho' : semBate(em || (falta ? 'incompleto' : null)),
      saldo_extrato:c.saldo_extrato, saldo_calculado:c.saldo_calculado, diferenca:c.diferenca_saldo, tira};
  });
  // a que diverge primeiro, depois a que falta, depois a ordem alfabética do rótulo (CONTRATO, contas_rotina)
  const peso = l => l.diverge ? 0 : (l.falta ? 1 : 2);
  linhas.sort((a, b) => (peso(a) - peso(b)) || a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
  const rodadas = (R.rodadas || []).slice().sort((a, b) => String(b.rodada_em || '').localeCompare(String(a.rodada_em || '')));   // a mais nova primeiro, mesmo que o publicado mude de ordem
  return {mc, mf, prox, prazo, vencido, cobrado_desde:R.cobrado_desde || (mc ? rtMais(mc, 1) + '-01' : null), regra:A.regra || '', linhas,
    em_dia:linhas.filter(l => !l.falta).length, total:linhas.length, faltam:linhas.filter(l => l.falta), divergem:linhas.filter(l => l.diverge),
    // chegou, mas não se confere: o extrato não imprime saldo, ou o leitor ainda é esboço (BACKLOG 551)
    sem_conferir:linhas.filter(l => !l.falta && !l.semUso && !l.diverge && (l.estado === 'sem saldo no extrato' || l.estado === 'esboco')),
    passos:(R.passos_fechamento || []).slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0)), rodadas};
}

const rtSecao = (titulo, sub, corpo, dir) => '<section class="secao"><header><h2>' + titulo + '</h2>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + (dir || '') + '</header>' + corpo + '</section>';
const rtHora = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1].slice(2) + ' ' + m[4] + 'h' + m[5] : esc(String(iso || '')); };
const rtComoChega = l => l.metodo === 'Gmail automático' ? 'fatura chega sozinha por e-mail' : 'você exporta · ' + esc(l.metodo.replace('export manual', 'csv do banco') || 'a dizer');
const RT_FALTA = {'ausente':'não chegou', 'sem linha':'não chegou', 'parcial':'incompleto', 'incompleto':'incompleto'};   // enum do motor → palavra (crítica C4b, item 4)
const rtFaltaTxt = st => RT_FALTA[st] || 'não chegou';
function rtSaldo(l, mf){
  const e = RT_ESTADO[l.estado];
  if (l.diverge) return pil('verm', 'não bate · ' + money(l.diferenca, l.moeda, {d:2, sign:true}), 'extrato ' + money(l.saldo_extrato, l.moeda, {d:2}) + ' · calculado ' + money(l.saldo_calculado, l.moeda, {d:2}));
  if (l.estado === 'verde') return pil('verde', 'saldo bate', 'extrato = calculado, com até 1 centavo de diferença');
  if (e && e.pq) return pil('neu', e.txt) + '<span class="rt-pq">' + esc(e.pq) + '</span>';
  return '<span class="rt-pq">sem extrato completo de ' + esc(mf) + ': não se confere</span>';
}
function rtTira(t){
  return '<span class="rt-tira">' + rtTiraSo(t) + (t.length ? '<span class="rt-tira-m" aria-hidden="true"><span>' + rtMesPt(t[0].mes) + '</span><span>' + rtMesPt(t[t.length - 1].mes) + '</span></span>' : '') + '</span>';
}
function rtTiraSo(t){
  return '<span class="tira" role="img" aria-label="últimos ' + t.length + ' meses: ' + esc(t.map(x => rtMesPt(x.mes) + ' ' + (RT_ESTADO[x.estado] || {txt:x.estado}).txt).join(' · ')) + '">' +
    t.map(x => '<i class="' + ((RT_ESTADO[x.estado] || {}).cls || 'am') + '" title="' + esc(rtMesPt(x.mes) + ': ' + ((RT_ESTADO[x.estado] || {}).txt || x.estado)) + '"></i>').join('') + '</span>';
}
function rtDetalhe(l, M){
  const p = [];
  if (l.falta) {
    p.push('<span><b>O que falta:</b> ' + esc(l.detalhe ? humano(l.detalhe) : 'o extrato de ' + M.mf + ' ainda não chegou') + '</span>');
    p.push('<span><b>Desde quando:</b> cobrado desde ' + dataBr(M.cobrado_desde || '') + (M.vencido ? ' · prazo dia 5 vencido' : ' · prazo dia 5') + '</span>');
    p.push('<span><b>O que trava:</b> ' + (l.importa ? 'o fechamento de ' + esc(M.mf) + ' fica em aberto' : 'nada: não pesa no fechamento de ' + esc(M.mf)) + '</span>');
  }
  if (l.diverge) p.push('<span class="rt-bad"><b>Saldo de ' + esc(M.mf) + ':</b> extrato ' + money(l.saldo_extrato, l.moeda, {d:2}) + ' · calculado ' + money(l.saldo_calculado, l.moeda, {d:2}) + ' · diferença ' + money(l.diferenca, l.moeda, {d:2, sign:true}) + '. O mês não fecha até a conta ser conferida: confira o extrato no banco e envie de novo; se ele estiver certo, peça ajuste.</span>');
  else if (l.estado === 'verde') p.push('<span><b>Saldo de ' + esc(M.mf) + ':</b> extrato ' + money(l.saldo_extrato, l.moeda, {d:2}) + ' · calculado ' + money(l.saldo_calculado, l.moeda, {d:2}) + ' · confere</span>');
  else if (RT_ESTADO[l.estado] && RT_ESTADO[l.estado].pq) p.push('<span><b>Saldo de ' + esc(M.mf) + ':</b> ' + esc(RT_ESTADO[l.estado].pq) + '</span>');
  if (!l.falta && l.n_linhas != null) p.push('<span><b>Em ' + esc(M.mf) + ':</b> ' + nPl(l.n_linhas, 'lançamento') + '</span>');
  if (l.tira.length) p.push('<span class="rt-tira-d"><b>Últimos ' + l.tira.length + ' meses:</b> ' + rtTira(l.tira) + '</span>');
  if (l.depois) p.push('<span class="apoio">depois: ' + esc(l.depois) + '</span>');
  return '<span class="cr-d">' + p.join('') + '</span>';
}

/* o mês fecha? (crítica C4b, item 3) — em palavra, na 3ª linha do cartão 1: não fecha (o que trava · o saldo que não bate) · pode fechar · completo */
function rtVeredito(M){
  const trava = M.faltam.filter(l => l.importa).length, nb = M.divergem.length;
  if (trava || nb) return '<span class="rt-vered">' + pil(nb ? 'verm peq' : 'ambar peq', 'não fecha') + '<span>' + [trava ? nPl(trava, 'conta que trava', 'contas que travam') : '', nb ? nPl(nb, 'saldo que não bate', 'saldos que não batem') : ''].filter(Boolean).join(' · ') + '</span></span>';
  const sc = M.sem_conferir.length, scTxt = sc ? nPl(sc, 'sem saldo para conferir', 'sem saldo para conferir') : '';
  if (M.faltam.length) return '<span class="rt-vered">' + pil('neu peq', 'pode fechar') + '<span>o que falta não pesa no fechamento' + (sc ? ' · ' + scTxt : '') + '</span></span>';
  // «confere» só quando toda conta que chegou teve o saldo conferido; a que não imprime saldo (ou de leitor esboço) entra no número (BACKLOG 551)
  return '<span class="rt-vered">' + pil('verde peq', 'completo') + '<span>' + (sc ? 'tudo chegou · ' + scTxt : 'tudo chegou e confere') + '</span></span>';
}

/* ---------------------------------------------------------------- fila «a classificar» (C5; CONTRATO «Rotina», classificarFila)
 * Uma linha por item do extrato que a rotina não soube classificar: categoria → item (só os pares do plano publicado), o palpite já marcado,
 * «é duplicata», e UM envio em lote. A escolha e o resultado vivem em ECON.cls (app.js, memória da página); aqui só se desenha.
 * Com os valores escondidos o valor sai «•••» e o envio fica travado (SPEC § 5). */
const RT_CLS_VAZIO = {esc:{}, res:{}, feitas:{}};
const rtClsChave = f => String(f.lote_importacao) + '|' + Number(f.linha_n);
const rtNoPlano = (plano, c, i) => plano.some(p => p.categoria === c && (p.itens || []).indexOf(i) >= 0);   // só par que o servidor aceita
function rtClsEscolha(f, C, plano){
  if (typeof ECON === 'object' && ECON.clsEscolha) return ECON.clsEscolha(f);
  return C.esc[rtClsChave(f)] || (f.palpite_categoria && f.palpite_item && rtNoPlano(plano || [], f.palpite_categoria, f.palpite_item) ? {categoria:f.palpite_categoria, item:f.palpite_item, palpite:true} : null);
}
const RT_CONF = {alta:'confiança alta', media:'confiança média', 'média':'confiança média', baixa:'confiança baixa'};
const rtRegra = r => !r ? '' : (r === 'herdado:livro' ? 'igual a um lançamento do livro' : 'regra «' + esc(String(r).replace(/^regra:/, '')) + '»');
function rtFilaLinha(f, i, plano, C){
  const k = rtClsChave(f), feita = f.classificada || (C.feitas[k] === true ? {} : C.feitas[k]) || null, res = C.res[k] || null;
  const quando = (f.data ? dataBr(f.data) : 'sem data') + (f.parcela ? ' · parcela ' + esc(f.parcela) : '');
  const cab = '<span class="cls-q">' + quando + '</span><span class="cls-t"><b>' + esc(f.descricao || 'sem descrição') + '</b><span class="apoio">' + esc(contaNome(f.conta)) + (f.motivo_linha ? ' · ' + esc(humano(f.motivo_linha)) : '') + '</span></span>' +
    '<span class="cls-v">' + money(f.valor_nativo, f.moeda || 'EUR', {d:2}) + '</span>';
  if (feita) {
    // crítica C5, G1: a duplicata é gravada «ja_existe» (app/Gravacao.gs) e sai da fila sem ir ao livro: a linha diz isso, nunca «entra no livro»
    if (feita.dup) return '<div class="cls-linha feita">' + cab + '<span class="cls-e">' + pil('neu peq', 'duplicata') + '<span>fica fora do livro: já existe lá</span></span></div>';
    const oq = feita.categoria ? esc(feita.categoria) + ' › ' + esc(feita.item) : '';
    return '<div class="cls-linha feita">' + cab + '<span class="cls-e">' + pil('verde peq', 'classificada') + '<span>' + (oq ? oq + ' · ' : '') + 'entra no livro na próxima rotina</span></span></div>';
  }
  const e = rtClsEscolha(f, C, plano) || {}, dup = !!e.dup, envia = res && res.estado === 'enviando';
  const semRede = envia && typeof ECON === 'object' && ECON.clsSemRede ? ECON.clsSemRede(k) : false;   // crítica C5, M2: a 1ª tentativa falhou e o lote espera no aparelho
  const cats = plano.map(p => p.categoria), cat = cats.indexOf(e.categoria) >= 0 ? e.categoria : '';
  const itens = cat ? (plano.find(p => p.categoria === cat) || {itens:[]}).itens : [], item = itens.indexOf(e.item) >= 0 ? e.item : '';
  const off = dup || envia ? ' disabled' : '';
  const opt = (v, sel, rot) => '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(rot || v) + '</option>';
  const nome = esc(f.descricao || 'linha ' + (i + 1));
  const selCat = '<label class="cls-campo"><span class="apoio">Categoria</span><select data-econ-cls="cat" data-i="' + i + '" aria-label="Categoria de ' + nome + '"' + off + '>' + opt('', cat, 'escolha') + cats.map(c => opt(c, cat)).join('') + '</select></label>';
  const selItem = '<label class="cls-campo"><span class="apoio">Item</span><select data-econ-cls="item" data-i="' + i + '" aria-label="Item de ' + nome + '"' + (off || (cat ? '' : ' disabled')) + '>' + opt('', item, cat ? 'escolha' : 'escolha a categoria') + itens.map(x => opt(x, item)).join('') + '</select></label>';
  const chk = '<label class="cls-dup"><input type="checkbox" data-econ-cls="dup" data-i="' + i + '"' + (dup ? ' checked' : '') + (envia ? ' disabled' : '') + '> é duplicata</label>';
  const palp = e.palpite && f.palpite_categoria ? '<span class="cls-palp">' + pil('neu peq', 'palpite') + '<span>' + [rtRegra(f.palpite_regra), RT_CONF[String(f.palpite_confianca || '').toLowerCase()] || ''].filter(Boolean).join(' · ') + '</span></span>' : '';
  const est = envia ? '<span class="cls-e" role="status">' + (semRede ? pil('ambar peq', 'aguardando a rede') + '<span>sai sozinho quando a rede voltar</span>' : pil('ambar peq', 'enviando')) + '</span>' :
    (res && res.estado === 'recusada' ? '<span class="cls-e cls-bad" role="status">' + pil('verm peq', 'não entrou') + '<span>' + esc(res.texto || '') + '</span></span>' : '');
  return '<div class="cls-linha' + (res && res.estado === 'recusada' ? ' recusada' : '') + '">' + cab + '<span class="cls-f">' + selCat + selItem + chk + '</span>' + palp + est + '</div>';
}
function rtFila(R){
  const fila = Array.isArray(R.fila_a_classificar) ? R.fila_a_classificar : null, plano = Array.isArray(R.plano_classificar) ? R.plano_classificar : [];
  if (!fila) return '';
  const C = (typeof ECON === 'object' && ECON.cls) || RT_CLS_VAZIO;
  const abertas = fila.filter(f => !f.classificada && !C.feitas[rtClsChave(f)]);
  const n = abertas.length;
  const sub = n ? nPl(n, 'linha', 'linhas') + ' do extrato sem categoria' : 'nenhuma linha esperando';
  const como = '<p class="cls-como">A rotina diária leva estas linhas ao Livro-Caixa: o que você grava aqui entra no livro na próxima rodada, com a categoria e o item escolhidos; a marcada «é duplicata» fica fora (já existe no livro).</p>';
  if (!fila.length) return rtSecao('A classificar', sub, como + '<div class="painel"><p class="muted">Nenhuma linha do extrato esperando categoria.</p></div>');
  const prontas = typeof ECON === 'object' && ECON.clsProntas ? ECON.clsProntas() : abertas.filter(f => { const e = rtClsEscolha(f, C, plano); return e && (e.dup || (e.categoria && e.item && rtNoPlano(plano, e.categoria, e.item))); }).length;
  const enviando = fila.some(f => (C.res[rtClsChave(f)] || {}).estado === 'enviando');
  const semRede = enviando && typeof ECON === 'object' && ECON.clsSemRede ? fila.some(f => ECON.clsSemRede(rtClsChave(f))) : false;
  const trava = OCULTO ? 'com os valores escondidos o envio fica travado: mostre os valores para conferir as linhas' : (enviando ? (semRede ? 'sem rede agora: o envio está guardado neste aparelho e sai sozinho quando a rede voltar' : 'enviando…') : (!prontas ? 'escolha a categoria e o item de pelo menos uma linha' : ''));
  const btn = n ? '<div class="linha-acoes cls-acoes"><button class="btn prim" type="button" data-econ="cls-enviar"' + (trava ? ' disabled aria-disabled="true"' : '') + '>' + (prontas ? 'Gravar ' + nPl(prontas, 'classificação', 'classificações') : 'Gravar classificações') + '</button>' + (trava ? '<span class="apoio">' + esc(trava) + '</span>' : '') + '</div>' : '';
  return rtSecao('A classificar', sub, como + '<div class="painel cls-lista">' + fila.map((f, i) => rtFilaLinha(f, i, plano, C)).join('') + '</div>' + btn);
}

function viewRotina(){
  const M = rtModelo(D);
  if (ECON.previa && /[?&]abrir=tudo(?:&|$)/.test(location.search) && !S.det['rt-aberto']) { S.det['rt-aberto'] = true; S.det['rt-passos'] = S.det['rt-log'] = true; M.linhas.forEach(l => { if (l.falta || l.diverge) S.det['rt-c-' + l.conta] = true; }); }   // só a prévia: os prints saem com o log e os passos abertos
  const pop_ = 'Cobra só o mês já fechado (até o dia 5 do mês seguinte) e só a conta que ainda não tem esse mês completo. <b>Saldo:</b> o extrato imprime o saldo do fim do mês; o calculado parte do saldo anterior e soma os lançamentos. Bate quando a diferença é de até 1 centavo na moeda da conta. Conta sem movimento no mês fica «sem uso» e não é pendência; extrato que não imprime saldo fica «sem saldo no extrato»: nada a conferir, nunca um saldo inventado.';
  let h = cabTela('Rotina do mês', M.mf ? 'extratos de ' + esc(M.mf) : '', pop_, 'o mês cujos extratos esta rotina cobra e confere');
  if (!M.total) return h + '<div class="vazio-estado"><h3>Sem rodada registrada ainda</h3><p>As contas aparecem aqui depois da primeira rodada do motor.</p></div>' + rodape();
  // erro: divergência de saldo em vermelho, com a conta (antes de tudo: é o que impede o mês de fechar)
  // o passo seguinte vem escrito; «Pedir ajuste» abre o pedido já preenchido com a conta e o mês (BACKLOG 552; origem «rotina»)
  const passoDiv = 'Confira o extrato de ' + esc(M.mf) + ' no banco e envie de novo; se o extrato estiver certo, peça ajuste.';
  if (M.divergem.length) h += aviso('<b>' + (M.divergem.length === 1 ? 'O saldo de ' + esc(M.divergem[0].rotulo) + ' não bate' : 'O saldo de ' + M.divergem.length + ' contas não bate') + ' em ' + esc(M.mf) + '.</b> ' +
    M.divergem.map(l => (M.divergem.length === 1 ? '' : esc(l.rotulo) + ': ') + 'extrato ' + money(l.saldo_extrato, l.moeda, {d:2}) + ', calculado ' + money(l.saldo_calculado, l.moeda, {d:2}) + ', diferença ' + money(l.diferenca, l.moeda, {d:2, sign:true})).join(' · ') + '. ' + passoDiv +
    ' ' + paPedido('Pedir ajuste', 'O saldo de ' + M.divergem.map(l => l.rotulo).join(', ') + ' não bate em ' + M.mf + ' e o extrato está certo; ', 'btn peq'), 'bad');
  const todas = !M.faltam.length;
  const varsCard1 = todas ? '--c:var(--sobra);--ct:var(--sobra-t);--cs:var(--sobra-s);--ctx:#111827' : '--c:var(--borda-forte);--ct:var(--txt-1);--cs:var(--sup);--ctx:#111827';
  h += '<div class="rt-faixa">' + faixa([
    {id:'c', rot:'Em dia em ' + esc(M.mf), val:M.em_dia + ' de ' + M.total, vars:varsCard1,
      lin:(todas ? pil('verde peq', 'todas chegaram') : pil('ambar peq', nPl(M.faltam.length, 'sem extrato', 'sem extrato')) + (M.vencido ? '<span>prazo venceu ' + dataBr(M.prazo) + '</span>' : '<span>prazo ' + dataBr(M.prazo) + '</span>')) + rtVeredito(M)},
    {id:'p', rot:'Próxima cobrança', val:esc(rtMesPt(M.prox.mes)), vars:'--c:var(--borda-forte);--ct:var(--txt-1);--cs:var(--sup)', lin:'<span>a partir de ' + dataBr(M.prox.a_partir_de) + ' · prazo dia 5</span>'}
  ], 'nada', null, '', 'fxb') + '</div>';
  const linhas = M.linhas.map(l => {
    const k = 'rt-c-' + l.conta, on = !!S.det[k];   // C6b: o id «conta-<conta>» da linha é a âncora do aviso de extrato no sino (avisos.py)
    const status = l.falta ? pil('ambar', 'extrato ' + rtFaltaTxt(l.status_falta), l.importa ? 'trava o fechamento de ' + M.mf : 'não pesa no fechamento') : (l.semUso ? pil('neu', 'sem uso') : pil('neu', 'em dia · ' + nPl(l.n_linhas || 0, 'linha')));
    return '<div class="conta-row rt' + (l.diverge ? ' rt-diverge' : '') + '" id="conta-' + esc(l.conta) + '"><span class="cr-n"><b>' + esc(l.rotulo) + '</b>' + pil('neu peq', esc(l.moeda)) + '</span><span class="cr-c">' + rtComoChega(l) + '</span>' +
      '<span class="cr-t">' + status + ' <button class="btn link peq" type="button" data-act="det" data-k="' + esc(k) + '" aria-expanded="' + on + '">' + (on ? 'menos' : (l.falta ? 'o que falta' : 'detalhe')) + '</button></span>' +
      '<span class="cr-s">' + rtSaldo(l, M.mf) + '</span>' + rtTira(l.tira) + (on ? rtDetalhe(l, M) : '') + '</div>';
  }).join('');
  const leg = '<span class="rt-leg" aria-hidden="true"><span><i class="ok"></i>confere</span><span><i class="bad"></i>não bate</span><span><i class="am"></i>sem extrato</span><span><i class="cz"></i>sem saldo impresso' + (M.linhas.some(l => l.esboco) ? ' ou leitor não verificado' : '') + '</span><span><i class="su"></i>sem uso</span></span>';
  h += rtSecao('Por conta', esc(M.mf) + ' · saldo do extrato × calculado · últimos 12 meses', '<div class="painel conta-lista">' + linhas + '</div>', leg);
  h += rtFila(D.rotina || {});
  h += det('rt-passos', 'Fechamento do mês, passo a passo', () => lista3(M.passos.map(p => ({q:esc(String(p.ordem)), t:esc(p.texto_passo), sub:esc(p.quando), v:pil('neu peq', esc(p.quem))})), {vazio:'sem passos publicados'}), nPl(M.passos.length, 'passo'));
  const OR = {verde:['verde', 'Oráculo verde'], vermelho:['verm', 'Oráculo vermelho'], incompleto:['ambar', 'Oráculo incompleto']};
  h += det('rt-log', 'Log das rodadas', () => M.rodadas.length ? lista3(M.rodadas.map(r => ({q:rtHora(r.rodada_em), t:esc(r.resultado_rodada || 'sem resultado'), sub:esc(r.delta_rodada || ''), v:pil((OR[r.oraculo_status] || ['neu'])[0], esc((OR[r.oraculo_status] || [null, 'Oráculo ' + (r.oraculo_status || 'N/D')])[1]))}))) : '<p class="muted">sem rodada registrada ainda</p>',
    M.rodadas.length ? 'a mais nova primeiro · ' + nPl(M.rodadas.length, 'rodada') : 'nenhuma');
  return h + rodape();
}

if (typeof module === 'object' && module.exports) module.exports = {rtModelo, rtMesPt, rtFila};
