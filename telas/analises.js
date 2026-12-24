/* GERADO por pagina/tools/derivar_telas.py a partir de scripts/app/mockup.template.html (o mockup aprovado). NÃO EDITE À MÃO:
   mude a lista TROCAS do gerador e rode de novo. Parte «analises». */
"use strict";
const pctS = (v, d = 0) => v == null ? '<span class="nd">N/D</span>' : (v < 0 ? '−' : '+') + fmt(v, d) + NB + '%';
const nIt = n => n + (n === 1 ? ' item' : ' itens');
const resVars = pos => pos ? '--c:var(--sobra);--ct:var(--sobra-t);--cs:var(--sobra-s);--ctx:#111827' : '--c:var(--neg);--ct:var(--neg-t);--cs:var(--neg-s);--ctx:#111827';
function fps(opts, act, atual, extra){ return '<div class="fp-lista" role="group">' + opts.map(([k, t, cor]) => '<button class="fp ' + (extra || '') + '" type="button" data-act="' + act + '" data-v="' + esc(k) + '" aria-pressed="' + (atual === k) + '">' + (cor ? '<i style="background:' + cor + '"></i>' : '') + t + '</button>').join('') + '</div>'; }
/* barras horizontais: rows = [{id, nome, tag, ativo, bars:[{v, cor, txt, rot, segs}]}] */
function hbars(rows, o){
  o = o || {}; const mx = o.max || Math.max(...rows.flatMap(r => r.bars.map(b => Math.max(b.v, 0))), 1);
  return '<ul class="hb-lista">' + rows.map(r => {
    const dois = r.bars.length > 1;
    const bars = r.bars.map(b => {
      const p = Math.max(b.v, 0) / mx * 100, dentro = p >= 32, cor = b.cor || SEM.marca;
      const pos = dentro ? 'right:calc(' + (100 - p).toFixed(2) + '% + 10px);color:' + corTxt(b.segs ? b.segs[b.segs.length - 1].cor : cor) : 'left:calc(' + p.toFixed(2) + '% + 8px);color:var(--txt-1)';
      const fill = b.segs ? b.segs.filter(s => s.v > 0).map(s => '<em style="flex:' + s.v.toFixed(2) + ' 0 0;background:' + s.cor + '"></em>').join('') : '';
      return '<span class="hb' + (dois ? ' dois' : '') + '" role="img" aria-label="' + esc(r.nome + (b.rot ? ' ' + b.rot : '') + ': ' + b.txt) + '"><i style="width:' + (b.v > 0 ? Math.max(p, .8) : 0).toFixed(2) + '%;background:' + (b.segs ? 'transparent' : cor) + '">' + fill + '</i><b style="' + pos + '">' + esc(b.txt) + '</b></span>';
    }).join('');
    const inner = '<span class="hb-h"><span class="hb-n">' + esc(r.nome) + '</span>' + (r.tag || '') + '</span><span class="hb-bars">' + bars + '</span>';
    return '<li class="hb-row' + (r.ativo ? ' on' : '') + '">' + (o.act && r.id != null ? '<button class="hb-b" type="button" data-act="' + o.act + '" data-id="' + esc(r.id) + '" aria-pressed="' + !!r.ativo + '">' + inner + '</button>' : '<div class="hb-b">' + inner + '</div>') + '</li>';
  }).join('') + '</ul>';
}
const legLinha = (leg, dir) => '<div class="leg-linha"><div class="leg-q">' + leg + '</div>' + (dir ? '<div class="leg-dir">' + dir + '</div>' : '') + '</div>';
/* ===================== 3 · VIAGENS (V1–V10): bloco 3 no componente único, filtro na linha da legenda, rampa tonal, matriz em det, viagens numa linha só ===================== */
const fpCurto = (opts, act, atual) => fps(opts, act, atual, 'peq');   // filtro curto (só o id com a bolinha) para caber na linha da legenda (M9)
