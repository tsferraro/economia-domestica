/* GERADO por pagina/tools/derivar_telas.py a partir de scripts/app/mockup.template.html (o mockup aprovado). NÃO EDITE À MÃO:
   mude a lista TROCAS do gerador e rode de novo. Parte «viagens». */
"use strict";
/* ---------- aba Viagens: planejador do estudo 08 (print 12), com `viagens_planejador` ---------- */
const ICO_LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>', ICO_OPEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.6"/></svg>';
/* planejador (print 12, conserto v7): abre preenchido com o orçado de 3.2 como proposta; cadeado por linha; Total · Dias · Pessoas na linha do título; «Distribuído» com barra; «Cabe no bolso?» em 3 cartões; variação entre verões; Guardar à direita */
function planejador7(){
  const VP7 = V7.viagens_planejador || null;   // C6a: lido ao desenhar (o dado chega quando Viagens abre)
  if (!VP7) return '';
  const p = S.plan, anos = VP7.anos || [], comps = VP7.componentes || [], ver = VP7.verao || {}, prox = anos.length ? anos[anos.length - 1] + 1 : ANO + 1, ultimo = anos[anos.length - 1];
  const base = ver[String(ultimo)] || {}, ant = ver[String(anos[0])] || {};
  const pctMed = c => { const ps = anos.map(a => ((ver[String(a)] || {}).componentes || {})[c.id]).filter(x => x && x.pct != null).map(x => x.pct); return ps.length ? sum(ps) / ps.length : 100 / comps.length; };
  const total = p.totalRaw != null ? p.total : (VP7.total_orcado_3_2 || null), dias = p.dias != null ? p.dias : (base.dias || null), pes = p.pes != null ? p.pes : (base.pessoas || null), ed = S.vgEd.v27 || {};   // campo nunca tocado = proposta (orçado de 3.2 · dias e pessoas do último verão)
  S.plan.proposta = {total, dias, pes};   // C6a, G1: o que a tela mostra é o que «Guardar» guarda
  const cs = comps.map(c => ({id:c.id, rotulo:c.rotulo, pct:pctMed(c)})), corP = (() => { const ord = cs.slice().sort((a, b) => b.pct - a.pct), P = rampaTonal(COR['3'], Math.max(ord.length, 1)), M_ = {}; ord.forEach((c, i) => { M_[c.id] = P[i]; }); return id => M_[id] || PAL_OUTROS; })(), d = total != null ? distribuir(total, cs, ed) : {out:{}, L:0, R:0, estourou:false}, soma = sum(Object.values(d.out));
  const rows = cs.map(c => { const trav = ed[c.id] != null, v = total != null ? d.out[c.id] : null, pc = total ? v / total * 100 : c.pct;
    return '<div class="plj-r"><span class="plj-n"><button class="plj-lock" type="button" data-act="pl-lock" data-c="' + esc(c.id) + '" aria-pressed="' + trav + '" aria-label="' + esc((trav ? 'soltar ' : 'travar ') + c.rotulo) + '" title="' + (trav ? 'travado no seu valor · toque para soltar' : 'travar neste valor: os outros se ajustam') + '"' + (total == null ? ' disabled' : '') + '>' + (trav ? ICO_LOCK : ICO_OPEN) + '</button><b>' + esc(c.rotulo) + '</b></span><span class="plj-b" role="img" aria-label="' + esc(c.rotulo + ': ' + fmt(pc, 0) + ' % do total') + '"><i style="width:' + Math.max(0, Math.min(100, pc)).toFixed(1) + '%;background:' + corP(c.id) + '"></i></span><span class="n"><input class="inp" type="text" inputmode="decimal" data-vg="v27" data-c="' + esc(c.id) + '" value="' + esc(trav && ed[c.id + '_raw'] != null ? ed[c.id + '_raw'] : (v == null ? '' : toIn(v))) + '" placeholder="—" aria-label="' + esc(c.rotulo + ' · proposta ' + prox) + '"' + (total == null ? ' disabled' : '') + '></span><span class="plj-p">' + fmt(pc, 0) + NB + '%</span></div>'; }).join('');
  const fecha = total == null ? pil('neu', 'escreva o total') : d.estourou ? pil('verm', 'os travados passam do total em ' + money(d.L - total, 'EUR')) : pil('verde', '✓ fecha');
  const dist = '<div class="plj-r tot"><span>Distribuído</span><span class="plj-dist"><span class="plj-b" role="img" aria-label="' + esc('distribuído ' + (total ? fmt(Math.min(100, soma / total * 100), 0) : '0') + ' % do total') + '"><i class="' + (d.estourou ? 'falta' : '') + '" style="width:' + (total ? Math.min(100, soma / total * 100) : 0).toFixed(1) + '%"></i></span></span><span class="n">' + (total == null ? '—' : money(soma, 'EUR')) + '</span><span class="plj-p">' + fecha + '</span></div>';
  const pd = (t, dd, pp) => t != null && dd && pp ? {dia:t / dd, pdia:t / dd / pp} : {dia:null, pdia:null};
  const chipV = (v, b, rot) => v == null || b == null || !b ? '' : (() => { const x = (v - b) / b * 100; return '<span class="var ' + (x > 0.5 ? 'verm' : x < -0.5 ? 'verde' : 'azul') + '" title="' + esc(rot || 'contra o verão ' + ultimo) + '">' + (x < 0 ? '−' : '+') + fmt(Math.abs(x), 0) + NB + '%' + (rot ? ' ' + esc(rot) : '') + '</span>'; })();
  const linhasBolso = anos.map(a => { const v = ver[String(a)] || {}; return {rot:'Verão ' + a, sub:(v.viagens || []).join(' + ') + (v.dias && v.pessoas ? ' · ' + v.dias + ' dias · ' + v.pessoas + ' pessoas' : ''), dia:v.eur_por_dia, pdia:v.eur_por_pessoa_dia}; })
    .concat([Object.assign({rot:'Verão ' + prox + ' · proposta', sub:(dias || '?') + ' dias · ' + (pes || '?') + ' pessoas' + (total != null ? ' · ' + money(total, 'EUR') : ''), prop:true}, pd(total, dias, pes))]);
  const bolso = '<div class="bolso"><h3>Cabe no bolso?</h3><div class="bolso-cards">' + linhasBolso.map(l => '<div class="bolso-c' + (l.prop ? ' prop' : '') + '"><span class="k">' + esc(l.rot) + '</span><span class="v">' + (l.dia == null ? '<span class="nd">N/D</span>' : money(l.dia, 'EUR') + '<small>/dia</small>') + '</span><span class="v">' + (l.pdia == null ? '<span class="nd">N/D</span>' : money(l.pdia, 'EUR') + '<small>/pessoa-dia</small>') + '</span>' + (l.prop && l.pdia != null ? '<span>' + chipV(l.pdia, base.eur_por_pessoa_dia, 'por pessoa-dia vs ' + ultimo) + '</span>' : '') + '<span class="s">' + esc(l.sub) + '</span></div>').join('') + '</div></div>';
  const colsV = anos.map(a => { const v = ver[String(a)] || {}; return {id:String(a), rot:String(a), v:v.total || 0, segs:comps.map(c => ({nome:c.rotulo, v:((v.componentes || {})[c.id] || {}).eur || 0, cor:corP(c.id)}))}; }).concat(total != null ? [{id:String(prox), rot:String(prox), sub:'proposta', parcial:true, v:total, segs:cs.map(c => ({nome:c.rotulo, v:d.out[c.id] || 0, cor:corP(c.id)}))}] : []);
  colsV.forEach((c, i) => { if (i > 0 && colsV[i - 1].v > 0.5 && c.v > 0.5){ const x = (c.v - colsV[i - 1].v) / colsV[i - 1].v * 100; c.var = (x >= 0 ? '▲ +' : '▼ −') + fmt(Math.abs(x), 0) + NB + '%'; } });   // variação entre verões
  const emp = '<div class="verao"><h3>Verões, empilhados</h3>' + colunas(colsV, {h:200, fv:v => kfmt(v, 'EUR'), aria:'Verões por componente, com a variação sobre o verão anterior; o ano proposto é tracejado'}) + '<div class="leg-q">' + comps.map(c => '<span><i style="background:' + corP(c.id) + '"></i>' + esc(c.rotulo.toLowerCase()) + '</span>').join('') + '</div></div>';
  const maior = Object.keys(base.componentes || {}).sort((a, b) => (base.componentes[b].pct || 0) - (base.componentes[a].pct || 0))[0], maiorR = (comps.find(c => c.id === maior) || {}).rotulo;
  const ins = [].concat(maior ? [esc(maiorR) + ' ' + fmt(base.componentes[maior].pct, 0) + ' % foi a maior fatia do verão ' + ultimo + (ant.componentes && ant.componentes[maior] ? ' (' + fmt(ant.componentes[maior].pct, 0) + ' % em ' + anos[0] + ')' : '') + '.'] : []);
  const campos = '<div class="plj-top"><label class="campo">Total (€)<input class="inp inp-grande" type="text" inputmode="decimal" data-pl-total="1" value="' + esc(p.totalRaw != null ? p.totalRaw : (total == null ? '' : toIn(total))) + '" placeholder="—" aria-label="Total do verão proposto, em euros"></label><label class="campo">Dias<input id="pl-dias" class="inp" type="number" min="1" max="90" value="' + (dias || '') + '" placeholder="—" aria-label="Dias"></label><label class="campo">Pessoas<input id="pl-pes" class="inp" type="number" min="1" max="8" value="' + (pes || '') + '" placeholder="—" aria-label="Pessoas"></label></div>';
  const guardar = '<button class="btn prim peq" type="button" data-act="pl-guardar" title="guarda esta proposta enquanto esta página estiver aberta e no arquivo «Baixar meus números»; o servidor ainda não guarda a proposta">Guardar a proposta do Verão ' + prox + '</button>' + (S.plan.guardadoEm ? '<p class="apoio" style="margin-top:6px">' + pil('verde peq', 'guardada') + ' esta proposta vale enquanto esta página estiver aberta e entra no arquivo «Baixar meus números» (o servidor ainda não guarda a proposta).</p>' : '');   // conserto G1b
  return '<section class="bloco b7" style="' + blVars('3') + '" aria-label="Planejar o próximo verão"><div class="bloco-cab"><h2><span class="nb">3.2</span>Planejar a próxima viagem <span class="per">Férias de verão · ' + prox + '</span>' + pop('Proposta pela proporção dos componentes nos verões ' + anos.join(' e ') + '; o total abre com o orçado de 3.2 no ano (' + money(VP7.total_orcado_3_2 || 0, 'EUR') + '), dias e pessoas com os do verão ' + ultimo + '. € por dia e por pessoa-dia das viagens inteiras (' + esc(humano((VP7.fonte || {}).totais || '')) + '). Pessoas = 3 vem de um valor único do orçamento (sugestão Claude · validar). Nenhum orçado novo: a proposta é simulação na tela até você guardar.', 'como a proposta é montada') + '</h2><div class="tot">' + campos + '</div></div><div class="bloco-corpo">' +
    '<div class="plj-grid"><div class="plj"><div class="plj-r h"><span>Componente</span><span>parte do total</span><span class="n">€ · editável</span><span class="plj-p">%</span></div>' + rows + dist + (Object.keys(ed).some(x => !/_raw$/.test(x)) ? '<div class="linha-acoes"><button class="btn link peq" type="button" data-act="vg-ed-limpar" data-k="v27">Voltar à proposta</button></div>' : '') + '</div><div class="plj-lado">' + bolso + emp + guardar + '</div></div>' +
    '<ul class="ins">' + ins.map(x => '<li>' + x + '</li>').join('') + '</ul></div></section>';
}
/* ---------- planejador editável: distribui o total pelos componentes; o que você digita trava e o resto se redistribui ---------- */
function distribuir(total, comps, ed){
  const trav = comps.filter(c => ed[c.id] != null), livres = comps.filter(c => ed[c.id] == null);
  const L = sum(trav.map(c => ed[c.id])), R = Math.max(0, total - L), pl = sum(livres.map(c => c.pct)) || 1;
  const out = {}; trav.forEach(c => { out[c.id] = ed[c.id]; }); livres.forEach(c => { out[c.id] = R * (c.pct / pl); });
  return {out, L, R, estourou:L > total + 0.5};
}
/* ---------- bloco 3: viagens ---------- */
const VGL = V4.viagens.viagens, TIPO_SUB = {'3.1':'diversas', '3.2':'verao', '3.3':'brasil'};
function detalheViagem(v, cor, lanc, cur, lancHtml){
  const ordC = COMPS.filter(k => (v.comp[k] || 0) > 0.5).sort((a, b) => (v.comp[b] || 0) - (v.comp[a] || 0)), PC = rampaTonal(cor, Math.max(ordC.length, 1)), segs = ordC.map((k, j) => ({nome:ROTC[k], v:v.comp[k] || 0, cor:PC[j]}));   // onda 11 (R5): rampa do bloco, maior → menor
  return '<div class="fx-painel" style="--c:' + cor + '"><h3>' + esc(v.nome) + ' <span class="apoio">' + TIPO_NOME[v.tipo] + (v.inicio ? ' · ' + dataBr(v.inicio) + ' a ' + dataBr(v.fim) : v.primeira ? ' · ainda por vir · 1ª compra ' + dataBr(v.primeira) : ' · sem período') + '</span><button class="btn link peq" type="button" data-act="orc-vgsel" data-id="' + esc(v.nome) + '">fechar</button></h3>' +
    '<div class="cards-v"><div><span class="k">' + (v.inicio ? 'total' : 'já gasto') + '</span><span class="v saida">' + money(v.total_eur, 'EUR') + '</span></div>' + (v.ja ? '<div><span class="k">já assumido</span><span class="v">' + money(v.ja.v, v.ja.cur) + '</span><span class="s">parcelas com data ainda por pagar</span></div>' : '') + '<div><span class="k">dias</span><span class="v">' + (v.dias || '<span class="nd">N/D</span>') + '</span></div><div><span class="k">€ por dia</span><span class="v">' + (v.eur_dia != null ? money(v.eur_dia, 'EUR') : '<span class="nd">N/D</span>') + '</span></div><div><span class="k">€ por pessoa-dia</span><span class="v">' + (v.eur_pessoa_dia != null ? money(v.eur_pessoa_dia, 'EUR') : '<span class="nd">N/D</span>') + '</span><span class="s">' + (v.pessoas ? v.pessoas + ' pessoas' : 'pessoas N/D') + '</span></div>' + (v.casa != null ? '<div><span class="k">economia da casa</span><span class="v">' + money(v.casa, 'EUR', {sign:true}) + '</span><span class="s">o que a casa deixou de gastar nos dias fora</span></div>' : '') + '</div>' +
    barraEmp(segs, {aria:'Componentes de ' + v.nome, titulo:'Composição'}) + (lancHtml ? '<h3>Lançamentos do ano <span class="apoio">por competência · parcelas numa linha só</span></h3>' + lancHtml : lanc && lanc.length ? '<h3>Lançamentos do ano <span class="apoio">por competência</span></h3>' + lancTable5(lanc, cur) : '') + '</div>';
}
/* ===================== 3 · VIAGENS (macro por ano → viagens do ano → mesmo tipo ano a ano → componentes) ===================== */
const VG = V4.viagens;
const TIPO_COR = {verao:SUBC['3.2'], brasil:SUBC['3.3'], diversas:SUBC['3.1']}, TIPO_NOME = {verao:'Férias de verão', brasil:'Férias no Brasil', diversas:'Viagens diversas'}, TIPO_SUBN = {verao:'3.2', brasil:'3.3', diversas:'3.1'};
const COMPS = VG.componentes, ROTC = VG.rotulos_comp;
/* v6 (passada 2, item 13): a tela lê `viagens_analise` — viagem inteira no ano da viagem; 3 tipos × 6 componentes; filtro por tipo que troca gráfico, rosca, matriz e lista */
const VA = V7.viagens_analise || V6.viagens_analise || null;   // G7: a aba Viagens lê os dados da v7 (viagens ajustadas; ponte com o bloco 3 do Painel)
const tipoSub = t => ({verao:'3.2', brasil:'3.3', diversas:'3.1'})[t] || t;   // aceita o nome antigo (v5) ou o id do sub-bloco
const vgTipo = () => { const t = S.vg.tipo; return !t || t === 'todas' ? 'todas' : tipoSub(t); };
const tipoNome = id => ((VA ? VA.tipos : []).find(t => t.id === id) || {nome:id}).nome;
const anoSel = () => { const anos = VA ? VA.anos : VG.por_ano.map(a => a.ano); return S.vg.ano && anos.indexOf(+S.vg.ano) > -1 ? +S.vg.ano : anos[anos.length - 1]; };
const corComp = (id, i) => VGC.comp[id] || CCOR[id] || CAT[(i || 0) % CAT.length];
/* v10 · conserto M2: na tela Viagens a cor de tipo e de componente é a rampa tonal do bloco 3, do maior para o menor no ano escolhido (a mesma regra das roscas do menu); rosca, colunas, legenda e chips leem o mesmo mapa (VGC), refeito a cada tela */
const VGC = {tipo:{}, comp:{}};
const corTipoV = id => VGC.tipo[id] || SUBC[id] || PAL_OUTROS;
function vgCores(y, tp){ const r = (VA.rosca_ano || {})[String(y)] || {}; const tipos = (r.anel_interno || []).slice().sort((a, b) => (b.eur || 0) - (a.eur || 0)); const P = rampaTonal(COR['3'], Math.max(tipos.length, 1)); VGC.tipo = {}; tipos.forEach((t, i) => { VGC.tipo[t.id] = P[i]; }); (VA.tipos || []).forEach((t, i) => { if (!VGC.tipo[t.id]) VGC.tipo[t.id] = P[Math.min(i, P.length - 1)]; });
  const t = tp && tp !== 'todas' ? ((VA.por_ano_tipo_componentes || {})[String(y)] || {})[tp] : null; const comps = (t && t.componentes ? t.componentes.slice() : (VA.componentes || []).map(c => ({id:c.id, eur:0}))).sort((a, b) => (b.eur || 0) - (a.eur || 0)); const Q = rampaTonal(COR['3'], Math.max(comps.length, 1)); VGC.comp = {}; comps.forEach((c, i) => { VGC.comp[c.id] = Q[i]; }); }
const anoParcial = a => VA && (a === VA.anos[0] || a === ANO);   // 2024: o livro de custo começa em out/24 · ano em curso: até o mês fechado (conserto 12)
/* v8: a viagem no bloco 3 da v8 (parcelas já assumidas, lançamentos agrupados) */
function item8Viagem(v){ for (const g of (B7['3'] || {}).grupos || []) for (const i of g.itens || []) if (i.nome === v.nome) return {it:i, cur:g.moeda || 'EUR'}; return null; }
function viagemDetalhe(){
  const v = VA.por_viagem.find(x => x.nome === S.vg.sel); if (!v) return '';
  const sv = B3V.subs.find(s => s.id === v.sub), it = sv && sv.itens.find(i => i.nome === v.nome), v4 = VGL.find(x => x.nome === v.nome), i8 = item8Viagem(v);
  const dias = v4 && v4.dias ? v4.dias : (v.inicio && v4 && v4.fim ? Math.round((new Date(v4.fim) - new Date(v.inicio)) / 864e5) + 1 : null), pes = v4 && v4.pessoas ? v4.pessoas : null;
  const vv = {nome:v.nome, tipo:TIPO_SUB[v.sub], inicio:v.inicio, fim:v4 ? v4.fim : null, primeira:v.primeira_linha, total_eur:v.total_eur, dias, pessoas:pes, eur_dia:dias ? v.total_eur / dias : null, eur_pessoa_dia:dias && pes ? v.total_eur / dias / pes : null, comp:v.componentes, ja:i8 && i8.it.ja_assumido > 0.5 ? {v:i8.it.ja_assumido, cur:i8.cur} : null, casa:v.viagem_longa && typeof v.casa_economia_viagem_eur === 'number' ? v.casa_economia_viagem_eur : null};
  const lancHtml = i8 && i8.it.lancamentos_agrupados ? lancTable8(i8.it.lancamentos_agrupados, i8.cur) : null;
  return detalheViagem(vv, corTipoV(v.sub), it ? it.lancamentos_ano : [], sv ? sv.moeda : 'EUR', lancHtml).replace('data-act="orc-vgsel"', 'data-act="vg-sel"');
}
/* ===================== 4 · CASA × FÉRIAS (macro por estação e por grupo → micro por item) ===================== */
const ST_CX = {cai:['verde', 'cai'], fica:['neu', 'fica'], sobe:['verm', 'sobe']};
const grupoNome = id => ((((D.casa_x || {}).grupos_casa) || []).find(g => g.grupo_id === id) || {nome:id}).nome;
function itensCasa(c){
  return c.itens_casa.map(x => ({grupo:x.grupo_id, item:x.item, em_casa:x.em_casa_eur, fora_me:x.fora_eur, economia:x.economia_eur, status:x.status_casa, fixo:!!x.fixo, pct:x.pct, rara:!!x.compra_rara, partes:Array.isArray(x.partes) && x.partes.length ? x.partes.map(n => ({item:n})) : null}));
}
const pilCasa = x => x.rara ? pil('rara', 'compra rara · ruído', 'varia muito de mês para mês; o salto pode ser de uma compra só') : pil(ST_CX[x.status][0], ST_CX[x.status][1] + (x.status !== 'fica' ? ' ' + money(-x.economia, 'EUR', {sign:true}) : ''));
function secao(titulo, sub, corpo, o){ o = o || {}; return '<section class="secao"' + (o.aria ? ' aria-label="' + esc(o.aria) + '"' : '') + '><header><h2>' + titulo + '</h2>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</header>' + corpo + '</section>'; }
const periodoAno = y => y === ANO ? y + ' até ' + mesCurto(MF) : String(y);
const HOJE = (M.hoje || (MT.hoje) || M.gerado_iso || '').slice(0, 10);
const cinzaFica = () => temaEscuro() ? '#B9C4D2' : '#3E4A5C';
function macroViagens(){
  const tp = vgTipo(), y = anoSel(), sel = VA.anos.indexOf(y);
  const varDe = (L, i) => { const t = (L || []).find(l => l.id === 'total'), v = t && t.valores[i]; return i && v && v.var_pct != null && !anoParcial(VA.anos[i - 1]) && !anoParcial(VA.anos[i]) ? (v.var_pct >= 0 ? '▲ ' : '▼ ') + pctS(v.var_pct, 0) : ''; };   // G3: sem seta quando um dos dois anos é parcial
  const base = (a, i, segs, tot, n) => ({id:String(a.ano), rot:String(a.ano), sub:a.ano === ANO ? 'até ' + mesCurto(MF) : anoParcial(a.ano) ? 'desde out/24' : '', parcial:anoParcial(a.ano), segs, tip:a.ano + ': ' + money(tot, 'EUR') + (n ? ' · ' + n + ' viagens' : ''), var:varDe(tp === 'todas' ? VA.matriz.todos : VA.matriz.por_tipo[tp], i)});
  const it = tp === 'todas'
    ? VA.por_ano_tipo.map((a, i) => base(a, i, VA.tipos.map(t => ({v:a.tipos[t.id] || 0, cor:corTipoV(t.id), nome:t.id + ' · ' + t.nome})), a.total, a.n_viagens))
    : (VA.colunas_por_componente[tp] || []).map((a, i) => base(a, i, VA.componentes.map((c, j) => ({v:a.componentes[c.id] || 0, cor:corComp(c.id, j), nome:c.rotulo})), a.total, 0));
  const leg = (tp === 'todas' ? '' : VA.componentes.map((c, j) => '<span><i style="background:' + corComp(c.id, j) + '"></i>' + esc(c.rotulo) + '</span>').join('')) +
    '<span><i style="width:14px;height:14px;border-radius:4px;background:transparent;outline:2px dashed ' + SEM.atencao + ';outline-offset:-1px"></i>parcial</span>';
  const filtro = fpCurto([['todas', 'todas']].concat(VA.tipos.map(t => [t.id, t.id + ' · ' + t.nome, corTipoV(t.id)])), 'vg-tipo', tp);   // V3/M9: o filtro É a legenda dos tipos (bolinha na cor + nome), na mesma linha
  return colunas(it, {h:240, act:'vg-ano', sel:sel < 0 ? null : sel, fv:v => kfmt(v, 'EUR'), aria:'Gasto com viagens por ano, colunas empilhadas por ' + (tp === 'todas' ? 'tipo' : 'componente de ' + tipoNome(tp)) + ', com a variação sobre o ano anterior entre anos completos'}) + legLinha(leg, filtro);
}
function roscaViagens(){
  const y = anoSel(), tp = vgTipo(), r = VA.rosca_ano[String(y)];
  if (!r || r.total < 0.5) return '<p class="muted">Sem viagens em ' + y + '.</p>';
  const legC = segs => '<ul class="rosca-leg">' + segs.map(s => '<li><i style="background:' + s.cor + '"></i><span>' + esc(s.nome) + '</span><b>' + money(s.v, 'EUR') + '</b><span class="muted">' + fmt(s.v / sum(segs.map(x => x.v)) * 100, 0) + NB + '%</span></li>').join('') + '</ul>';
  if (tp === 'todas'){
    const inner = r.anel_interno.map(t => ({id:t.id, nome:t.id + ' · ' + t.nome, v:t.eur, cor:corTipoV(t.id)})).filter(s => s.v > 0.5).sort((a, b) => b.v - a.v);   // D101: maior → menor das 12 h, rampa do bloco, legenda na mesma ordem
    return '<figure class="rosca vg-rosca">' + roscaSimples(inner, {act:'vg-tipo', centro:kfmt(sum(inner.map(s => s.v)), 'EUR'), sub:'viagens', sub2:periodoAno(y), aria:'Tipos de viagem em ' + y}) + legC(inner) + '</figure>';
  }
  const t = (VA.por_ano_tipo_componentes[String(y)] || {})[tp];
  if (!t || t.total < 0.5) return '<p class="muted">' + esc(tipoNome(tp)) + ' não aconteceu em ' + y + '.</p>';
  const segs = t.componentes.filter(c => c.eur > 0.5).map((c, j) => ({id:c.id, nome:c.rotulo, v:c.eur, cor:corComp(c.id, j)})).sort((a, b) => b.v - a.v);
  return '<figure class="rosca vg-rosca">' + roscaSimples(segs, {centro:kfmt(t.total, 'EUR'), sub:nPl(t.n_viagens, 'viagem', 'viagens'), sub2:periodoAno(y), aria:'Componentes de ' + tipoNome(tp) + ' em ' + y}) + legC(segs) + '</figure>';
}
function matrizViagens(){
  const tp = vgTipo(), L = tp === 'todas' ? VA.matriz.todos : (VA.matriz.por_tipo[tp] || []), mAno = S.vg.mAno && VA.anos.indexOf(+S.vg.mAno) > -1 ? +S.vg.mAno : anoSel();
  if (!L.length) return '<p class="muted">Sem dados para ' + esc(tipoNome(tp)) + '.</p>';
  const th = VA.anos.map(a => '<th class="num ano' + (a === mAno ? ' on' : '') + (anoParcial(a) ? ' inc' : '') + '">' + rotAno(a) + (a === ANO ? '<small>até ' + mesCurto(MF) + '</small>' : anoParcial(a) ? '<small>desde out/24</small>' : '') + '</th>').join('');
  const rows = L.map(l => { const tot = l.id === 'total';
    return '<tr' + (tot ? ' class="s"' : '') + '><td class="item">' + (tot ? '' : '<i class="cor-i" style="display:inline-block;background:' + corComp(l.id) + ';margin-right:8px;vertical-align:-1px"></i>') + esc(l.rotulo) + '</td>' +
      l.valores.map((v, i) => { const ok = i > 0 && v.var_pct != null && !anoParcial(VA.anos[i - 1]) && !anoParcial(v.ano); return '<td class="num ano' + (v.ano === mAno ? ' on' : '') + (anoParcial(v.ano) ? ' inc' : '') + '">' + (Math.abs(v.eur) < 0.5 ? '<span class="muted">—</span>' : money(v.eur, 'EUR')) + (ok ? '<span class="var ' + (v.var_pct >= 0 ? 'up' : 'dn') + '">' + pctS(v.var_pct, 0) + '</span>' : (i > 0 && Math.abs(v.eur) > 0.5 ? '<span class="var" style="color:var(--txt-2)">—</span>' : '')) + '</td>'; }).join('') + '</tr>'; }).join('');
  return '<div class="so-cel">' + segBtns('Ano', VA.anos.map(a => [String(a), String(a)]), 'vg-mano', String(mAno), 'peq') + '</div><div class="rolavel hz"><table class="mini mtz-v"><thead><tr><th>Componente</th>' + th + '</tr></thead><tbody>' + rows + '</tbody></table></div><p class="apoio">em € · % = variação sobre o ano anterior, só entre anos completos · âmbar = ano parcial</p>';
}
/* V7/V8: uma linha por viagem = nome · tipo e datas como apoio · total em € (R$ como apoio) · chip «já assumido» ou «por vir» (só quando a 1ª compra é depois de hoje, M8) */
function linhaViagem(v, o){
  o = o || {}; const i8 = o.semBloco ? null : item8Viagem(v), ja = i8 && i8.it.ja_assumido > 0.5, porVir = !v.inicio && v.primeira_linha && String(v.primeira_linha) > HOJE;
  const quando = v.inicio ? dataBr(v.inicio).slice(0, 5) + (v.fim ? '–' + dataBr(v.fim).slice(0, 5) : '') : porVir ? 'por vir' : v.primeira_linha ? mesPt(String(v.primeira_linha).slice(0, 7)) : (v.data ? mesPt(v.data) : '—');
  return {id:v.nome, act:o.act, ativo:o.ativo, q:quando, t:'<b>' + esc(v.nome) + '</b>' + (porVir ? ' ' + pil('ambar peq', 'por vir · 1ª compra ' + dataBr(v.primeira_linha)) : '') + (ja ? ' ' + pil('ambar peq', money(i8.it.ja_assumido, i8.cur) + ' já assumido', 'parcela com data ainda por pagar: já conta no desvio do ano') : ''),
    sub:esc(o.tipo || (v.sub ? v.sub + ' · ' + tipoNome(v.sub) : '')) + (v.n_linhas ? ' · ' + nPl(v.n_linhas, 'lançamento') : '') + (!v.inicio && !porVir && v.primeira_linha ? ' · sem período no livro' : '') + (o.sub ? ' · ' + o.sub : ''), v:'<b>' + money(o.eur != null ? o.eur : v.total_eur || 0, 'EUR') + '</b>', vsub:o.vsub || ''};
}
function listaAno(){
  const y = anoSel(), tp = vgTipo();
  const vs = VA.por_viagem.filter(v => v.ano === y && (tp === 'todas' || v.sub === tp) && !v.evento && (v.total_eur || 0) > 0.5).sort((p, q) => (q.total_eur || 0) - (p.total_eur || 0));   // v8: item-evento (aniversário) não vira viagem
  return lista3(vs.map(v => linhaViagem(v, {act:'vg-sel', ativo:S.vg.sel === v.nome})), {vazio:'Nenhuma viagem ' + (tp === 'todas' ? '' : 'de ' + tipoNome(tp) + ' ') + 'em ' + y + '.', rodape:nPl(vs.length, 'viagem', 'viagens') + ' · ' + money(sum(vs.map(v => v.total_eur || 0)), 'EUR') + ' · viagem inteira no ano em que começou'});
}
function trabalhoHtml(){
  const T = VG.trabalho;
  return lista3(T.map(t => ({q:t.inicio ? dataBr(t.inicio).slice(0, 5) + '–' + dataBr(t.fim).slice(0, 5) : '—', t:'<b>' + esc(t.nome) + '</b> ' + (t.no_custo_da_familia ? pil('ambar peq', 'lançada no custo da família') : t.ligado ? pil(t.saldo_eur > 0.5 ? 'azul peq' : 'verde peq', t.saldo_eur > 0.5 ? money(t.saldo_eur, 'EUR') + ' a receber' : 'fechada') : pil('neu peq', t.quem.indexOf('OCDE') > -1 ? 'reembolso em lote' : 'sem reembolso ainda')),
    sub:esc(t.quem) + (t.dias ? ' · ' + t.dias + ' dias' : ''), v:'<b>' + money(t.gasto_eur, 'EUR') + '</b>', vsub:'reembolso ' + money(t.reembolso_eur, 'EUR')})), {rodape:'vai-e-volta: o a receber está no <a href="#fluxo">Fluxo de caixa</a>; o que está marcado «lançada no custo da família» ainda conta no bloco 3'});
}
/* G4: a ponte lê o MESMO número do Ano a ano do Painel (linha «viagens» por ano-calendário), não o da camada de viagens */
const aaViagens = y => { if (!AA7) return null; const l = (AA7.linhas || []).find(x => x.id === 'viagens'), c = l && l.celulas && l.celulas[String(y)]; return c && c.valor != null ? c.valor : null; };
function viewViagens(){
  if (!VA) return cabTela('Viagens') + aviso('<b>Sem dados de viagens nesta rodada.</b>', 'bad') + rodape();
  const y = anoSel(), tp = vgTipo(), tn = tp === 'todas' ? 'todos os tipos' : tipoNome(tp);
  vgCores(y, tp);   // rampa tonal do bloco 3 por tamanho no ano escolhido (M2 da crítica e30)
  const totAno = VA.por_ano_tipo.find(a => a.ano === y) || {total:0, tipos:{}}, valAno = tp === 'todas' ? totAno.total : (totAno.tipos[tp] || 0), aa = aaViagens(y), y0 = VA.anos[0];
  const semLista = (AA7 ? (AA7.anos || []).filter(a => !a.projetado && a.ano < y0 && aaViagens(a.ano) > 0.5).map(a => a.ano + ' (' + money(aaViagens(a.ano), 'EUR') + ')') : []);
  const ponteTxt = aa != null ? ' <b>Ponte com o Painel:</b> aqui ' + y + ' soma <b>' + money(totAno.total, 'EUR') + '</b> (viagem inteira no ano em que começou); o Ano a ano conta <b>' + money(aa, 'EUR') + '</b> por ano-calendário (competência). ' + (Math.abs(aa - totAno.total) > 0.5 ? 'A diferença de <b>' + money(aa - totAno.total, 'EUR', {sign:true}) + '</b> são linhas de viagem pagas em outro ano' + (y === y0 ? ' e as viagens de jan–set/' + String(y0).slice(2) + ', de antes do livro de custo, que não têm lista aqui' : '') + '.' : 'O mesmo número.') : '';
  const popTxt = 'Cada viagem conta <b>inteira no ano em que começou</b> (passagem comprada em outro ano vai junto).' + ponteTxt + (semLista.length ? ' Sem lista nesta tela: as viagens de ' + semLista.join(' e ') + ', que estão no Ano a ano.' : '') + ' Esta lista começa em out/' + String(y0).slice(2) + ': ' + y0 + ' é ano parcial, sem % de variação.';
  let h = cabTela('Viagens', periodoAno(y), popTxt, 'ano escolhido no gráfico');
  h += '<section class="bloco b7" style="' + blVars('3') + '" aria-label="Bloco 3 · Viagens"><div class="bloco-cab"><h2><span class="nb">3</span>Viagens <span class="per">' + periodoAno(y) + '</span>' + (tp === 'todas' ? '' : '<span class="per">' + esc(tn) + '</span>') + '</h2><div class="tot"><b>' + money(valAno, 'EUR') + '</b><span class="apoio">viagem inteira</span></div></div>' +
    '<div class="bloco-corpo"><div class="vg-grid"><div><h3>Por ano <span class="apoio">' + (tp === 'todas' ? 'pelos 3 tipos' : 'por componente') + ' · viagem inteira</span></h3>' + macroViagens() + '</div>' +
    '<div><h3>' + (tp === 'todas' ? 'Por tipo' : 'Componentes') + ' <span class="apoio">' + periodoAno(y) + '</span></h3>' + roscaViagens() + '</div></div>' +
    det('vg-mtz', 'Ano × componente', matrizViagens, VA.anos[0] + '–' + VA.anos[VA.anos.length - 1] + ' · ' + esc(tn)) + '</div></section>';
  h += secao('Viagens de ' + y, esc(tn) + ' · viagem inteira', '<div class="painel" style="display:grid;gap:12px">' + listaAno() + viagemDetalhe() + '</div>');
  h += secaoCasa();   // C6a, estudo 20: a Casa × férias mora aqui
  const VH = (() => { const r = (D.v9 || {}).viagens_historicas; return Array.isArray(r) ? r : (r && Array.isArray(r.lista) ? r.lista : []); })();
  if (VH.length){ const anosH = [...new Set(VH.map(v => v.ano))].sort(), tipoN = t => TIPO_NOME[t] || t, rows = [];
    anosH.forEach(y_ => { const L = VH.filter(v => v.ano === y_).sort((p, q) => (q.eur || 0) - (p.eur || 0)); rows.push({grupo:String(y_), gsub:nPl(L.length, 'viagem', 'viagens') + ' · ' + money(sum(L.map(v => v.eur || 0)), 'EUR')}); L.forEach(v => rows.push(linhaViagem({nome:v.nome, data:v.data, total_eur:v.eur || 0, n_linhas:v.n_linhas}, {semBloco:true, tipo:tipoN(v.tipo), sub:esc(semCodigo(v.descricao || '')), vsub:v.moeda && v.moeda !== 'EUR' && v.proposta != null ? money(v.proposta, v.moeda) : ''}))); });
    h += det('vg-antigas', 'Viagens antigas', () => lista3(rows, {rodape:'de antes do livro atual, subidas das planilhas antigas; cada uma conta inteira no ano dela e já está em Anos e no Ano a ano' + (semLista.length ? ' · as viagens de ' + semLista.join(' e ') + ' não têm lista' : '')}), VH.length + ' · ' + anosH[0] + '–' + anosH[anosH.length - 1] + ' · ' + money(sum(VH.map(v => v.eur || 0)), 'EUR')); }
  h += det('vg-trab', 'Viagens a trabalho', trabalhoHtml, VG.trabalho.length + ' · vai-e-volta');
  h += planejador7();
  return h + rodape();
}

/* ===================== 4 · CASA × FÉRIAS (C1–C5): 3 cartões, títulos-pergunta, legenda de 3 estados, itens em lista de 3 colunas ===================== */
function secaoCasa(){
  const c = D.casa_x, nf = (v, d) => fmt(v, d), tc = 'Casa × férias';
  if (!c || !Array.isArray(c.itens_casa) || !Array.isArray(c.estacoes) || !Array.isArray(c.grupos_casa)) return secao(tc, '', aviso('<b>Sem esta análise nesta rodada.</b>', 'bad'), {aria:tc});
  if (!(c.viagens || []).length) return secao(tc, '', aviso('Sem viagem na janela.'), {aria:tc});
  const passos = '<ol class="passos peq">' +
    '<li><span>Quanto a casa custa num mês normal<div class="d">média dos ' + c.n_casa + ' meses em casa; aluguel, escola e energia pela média de 12 meses</div></span><span class="v">' + money(c.soma_casa, 'EUR') + '</span></li>' +
    '<li><span>Dias fora de casa<div class="d">viagens longas, nos ' + c.n_fora + ' meses tocados: ' + c.meses_fora.map(mesPt).join(', ') + '</div></span><span class="v">' + c.dias_fora + '</span></li>' +
    '<li><span>Meses-equivalentes fora<div class="d">dias fora ÷ ' + nf(c.dias_mes, 1) + '</div></span><span class="v">' + nf(c.meses_eq, 2) + '</span></li>' +
    '<li><span>Economia nos meses tocados<div class="d">média em casa × ' + c.n_fora + ' menos o realmente gasto nesses meses</div></span><span class="v">' + money(c.economia_periodo, 'EUR') + '</span></li>' +
    '<li><span>Economia por mês fora<div class="d">economia ÷ meses-equivalentes</div></span><span class="v">' + money(c.economia_mes_fora, 'EUR') + '</span></li>' +
    '<li><span>Quanto as férias custaram<div class="d">viagens inteiras em euros, pela janela desta análise: ' + c.viagens.map(v => esc(v.nome.replace('Viagem ', '')) + ' ' + money(v.total_eur, 'EUR')).join(' + ') + ' (a tela Viagens soma por viagem no ano em que começou; os nomes e valores podem diferir um pouco)</div></span><span class="v">' + money(c.ferias_eur, 'EUR') + '</span></li>' +
    '<li><span>Quanto da viagem a casa paga<div class="d">economia ÷ custo das férias (só com o pago dentro da janela seria ' + pct(c.pct_so_na_janela, 1) + ')</div></span><span class="v">' + pct(c.pct, 1) + '</span></li></ol>' +
    '<p class="apoio">«Sobe» e «cai» usam a margem de ' + money(c.tol, 'EUR') + ' por mês (sugestão Claude · validar). Compra rara leva o selo «ruído», não o semáforo. A saúde aparece líquida do reembolso. No orçado do ano a casa continua custando os 12 meses.</p>';
  const cards = [{id:'mes', rot:'A casa gasta a menos por mês fora', val:'~' + money(c.economia_mes_fora, 'EUR'), vars:resVars(true), lin:'<span>' + nf(c.meses_eq, 1) + ' meses fora · ' + c.dias_fora + ' dias ÷ ' + nf(c.dias_mes, 1) + '</span>'},
    {id:'pct', rot:'A casa paga das férias', val:pct(c.pct, 0), vars:resVars(true), lin:'<span>' + money(c.economia_periodo, 'EUR') + ' de ' + money(c.ferias_eur, 'EUR') + '</span>'},
    {id:'extra', rot:'Custo extra das férias', val:money(c.custo_extra, 'EUR'), vars:blVars('3'), lin:'<span>férias − economia da casa · 12 m</span>'}];
  let h = secao('A casa pagou ' + pct(c.pct, 0) + ' das férias de verão' + pop('<b>Método por dias fora</b>, em 7 passos:' + passos, 'como a conta é feita'), 'casa × férias · 12 m até ' + mesCurto(MF), faixa(cards, 'nada', null, '', 'fxb'), {aria:tc});
  const mxE = Math.max(...c.estacoes.map(e => e.ferias), 1);
  h += secao('Quanto a casa paga em cada estação', '€ · 12 m', '<div class="painel">' + hbars(c.estacoes.map(e => ({nome:e.nome, tag:pil('verde', 'a casa paga ' + pct(e.pct, 0)) + '<span class="apoio">' + e.dias + ' dias fora · ' + esc(e.viagens.map(v => v.nome + ' (' + v.dias + ' d)').join(', ')) + '</span>', bars:[{v:e.economia, cor:SEM.ok, txt:'economia ' + money(e.economia, 'EUR')}, {v:e.ferias, cor:COR['3'], txt:'férias ' + money(e.ferias, 'EUR')}]})), {max:mxE}) + '</div>');
  const todos = itensCasa(c), G = c.grupos_casa.map(g => ({id:g.grupo_id, casa:g.em_casa_eur, fora:g.fora_eur, eco:g.economia_eur, n:g.n_itens, st:g.status_casa})).sort((a, b) => a.id.localeCompare(b.id)), mxG = Math.max(...G.map(g => Math.max(g.casa, g.fora)), 1);
  const stG = g => ST_CX[g.st] ? g.st : 'fica', corSt = st => st === 'sobe' ? SEM.ruim : st === 'cai' ? SEM.ok : cinzaFica();
  const leg = '<span><i style="background:' + SEM.neutro + '"></i>mês normal</span><span><i style="background:' + SEM.ok + '"></i>mês fora · cai</span><span><i style="background:' + SEM.ruim + '"></i>mês fora · sobe</span><span><i style="background:' + cinzaFica() + '"></i>mês fora · fica</span>';
  let corpo = '<div class="painel" style="display:grid;gap:12px"><div class="leg-q">' + leg + '</div>' +
    hbars(G.map(g => ({id:g.id, nome:g.id + ' · ' + grupoNome(g.id), ativo:S.cf.grupo === g.id, tag:pil(ST_CX[stG(g)][0], ST_CX[stG(g)][1] + (stG(g) !== 'fica' ? ' ' + money(-g.eco, 'EUR', {sign:true}) : '')) + '<span class="apoio">' + nIt(g.n) + '</span>', bars:[{v:g.casa, cor:SEM.neutro, txt:money(g.casa, 'EUR'), rot:'mês normal'}, {v:g.fora, cor:corSt(stG(g)), txt:money(g.fora, 'EUR'), rot:'mês fora'}]})), {act:'cf-grupo', max:mxG});
  if (S.cf.grupo){
    const its = todos.filter(x => x.grupo === S.cf.grupo).sort((a, b) => Math.abs(b.economia) - Math.abs(a.economia)), mxI = Math.max(...its.map(x => Math.max(x.em_casa, x.fora_me)), 1);
    corpo += '<div class="fx-painel" style="--c:var(--c2)"><h3>' + esc(S.cf.grupo + ' · ' + grupoNome(S.cf.grupo)) + ' <span class="apoio">item a item · € por mês</span><button class="btn link peq" type="button" data-act="cf-grupo" data-id="' + esc(S.cf.grupo) + '">fechar</button></h3>' +
      hbars(its.map(x => ({nome:x.item, tag:pilCasa(x) + (x.fixo ? pil('neu', 'média de 12 meses', 'aluguel, escola e energia custam o mesmo dentro e fora') : '') + (x.partes ? '<span class="apoio">' + esc(x.partes.map(p => p.item).join(' · ')) + '</span>' : ''), bars:[{v:Math.max(x.em_casa, 0), cor:SEM.neutro, txt:money(x.em_casa, 'EUR'), rot:'mês normal'}, {v:Math.max(x.fora_me, 0), cor:x.rara ? SEM.neutro : corSt(x.status), txt:money(x.fora_me, 'EUR') + (x.fora_me < -0.005 ? ' (≤ 0)' : ''), rot:'mês fora'}]})), {max:mxI}) + '</div>';
  }
  corpo += '</div>';
  h += secao('O que cai e o que sobe quando estamos fora', '€ por mês · 12 m', corpo);
  const ord = todos.slice().sort((a, b) => Math.abs(b.economia) - Math.abs(a.economia));
  h += det('cf-itens', 'Todos os itens', () => lista3(ord.map(x => ({q:'<span title="' + esc(x.fixo ? 'média de 12 meses: custa o mesmo dentro e fora' : pct(x.pct, 0) + ' do mês normal cai quando estamos fora') + '">' + money(x.em_casa, 'EUR') + ' → ' + money(x.fora_me, 'EUR') + '</span>', t:esc(x.item), sub:esc(grupoNome(x.grupo)) + ' · mês normal → mês fora', v:pilCasa(x)})).concat([{q:money(c.soma_casa, 'EUR') + ' → ' + money(c.soma_fora, 'EUR'), t:'<b>Total dos itens</b>', sub:'mês normal → mês fora', v:'<b>' + money(c.soma_casa - c.soma_fora, 'EUR', {sign:true}) + '</b>', cls:'s'}]), {th:['mês normal → fora', 'item', 'cai · fica · sobe']}), nIt(todos.length) + ' · 12 m');
  return h;
}

