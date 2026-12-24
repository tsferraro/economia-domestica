/* pedir.js · o corpo do pop-up «Pedir ajuste» (SPEC § 5 «Pedir ajuste»; CONTRATO, gravarPedido). Escrito à mão: o mockup aprovado só tinha o
 * formulário (pedirAjusteForm, derivado em telas/simulacao.js), que continua sendo o estado vazio. Os outros estados são os da SPEC:
 *   vazio (placeholder com exemplos) · enviando · aguardando a rede (o texto está na fila de gestos, não se perde) · proposta · sem API · teto ·
 *   anotado (a API não propôs, ou o texto não pode sair) · recusado (o texto volta ao campo, com o porquê).
 * A confirmação da proposta ainda não tem operação no servidor: a tela mostra a proposta e diz que ela entra quando o Tobia abrir uma sessão;
 * nada aqui diz que gravou o que não gravou.
 *
 * `paResultado`, `paRecusaTxt`, `paVisao` e `paHtml` são PURAS (rodam no Node). `paCorpo` e `paNovo` só leem o estado da página (S.pa, a fila).
 * Estado em memória (nunca no aparelho): S.pa = {estado, txt, origem, token, n, proposta, mensagem, api, motivo, detalhe}.
 */
"use strict";
const PA_MSG_SEM = 'Pedido anotado. Entra quando o Tobia abrir uma sessão.';
const PA_MSG_TETO = 'O teto do mês foi atingido.';
const PA_LIMITE = 2000;                                      // o teto do servidor (LIMITE_TEXTO_)
const PA_FINAL = ['proposta', 'sem_api', 'teto', 'ok'];
const PA_CAMPO = {categoria:'categoria', item:'item', projeto:'projeto', titular:'titular', descricao:'descrição', contraparte:'contraparte', nota:'nota'};

/* resposta do gravarPedido → o que a tela mostra. `api`: proposta · sem_proposta · sem_api · nao_enviado · teto · falhou · repetido */
function paResultado(r){
  r = r || {};
  const p = r.proposta_ajuste && typeof r.proposta_ajuste === 'object' ? r.proposta_ajuste : null;
  if (p && p.campo) return {estado:'proposta', proposta:{campo:String(p.campo), antes:String(p.antes == null ? '' : p.antes), depois:String(p.depois == null ? '' : p.depois), resumo:String(p.resumo == null ? '' : p.resumo)}, api:r.api || 'proposta', mensagem:''};
  if (r.api === 'teto') return {estado:'teto', mensagem:r.mensagem || PA_MSG_TETO, api:'teto'};
  if (r.api === 'sem_api') return {estado:'sem_api', mensagem:r.mensagem || PA_MSG_SEM, api:'sem_api'};
  return {estado:'ok', mensagem:r.mensagem || PA_MSG_SEM, api:r.api || ''};
}

/* recusa do servidor → frase com a saída (o texto volta ao campo) */
function paRecusaTxt(motivo, resp){
  const d = (resp || {}).detalhe;
  if (motivo === 'valor_invalido' && d === 'longo') return 'O texto passou de 2.000 caracteres: encurte e envie de novo.';
  if (motivo === 'valor_invalido' && d === 'vazio') return 'O pedido chegou vazio: escreva o que quer ajustar.';
  if (motivo === 'valor_invalido') return 'O servidor não aceitou o pedido como veio: confira o texto e envie de novo.';
  if (['email_nao_autorizado', 'aud_nao_permitida', 'sem_acesso', 'email_nao_verificado', 'email_ausente', 'iss_invalido'].indexOf(motivo) >= 0) return 'Esta conta não pode gravar pedidos neste app. O texto ficou no campo.';
  return 'O servidor recusou o pedido. O texto ficou no campo: envie de novo.';
}

/* o que mostrar agora: o estado guardado, corrigido pelo que a fila sabe do gesto (`item` = o da fila com o token do pedido, ou null) */
function paVisao(pa, item, n){
  pa = pa || {estado:'vazio'};
  if (pa.estado === 'enviando') {
    if (item && item.estado === 'pendente' && (item.tentativas || 0) > 0) return Object.assign({}, pa, {estado:'aguardando'});
    return pa;
  }
  if (PA_FINAL.indexOf(pa.estado) >= 0 && n != null && pa.n !== n) return {estado:'vazio'};   // o pop-up foi fechado e aberto de novo: pedido novo
  return pa;
}

const paTxtCitado = t => '<p class="pa-cit"><span class="apoio">Seu pedido</span>' + esc(t || '') + '</p>';
const paNovoBtn = '<div class="linha-acoes"><button class="btn peq" type="button" data-econ="pa-novo">Novo pedido</button></div>';
function paHtml(V, form){
  const e = V.estado;
  if (e === 'vazio') return form;
  if (e === 'recusado') return aviso('<b>Não entrou.</b> ' + esc(V.motivoTxt || paRecusaTxt(V.motivo, V)), 'bad') + form;
  if (e === 'enviando') return '<div class="pa-res" role="status" aria-live="polite"><p><b>Enviando…</b></p>' + paTxtCitado(V.txt) + '</div>';
  if (e === 'aguardando') return '<div class="pa-res" role="status" aria-live="polite">' + aviso('<b>Sem rede agora.</b> O pedido está guardado neste aparelho e sai sozinho quando a rede voltar; não feche a página antes disso.', 'warn') + paTxtCitado(V.txt) + '</div>';
  if (e === 'proposta') {
    const p = V.proposta || {}, campo = PA_CAMPO[p.campo] || p.campo;
    return '<div class="pa-res" role="status" aria-live="polite"><h4>Proposta</h4><p class="pa-prop"><b>' + esc(campo) + ':</b> ' + (p.antes ? '«' + esc(p.antes) + '» → ' : '') + '«' + esc(p.depois) + '»</p>' +
      (p.resumo ? '<p class="apoio">' + esc(p.resumo) + '</p>' : '') +
      '<p>Proposta anotada. Entra quando o Tobia abrir uma sessão: nada muda no livro antes disso.</p>' + paTxtCitado(V.txt) + '</div>' + paNovoBtn;
  }
  if (e === 'teto') return '<div class="pa-res" role="status" aria-live="polite">' + aviso('<b>' + esc(V.mensagem || PA_MSG_TETO) + '</b> O pedido foi anotado e entra quando o Tobia abrir uma sessão.', 'warn') + paTxtCitado(V.txt) + '</div>' + paNovoBtn;
  if (e === 'sem_api') return '<div class="pa-res" role="status" aria-live="polite">' + aviso('<b>' + esc(V.mensagem || PA_MSG_SEM) + '</b>', 'ok') + paTxtCitado(V.txt) + '</div>' + paNovoBtn;
  // anotado sem proposta: a API não achou o que propor, falhou, ou o texto fala de saúde, imposto ou transferência e não sai do app
  return '<div class="pa-res" role="status" aria-live="polite">' + aviso('<b>' + esc(V.mensagem || PA_MSG_SEM) + '</b>' + (V.api === 'nao_enviado' ? ' O texto fala de saúde, imposto ou transferência: ele não sai do app para pedir proposta.' : ''), 'ok') + paTxtCitado(V.txt) + '</div>' + paNovoBtn;
}

/* glue com a página: o estado em S.pa e o gesto na fila (ECON.fila) */
function paNovo(origem){ S.pa = {estado:'vazio', origem:origem || null, n:S.paN}; }
function paCorpo(ctx){
  const pa = S.pa || {estado:'vazio'};
  const item = pa.token && typeof ECON === 'object' && ECON.fila ? ECON.fila.itens().filter(i => i.client_token === pa.token)[0] || null : null;
  const V = paVisao(pa, item, S.paN);
  if (V !== pa && V.estado === 'vazio') S.pa = {estado:'vazio', n:S.paN};
  return paHtml(V, pedirAjusteForm(ctx));
}

if (typeof module === 'object' && module.exports) module.exports = {paResultado, paRecusaTxt, paVisao, PA_MSG_SEM, PA_MSG_TETO, PA_LIMITE};
