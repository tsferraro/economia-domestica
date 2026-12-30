/* app.js · a casca do app «Economia Doméstica» (ADR-003): login, leitura do árbitro, fila de gravações, orçado gravado, estados.
 *
 * As TELAS (Painel, Simulação, Livro-Caixa) são o código do mockup aprovado, derivado por tools/derivar_telas.py para telas/*.js;
 * a Rotina é telas/rotina.js, escrita à mão sobre as mesmas peças (o mockup não tinha saldo × calculado nem o log das rodadas).
 * Esta casca fica em volta delas e é a única que fala com o mundo:
 *   · lê os números SÓ do árbitro (api.js → lerTela), remonta a árvore (telas/leitura.js) e só então carrega as telas;
 *   · nada de número no aparelho: o que o mockup guardava em localStorage vive em ECON.mem (memória da página); no aparelho ficam só a
 *     fila de gestos não enviados (fila.js) e as preferências sem valor (econ_prefs_v1: esconder valores, colunas do Livro-Caixa e o ano do aviso de virada já lido);
 *   · cada orçado digitado vira `gravarOrcado` pela fila, com o id, a base e a revisão publicados; a recusa aparece ao lado do campo.
 *   · a Simulação confirmada vira `gravarSimulacao` pela mesma fila (só o que mudou frente ao gravado); o estado aparece na pílula da tela.
 * Prévia local: só com a página servida de 127.0.0.1 e ?previa=1 (tools/previa.js). Fora disso o parâmetro não faz nada.
 */
(function () {
  'use strict';
  var CFG = window.ECON_CONFIG || {};
  var ECON = window.ECON = {};
  var el = function (id) { return document.getElementById(id); };
  var h = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LOCAL = /^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname);
  var PREVIA = LOCAL && /(?:^|[?&])previa=1(?:&|$)/.test(location.search);   // nunca em endereço publicado
  var API_URL = PREVIA ? location.origin + '/exec' : CFG.API_URL;
  var preenchido = function (v) { return typeof v === 'string' && !!v && v.indexOf('PREENCHER') !== 0; };
  var configurado = PREVIA || (preenchido(CFG.CLIENT_ID) && preenchido(CFG.API_URL));
  ECON.previa = PREVIA;

  // ---------------------------------------------------------------- memória da página e preferências sem número
  var CHAVE_PREFS = 'econ_prefs_v1';
  function lerPrefs() {
    try { var p = JSON.parse(localStorage.getItem(CHAVE_PREFS) || '{}'); return p && typeof p === 'object' && !Array.isArray(p) ? p : {}; } catch (e) { return {}; }
  }
  function gravarPrefs(p) {   // nenhum valor: um sim/não, nomes de coluna (sem dígito) e o ano do aviso de virada já lido
    try {
      var limpo = {};
      if (p.valores_escondidos === true) limpo.valores_escondidos = true;
      if (Array.isArray(p.colunas) && p.colunas.length && p.colunas.every(function (c) { return typeof c === 'string' && /^[^0-9]{1,40}$/.test(c); })) limpo.colunas = p.colunas.slice(0, 40);
      if (Number.isInteger(p.virada_lida) && p.virada_lida >= 2000 && p.virada_lida < 2100) limpo.virada_lida = p.virada_lida;
      if (Object.keys(limpo).length) localStorage.setItem(CHAVE_PREFS, JSON.stringify(limpo)); else localStorage.removeItem(CHAVE_PREFS);
    } catch (e) { /* modo privado: a preferência vale só nesta página */ }
  }
  function memoria(comPrefs) {
    var m = {};
    var api = {
      getItem: function (k) {
        if (comPrefs && k === 'casa.oculto') return lerPrefs().valores_escondidos ? '1' : null;
        if (comPrefs && k === 'casa.livro.colunas') { var c = lerPrefs().colunas; return c ? JSON.stringify(c) : null; }
        return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null;
      },
      setItem: function (k, v) {
        var p;
        if (comPrefs && k === 'casa.oculto') { p = lerPrefs(); p.valores_escondidos = String(v) === '1'; gravarPrefs(p); return; }
        if (comPrefs && k === 'casa.livro.colunas') { p = lerPrefs(); try { p.colunas = JSON.parse(v); } catch (e) { return; } gravarPrefs(p); return; }
        m[k] = String(v);
      },
      removeItem: function (k) {
        var p;
        if (comPrefs && k === 'casa.oculto') { p = lerPrefs(); delete p.valores_escondidos; gravarPrefs(p); return; }
        if (comPrefs && k === 'casa.livro.colunas') { p = lerPrefs(); delete p.colunas; gravarPrefs(p); return; }
        delete m[k];
      },
      key: function (i) { var ks = Object.keys(m); return i < ks.length ? ks[i] : null; },
    };
    Object.defineProperty(api, 'length', { get: function () { return Object.keys(m).length; } });
    return api;
  }
  ECON.mem = memoria(true);     // no lugar do localStorage do mockup
  ECON.mem2 = memoria(false);   // no lugar do sessionStorage do mockup

  // ---------------------------------------------------------------- login (Google Identity Services) e cliente do árbitro
  var tokenAtual = PREVIA ? 'previa.sem.token' : null;   // o ID token vive só aqui, em memória
  var espera = null, precisaEntrar = false, emailConferido = null, aberto = false;

  function configGis() { return { client_id: CFG.CLIENT_ID, callback: aoCredencial, auto_select: true, cancel_on_tap_outside: false, itp_support: true }; }
  function aoCredencial(resp) {
    if (!resp || !resp.credential) return;
    tokenAtual = resp.credential; precisaEntrar = false;
    if (espera) { var e = espera; espera = null; clearTimeout(e.t); e.resolver(tokenAtual); atualizarFaixas(); }
    else if (!aberto) abrir();
    else { atualizarFaixas(); fila.enviar({ forcar: true }); }
  }
  // token novo sem trocar de página; se o Google pedir um toque, aparece «Entrar de novo» e os gestos esperam pendentes
  function renovar() {
    if (PREVIA) return Promise.resolve(tokenAtual);
    return new Promise(function (resolver, rejeitar) {
      if (!window.google || !google.accounts || !google.accounts.id) { rejeitar(new Error('gis_indisponivel')); return; }
      function desistir() {
        if (!espera) return;
        clearTimeout(espera.t); espera = null; precisaEntrar = true; atualizarFaixas();
        rejeitar(new Error('precisa_de_toque'));
      }
      espera = { resolver: resolver, t: setTimeout(desistir, 20000) };
      try {
        google.accounts.id.prompt(function (n) {
          try { if ((n.isNotDisplayed && n.isNotDisplayed()) || (n.isSkippedMoment && n.isSkippedMoment())) desistir(); } catch (e) { /* sem notificação: vale o prazo */ }
        });
      } catch (e) { desistir(); }
    });
  }
  window.aoCarregarGis = function () {
    if (PREVIA || !configurado) return;
    google.accounts.id.initialize(configGis());
    google.accounts.id.renderButton(el('econ-botao-google'), { theme: 'outline', size: 'large', text: 'signin_with', locale: 'pt-BR' });
    google.accounts.id.prompt();
  };

  var api = configurado ? Api.criarCliente({ url: API_URL, fetch: window.fetch.bind(window), token: function () { return tokenAtual; }, renovar: renovar }) : null;
  var fila = Fila.criar({
    enviar: function (item) { return api.chamar(item.tipo, item.envio); },
    aoMudar: function () { atualizarFaixas(); agendarDecorar(); pedidoMudou(); clsMudou(); },
    aoRecusar: aoRecusar,
    aoGravar: aoGravar,
  });
  ECON.fila = fila;

  // ---------------------------------------------------------------- leitura
  var rodadaLida = null;
  function lerTela(tela, tentativa) {
    return api.chamar('lerTela', { tela: tela, opcoes: { descompactar: true } }).then(function (r) {
      if (r && r.ok === true && typeof r.json === 'string') return { ok: true, dado: JSON.parse(r.json), rodada_id: r.rodada_id };
      if (r && r.motivo === 'rodada_instavel' && (tentativa || 0) < 2) return lerTela(tela, (tentativa || 0) + 1);
      return { ok: false, motivo: (r && r.motivo) || 'sem_resposta' };
    });
  }
  var IDENTIDADE = ['email_nao_autorizado', 'sem_acesso', 'aud_nao_permitida', 'email_nao_verificado', 'email_ausente', 'iss_invalido'];

  function mostrarMain(html) { var m = el('main'); if (m) m.innerHTML = html; }
  var ESQUELETO = '<div class="painel esqueleto" aria-busy="true" aria-label="carregando"><i style="width:60%"></i><i style="width:90%"></i><i style="width:80%"></i><i style="width:70%"></i></div>';
  function erroDeLeitura(incompleto) {
    document.body.classList.add('econ-sem-tela');
    mostrarMain('<div class="econ-estado" role="alert"><h2>Não consegui ler os dados agora.</h2>' +
      (incompleto ? '<p>O servidor ainda não publicou todos os números desta tela. Nada é mostrado pela metade.</p>' : '<p>Pode ser a rede ou o servidor. Nada foi perdido: o que você digitou e ainda não foi gravado continua na fila.</p>') +
      '<p><button class="btn prim" type="button" data-econ="tentar">Tentar de novo</button></p></div>');
  }
  function acessoNegado() {
    document.body.classList.add('econ-sem-tela');
    mostrarMain('<div class="econ-estado" role="alert"><h2>Este app é privado.</h2><p>Peça acesso ao Tobia.</p><p><button class="btn" type="button" data-econ="sair">Sair e apagar deste aparelho</button></p></div>');
  }

  function abrir() {
    if (!configurado) return;
    aberto = true;
    document.body.classList.remove('econ-entrada-aberta', 'econ-sem-tela');
    mostrarMain(ESQUELETO);
    return api.chamar('quem_sou', {}).then(function (q) {
      if (!q || q.ok !== true) {
        if (q && IDENTIDADE.indexOf(q.motivo) >= 0) { acessoNegado(); return null; }
        erroDeLeitura(false); return null;
      }
      emailConferido = q.email; mostrarConta();
      // C6b: a tela «simulacao» só traz as três frases da Simulação; sem ela (rodada de antes, ou erro), a Simulação fica como era
      return Promise.all([lerTela('comum'), lerTela('painel'), api.chamar('lerAlteracoes', {}), lerTela('simulacao').then(null, function () { return null; })]);
    }).then(function (rs) {
      if (!rs) return;
      var comum = rs[0], painel = rs[1], alt = rs[2];
      var recusa = [comum, painel, alt].filter(function (r) { return !r || r.ok !== true; })[0];
      if (recusa) {
        if (IDENTIDADE.indexOf(recusa.motivo) >= 0) { acessoNegado(); return; }
        erroDeLeitura(false); return;
      }
      if (comum.rodada_id !== painel.rodada_id) { erroDeLeitura(false); return; }   // a rodada trocou no meio: «Tentar de novo» lê tudo de uma rodada só
      rodadaLida = painel.rodada_id;
      ECON.FRASES = {};
      var sim = rs[3];
      if (sim && sim.ok === true && sim.rodada_id === rodadaLida) guardarFrases('simulacao', sim.dado);
      guardarFrases('painel', painel.dado);   // o Painel não tem frases (G157): se vier, não entra na árvore
      var D = Leitura.remontar({ comum: comum.dado, painel: painel.dado });
      var falta = Leitura.faltando(D, ['comum', 'painel']);
      if (falta.length) {
        if (window.console) console.warn('publicação incompleta: faltam ' + falta.length + ' caminhos', falta);
        erroDeLeitura(true); return;
      }
      ECON.D = D;
      prepararOrcado(alt.orcado || []);
      prepararSim(alt.simulacao || []);
      prepararVirada(alt);
      return carregarScripts(['telas/base.js', 'telas/painel.js', 'telas/simulacao.js', 'telas/pedir.js', 'telas/parcial.js', 'telas/casca.js', 'telas/busca.js', 'telas/frases.js', 'telas/sino.js']).then(function () {
        if (!window.__casa) { erroDeLeitura(false); return; }
        ligarSim();
        depoisDasTelas();
      });
    }).catch(function (e) {
      if (window.console) console.warn('leitura falhou', e && e.message);
      erroDeLeitura(false);
    });
  }

  var carregados = {};
  function carregarScripts(lista) {
    return lista.reduce(function (p, src) {
      return p.then(function () {
        if (carregados[src]) return null;
        return new Promise(function (ok, erro) {
          var s = document.createElement('script');
          s.src = src; s.async = false;
          s.onload = function () { carregados[src] = true; ok(); };
          s.onerror = function () { erro(new Error('não carregou ' + src)); };
          document.body.appendChild(s);
        });
      });
    }, Promise.resolve());
  }
  function casa() { return window.__casa; }

  // ---------------------------------------------------------------- orçado gravado (CONTRATO § 3c)
  var IDX = {}, ANO = null;
  var REV = {};        // id do nó → a maior revisão conhecida (publicada, de lerAlteracoes ou da última resposta)
  var ESTADO = {};     // id → { estado: 'pendente' | 'gravado', autor, em }
  var RECUSA = {};     // id → { motivo, token, resposta, x }   (x = o número recusado; a resposta vive só aqui, na memória)
  var POR_TOKEN = {};  // client_token → id do nó
  var ULTIMO = {};     // id → último número enviado (não reenvia o mesmo)

  function revDe(id) { var no = IDX[id]; return Math.max((no && Number(no.orcado_rev)) || 0, REV[id] || 0); }

  function prepararOrcado(alteracoes) {
    var D = ECON.D, sim = (D.v9 || {}).simulacao || {};
    ANO = sim.ano_ref || (D.v6.meta || {}).ano || (D.v8 && D.v8.meta && D.v8.meta.ano) || null;
    IDX = Orcado.indice(D);
    var ed = {}, alt = Orcado.sobreposicao(alteracoes, ANO, IDX);
    Object.keys(alt).forEach(function (id) {   // o digitado que a rodada ainda não incorporou: aparece por cima, com quem e quando
      REV[id] = Math.max(REV[id] || 0, alt[id].rev);
      ESTADO[id] = { estado: 'gravado', autor: alt[id].autor, em: alt[id].em }; ULTIMO[id] = alt[id].x;
      var pub = Orcado.valorPublicado(IDX[id]);
      if (typeof pub === 'number' && Math.abs(pub - alt[id].x) < 0.005) return;   // a gravação devolveu a linha ao valor publicado («Desfazer»): não é «valor seu», o contador cai a 0 (CONTRATO § 3c, regra 6)
      ed[id] = alt[id].x;
    });
    fila.itens().forEach(function (it) {       // o que ainda está na fila (não enviado ou recusado): o digitado nunca some da tela
      if (it.tipo !== 'gravarOrcado' || !it.envio) return;
      var id = Orcado.idDoNo(it.envio.linha_orcamento_id);
      if (id === null || !IDX[id] || it.envio.ano_orcado !== ANO || typeof it.envio.valor_orcado !== 'number') return;
      POR_TOKEN[it.client_token] = id; ed[id] = it.envio.valor_orcado; ULTIMO[id] = it.envio.valor_orcado;
      if (it.estado === 'recusado') { RECUSA[id] = { motivo: it.motivo || 'recusado', token: it.client_token, x: it.envio.valor_orcado, resposta: alt[id] ? { atual: { valor_orcado: alt[id].x, rev: alt[id].rev, autor: alt[id].autor, em: alt[id].em, base: alt[id].base } } : {} }; delete ESTADO[id]; }
      else ESTADO[id] = { estado: 'pendente' };
    });
    if (Object.keys(ed).length) ECON.mem.setItem('casa.orcado.' + ANO, JSON.stringify({ ano: ANO, ed: ed }));   // as telas leem daqui ao carregar, como liam o «guardado»
  }

  function refazerTela() { var c = casa(); if (!c) return; c.aplicarEd(); c.regioes(); }

  function confirmarCampo(id) {
    var c = casa(), no = IDX[id];
    if (!c || !no || !Orcado.grava(no)) return;
    var e = c.S.orc.ed[id], x, rec = RECUSA[id];
    if (e && e.x == null && String(e.raw || '').trim()) return;                      // «não entendi este número»: a tela já avisa, nada é enviado
    if (!e || e.x == null) {                                                           // campo esvaziado: volta ao valor publicado, e a volta também se grava
      if (rec || !(id in ULTIMO)) return;                                              // com recusa pendente, campo vazio não manda nada: a saída são os botões da recusa
      x = Orcado.valorPublicado(no); if (x == null) return;
      delete c.S.orc.ed[id];
    } else {
      x = Orcado.valorDaTela(no, e.x);
      if (x !== e.x) { e.x = x; e.raw = c.fmtCampo(x); }                               // Education Allowance: o crédito fica negativo na tela
    }
    if (rec) {
      // recusa pendente neste campo. O MESMO número não reenvia sozinho (quem decide é a pessoa, nos botões); um número NOVO é um gesto novo:
      // sai como pedido novo, com a revisão atual e client_token novo (CONTRATO § 3b), e o gesto recusado deixa a fila.
      if (rec.x === x) { if (rec.motivo === 'base_diferente') { delete c.S.orc.ed[id]; refazerTela(); } return; }
      if (!Orcado.pedido(no, x, ANO, revDe(id))) return;
      fila.descartar(rec.token); delete POR_TOKEN[rec.token]; delete RECUSA[id];
    } else if (ULTIMO[id] === x) { refazerTela(); return; }
    var ped = Orcado.pedido(no, x, ANO, revDe(id));
    if (!ped) return;
    var item;
    try { item = fila.enfileirar('gravarOrcado', ped); }
    catch (err) { c.toast('O navegador não deixou guardar este gesto (modo privado ou sem espaço): o valor NÃO foi gravado.'); return; }
    POR_TOKEN[item.client_token] = id; ULTIMO[id] = x; ESTADO[id] = { estado: 'pendente' };
    refazerTela();
  }

  function aoGravar(resposta, item) {
    if (item.tipo === 'gravarClassificacao') { livroGravado(resposta, item); return; }
    if (item.tipo === 'gravarPedido') { pedidoGravado(resposta, item); return; }
    if (item.tipo === 'classificarFila') { clsGravou(resposta, item); return; }
    if (item.tipo === 'gravarSimulacao') { simGravou(resposta, item); return; }
    if (item.tipo !== 'gravarOrcado') return;
    var id = POR_TOKEN[item.client_token]; delete POR_TOKEN[item.client_token];
    if (!id) return;
    if (typeof resposta.rev === 'number') REV[id] = Math.max(REV[id] || 0, resposta.rev);
    else if (resposta.repetido) atualizarRevisoes();                                   // a resposta da 1ª tentativa se perdeu: a revisão nova vem de lerAlteracoes
    ESTADO[id] = { estado: 'gravado', autor: resposta.autor || emailConferido || '', em: resposta.em || '' };
    var c = casa(), e = c && c.S.orc.ed[id];
    if (e && typeof resposta.valor_orcado === 'number' && resposta.valor_orcado !== e.x) { e.x = resposta.valor_orcado; e.raw = c.fmtCampo(e.x); ULTIMO[id] = e.x; refazerTela(); }
    agendarDecorar(); atualizarMigracao(item.client_token, 'gravada');
  }

  function aoRecusar(item) {
    if (item.tipo === 'gravarClassificacao') { livroRecusado(item); return; }
    if (item.tipo === 'gravarPedido') { pedidoRecusado(item); return; }
    if (item.tipo === 'classificarFila') { clsRecusou(item); return; }
    if (item.tipo === 'gravarSimulacao') { simRecusou(item); return; }
    if (item.tipo !== 'gravarOrcado') { var c0 = casa(); if (c0) c0.toast(Orcado.recusa(item.motivo, item.resposta).texto); return; }
    var id = POR_TOKEN[item.client_token] || Orcado.idDoNo(item.envio && item.envio.linha_orcamento_id);
    if (!id) return;
    POR_TOKEN[item.client_token] = id;
    RECUSA[id] = { motivo: item.motivo, token: item.client_token, resposta: item.resposta || {}, x: item.envio ? item.envio.valor_orcado : undefined };
    delete ESTADO[id]; delete ULTIMO[id];
    var at = (item.resposta || {}).atual;
    if (at && typeof at.rev === 'number') REV[id] = Math.max(REV[id] || 0, at.rev);
    if (item.motivo === 'base_diferente') { var c = casa(); if (c) { delete c.S.orc.ed[id]; refazerTela(); } }   // a tela volta ao valor da linha
    agendarDecorar(); atualizarMigracao(item.client_token, 'recusada');
  }

  function atualizarRevisoes() {
    return api.chamar('lerAlteracoes', {}).then(function (r) {
      if (!r || r.ok !== true) return;
      var alt = Orcado.sobreposicao(r.orcado || [], ANO, IDX);
      Object.keys(alt).forEach(function (id) { REV[id] = Math.max(REV[id] || 0, alt[id].rev); });
    }, function () { /* a próxima gravação descobre pela recusa */ });
  }

  function resolverRecusa(id, acao) {
    var r = RECUSA[id], c = casa(); if (!r || !c) return;
    var at = (r.resposta || {}).atual || null, no = IDX[id], e = c.S.orc.ed[id];
    if (acao === 'ficar_meu' && e && e.x != null) {                // pedido novo, com a revisão atual e client_token novo (CONTRATO § 3b)
      fila.descartar(r.token); delete RECUSA[id];
      var ped = Orcado.pedido(no, e.x, ANO, revDe(id));
      if (ped) { var item = fila.enfileirar('gravarOrcado', ped); POR_TOKEN[item.client_token] = id; ULTIMO[id] = e.x; ESTADO[id] = { estado: 'pendente' }; }
    } else if (acao === 'reenviar') {
      delete RECUSA[id]; ESTADO[id] = { estado: 'pendente' }; if (e && e.x != null) ULTIMO[id] = e.x;
      fila.reenviar(r.token, { rev_esperada: revDe(id) });
    } else {                                                       // ficar com o dele · entendi · descartar: o gesto sai da fila
      fila.descartar(r.token); delete RECUSA[id];
      var v = at && at.valor_orcado !== '' && at.valor_orcado != null ? Number(at.valor_orcado) : null;
      if (acao === 'ficar_dele' && v !== null && isFinite(v)) { c.S.orc.ed[id] = { raw: c.fmtCampo(v), x: v, guardado: true }; ULTIMO[id] = v; ESTADO[id] = { estado: 'gravado', autor: at.autor || '', em: at.em || '' }; }
      else if (acao !== 'entendi' || r.motivo !== 'base_diferente') { delete c.S.orc.ed[id]; delete ULTIMO[id]; }
    }
    refazerTela(); agendarDecorar();
  }

  // «Desfazer as edições»: regrava, linha a linha, o valor publicado; nada se apaga (CONTRATO § 3c, regra 6).
  // Devolve QUANTAS linhas foram regravadas, para o aviso da tela dizer a verdade: só se desfaz o que foi gravado nesta página ou ainda
  // não entrou na rodada (lerAlteracoes). Depois da rodada o digitado JÁ É o valor publicado, e a tela não recebe o valor da versão
  // assinada nem o da carga: não há para onde voltar (0 linhas), e o aviso diz isso.
  ECON.orcadoDesfazer = function (ids) {
    var n = 0;
    (ids || []).forEach(function (id) {
      var no = IDX[id];
      if (!no || !(id in ULTIMO)) return;
      if (RECUSA[id]) { fila.descartar(RECUSA[id].token); delete RECUSA[id]; }
      var x = Orcado.valorPublicado(no); if (x == null || ULTIMO[id] === x) return;
      var ped = Orcado.pedido(no, x, ANO, revDe(id)); if (!ped) return;
      var item = fila.enfileirar('gravarOrcado', ped); POR_TOKEN[item.client_token] = id; ULTIMO[id] = x; ESTADO[id] = { estado: 'pendente' }; n++;
    });
    agendarDecorar();
    return n;
  };

  // ---------------------------------------------------------------- virada do ano (CONTRATO, `virada_ano`)
  // Quando o ano de referência abre, a simulação feita para ele é PROPOSTA como orçado: aqui ela vai para a memória, onde `migrarGuardado`
  // (telas/painel.js) a acha e mostra o aviso; nada é gravado antes do «Entendi». «Sem orçado do ano» é linha a linha (`lerAlteracoes` e a fila):
  // `orcado_chaves` traz toda linha que já tem orçado, também a que a rodada já incorporou (essa sai de `orcado`). O publicado não serve de prova:
  // o `orcado_rev` dele é do ano que o motor exportou na última rodada, que pode ser o anterior.
  var VIRADA = null;   // ids que o «Entendi» grava

  function prepararVirada(alt) {
    VIRADA = null;
    var t = Orcado.simParaTela(Orcado.simSobreposicao(alt.simulacao || [], ANO).reg), tem = {};
    (alt.orcado || []).concat(alt.orcado_chaves || []).forEach(function (a) { if (Number(a.ano_orcado) === ANO) tem[Orcado.idDoNo(a.linha_orcamento_id)] = true; });
    fila.itens().forEach(function (it) { if (it.tipo === 'gravarOrcado' && it.envio && it.envio.ano_orcado === ANO) tem[Orcado.idDoNo(it.envio.linha_orcamento_id)] = true; });
    var ed = {};
    Object.keys(t.ed).forEach(function (id) { if (!tem[id]) ed[id] = t.ed[id]; });
    var grava = Object.keys(ed).filter(function (id) { return IDX[id] && Orcado.grava(IDX[id]); });
    var comOrcado = Object.keys(tem).length > 0;
    if (comOrcado ? !grava.length : !(Object.keys(ed).length || t.novos.length || Object.keys(t.aj).length)) return;
    // «Entendi» já dado num aviso sem linha a gravar (só item novo ou ajuste): não há o que a planilha lembre, lembra o aparelho
    if (!grava.length && lerPrefs().virada_lida === ANO) return;
    VIRADA = grava;
    var g = JSON.parse(ECON.mem.getItem('casa.orcado.' + ANO) || 'null');
    if (!g) { ECON.mem.setItem('casa.simulacao.' + ANO, JSON.stringify({ ano: ANO, ed: ed, novos: t.novos, aj: t.aj })); return; }
    // parte do ano já tem orçado (alguém digitou antes do «Entendi»): as linhas que faltam entram por cima dele, sem tocar no que há
    grava.forEach(function (id) { g.ed[id] = ed[id]; });
    g.promovido_de = 'casa.simulacao.' + ANO;
    g.pendentes = t.novos.map(function (v) { return { tipo: 'item novo', bloco: v.n, nome: v.nome, valor: v.x, ini: v.ini }; });
    ECON.mem.setItem('casa.orcado.' + ANO, JSON.stringify(g));
  }

  // «Entendi»: um `gravarOrcado` por linha promovida, com o número que está no campo e a base da linha. `rev_esperada` 0 = «a linha não tem
  // orçado neste ano»; se outra pessoa gravou antes, o servidor recusa e nada é sobrescrito.
  function viradaGravar() {
    var c = casa(), ids = VIRADA; VIRADA = null;
    if (!c || !ids) return;
    if (!ids.length) { var p = lerPrefs(); p.virada_lida = ANO; gravarPrefs(p); return; }
    ids.forEach(function (id) {
      var e = c.S.orc.ed[id];
      if (!e || e.x == null || (id in ULTIMO)) return;                                  // apagado na tela, ou já gravado por um gesto no campo
      var ped = Orcado.pedido(IDX[id], e.x, ANO, 0); if (!ped) return;
      var item;
      try { item = fila.enfileirar('gravarOrcado', ped); }
      catch (err) { VIRADA = ids; c.toast('O navegador não deixou guardar este gesto (modo privado ou sem espaço): o valor NÃO foi gravado.'); return; }   // segue proposta
      POR_TOKEN[item.client_token] = id; ULTIMO[id] = e.x; ESTADO[id] = { estado: 'pendente' };
    });
    refazerTela(); agendarDecorar();
  }

  // quantos dos valores na tela são só proposta da virada: a pílula do Painel não pode dizer «gravado» deles
  ECON.viradaPropostos = function (ed) {
    return (VIRADA || []).filter(function (id) { return !(id in ULTIMO) && ed[id] && ed[id].x != null; }).length;
  };

  // ---------------------------------------------------------------- Simulação gravada (CONTRATO, gravarSimulacao)
  // SIM.reg = o que a planilha terá quando a fila esvaziar, por linha. Cada gesto confirmado compara a tela com isso e manda só a diferença;
  // digitar (ainda no campo) não grava. Recusado não reenvia sozinho: fica na tela e na fila até mudar o número ou «Descartar».
  var SIM = { ano: null, reg: {}, rev: {}, em: '', tokens: {}, recusas: {}, soltos: {}, novos: [] };

  function prepararSim(alteracoes) {
    var sim = (ECON.D.v9 || {}).simulacao || {};
    var ano = sim.ano_sim || (ANO ? ANO + 1 : null);
    var s = Orcado.simSobreposicao(alteracoes, ano);
    SIM = { ano: ano, reg: s.reg, rev: s.rev, em: s.em, tokens: {}, recusas: {}, soltos: {}, novos: [] };
    var vig = {}, soltos = [];
    Object.keys(s.reg).forEach(function (k) { vig[k] = s.reg[k]; });
    fila.itens().forEach(function (it) {       // o que ainda está na fila aparece por cima: o digitado nunca some da tela
      var v = it.envio;
      if (it.tipo !== 'gravarSimulacao' || !v || v.ano_simulado !== ano) return;
      var k = v.linha_orcamento_id || (v.tipo_registro === 'ajuste' ? v.ajuste_id : ''), d = Orcado.registroSim(v), tk = it.client_token, recusado = it.estado === 'recusado';
      if (!k) {                                // item acrescentado que o servidor ainda não numerou
        if (!d) return;
        var g = { n: d.bloco_id, nome: d.nome_item, x: d.valor_simulado, ini: d.mes_inicio };
        g[recusado ? 'recusado' : 'token'] = tk;
        if (recusado) SIM.soltos[tk] = { obj: g, reg: d };
        SIM.tokens[tk] = { k: null, reg: d, antes: null, revAntes: 0, obj: g };
        soltos.push(g); return;
      }
      vig[k] = d;
      if (recusado) { SIM.recusas[k] = { reg: d, token: tk }; return; }
      SIM.tokens[tk] = { k: k, reg: d, antes: SIM.reg[k] || null, revAntes: v.rev_esperada };
      SIM.reg[k] = d; SIM.rev[k] = v.rev_esperada + 1;
    });
    var t = Orcado.simParaTela(vig);
    SIM.novos = t.novos.concat(soltos);
    if (Object.keys(t.ed).length || SIM.novos.length || Object.keys(t.aj).length) ECON.mem.setItem('casa.simulacao.' + ano, JSON.stringify({ ano: ano, ed: t.ed, novos: SIM.novos, aj: t.aj }));   // a tela lê daqui ao carregar
  }

  // a tela recriou os itens acrescentados ao ler (na mesma ordem): cada um reganha a linha da planilha ou o gesto que ainda espera
  function ligarSim() {
    var c = casa(); if (!c || !c.S.sim) return;
    c.S.sim.novos.forEach(function (v, i) {
      var g = SIM.novos[i]; if (!g) return;
      ['linha', 'token', 'recusado'].forEach(function (k) { if (g[k]) v[k] = g[k]; });
      var tk = v.token || v.recusado;
      if (tk && SIM.tokens[tk]) SIM.tokens[tk].obj = v;
      if (v.recusado && SIM.soltos[v.recusado]) SIM.soltos[v.recusado].obj = v;
    });
  }

  function campoSimEmFoco() { var a = document.activeElement; return a && a.dataset && a.dataset.sim != null ? a.dataset.sim : null; }
  function chaveDoCampo(id) { return id.indexOf('aj|') === 0 ? id.slice(3) : Orcado.PREFIXO + id; }

  // o número digitado no campo de um item acrescentado é o valor do item (a soma da tela lê o item)
  function arrumarNovos(S, digitando) {
    var mudou = false, vivos = {};
    S.novos.forEach(function (v) {
      var e = S.ed[v.id]; vivos[v.id] = true;
      if (!e || v.id === digitando) return;
      if (typeof e.x === 'number' && isFinite(e.x)) { v.x = e.x; delete S.ed[v.id]; mudou = true; }
      else if (!String(e.raw || '').trim()) { delete S.ed[v.id]; mudou = true; }
    });
    Object.keys(S.ed).forEach(function (id) { if (id.indexOf('novo|') === 0 && !vivos[id]) delete S.ed[id]; });   // item tirado
    return mudou;
  }

  function enviarSim(k, d, obj) {
    var envio = d ? Object.assign({}, d) : { tipo_registro: 'anulacao' };
    if (k) envio.linha_orcamento_id = k;
    envio.ano_simulado = SIM.ano; envio.rev_esperada = k ? (SIM.rev[k] || 0) : 0;
    var item;
    try { item = fila.enfileirar('gravarSimulacao', envio); }
    catch (err) { var c = casa(); if (c) c.toast('O navegador não deixou guardar este gesto (modo privado ou sem espaço): o valor NÃO foi gravado.'); return; }
    SIM.tokens[item.client_token] = { k: k, reg: d, antes: k ? SIM.reg[k] || null : null, revAntes: envio.rev_esperada, obj: obj };
    if (k) { SIM.reg[k] = d; SIM.rev[k] = envio.rev_esperada + 1; } else obj.token = item.client_token;
  }

  // `confirmado` = Enter ou a página saindo de vista: vale mesmo com o cursor ainda no campo
  function sincronizarSim(confirmado) {
    var c = casa(); if (!c || !c.S.sim || !SIM.ano) return;
    var S = c.S.sim, foco = confirmado === true ? null : campoSimEmFoco();
    var mudou = arrumarNovos(S, foco);
    var pede = Orcado.simDaTela(S, Object.keys(SIM.reg).concat(Object.keys(SIM.recusas)));
    Object.keys(pede).forEach(function (k) {
      if (foco !== null && k === chaveDoCampo(foco)) return;      // ainda digitando
      var d = pede[k], r = SIM.recusas[k];
      if (r) { if (Orcado.simIgual(d, r.reg)) return; fila.descartar(r.token); delete SIM.recusas[k]; }
      if (!Orcado.simIgual(d, SIM.reg[k] || null)) enviarSim(k, d, null);
    });
    Object.keys(SIM.soltos).forEach(function (tk) {                // item recusado que foi tirado ou mudado: o gesto velho sai da fila
      var s = SIM.soltos[tk], fora = S.novos.indexOf(s.obj) < 0;
      if (!fora && (s.obj.id === foco || Orcado.simIgual(Orcado.simItem(s.obj), s.reg))) return;
      fila.descartar(tk); delete SIM.soltos[tk]; delete s.obj.recusado;
    });
    S.novos.forEach(function (v) { if (!v.linha && !v.token && !v.recusado) enviarSim(null, Orcado.simItem(v), v); });
    if (mudou) {
      c.regioes();
      if (foco !== null) { var campo = [].filter.call(document.querySelectorAll('#main input[data-sim]'), function (i) { return i.dataset.sim === foco; })[0]; if (campo && campo.focus) campo.focus(); }
    }
    agendarDecorar();
  }

  function simNaFila(k) { return Object.keys(SIM.tokens).some(function (tk) { return SIM.tokens[tk].k === k; }); }

  function simGravou(resposta, item) {
    var t = SIM.tokens[item.client_token]; delete SIM.tokens[item.client_token]; delete SIM.soltos[item.client_token];
    if (resposta.em) SIM.em = resposta.em;
    if (!t) return;
    var k = t.k || resposta.linha_orcamento_id;
    if (!t.k && k) {                                    // o servidor numerou o item acrescentado
      SIM.reg[k] = t.reg; SIM.rev[k] = resposta.rev;
      if (t.obj) { t.obj.linha = k; delete t.obj.token; }
    } else if (k && typeof resposta.rev === 'number' && !simNaFila(k)) SIM.rev[k] = resposta.rev;
    setTimeout(sincronizarSim, 0);                      // o que mudou enquanto ia (inclusive tirar o item recém-numerado)
  }

  function simRecusou(item) {
    var t = SIM.tokens[item.client_token]; delete SIM.tokens[item.client_token];
    var c = casa(); if (c) c.toast(Orcado.simRecusa(item.motivo, item.resposta, fmtValor));
    if (!t) return;
    var k = t.k, at = (item.resposta || {}).atual;
    if (!k) { if (t.obj) { delete t.obj.token; t.obj.recusado = item.client_token; SIM.soltos[item.client_token] = { obj: t.obj, reg: t.reg }; } return; }
    var velha = SIM.recusas[k];
    if (velha && velha.token !== item.client_token) fila.descartar(velha.token);
    SIM.recusas[k] = { reg: t.reg, token: item.client_token, resposta: item.resposta || {} };
    if (item.motivo === 'rev_desatualizada' && at) { SIM.rev[k] = Number(at.rev) || 0; SIM.reg[k] = Orcado.registroSim(at); }
    else { SIM.rev[k] = t.revAntes; SIM.reg[k] = t.antes; }
  }

  // «Descartar» de um gesto recusado: ele sai da fila e a linha volta ao que está gravado
  function simDescartar(token) {
    var c = casa(); fila.descartar(token); if (!c || !c.S.sim) return;
    var S = c.S.sim, solto = SIM.soltos[token];
    if (solto) { delete SIM.soltos[token]; S.novos = S.novos.filter(function (v) { return v !== solto.obj; }); }
    Object.keys(SIM.recusas).forEach(function (k) {
      if (SIM.recusas[k].token !== token) return;
      delete SIM.recusas[k];
      var r = SIM.reg[k] || null, campo = function (id, x) { if (typeof x === 'number') S.ed[id] = { raw: c.fmtCampo(x), x: x, guardado: true }; else delete S.ed[id]; };
      if (k.indexOf(Orcado.PREFIXO) === 0) campo(k.slice(Orcado.PREFIXO.length), r ? r.valor_simulado : null);
      else if (k.indexOf('novo-') === 0) {
        var v = S.novos.filter(function (x) { return x.linha === k; })[0];
        if (!r) S.novos = S.novos.filter(function (x) { return x !== v; });
        else {
          if (!v) { S.seq = (S.seq || 0) + 1; v = { id: 'novo|' + S.seq, linha: k }; S.novos.push(v); }
          v.n = r.bloco_id; v.nome = r.nome_item; v.x = r.valor_simulado; v.ini = r.mes_inicio;
        }
      } else { if (r && !r.ajuste_ligado) S.aj[k] = false; else delete S.aj[k]; campo('aj|' + k, r ? r.valor_simulado : null); }
    });
    c.regioes(); agendarDecorar();
  }

  function diaHora(iso) { var m = /^\d{4}-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(String(iso || '')); return m ? m[2] + '/' + m[1] + ' ' + m[3] : ''; }
  // a pílula «valores seus» da Simulação: diz se está gravado, gravando, por gravar ou recusado. n = valores e itens que a tela conta como seus
  ECON.simStatus = function (n) {
    var c = casa(), its = fila.itens().filter(function (i) { return i.tipo === 'gravarSimulacao'; });
    var rec = its.filter(function (i) { return i.estado === 'recusado'; }).length, pend = its.length - rec, falta = false;
    if (c && c.S.sim && SIM.ano) {
      var pede = Orcado.simDaTela(c.S.sim, Object.keys(SIM.reg));
      falta = Object.keys(pede).some(function (k) { return !Orcado.simIgual(pede[k], SIM.reg[k] || null) && !(SIM.recusas[k] && Orcado.simIgual(pede[k], SIM.recusas[k].reg)); }) ||
        Object.keys(c.S.sim.ed).some(function (id) { return id.indexOf('novo|') === 0; });   // número ainda no campo de um item acrescentado
    }
    if (!n && !rec && !pend && !falta) return null;
    var base = n ? (n === 1 ? '1 valor seu' : n + ' valores seus') : 'simulação';
    var estado = rec ? (rec === 1 ? '1 não gravou' : rec + ' não gravaram') : pend ? 'gravando…' : falta || !diaHora(SIM.em) ? 'ainda não gravado' : (n === 1 ? 'gravado em ' : 'gravados em ') + diaHora(SIM.em);
    return { cls: (rec ? 'ambar' : 'neu') + ' seus sim-st', texto: base + ' · ' + estado,
      titulo: rec ? 'o servidor recusou: toque em «Ver», no topo da página' : 'cada valor é gravado na planilha, com o seu nome e a hora, quando você sai do campo; fica até você mudar ou recomeçar do orçado' };
  };

  // ---------------------------------------------------------------- o que a casca acrescenta ao desenho das telas
  var obs = null, agendado = false;
  function agendarDecorar() {
    if (agendado || !casa()) return;
    agendado = true;
    setTimeout(function () { agendado = false; decorar(); }, 0);   // temporizador, não requestAnimationFrame: com a aba em segundo plano o quadro não vem e a recusa ficaria sem aviso
  }
  var ROT = { ficar_meu: 'Ficar com a minha', ficar_dele: 'Ficar com a outra', entendi: 'Entendi', descartar: 'Descartar', reenviar: 'Tentar de novo' };
  function fmtValor(v) { var c = casa(); return c && c.oculto() ? '•••' : (c ? c.fmtCampo(v) : String(v)); }
  function quemCurto(a) { return String(a || '').split('@')[0]; }
  function horaCurta(em) { var m = /T(\d{2}):(\d{2})/.exec(String(em || '')); return m ? m[1] + ':' + m[2] : ''; }

  function estadoHtml(id) {
    var r = RECUSA[id];
    if (r) {
      var t = Orcado.recusa(r.motivo, r.resposta, fmtValor);
      return '<span class="econ-st recusa" role="alert" data-chave="r|' + h(r.motivo) + '|' + h(r.token) + '">' + h(t.texto) + ' ' +
        t.acoes.map(function (a) { return '<button class="btn link peq" type="button" data-econ="recusa" data-acao="' + a + '" data-id="' + h(id) + '">' + h(a === 'ficar_dele' && t.quem && t.quem !== 'Outra pessoa' ? 'Ficar com a de ' + t.quem : ROT[a]) + '</button>'; }).join(' ') + '</span>';
    }
    var e = ESTADO[id];
    if (!e) return '';
    if (e.estado === 'pendente') {   // «enviando» na 1ª tentativa; depois de falhar (rede, servidor, login), «aguardando»: o gesto continua na fila
      var it = fila.itens().filter(function (i) { return POR_TOKEN[i.client_token] === id && i.estado !== 'recusado'; })[0];
      var esperando = !!(it && it.estado === 'pendente' && it.tentativas > 0);
      return '<span class="econ-st indo" data-chave="p' + (esperando ? 'e' : '') + '" role="status" title="ainda não gravou: está na fila, não feche a página">' + (esperando ? 'aguardando, não feche' : 'enviando…') + '</span>';
    }
    var quando = [quemCurto(e.autor), horaCurta(e.em)].filter(Boolean).join(' · ');
    return '<span class="econ-st ok" data-chave="g|' + h(quando) + '" title="gravado na planilha' + (quando ? ' por ' + h(quando) : '') + '; entra na conta na próxima rodada" aria-label="gravado na planilha">gravado' + (quando ? ' · ' + h(quando) : '') + '</span>';
  }

  function decorar() {
    var c = casa(); if (!c) return;
    if (obs) obs.disconnect();
    try {
      // 1 · cada campo de orçado: o que não entra na conta fica sem edição; os outros mostram enviando · gravado · recusa
      document.querySelectorAll('#main input[data-orc][data-n="7"]').forEach(function (inp) {
        var id = inp.dataset.orc, no = IDX[id], w = inp.closest('.campo-w') || inp, prox = w.nextElementSibling;
        var html = '';
        if (no && no.orcado_entra_na_conta === false) {
          inp.disabled = true; inp.title = 'valor derivado: não entra na conta, por isso não se edita aqui';
          html = '<span class="econ-st nota" data-chave="n">não entra na conta</span>';
        } else if (!no) {
          inp.disabled = true; inp.title = 'este campo ainda não tem linha na planilha';
          html = '<span class="econ-st nota" data-chave="s">sem linha na planilha</span>';
        } else html = estadoHtml(id);
        var chave = (/data-chave="([^"]*)"/.exec(html) || [])[1] || '';
        // a recusa precisa de espaço para a frase e os botões: ganha uma faixa da largura da tabela, logo abaixo da linha do campo
        var tr = inp.closest('.cat-r') || inp.closest('tr'), abaixo = tr ? tr.nextElementSibling : null, temLinha = !!(abaixo && abaixo.classList.contains('econ-recusa-linha'));
        if (RECUSA[id] && tr) {
          if (prox && prox.classList && prox.classList.contains('econ-st')) prox.remove();
          if (temLinha) { if (abaixo.dataset.chave === chave) return; abaixo.remove(); }
          var linha = document.createElement(tr.tagName === 'TR' ? 'tr' : 'div'); linha.className = 'econ-recusa-linha'; linha.dataset.chave = chave;
          linha.innerHTML = tr.tagName === 'TR' ? '<td colspan="99">' + html + '</td>' : html; tr.after(linha);
          return;
        }
        if (temLinha) abaixo.remove();
        if (prox && prox.classList && prox.classList.contains('econ-st')) { if (prox.dataset.chave === chave) return; prox.remove(); }
        if (html) w.insertAdjacentHTML('afterend', html);
      });
      // 1b · a pílula da Simulação acompanha a fila (com os valores escondidos fica como a tela a mascarou)
      var st = !c.oculto() && document.querySelector('.sim-st');
      if (st && c.S.sim) {
        var ss = ECON.simStatus(Object.keys(c.S.sim.ed).length + c.S.sim.novos.length);
        if (ss) { if (st.textContent !== ss.texto) st.textContent = ss.texto; st.className = 'pil ' + ss.cls; st.title = ss.titulo; }
        else st.remove();   // nada mais por dizer (ex.: depois de recomeçar): não fica um «gravando…» velho
      }
      // 2 · atalhos para telas que ainda não estão no ar viram texto
      document.querySelectorAll('#main a[href^="#"]').forEach(function (a) {
        var alvo = a.getAttribute('href').slice(1).split('/')[0];
        if (!alvo || c.rotas.indexOf(alvo) >= 0 || document.getElementById(alvo)) return;
        var s = document.createElement('span'); s.className = 'econ-sem-link'; s.title = 'esta tela chega numa próxima entrega'; s.textContent = a.textContent; a.replaceWith(s);
      });
      // 3 · no topo do Painel: trazer os números digitados no mockup (migração por arquivo, CONTRATO § 3d)
      var ta = el('topo-acoes');
      if (ta && !ta.querySelector('[data-econ="migrar"]') && rotaAtual() === 'painel' && !c.oculto() && c.S.pn && c.S.pn.editOrc) {
        ta.insertAdjacentHTML('afterbegin', '<button class="btn peq" type="button" data-econ="migrar" aria-label="Trazer os números do mockup" title="lê o arquivo «Baixar meus números» do mockup, mostra a diferença e só grava com o seu «Gravar»"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V9M7 14l5-5 5 5"/><path d="M5 4h14"/></svg><span>Trazer do mockup</span></button>');
      }
      // 4 · Livro-Caixa: enquanto o livro publicado não traz o id de cada linha, a edição fica desligada, e a tela diz
      var cab = rotaAtual() === 'livro' && ECON.livroPronto() && !ECON.livroEdita() ? document.querySelector('#main .cab-tela') : null;
      if (cab && !document.querySelector('#main .econ-so-leitura')) cab.insertAdjacentHTML('afterend', '<p class="econ-so-leitura">Só leitura por enquanto: para editar uma célula, o livro publicado precisa trazer o id de cada lançamento.</p>');
      // 5 · C6b: as âncoras que as frases e o sino citam ganham id; o aviso escolhido no sino leva ao trecho quando a tela chega; o sino segue o «Esconder valores»
      if (window.Frases) { window.Frases.marcar(el('main')); aplicarPendente(); }
      if (sino) sino.atualizar();
      if (window.BuscaTopo && window.BuscaTopo.ajustarTopo) window.BuscaTopo.ajustarTopo();   // crítica r1, G1: o título da barra nunca some por causa da busca e do sino
    } finally {
      if (obs) obs.observe(document.querySelector('.app'), { childList: true, subtree: true });
    }
  }
  // ---------------------------------------------------------------- C6b: as três frases de cada tela e o sino
  // as frases chegam com a tela delas e ficam à parte: «leitura_frases» de telas diferentes não pode cair na mesma folha da árvore (remontar troca lista por lista)
  function guardarFrases(tela, dado) {
    if (!dado || !Object.prototype.hasOwnProperty.call(dado, 'leitura_frases')) return;
    if (tela !== 'painel') ECON.FRASES[tela] = dado.leitura_frases;
    delete dado.leitura_frases;
  }
  function formatadores() {
    var c = casa();
    return { oculto: !!(c && c.oculto()), money: window.money, fmt: window.fmt, pil: window.pil, dataBr: typeof dataBr === 'function' ? dataBr : function (x) { return x; }, mesPt: typeof mesPt === 'function' ? mesPt : function (x) { return x; }, pop: typeof pop === 'function' ? pop : null };   // pop: o ⓘ do cartão do mês parcial (telas/painel.js)
  }
  ECON.comFrases = function (rota, html) {
    if (rota === 'painel' && window.Parcial && window.Frases) return window.Frases.comCartao(html, window.Parcial.cartao(ECON.D, formatadores()));   // D146: o mês parcial no topo do Painel (o Painel não tem frases, G157)
    // BACKLOG 573: em Anos e no Fluxo, logo depois do cabeçalho, a frase que diz que o total já conta o mês parcial (texto do motor, nenhuma conta)
    var inc = (rota === 'anos' || rota === 'fluxo') && window.Parcial && window.Parcial.inclui ? window.Parcial.inclui(ECON.D, rota) : '';
    return window.Frases ? window.Frases.comCartao(html, window.Frases.cartao(ECON.FRASES, rota, formatadores()) + inc) : html;
  };
  function ctxIr() { var c = casa(); return { S: c.S, render: c.render, pnIr: window.pnIr, rolarBloco: window.rolarBloco, rota: rotaAtual, doc: document }; }
  var pendente = null, sino = null;
  function aplicarPendente() {
    if (!pendente || !casa()) return;
    if (Date.now() > pendente.ate || rotaAtual() !== pendente.rota) { if (Date.now() > pendente.ate) pendente = null; return; }
    var p = pendente; pendente = null;
    if (!window.Frases.ir(p.ancora, ctxIr())) pendente = p;   // a tela ainda está carregando: tenta de novo no próximo desenho
  }
  // o gesto do aviso: vai à tela; a âncora é aplicada quando a tela estiver desenhada (as telas sob demanda chegam depois)
  ECON.irPara = function (rota, ancora) {
    pendente = { rota: rota, ancora: ancora, ate: Date.now() + 20000 };
    if (rotaAtual() === rota) aplicarPendente(); else location.hash = '#' + rota;
  };
  function rotaAtual() { var r = (location.hash || '#painel').slice(1).split('/')[0]; return r === 'simulacao' ? 'orcamento' : (r === 'mes' ? 'painel' : r); }

  function dataHora(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5] : String(iso || ''); }
  // SPEC, «Rodapé novo»: dados até · rodada de · N gravações entram na próxima rodada
  ECON.rodape = function () {
    var D = ECON.D, rod = D.rodada || null, n = Object.keys(ESTADO).filter(function (id) { return ESTADO[id].estado === 'gravado'; }).length;
    // «mês fechado» com uma fonte só: a do chip do topo (v6.meta, senão v5.meta), como telas/painel.js lê; o v4.meta só na falta (crítica C4b, G2)
    var MM = (D.v6 && D.v6.meta) || (D.v5 && D.v5.meta) || {}, mf = MM.mes_fechado || D.v4.meta.mes_fechado, M3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    var mes = M3[+mf.slice(5, 7) - 1] + '/' + mf.slice(2, 4);
    var cambio = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(D.v4.meta.cambio_media);
    return '<footer class="rodape"><span>dados até ' + h(mes) + ' · rodada de ' + h(rod && rod.rodada_em ? dataHora(rod.rodada_em) : D.meta.gerado_em) + '</span><span>mês fechado: ' + h(mes) + ' · câmbio médio 1 € = R$ ' + cambio + '</span><span>' +
      (n === 1 ? '1 gravação entra' : n + ' gravações entram') + ' na próxima rodada</span></footer>';
  };

  function faixa(tipo, texto, botao) { return '<div class="econ-faixa ' + tipo + '" role="status"><span>' + h(texto) + '</span>' + (botao || '') + '</div>'; }
  function atualizarFaixas() {
    var f = el('econ-faixas'); if (!f) return;
    var r = fila.resumo(), p = [];
    if (precisaEntrar) p.push(faixa('aviso', 'O Google pediu para entrar de novo. O que você digitou espera na fila.', '<button class="btn peq" type="button" data-econ="entrar">Entrar de novo</button>'));
    if (r.enviando) p.push(faixa('indo', r.enviando + ' enviando, não feche'));
    else if (r.pendente) p.push(faixa('indo', r.pendente + (navigator.onLine === false ? ' aguardando a rede, não feche' : ' aguardando o servidor, não feche')));
    if (r.recusado) p.push(faixa('recusa', r.recusado === 1 ? '1 gravação não entrou.' : r.recusado + ' gravações não entraram.', '<button class="btn peq" type="button" data-econ="ver-recusadas">Ver</button>'));
    var rod = ECON.D && ECON.D.rodada;
    if (rod && rod.rodada_em) {
      var horas = (Date.now() - Date.parse(rod.rodada_em)) / 36e5;
      if (isFinite(horas) && horas > 24) p.push(faixa('aviso', 'Números de ' + dataHora(rod.rodada_em) + '. O Mac não rodou.'));
      if (rod.faixa) p.push(faixa('aviso', String(rod.faixa)));
    }
    f.innerHTML = p.join('');
  }

  function mostrarConta() {
    var b = el('econ-conta'); if (!b) return;
    b.hidden = false; b.textContent = (emailConferido || '?').slice(0, 1).toUpperCase();
    b.title = 'conta conferida pelo servidor: ' + (emailConferido || '');
    var e = el('econ-conta-email'); if (e) e.textContent = emailConferido || '';
  }

  // ---------------------------------------------------------------- recusadas, sair, migração
  function abrirDialogo(id, html) { var d = el(id); if (!d) return null; d.innerHTML = html; if (d.showModal && !d.open) d.showModal(); else d.setAttribute('open', ''); return d; }
  function fecharDialogo(id) { var d = el(id); if (!d) return; if (d.close && d.open) d.close(); else d.removeAttribute('open'); }

  function simResposta(token) {   // a resposta da recusa vive só na memória da página (nunca no aparelho)
    var k = Object.keys(SIM.recusas).filter(function (x) { return SIM.recusas[x].token === token; })[0];
    return (k && SIM.recusas[k].resposta) || {};
  }
  function simDizer(v) {
    var linha = String(v.linha_orcamento_id || ''), no = IDX[Orcado.idDoNo(linha)];
    var nome = v.nome_item || (no ? no.nome : v.ajuste_id ? 'um ajuste' : 'uma linha');
    return 'Simulação de ' + nome + ': ' + (v.tipo_registro === 'anulacao' ? 'voltar à referência' : v.ajuste_ligado === false ? 'fora da conta' : v.valor_simulado === undefined ? 'na conta' : fmtValor(v.valor_simulado));
  }

  function verRecusadas() {
    var linhas = fila.itens().filter(function (i) { return i.estado === 'recusado'; }).map(function (i) {
      var id = i.tipo === 'gravarOrcado' ? Orcado.idDoNo(i.envio && i.envio.linha_orcamento_id) : null, no = id ? IDX[id] : null;
      var rec = id && RECUSA[id] && RECUSA[id].token === i.client_token ? RECUSA[id] : { motivo: i.motivo, resposta: {} };
      var oque = i.tipo === 'gravarOrcado' ? 'Orçado de ' + (no ? no.nome : 'uma linha') + ': ' + fmtValor(i.envio.valor_orcado) : i.tipo === 'gravarClassificacao' ? 'Edição no Livro-Caixa' : i.tipo === 'gravarSimulacao' ? simDizer(i.envio || {}) : 'Gravação';
      return '<li><b>' + h(oque) + '</b><span>' + h(i.tipo === 'gravarSimulacao' ? Orcado.simRecusa(rec.motivo, simResposta(i.client_token), fmtValor) : Orcado.recusa(rec.motivo, rec.resposta, fmtValor).texto) + '</span><button class="btn peq" type="button" data-econ="descartar-item" data-token="' + h(i.client_token) + '">Descartar</button></li>';
    });
    abrirDialogo('econ-dialogo', '<h2>Gravações que não entraram</h2><p class="apoio">Nada some sozinho: cada uma fica aqui, com o que você digitou, até você descartar ou resolver ao lado do campo.</p><ul class="econ-lista">' +
      (linhas.join('') || '<li>Nenhuma.</li>') + '</ul><p><button class="btn" type="button" data-econ="fechar">Fechar</button></p>');
  }

  function sair() {
    var r = fila.resumo(), n = r.pendente + r.enviando + r.recusado;
    if (n && !window.confirm('Há ' + n + (n === 1 ? ' gravação ainda não enviada' : ' gravações ainda não enviadas') + '. Sair apaga ' + (n === 1 ? 'esse gesto' : 'esses gestos') + ' deste aparelho. Continuar?')) return;
    fila.apagarTudo();
    try { localStorage.removeItem(CHAVE_PREFS); } catch (e) { /* nada a apagar */ }
    try { sessionStorage.clear(); } catch (e) { /* idem */ }
    try { if (window.caches && caches.keys) caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); }); } catch (e) { /* idem */ }
    try { if (window.indexedDB && indexedDB.databases) indexedDB.databases().then(function (ds) { ds.forEach(function (d) { if (d && d.name) indexedDB.deleteDatabase(d.name); }); }); } catch (e) { /* idem */ }
    try { google.accounts.id.disableAutoSelect(); } catch (e) { /* sem GIS carregado */ }
    tokenAtual = null; ECON.D = null;
    location.replace(location.pathname + (PREVIA ? '?previa=1' : ''));
  }

  var MIG = null;   // { plano, tokens: { token: 'indo' | 'gravada' | 'recusada' } }
  function migrarAbrir() {
    MIG = null;
    abrirDialogo('econ-dialogo', '<h2>Trazer os números do mockup</h2><p class="apoio">No mockup, toque em «Baixar meus números» e escolha aqui o arquivo <b>casa-orcado.json</b>. A tela mostra a diferença e nada é gravado antes do seu «Gravar».</p>' +
      '<p><input type="file" id="econ-arquivo" accept="application/json,.json" aria-label="arquivo casa-orcado.json"></p><div id="econ-mig"></div><p><button class="btn" type="button" data-econ="fechar">Fechar</button></p>');
  }
  function migrarLer(file) {
    var alvo = el('econ-mig'); if (!file || !alvo) return;
    var leitor = new FileReader();
    leitor.onerror = function () { alvo.innerHTML = '<p class="erro" role="alert">Não consegui ler o arquivo.</p>'; };
    leitor.onload = function () {
      var obj = null; try { obj = JSON.parse(String(leitor.result)); } catch (e) { obj = null; }
      var c = casa(), vig = function (id) { var e = c.S.orc.ed[id]; return e && e.x != null ? e.x : Orcado.valorPublicado(IDX[id]); };
      var plano = Orcado.migracao(obj, IDX, vig, ANO);
      MIG = plano.ok ? { plano: plano, tokens: {} } : null;
      alvo.innerHTML = migrarHtml(plano);
    };
    leitor.readAsText(file);
  }
  function migrarHtml(p) {
    if (!p.ok) return '<p class="erro" role="alert">' + h(p.erro) + '</p>';
    var c = casa(), money = function (v, cur) { return v == null ? '—' : (cur === 'BRL' ? 'R$ ' : '€ ') + fmtValor(v); };
    var st = MIG ? MIG.tokens : {}, gravadas = 0, recusadas = 0, indo = 0;
    Object.keys(st).forEach(function (t) { if (st[t] === 'gravada') gravadas++; else if (st[t] === 'recusada') recusadas++; else indo++; });
    var enviado = Object.keys(st).length > 0;
    var html = '<p class="econ-conta-mig" role="status"><b>lidas ' + p.lidas + '</b> · ' + (enviado ? 'gravadas ' + gravadas + (indo ? ' · enviando ' + indo : '') + ' · recusadas ' + recusadas : 'a gravar ' + p.gravar.length) + ' · já existiam ' + p.ja_existem.length + ' · não entram ' + p.nao_entram.length + '</p>';
    if (p.gravar.length) html += '<div class="tw"><table class="tb"><thead><tr><th scope="col">Linha</th><th scope="col" class="num">Hoje na tela</th><th scope="col" class="num">No arquivo</th></tr></thead><tbody>' +
      p.gravar.map(function (g) { return '<tr><th scope="row">' + h(g.nome) + ' <span class="apoio">' + h(g.unidade) + '</span></th><td class="num">' + money(g.de, g.moeda) + '</td><td class="num"><b>' + money(g.para, g.moeda) + '</b></td></tr>'; }).join('') + '</tbody></table></div>';
    if (p.nao_entram.length) html += '<p class="apoio"><b>Não entram</b> (ficam só neste relatório): ' + p.nao_entram.map(function (f) { return h(f.nome) + ' (' + h(f.motivo) + ')'; }).join(' · ') + '</p>';
    if (p.outros.length) html += '<p class="apoio"><b>Fora desta carga:</b> ' + p.outros.map(function (o) { return h(o.o_que) + ' (' + h(o.motivo) + ')'; }).join(' · ') + '</p>';
    if (p.gravar.length && !enviado) html += '<p><button class="btn prim" type="button" data-econ="migrar-gravar">Gravar ' + (p.gravar.length === 1 ? '1 valor' : p.gravar.length + ' valores') + '</button></p>';
    if (!p.gravar.length && !enviado) html += '<p class="apoio">Nada a gravar: o que está no arquivo já é o que a tela mostra.</p>';
    return html;
  }
  function migrarGravar() {
    var c = casa(); if (!MIG || !c) return;
    MIG.plano.gravar.forEach(function (g) {
      var no = IDX[g.id], ped = Orcado.pedido(no, g.para, ANO, revDe(g.id)); if (!ped) return;
      if (RECUSA[g.id]) { fila.descartar(RECUSA[g.id].token); delete RECUSA[g.id]; }
      c.S.orc.ed[g.id] = { raw: c.fmtCampo(g.para), x: g.para, guardado: true };
      var item = fila.enfileirar('gravarOrcado', ped); POR_TOKEN[item.client_token] = g.id; ULTIMO[g.id] = g.para; ESTADO[g.id] = { estado: 'pendente' }; MIG.tokens[item.client_token] = 'indo';
    });
    refazerTela();
    var alvo = el('econ-mig'); if (alvo) alvo.innerHTML = migrarHtml(MIG.plano);
  }
  function atualizarMigracao(token, estado) {
    if (!MIG || !(token in MIG.tokens)) return;
    MIG.tokens[token] = estado;
    var alvo = el('econ-mig'); if (alvo) alvo.innerHTML = migrarHtml(MIG.plano);
  }

  // ---------------------------------------------------------------- Livro-Caixa (carrega quando a pessoa abre)
  var livro = { estado: 'nada', rev: {}, porToken: {} };
  ECON.livroPronto = function () { return livro.estado === 'pronto'; };
  ECON.livroEdita = function () { var L = ECON.D && ECON.D.livro; return !!(L && Array.isArray(L.ids) && Array.isArray(L.revs) && L.ids.length === L.n); };
  ECON.verLivro = function () {
    if (livro.estado === 'pronto') return window.viewLivro();
    if (livro.estado === 'erro') return '<div class="econ-estado" role="alert"><h2>Não consegui ler o Livro-Caixa agora.</h2><p><button class="btn prim" type="button" data-econ="tentar-livro">Tentar de novo</button></p></div>';
    if (livro.estado === 'nada') carregarLivro();
    return ESQUELETO;
  };
  function carregarLivro() {
    livro.estado = 'carregando';
    lerTela('livro').then(function (r) {
      if (!r.ok || r.rodada_id !== rodadaLida) throw new Error(r.motivo || 'rodada trocou');
      guardarFrases('livro', r.dado);
      Leitura.remontar({ livro: r.dado }, ECON.D);
      if (Leitura.faltando(ECON.D, ['livro']).length) throw new Error('livro incompleto');
      return carregarScripts(['telas/livro.js']);
    }).then(function () { livro.estado = 'pronto'; if (window.BuscaTopo) window.BuscaTopo.aplicar(); if (rotaAtual() === 'livro') casa().render(false); },   // C6b: a busca do topo feita antes de o livro chegar entra agora
      function (e) { if (window.console) console.warn('livro', e && e.message); livro.estado = 'erro'; if (rotaAtual() === 'livro') casa().render(false); });
  }
  ECON.livroGravou = function (i, coluna, valor) {
    var L = ECON.D.livro; if (!ECON.livroEdita() || i >= L.n) return;
    var rev = i in livro.rev ? livro.rev[i] : Number(L.revs[i]);
    var ped = Orcado.pedidoClassificacao(L.ids[i], coluna, valor, rev); if (!ped) return;
    var item = fila.enfileirar('gravarClassificacao', ped); livro.porToken[item.client_token] = i;
  };
  function livroGravado(resposta, item) { var i = livro.porToken[item.client_token]; delete livro.porToken[item.client_token]; if (i != null && typeof resposta.rev === 'number') livro.rev[i] = resposta.rev; }
  function livroRecusado(item) {
    var i = livro.porToken[item.client_token], at = (item.resposta || {}).atual;
    if (i != null && at && typeof at.rev === 'number') livro.rev[i] = at.rev;
    var c = casa(); if (c) c.toast('Uma edição do Livro-Caixa não entrou. Toque em «Ver», na faixa do topo.');
  }

  // ---------------------------------------------------------------- Rotina (carrega quando a pessoa abre; telas/rotina.js é escrita à mão)
  var rotina = { estado: 'nada' };
  ECON.verRotina = function () {
    if (rotina.estado === 'pronto') return window.viewRotina();
    if (rotina.estado === 'erro') return '<div class="econ-estado" role="alert"><h2>Não consegui ler a Rotina agora.</h2><p>Pode ser a rede ou o servidor; nada é mostrado pela metade.</p><p><button class="btn prim" type="button" data-econ="tentar-rotina">Tentar de novo</button></p></div>';
    if (rotina.estado === 'nada') carregarRotina();
    return ESQUELETO;
  };
  function carregarRotina() {
    rotina.estado = 'carregando';
    lerTela('rotina').then(function (r) {
      if (!r.ok || r.rodada_id !== rodadaLida) throw new Error(r.motivo || 'rodada trocou');
      guardarFrases('rotina', r.dado);
      Leitura.remontar({ rotina: r.dado }, ECON.D);
      if (Leitura.faltando(ECON.D, ['rotina']).length) throw new Error('rotina incompleta');
      return carregarScripts(['telas/rotina.js']);
    }).then(function () { rotina.estado = 'pronto'; if (rotaAtual() === 'rotina') casa().render(false); },
      function (e) { if (window.console) console.warn('rotina', e && e.message); rotina.estado = 'erro'; if (rotaAtual() === 'rotina') casa().render(false); });
  }


  // ---------------------------------------------------------------- Pedir ajuste (C5; CONTRATO «Pedir ajuste», gravarPedido)
  // O gesto vai pela fila (sem rede, o texto espera no aparelho e sai sozinho); o estado do pop-up vive em S.pa, na memória da página
  // (telas/pedir.js desenha). A confirmação da proposta ainda não tem operação no servidor: a tela só mostra a proposta.
  var LIMITE_PEDIDO = 2000;
  ECON.pedirEnviar = function (texto, origem) {
    var c = casa(); if (!c) return null;
    var S = c.S, t = String(texto == null ? '' : texto).trim();
    if (!t) { c.toast('Escreva o que quer ajustar.'); return null; }
    if (t.length > LIMITE_PEDIDO) { c.toast('O texto passou de 2.000 caracteres: encurte e envie de novo.'); return null; }
    var pa = S.pa || {}, org = (pa.n === S.paN && pa.origem) || origem || '';
    var envio = { pedido_ajuste_texto: t };
    if (org) envio.pedido_origem = String(org).slice(0, 100);
    var item = fila.enfileirar('gravarPedido', envio);
    S.pa = { estado: 'enviando', txt: t, origem: org, token: item.client_token, n: S.paN };
    S.paTxt = '';
    c.render(true);
    return item.client_token;
  };
  function pedidoGravado(resposta, item) {
    var c = casa(); if (!c) return;
    var pa = c.S.pa, r = window.paResultado ? window.paResultado(resposta) : { estado: 'ok', mensagem: resposta.mensagem || '' };
    if (pa && pa.token === item.client_token) { c.S.pa = Object.assign({}, pa, r); c.render(true); }
    if (!c.S.fab || !pa || pa.token !== item.client_token) c.toast(r.estado === 'proposta' ? 'Pedido anotado, com uma proposta: abra «Pedir ajuste» para ver.' : (r.mensagem || 'Pedido anotado.'));
  }
  function pedidoRecusado(item) {
    var c = casa(); if (!c) return;
    var pa = c.S.pa, resp = item.resposta || {};
    if (pa && pa.token === item.client_token) {
      c.S.pa = { estado: 'recusado', motivo: item.motivo, detalhe: resp.detalhe, motivoTxt: window.paRecusaTxt ? window.paRecusaTxt(item.motivo, resp) : '', origem: pa.origem, n: c.S.paN };
      c.S.paTxt = pa.txt || ''; c.S.fab = true;
      fila.descartar(item.client_token);   // o texto voltou ao campo, com o porquê: não fica também na lista de recusadas
      c.render(true);
    } else c.toast('Um pedido de ajuste não entrou. Toque em «Ver», na faixa do topo.');
  }
  var paUltimo = '';
  function pedidoMudou() {   // sem rede: «enviando» vira «aguardando a rede» quando a 1ª tentativa falha (o pop-up lê a fila)
    var c = casa(); if (!c || !c.S.pa || c.S.pa.estado !== 'enviando' || !c.S.fab) return;
    var it = fila.itens().filter(function (i) { return i.client_token === c.S.pa.token; })[0], k = it ? it.estado + ':' + (it.tentativas || 0) : '';
    if (k !== paUltimo) { paUltimo = k; setTimeout(function () { var cc = casa(); if (cc) cc.render(true); }, 0); }
  }

  // ---------------------------------------------------------------- fila «a classificar» da Rotina (C5; CONTRATO, classificarFila)
  // A escolha de cada linha e o resultado vivem só aqui, na memória da página (RNF10: nada de linha do extrato no aparelho);
  // o envio é UM classificarFila por lote de até 200 linhas, só com lote_importacao + linha_n + a escolha (o servidor recusa campo a mais).
  var cls = { esc: {}, env: {}, res: {}, feitas: {}, lote: {} };
  ECON.cls = cls;
  function clsChave(f) { return String(f.lote_importacao) + '|' + Number(f.linha_n); }
  function clsFila() { var R = ECON.D && ECON.D.rotina; return R && Array.isArray(R.fila_a_classificar) ? R.fila_a_classificar : []; }
  function clsNoPlano(c, i) {   // só par categoria → item do plano publicado (o que o servidor valida); palpite fora dele não vale como escolha
    var R = ECON.D && ECON.D.rotina, P = R && Array.isArray(R.plano_classificar) ? R.plano_classificar : [];
    return P.some(function (p) { return p.categoria === c && (p.itens || []).indexOf(i) >= 0; });
  }
  function clsEscolha(f) {
    var e = cls.esc[clsChave(f)];
    if (e) return e;
    return f.palpite_categoria && f.palpite_item && clsNoPlano(f.palpite_categoria, f.palpite_item) ? { categoria: f.palpite_categoria, item: f.palpite_item, palpite: true } : null;
  }
  function clsPronta(e) { return !!(e && (e.dup || (e.categoria && e.item && clsNoPlano(e.categoria, e.item)))); }
  function clsAberta(f) { var k = clsChave(f); return !f.classificada && !cls.feitas[k] && !(cls.res[k] && cls.res[k].estado === 'enviando'); }
  ECON.clsChave = clsChave; ECON.clsEscolha = clsEscolha;
  // crítica C5, M2: sem rede, a linha do lote diz «aguardando a rede» (como o Pedir ajuste), não «enviando» para sempre: o lote está na fila do
  // aparelho, pendente depois de uma tentativa que falhou
  function clsItemDe(k) { for (var tk in cls.lote) if (cls.lote[tk].indexOf(k) >= 0) return fila.itens().filter(function (i) { return i.client_token === tk; })[0] || null; return null; }
  ECON.clsSemRede = function (k) { var it = clsItemDe(k); return !!(it && it.estado === 'pendente' && (it.tentativas || 0) > 0); };
  var clsUltimo = '';
  function clsMudou() {   // a fila mudou: se um lote passou de «enviando» a «sem rede» (ou voltou), a Rotina se redesenha
    if (!cls) return;   // a fila pode avisar antes de esta parte da casca rodar
    var k = fila.itens().filter(function (i) { return cls.lote[i.client_token]; }).map(function (i) { return i.client_token + ':' + i.estado + ':' + (i.tentativas || 0); }).join(',');
    if (k !== clsUltimo) { clsUltimo = k; setTimeout(clsRedesenhar, 0); }
  }
  ECON.clsProntas = function () { return clsFila().filter(function (f) { return clsAberta(f) && clsPronta(clsEscolha(f)); }).length; };
  ECON.clsEscolher = function (i, campo, valor) {
    var f = clsFila()[i]; if (!f || !clsAberta(f)) return;
    var k = clsChave(f), e = Object.assign({}, clsEscolha(f) || {}); delete e.palpite;
    if (campo === 'cat') { e.categoria = valor || ''; e.item = ''; }
    else if (campo === 'item') e.item = valor || '';
    else if (campo === 'dup') e.dup = !!valor;
    cls.esc[k] = e;
    if (cls.res[k] && cls.res[k].estado === 'recusada') delete cls.res[k];   // escolha nova: a recusa velha sai da linha
  };
  ECON.clsEnviar = function () {
    var c = casa(); if (!c) return 0;
    if (c.oculto()) { c.toast('Com os valores escondidos o envio fica travado: mostre os valores para conferir as linhas.'); return 0; }
    var linhas = clsFila().filter(function (f) { return clsAberta(f) && clsPronta(clsEscolha(f)); });
    if (!linhas.length) { c.toast('Escolha a categoria e o item (ou «é duplicata») de pelo menos uma linha.'); return 0; }
    for (var a = 0; a < linhas.length; a += 200) {
      var parte = linhas.slice(a, a + 200), chaves = [];
      var itens = parte.map(function (f) {
        var e = clsEscolha(f), k = clsChave(f); chaves.push(k); cls.env[k] = e; cls.res[k] = { estado: 'enviando' };
        var base = { lote_importacao: String(f.lote_importacao), linha_n: Number(f.linha_n) };
        if (e.dup) base.duplicata = true; else { base.categoria = e.categoria; base.item = e.item; }
        return base;
      });
      var it = fila.enfileirar('classificarFila', { itens: itens });
      cls.lote[it.client_token] = chaves;
    }
    c.render(true);
    return linhas.length;
  };
  var CLS_MOTIVO = {
    linha_inexistente: 'a linha não está mais na planilha de importados',
    linha_ja_tratada: 'a linha já saiu da fila: alguém ou a rotina já a tratou',
    campo_nao_editavel: 'esta linha não aceita classificação por aqui',
    pedido_invalido: 'o envio saiu num formato que o servidor não aceita',
    leitura_de_volta_diferente: 'a planilha não confirmou o que foi escrito: envie de novo',
    historico_falhou: 'o histórico não registrou a mudança: envie de novo',
  };
  function clsMotivo(r) {
    if (r.motivo === 'valor_invalido' && r.detalhe === 'repetida_no_lote') return 'a mesma linha saiu duas vezes no envio';
    if (r.motivo === 'valor_invalido' && (r.campo === 'categoria' || r.campo === 'item')) return (r.campo === 'categoria' ? 'a categoria' : 'o item') + ' não está no plano de contas vigente';
    if (r.motivo === 'valor_invalido') return 'o servidor não aceitou a escolha como veio';
    return CLS_MOTIVO[r.motivo] || 'o servidor recusou esta linha';
  }
  function clsRedesenhar() { var c = casa(); if (c && rotaAtual() === 'rotina') c.render(true); }
  function clsGravou(resposta, item) {
    var chaves = cls.lote[item.client_token] || [], visto = {}, ok = 0, dup = 0, nao = 0; delete cls.lote[item.client_token];
    (resposta.resultados || []).forEach(function (r) {
      var k = String(r.lote_importacao) + '|' + Number(r.linha_n); visto[k] = true;
      if (r.ok) { cls.feitas[k] = cls.env[k] || true; cls.res[k] = { estado: 'gravada' }; if (cls.env[k] && cls.env[k].dup) dup++; else ok++; }
      else { cls.res[k] = { estado: 'recusada', texto: clsMotivo(r) }; nao++; }
    });
    chaves.forEach(function (k) { if (!visto[k]) { cls.res[k] = { estado: 'recusada', texto: 'o servidor não respondeu por esta linha: envie de novo' }; nao++; } });
    // crítica C5, G1: a duplicata gravada fica FORA do livro (o servidor grava ja_existe): o aviso conta à parte, nunca «entra no livro»
    var partes = [];
    if (ok) partes.push(ok === 1 ? '1 classificada entra no livro na próxima rotina' : ok + ' classificadas entram no livro na próxima rotina');
    if (dup) partes.push(dup === 1 ? '1 duplicata fica fora' : dup + ' duplicatas ficam fora');
    if (nao) partes.push(nao + (nao === 1 ? ' não entrou: veja o motivo na linha' : ' não entraram: veja o motivo em cada linha'));
    var c = casa(); if (c) c.toast(partes.join(' · ') + '.');
    clsRedesenhar();
  }
  function clsRecusou(item) {
    var chaves = cls.lote[item.client_token]; if (!chaves) return;
    delete cls.lote[item.client_token];
    var txt = item.motivo === 'valor_invalido' ? 'o servidor não aceitou o envio como veio' : (CLS_MOTIVO[item.motivo] || Orcado.recusa(item.motivo, item.resposta).texto);
    chaves.forEach(function (k) { cls.res[k] = { estado: 'recusada', texto: txt }; });
    fila.descartar(item.client_token);   // o porquê está em cada linha, que continua com a escolha para enviar de novo
    var c = casa(); if (c) c.toast(chaves.length === 1 ? 'A classificação não entrou: veja o motivo na linha.' : 'As classificações não entraram: veja o motivo nas linhas.');
    clsRedesenhar();
  }

  // ---------------------------------------------------------------- Fluxo, Viagens e Anos (C6a; carregam quando a pessoa abre)
  // o código de topo destas telas lê o dado (telas/viagens.js, anos.js, fluxo.js, derivados do mockup); por isso só carrega depois de o dado chegar.
  // Viagens traz também a Casa × férias (publicada como «casa_ferias»): sem ela, a seção mostra «Sem esta análise nesta rodada.» e o resto da tela segue.
  var ANALISES = {
    viagens: { nome: 'Viagens', telas: ['viagens'], opcionais: ['casa_ferias'], vazio: 'Sem dados de viagens nesta rodada.' },
    anos: { nome: 'Anos', telas: ['anos'], opcionais: [], vazio: 'Sem esta análise nesta rodada.' },
    fluxo: { nome: 'o Fluxo de caixa', telas: ['fluxo'], opcionais: [], vazio: 'Sem previsão de caixa nesta rodada.' },
  };
  var analise = { viagens: { estado: 'nada' }, anos: { estado: 'nada' }, fluxo: { estado: 'nada' } };
  ECON.verAnalise = function (id) {
    var A = ANALISES[id], st = analise[id];
    if (!A) return '';
    if (st.estado === 'pronto') return window[{ viagens: 'viewViagens', anos: 'viewAnos', fluxo: 'viewFluxo' }[id]]();
    if (st.estado === 'erro') {
      return '<div class="econ-estado" role="alert"><h2>' + (st.semDado ? A.vazio : 'Não consegui ler ' + A.nome + ' agora.') + '</h2><p>' +
        (st.semDado ? 'O servidor não publicou este dado na rodada de agora; nada é mostrado pela metade.' : 'Pode ser a rede ou o servidor; nada é mostrado pela metade.') +
        '</p><p><button class="btn prim" type="button" data-econ="tentar-analise" data-tela="' + id + '">Tentar de novo</button></p></div>';
    }
    if (st.estado === 'nada') carregarAnalise(id);
    return ESQUELETO;
  };
  function carregarAnalise(id) {
    var A = ANALISES[id], st = analise[id];
    st.estado = 'carregando'; st.semDado = false;
    var todas = A.telas.concat(A.opcionais);
    Promise.all(todas.map(function (t) { return lerTela(t); })).then(function (rs) {
      var porTela = {};
      rs.forEach(function (r, i) {
        var t = todas[i], opcional = A.opcionais.indexOf(t) >= 0;
        if (!r.ok || r.rodada_id !== rodadaLida) {
          if (opcional) return;   // a parte opcional que não veio: a tela mostra o estado dela, sem número pela metade
          var e = new Error(r.motivo || 'rodada trocou'); e.semDado = r.motivo === 'tela_sem_dado'; throw e;
        }
        guardarFrases(t, r.dado);
        porTela[t] = r.dado;
      });
      Leitura.remontar(porTela, ECON.D);
      if (Leitura.faltando(ECON.D, A.telas).length) { var e2 = new Error(id + ' incompleta'); e2.semDado = true; throw e2; }
      return carregarScripts(['telas/analises.js', 'telas/estudos.js', 'telas/' + id + '.js']);
    }).then(function () { st.estado = 'pronto'; if (rotaAtual() === id) casa().render(false); },
      function (e) { if (window.console) console.warn(id, e && e.message); st.estado = 'erro'; st.semDado = !!(e && e.semDado); if (rotaAtual() === id) casa().render(false); });
  }

  // ---------------------------------------------------------------- eventos da casca
  function depoisDasTelas() {
    obs = new MutationObserver(agendarDecorar);
    decorar(); atualizarFaixas();
    if (window.BuscaTopo) window.BuscaTopo.ligar();   // C6b: o campo de busca do topo (estudo 18) só aparece com as telas prontas
    if (window.BuscaTopo && window.BuscaTopo.ajustarTopo) { window.BuscaTopo.ajustarTopo(); window.addEventListener('resize', function () { window.BuscaTopo.ajustarTopo(); }); }
    if (window.Sino) sino = window.Sino.ligar({ doc: document, dados: function () { return ECON.D; }, formatadores: formatadores,
      oculto: function () { var c = casa(); return !!(c && c.oculto()); }, irPara: ECON.irPara });   // C6b: o sino de avisos (estudo 17)
    fila.iniciar(window, document);
    // o orçado digitado grava quando a pessoa sai do campo (ou aperta Enter): uma gravação por valor, não por tecla
    document.addEventListener('change', function (ev) {
      var t = ev.target, d = t && t.dataset;
      if (d && d.orc != null && d.n === '7') setTimeout(function () { confirmarCampo(d.orc); }, 0);
    });
    document.addEventListener('keydown', function (ev) {
      var t = ev.target, d = t && t.dataset;
      if (ev.key === 'Enter' && d && d.orc != null && d.n === '7' && t.blur) t.blur();
      if (ev.key === 'Enter' && d && d.sim != null) setTimeout(function () { sincronizarSim(true); }, 0);   // a tela devolve o foco ao campo: o Enter já confirmou
    });
    // a simulação grava quando a pessoa sai do campo (ou marca, desmarca, aperta Enter): nunca por tecla
    ['focusout', 'change'].forEach(function (tipo) {
      document.addEventListener(tipo, function (ev) {
        var d = ev.target && ev.target.dataset;
        if (d && (d.sim != null || d.simAj != null)) setTimeout(sincronizarSim, 0);
      });
    });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') sincronizarSim(true); });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-econ], [data-act="econ-assinar"], [data-act="orc-voltar"], [data-act="virada-ok"], [data-act^="sim-"]') : null;
    if (!b) return;
    var a = b.dataset.econ, c = casa();
    if (b.dataset.act === 'virada-ok') { viradaGravar(); return; }
    if (b.dataset.act === 'orc-voltar') { setTimeout(function () { var cc = casa(); if (cc) Object.keys(cc.S.orc.ed).forEach(confirmarCampo); }, 0); return; }
    if (b.dataset.act === 'sim-desfazer' && Object.keys(SIM.reg).some(function (k) { return !!SIM.reg[k]; }) &&
        !window.confirm('Recomeçar do orçado tira a simulação gravada na planilha (o histórico fica). Continuar?')) {
      ev.stopImmediatePropagation(); return;   // este ouvinte vem antes do da tela: cancelar aqui é não recomeçar
    }
    if (String(b.dataset.act || '').indexOf('sim-') === 0) { setTimeout(sincronizarSim, 0); return; }   // acrescentar, tirar, recomeçar, voltar: depois de a tela fazer
    if (b.dataset.act === 'econ-assinar') { if (c) c.toast('O servidor ainda não assina o orçamento: nada foi gravado. Os valores digitados já estão gravados, linha a linha.'); return; }
    if (a === 'tentar') { aberto = false; abrir(); }
    else if (a === 'tentar-livro') { livro.estado = 'nada'; if (c) c.render(false); }
    else if (a === 'tentar-rotina') { rotina.estado = 'nada'; if (c) c.render(false); }
    else if (a === 'tentar-analise' && analise[b.dataset.tela]) { analise[b.dataset.tela].estado = 'nada'; if (c) c.render(false); }
    else if (a === 'recusa') resolverRecusa(b.dataset.id, b.dataset.acao);
    else if (a === 'entrar') { try { google.accounts.id.prompt(); } catch (e) { /* sem GIS */ } }
    else if (a === 'ver-recusadas') verRecusadas();
    else if (a === 'descartar-item') {
      var tk = b.dataset.token, id = POR_TOKEN[tk];
      if (id && RECUSA[id] && RECUSA[id].token === tk) resolverRecusa(id, 'descartar');
      else if (fila.itens().some(function (i) { return i.client_token === tk && i.tipo === 'gravarSimulacao'; })) simDescartar(tk);
      else fila.descartar(tk);
      verRecusadas();
    }
    else if (a === 'fechar') fecharDialogo('econ-dialogo');
    else if (a === 'conta') { var pop = el('econ-conta-pop'); if (pop) pop.hidden = !pop.hidden; }
    else if (a === 'sair') sair();
    else if (a === 'migrar') migrarAbrir();
    else if (a === 'migrar-gravar') migrarGravar();
    else if (a === 'pa-novo' && c) { c.S.pa = { estado: 'vazio', n: c.S.paN }; c.S.paTxt = ''; c.render(true); var ta = document.querySelector('#pa-fab'); if (ta && ta.focus) ta.focus(); }
    else if (a === 'cls-enviar') ECON.clsEnviar();
    else if (a === 'frase' && c && window.Frases) window.Frases.ir(b.dataset.anc, ctxIr());   // C6b: a frase leva ao trecho que a explica, nesta tela
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target; if (!t) return;
    if (t.id === 'econ-arquivo') { migrarLer(t.files && t.files[0]); return; }
    var d = t.dataset && t.dataset.econCls;
    if (d) {   // a escolha de uma linha da fila: categoria · item · «é duplicata»; o foco volta ao mesmo campo depois de redesenhar
      ECON.clsEscolher(Number(t.dataset.i), d, d === 'dup' ? !!t.checked : t.value);
      clsRedesenhar();
      var de = document.querySelector('[data-econ-cls="' + (d === 'cat' ? 'item' : d) + '"][data-i="' + Number(t.dataset.i) + '"]'); if (de && de.focus) de.focus();
    }
  });
  window.addEventListener('online', atualizarFaixas);
  window.addEventListener('offline', atualizarFaixas);

  // ---------------------------------------------------------------- partida
  function partir() {
    if (!configurado) {
      document.body.classList.add('econ-sem-tela');
      mostrarMain('<div class="econ-estado" role="alert"><h2>Falta preencher o config.js.</h2><p>O id do cliente e o endereço do servidor ainda estão com os marcadores (LEIA.md, passo 1).</p></div>');
      return;
    }
    if (PREVIA) { document.body.classList.add('econ-previa'); abrir(); return; }
    document.body.classList.add('econ-entrada-aberta');
    var s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true; s.onload = window.aoCarregarGis;
    document.head.appendChild(s);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', partir); else partir();
})();
