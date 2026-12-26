/* busca.js · a busca do topo (estudo 18, BACKLOG 424; SPEC § Estrutura comum «Busca no topo»; CONTRATO busca_topo_texto e busca_texto; J3).
 * Escrito à mão, não derivado: o mockup aprovado só tinha a busca DENTRO do Livro-Caixa.
 *
 * Um motor de busca só: o do Livro-Caixa (lvCalc, telas/livro.js). A busca do topo não filtra nada sozinha; ela
 *   1. guarda o texto na memória da página (`busca_topo_texto`; nada no aparelho, ADR-003),
 *   2. e no Enter leva ao Livro-Caixa com `busca_texto` igual, filtros zerados e o alcance «todo o livro» (S.lv.qTodas):
 *      o lvCalc procura então em TODAS as colunas de texto (não só nas à vista) e, além do texto, pelo VALOR e pelo MÊS, com as regras puras abaixo.
 * Digitar no campo do próprio Livro-Caixa volta à regra dele (colunas à vista).
 *
 * Regras (SPEC «Busca no topo»; gabarito G158 e G160):
 *   · texto: sem acento e sem maiúsculas (a mesma normalização do Livro-Caixa, lvNorm); na conta procura também o rótulo;
 *   · valor: em módulo, na moeda de origem (VALOR_NATIVO) ou em € (VALOR_EUR). «120» casa com qualquer valor cuja parte inteira é 120;
 *     «12,5» só com 12,5 (as casas que a pessoa digitou). Aceita «1.200», «1.200,50», «€ 120», «-120»;
 *   · mês: «out/26», «out/2026», «outubro», «outubro de 2026», «2026-10», «10/2026». Sem ano, o mês de qualquer ano;
 *   · com os valores escondidos, o número não procura por valor (procurar por valor diria o valor escondido); texto, conta e mês seguem.
 * `interpretar`, `colunas` e `casa` são PURAS (rodam no Node). `ligar` é a parte do navegador: campo, atalho ⌘K / Ctrl+K, Enter, Esc, celular.
 */
(function (raiz) {
  'use strict';
  const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // igual ao lvNorm do Livro-Caixa
  const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const mesDe = p => { const k = norm(p); if (k.length < 3) return null; const i = MESES.findIndex(m => m === k || (k.length === 3 && m.slice(0, 3) === k)); return i < 0 ? null : String(i + 1).padStart(2, '0'); };
  const anoDe = a => a == null || a === '' ? null : a.length === 2 ? '20' + a : a;

  function valorDe(t) {
    let s = String(t || '').trim().replace(/^[-+−]\s*/, '').replace(/^(€|r\$|us\$|\$|eur|brl|usd)\s*/i, '').replace(/\s*(€|eur|brl|usd)$/i, '').trim();
    let m;
    if ((m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(s))) return { int: +m[1].replace(/\./g, ''), dec: m[2] == null ? null : m[2] };
    if ((m = /^(\d+)\.(\d{1,2})$/.exec(s))) return { int: +m[1], dec: m[2] };   // «12.5»: ponto como vírgula
    return null;
  }
  function mesDoTexto(t) {
    const s = norm(t).trim().replace(/\s+/g, ' ');
    let m;
    if ((m = /^(\d{4})-(\d{1,2})$/.exec(s)) && +m[2] >= 1 && +m[2] <= 12) return { ano: m[1], mm: m[2].padStart(2, '0') };
    if ((m = /^(\d{1,2})\/(\d{4})$/.exec(s)) && +m[1] >= 1 && +m[1] <= 12) return { ano: m[2], mm: m[1].padStart(2, '0') };
    if ((m = /^(\d{1,2})\/(\d{2})$/.exec(s)) && +m[1] >= 1 && +m[1] <= 12) return { ano: '20' + m[2], mm: m[1].padStart(2, '0') };   // crítica r1, M4: «10/26» = out/26
    if ((m = /^([a-z]{3,9})\.?(?:(?:\/| de | )(\d{2}|\d{4}))?$/.exec(s))) { const mm = mesDe(m[1]); if (mm) return { ano: anoDe(m[2]), mm }; }
    return null;
  }
  /* o que a pessoa digitou → o que procurar: {q (texto, como veio), valor: {int, dec} | null, mes: {ano | null, mm} | null} */
  function interpretar(texto, oculto) {
    const q = String(texto == null ? '' : texto).trim();
    if (!q) return null;
    return { q, valor: oculto ? null : valorDe(q), mes: mesDoTexto(q) };
  }
  /* as colunas em que o alcance «todo o livro» procura texto: todas as de texto e a data (as de valor têm a regra própria) */
  const colunas = (cols, meta) => (cols || []).filter(c => { const t = (meta(c) || {}).t; return t === 'txt' || t === 'data'; });
  function casaValor(v, val) {
    if (typeof v !== 'number' || !isFinite(v)) return false;
    const a = Math.abs(v);
    if (val.dec == null) return Math.trunc(a + 1e-9) === val.int;
    const casas = val.dec.length, f = Math.pow(10, casas);
    return Math.round(a * 100) === Math.round((val.int + (+val.dec) / f) * 100);   // «12,5» = 12,50 · «12,55» = 12,55
  }
  function casaMes(d, mes) {
    const s = String(d == null ? '' : d);
    if (!/^\d{4}-\d{2}/.test(s)) return false;
    return mes.ano ? s.slice(0, 7) === mes.ano + '-' + mes.mm : s.slice(5, 7) === mes.mm;
  }
  /* o que o lvCalc pergunta, linha a linha, quando o texto não casou: o valor ou o mês casam? (val = coluna → valor da linha) */
  function casa(I, val) {
    if (!I) return false;
    if (I.valor && (casaValor(val('VALOR_NATIVO'), I.valor) || casaValor(val('VALOR_EUR'), I.valor))) return true;
    if (I.mes && casaMes(val('DATA'), I.mes)) return true;
    return false;
  }

  /* ---------------------------------------------------------------- o navegador */
  const estado = { texto: '', pendente: null };   // busca_topo_texto: só na memória da página
  const emCamada = () => (raiz.innerWidth || 1280) < 1280 || !!(raiz.document && raiz.document.body && raiz.document.body.classList.contains('topo-compacto'));   // abaixo de 1280 px, ou com a barra sem espaço, o campo abre por cima da barra (casca.css)
  /* põe a busca no Livro-Caixa: busca_texto = o texto do topo, filtros zerados, alcance «todo o livro» */
  function aplicar() {
    const p = estado.pendente; if (p == null) return false;
    if (typeof S === 'undefined' || !S.lv) return false;   // o Livro-Caixa ainda não carregou: aplica quando carregar (ECON.verLivro → aplicar)
    S.lv.q = p; S.lv.qTodas = true; S.lv.f = {}; S.lv.exp = null; S.lv.ed = null; S.lv.calc = null;
    estado.pendente = null; return true;
  }
  function ir(texto) {
    const q = String(texto == null ? '' : texto).trim();
    if (!q) return false;   // campo vazio: a busca não corre
    estado.texto = q; estado.pendente = q;
    const dom = raiz.document;
    if (dom && dom.body) dom.body.classList.remove('busca-aberta');
    const ja = (raiz.location.hash || '').replace(/^#/, '').split('/')[0] === 'livro';
    aplicar();
    if (ja) { if (typeof render === 'function') render(false); }
    else raiz.location.hash = '#livro';   // o hashchange desenha o Livro-Caixa (e o carrega, se ainda não veio)
    const m = dom && dom.getElementById('main'); if (m && m.focus) { try { m.focus({ preventScroll: true }); } catch (e) { m.focus(); } }
    return true;
  }
  /* crítica r1, G1: a barra do topo não esconde o título. Depois de cada desenho, mede: se o título não cabe inteiro ou a barra cresceu além da altura dela,
     o campo vira a lupa (body.topo-compacto, a mesma camada de abaixo de 1280 px); se ainda não couber, as ações ficam só com o ícone e a lupa sem a dica ⌘K
     (body.topo-icones); por último, o chip da Simulação fica como o próprio mockup o desenha abaixo de 768 px, sem o rótulo (body.topo-aperto), só se isso
     devolver o título inteiro. */
  function topoRuim(dom) {
    const t = dom.getElementById('topo-tit'), topo = dom.querySelector('.topo'); if (!t || !topo || !raiz.getComputedStyle) return false;
    const base = parseFloat(raiz.getComputedStyle(dom.documentElement).getPropertyValue('--topo')) || 68;
    const cortado = t.offsetParent !== null && t.scrollWidth > t.clientWidth + 1;
    return cortado || topo.getBoundingClientRect().height > base + 2;
  }
  function ajustarTopo() {
    const dom = raiz.document, b = dom && dom.body; if (!b || !dom.getElementById('econ-busca') || dom.body.classList.contains('busca-aberta')) return null;
    b.classList.remove('topo-compacto', 'topo-icones', 'topo-aperto');
    if (!topoRuim(dom)) return 0;
    b.classList.add('topo-compacto'); if (!topoRuim(dom)) return 1;
    b.classList.add('topo-icones'); if (!topoRuim(dom)) return 2;
    b.classList.add('topo-aperto'); if (!topoRuim(dom)) return 3;
    b.classList.remove('topo-aperto'); return 4;   // nem assim coube (Simulação a 1024 px, como já era antes da busca): o chip fica com o rótulo, porque tirá-lo não devolve o título
  }
  function placeholder() { return typeof OCULTO !== 'undefined' && OCULTO ? 'texto, conta ou mês' : 'texto, valor, conta ou mês'; }   // a lupa já diz «buscar»; quando a barra aperta, o campo vira a lupa e abre largo, por cima dela
  function ligar() {
    const dom = raiz.document, w = dom && dom.getElementById('econ-busca'); if (!w || w.dataset.ligada) return;
    const inp = dom.getElementById('econ-busca-in'), abre = dom.getElementById('econ-busca-abre'), fecha = dom.getElementById('econ-busca-fecha');
    w.dataset.ligada = '1'; w.hidden = false; if (abre) abre.hidden = false;
    const mac = /Mac|iPhone|iPad/.test((raiz.navigator && raiz.navigator.platform) || '');
    ['econ-busca-kbd', 'econ-busca-kbd2'].forEach(id => { const k = dom.getElementById(id); if (k) k.textContent = mac ? '⌘K' : 'Ctrl K'; });
    inp.setAttribute('aria-keyshortcuts', mac ? 'Meta+K' : 'Control+K');
    const ph = () => { inp.placeholder = placeholder(); inp.setAttribute('aria-label', 'buscar ' + placeholder() + ' em todo o Livro-Caixa'); };
    ph();
    const abrir = () => { dom.body.classList.add('busca-aberta'); ph(); inp.focus(); try { inp.select(); } catch (e) {} };
    const fechar = () => { dom.body.classList.remove('busca-aberta'); if (abre && emCamada()) abre.focus(); };
    inp.addEventListener('input', () => { estado.texto = inp.value; });
    inp.addEventListener('focus', ph);
    inp.addEventListener('blur', () => {   // a camada por cima da barra (abaixo de 1280 px) fecha quando o foco sai dela
      setTimeout(() => { const a = dom.activeElement; if (!(w.contains && a && w.contains(a))) dom.body.classList.remove('busca-aberta'); }, 0);
    });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (ir(inp.value)) inp.blur(); }
      else if (e.key === 'Escape') { e.preventDefault(); if (inp.value) { inp.value = ''; estado.texto = ''; } else { inp.blur(); fechar(); } }
    });
    if (abre) abre.addEventListener('click', abrir);
    if (fecha) fecha.addEventListener('click', () => { inp.value = ''; estado.texto = ''; fechar(); });
    dom.addEventListener('keydown', e => {   // ⌘K (Mac) · Ctrl+K: de qualquer tela, inclusive com o foco num campo
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); abrir(); }
    });
    const depois = () => setTimeout(ph, 0);   // «Esconder valores» e a senha que os mostra mudam o que o campo promete
    dom.addEventListener('click', depois); dom.addEventListener('submit', depois);
    dom.addEventListener('input', e => {   // digitar no campo do próprio Livro-Caixa volta à regra dele (colunas à vista)
      const t = e.target; if (t && t.dataset && t.dataset.lv === 'q' && typeof S !== 'undefined' && S.lv) S.lv.qTodas = false;
    }, true);
  }

  const API = { ajustarTopo, topoRuim, norm, interpretar, colunas, casa, casaValor, casaMes, valorDe, mesDoTexto, aplicar, ir, ligar, estado, placeholder };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else raiz.BuscaTopo = API;
})(typeof window !== 'undefined' ? window : globalThis);
