// Motor: convierte sets en Pokémon de la calculadora de Smogon (modo Champions) y puntúa cada duelo.
window.Engine = (() => {
  'use strict';
  const { S, M, I, A } = window.DATA, G = calc.Generations.get(0);
  const toID = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
  const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
  const NAT = { Hardy: 0, Lonely: ['atk', 'def'], Brave: ['atk', 'spe'], Adamant: ['atk', 'spa'], Naughty: ['atk', 'spd'], Bold: ['def', 'atk'], Relaxed: ['def', 'spe'], Impish: ['def', 'spa'], Lax: ['def', 'spd'], Timid: ['spe', 'atk'], Hasty: ['spe', 'def'], Jolly: ['spe', 'spa'], Naive: ['spe', 'spd'], Modest: ['spa', 'atk'], Mild: ['spa', 'def'], Quiet: ['spa', 'spe'], Rash: ['spa', 'spd'], Calm: ['spd', 'atk'], Gentle: ['spd', 'def'], Sassy: ['spd', 'spe'], Careful: ['spd', 'spa'] };
  const CAP = { total: 66, stat: 32 };
  const calcName = {}; for (const s of G.species) calcName[toID(s.name)] = s.name;
  // La versión publicada de la calculadora (0.12.0) es anterior a la regulación M-D: completo lo que le falta.
  const inCalc = new Set(Object.keys(calcName)), over = {}, NEWMOVE = {};
  for (const k in S) { if (k !== 'aegislash' && !inCalc.has(k)) { const b = S[k].b; calcName[k] = S[k].n; over[k] = { name: S[k].n, id: k, kind: 'Species', types: S[k].t, baseStats: Object.fromEntries(STATS.map((x, i) => [x, b[i]])), weightkg: S[k].w, abilities: { 0: A[S[k].a[0]].n } }; } }
  for (const k in M) { const m = M[k]; if (m.c === 'E') continue; const g = G.moves.get(k), cat = m.c === 'P' ? 'Physical' : 'Special'; if (!g) NEWMOVE[k] = { name: m.n, id: k, kind: 'Move', basePower: m.p || 1, type: m.t, category: cat, ...(m.x || {}) }; else if (m.p && g.basePower !== m.p) NEWMOVE[k] = { basePower: m.p }; }
  const megasOf = {}; for (const k in S) if (S[k].stone && S[S[k].base]) (megasOf[S[k].base] ||= []).push(k);
  if (S.palafinhero) megasOf.palafin = ['palafinhero'];
  const bases = Object.keys(S).filter(k => !S[k].base);
  const movesOf = k => S[k].m || S[S[k].base]?.m || [];

  function stats(sp, pts, nature) {
    const b = S[sp].b, n = NAT[nature];
    return Object.fromEntries(STATS.map((k, i) => {
      let v = b[i] + (+pts?.[k] || 0) + (i ? 20 : 75);
      if (i && n) v = n[0] === k ? Math.floor(v * 110 / 100) : n[1] === k ? Math.floor(v * 90 / 100) : v;
      return [k, v];
    }));
  }
  const parseSpread = s => { const [n, v] = s.split(':'), p = v.split('/').map(Number); return { nature: n, pts: Object.fromEntries(STATS.map((k, i) => [k, p[i]])) }; };
  // Datos de uso del formato pedido; si no hay, los del otro formato.
  const use = (k, f) => S[k][f] || S[k][f === 's' ? 'd' : 's'] || null;

  function guessMoves(k) {
    const b = S[k].b, phys = b[1] >= b[3], seen = {}, rel = Math.min(b[1], b[3]) / Math.max(b[1], b[3]);
    return movesOf(k).filter(m => M[m] && M[m].c !== 'E' && !M[m].f).map(m => {
      const x = M[m]; return [m, x.p * ((x.a || 100) / 100) * (S[k].t.includes(x.t) ? 1.5 : 1) * ((x.c === 'P') === phys ? 1 : rel)];
    }).sort((a, c) => c[1] - a[1]).filter(([m]) => seen[M[m].t] ? false : (seen[M[m].t] = true)).slice(0, 5).map(x => x[0]);
  }
  // Set típico de una especie. est=true cuando no hay estadísticas de uso.
  function typical(k, f) {
    const u = use(k, f), b = S[k].b, phys = b[1] >= b[3], slow = b[5] < 65;
    const dflt = { nature: phys ? (slow ? 'Adamant' : 'Jolly') : (slow ? 'Modest' : 'Timid'), pts: { hp: slow ? 32 : 2, atk: phys ? 32 : 0, def: slow ? 2 : 0, spa: phys ? 0 : 32, spd: 0, spe: slow ? 0 : 32 } };
    if (!u) {
      const atk = (S[k].r || []).filter(m => M[m] && M[m].c !== 'E'), mv = atk.length ? atk : guessMoves(k);
      return { ...dflt, item: S[k].stone || '', ability: S[k].a[0], moves: mv.slice(0, 7).map(m => [m, 50]), items: [], est: true };
    }
    // Sin datos en este formato: los ataques de apoyo de dobles no sirven en individuales (y al revés), usa el set genérico
    const own = S[k][f], pool = (S[k].r || []).filter(m => M[m]).slice(0, 8).map(m => [m, 50]);
    return { ...(u.p[0] ? parseSpread(u.p[0][0]) : dflt), item: S[k].stone || u.i[0]?.[0] || '', ability: u.a[0]?.[0] || S[k].a[0], moves: own || !pool.length ? u.m.filter(x => M[x[0]]) : pool, items: u.i, est: !own };
  }
  // Set sugerido para la caja del jugador (forma base)
  function suggest(k, f) {
    const t = typical(k, f), legal = new Set(movesOf(k)), locked = /^choice/.test(t.item);
    const mv = t.moves.map(x => x[0]).filter(m => legal.has(m) && !(locked && (M[m].c === 'E' || M[m].r < 0))).slice(0, 4);
    for (const m of guessMoves(k)) if (mv.length < 4 && !mv.includes(m)) mv.push(m);
    return { sp: k, nature: t.nature, pts: { ...t.pts }, ability: S[k].a.includes(t.ability) ? t.ability : S[k].a[0], item: t.item, moves: mv };
  }
  const megaOf = set => (megasOf[set.sp] || []).find(m => S[m].stone && S[m].stone === set.item) || '';
  // Forma con la que pelea (Mega si lleva su piedra; Palafin ya transformado)
  const fightForm = set => megaOf(set) || (set.sp === 'palafin' && S.palafinhero ? 'palafinhero' : set.sp);

  function poke(c, hpFrac, role) {
    let nm = calcName[c.form];
    if (c.form === 'aegislash') nm = calcName[role === 'atk' ? 'aegislashblade' : 'aegislashshield'] || nm;
    if (!nm) return null;
    const b = c.boost || {};
    const p = new calc.Pokemon(G, nm, { ...(over[c.form] ? { overrides: over[c.form] } : {}), level: 50, nature: c.nature || 'Hardy', evs: { ...c.pts }, ability: c.ability ? A[c.ability]?.n : undefined, item: c.item ? I[c.item]?.n : undefined, boosts: { atk: b.off || 0, spa: b.off || 0, def: b.def || 0, spd: b.def || 0, spe: b.spe || 0 }, status: c.status || '' });
    if (hpFrac < 1) p.originalCurHP = Math.max(1, Math.round(p.maxHP() * hpFrac));
    return p;
  }
  function field(env, side) { // side: 'me' si ataco yo
    const me = { isTailwind: !!env.twMe, isReflect: !!env.scrMe, isLightScreen: !!env.scrMe }, op = { isTailwind: !!env.twOp, isReflect: !!env.scrOp, isLightScreen: !!env.scrOp };
    return new calc.Field({ gameType: env.fmt === 'd' ? 'Doubles' : 'Singles', weather: env.weather || undefined, terrain: env.terrain || undefined, attackerSide: side === 'me' ? me : op, defenderSide: side === 'me' ? op : me });
  }
  function hit(a, b, mv, env, side, ha, hb) {
    const m = M[mv]; if (!m || m.c === 'E') return null;
    try {
      const pa = poke(a, ha, 'atk'), pb = poke(b, hb, 'def'); if (!pa || !pb) return null;
      const mx = pb.maxHP(), phys = m.c === 'P';
      let o = NEWMOVE[mv], k = 1;
      if (mv === 'dragonenergy') o = { ...o, basePower: Math.max(1, Math.floor(150 * ha)) };
      if (mv === 'crushgrip') o = { ...o, basePower: Math.max(1, Math.floor(120 * hb)) };
      if (a.ability === 'specialorder' && !phys) pa.boosts.spa = Math.min(6, pa.boosts.spa + 1);
      if (a.ability === 'download') { const d = pb.rawStats.spd <= pb.rawStats.def ? 'spa' : 'atk'; pa.boosts[d] = Math.min(6, pa.boosts[d] + 1); }
      if (a.ability === 'transistor' && m.t === 'Electric') k *= 1.3;
      if (a.ability === 'dragonsmaw' && m.t === 'Dragon') k *= 1.5;
      if (a.item === (phys ? 'choiceband' : 'choicespecs')) k *= 1.5;
      if (b.item === 'assaultvest' && !phys) k /= 1.5;
      if (b.ability === 'stormdrain' && m.t === 'Water' && !['moldbreaker', 'teravolt', 'turboblaze'].includes(a.ability)) k = 0;
      const [lo, hi] = calc.calculate(G, pa, pb, new calc.Move(G, m.n, { ability: pa.ability, item: pa.item, ...(o ? { overrides: o } : {}) }), field(env, side)).range().map(v => Math.floor(v * k));
      const pr = (m.r || 0) + (a.ability === 'galewings' && m.t === 'Flying' && ha === 1 ? 1 : 0) + (mv === 'grassyglide' && env.terrain === 'Grassy' ? 1 : 0);
      const avg = (lo + hi) / 2 / mx;
      return { mv, lo: lo / mx, hi: hi / mx, avg, w: avg * ((m.a || 100) / 100) * (m.f || 1), pr };
    } catch (e) { (Engine.errors ||= {})[mv] = String(e.message); return null; }
  }
  const hits = (a, b, list, env, side, ha, hb) => list.map(m => hit(a, b, m, env, side, ha, hb)).filter(Boolean).sort((x, y) => y.w - x.w);
  // Entre los ataques que debilitan seguro, prefiere prioridad y precisión.
  function best(hs, hp) {
    const ko = hs.filter(h => h.lo >= hp && (M[h.mv].f || 1) > .5).sort((x, y) => (y.pr > 0) - (x.pr > 0) || (M[y.mv].a || 101) - (M[x.mv].a || 101) || y.w - x.w);
    return ko[0] || (hs[0]?.hi > 0 ? hs[0] : null);
  }
  function speed(c, env, tw) {
    let v = stats(c.form, c.pts, c.nature).spe; const b = c.boost?.spe || 0, w = env.weather || '', ab = c.ability;
    v = Math.floor(b >= 0 ? v * (2 + b) / 2 : v * 2 / (2 - b));
    if (c.item === 'choicescarf') v = Math.floor(v * 1.5); if (c.item === 'ironball') v = Math.floor(v / 2);
    if (ab === 'swiftswim' && /Rain/.test(w) || ab === 'chlorophyll' && /Sun/.test(w) || ab === 'sandrush' && /Sand/.test(w) || ab === 'slushrush' && /Snow/.test(w) || ab === 'surgesurfer' && env.terrain === 'Electric') v *= 2;
    if (c.status === 'par') v = Math.floor(v / 2); if (tw) v *= 2;
    return v;
  }
  const mine = (set, extra = {}) => { const form = fightForm(set); return { form, nature: set.nature, pts: set.pts, item: set.item, ability: form !== set.sp ? S[form].a[0] : set.ability, moves: (set.moves || []).filter(m => M[m]), ...extra }; };
  // Rival: lo más usado, salvo lo que el jugador ya haya visto.
  function foe(r, f) {
    const t = typical(r.form, f), sp = r.spread ? parseSpread(r.spread) : t, seen = (r.seen || []).filter(m => M[m]);
    const moves = [...seen.map(m => [m, 100]), ...(seen.length >= 4 ? [] : t.moves.filter(x => !seen.includes(x[0])))];
    const item = S[r.form].stone || (r.item ?? t.item), pct = r.item != null || S[r.form].stone ? 100 : t.items.find(x => x[0] === item)?.[1] || 0;
    return { form: r.form, nature: sp.nature, pts: sp.pts, item, itemPct: pct, ability: r.ability || t.ability, moves, est: t.est, boost: r.boost, status: r.status };
  }
  const likely = o => { const at = o.moves.filter(([m]) => M[m].c !== 'E'); return at.filter(([, p], i) => p >= 25 || i < 3).map(x => x[0]); };

  // Puntúa 0-100 a "c" contra "o". enter=true: entra cambiando y recibe un golpe.
  function duel(c, o, env, { hp = 1, ohp = 1, enter = false, baseForm = null, against = null } = {}) {
    const my = hits(c, o, c.moves, env, 'me', hp, ohp), lk = likely(o), th = hits(o, c, lk, env, 'op', ohp, hp);
    const b = best(my, ohp), t = best(th, hp);
    let h = hp, entry = 0;
    if (enter && th.length) {
      const eh = baseForm ? hits(o, { ...c, ...baseForm }, lk, env, 'op', ohp, hp) : th;
      const worst = eh[0]?.avg || 0, aimed = against ? (eh.find(x => x.mv === against)?.avg ?? worst) : worst;
      entry = .4 * worst + .6 * aimed; h = hp - entry;
    }
    const vMe = speed(c, env, env.twMe), vOp = speed(o, env, env.twOp);
    const pm = b?.pr || 0, po = t?.pr || 0, first = pm !== po ? pm > po : vMe === vOp ? null : (vMe > vOp) !== !!env.tr;
    const dA = b ? (b.lo >= ohp ? Math.max(b.w, ohp) : b.w) : 0, dB = t ? t.w * (t.avg + t.hi) / 2 / (t.avg || 1) : 0; // prudente: cuenta con una tirada alta del rival
    const guard = (x, full) => full >= .999 && (x.item === 'focussash' && (x.itemPct ?? 100) >= 45 || x.ability === 'sturdy' || x.form === 'mimikyu' && x.ability === 'disguise');
    const n = (hpv, d) => d > .004 ? Math.ceil(hpv / d - 1e-6) : 99;
    let nA = n(ohp, dA), nB = h <= 0 ? 0 : n(h, dB);
    if (nA === 1 && guard(o, ohp)) nA = 2;
    if (nB === 1 && guard(c, h)) nB = 2;
    let s;
    if (h <= 0) s = 0;
    else if (nA === 99 && nB === 99) s = 45;
    else if (nA < nB || nA === nB && first) { const took = (first ? nA - 1 : nA) * dB; s = 52 + 48 * Math.max(.04, Math.min(1, h - took)); }
    else { s = 46 * Math.min(1, (first ? nB : nB - 1) * dA / ohp); if (first === null && nA === nB) s = Math.max(s, 48); if (nB >= 4) s = Math.max(s, 38); }
    return { score: Math.round(s), best: b, my, threat: t, th, first, vMe, vOp, entry, nA, nB, me: c, op: o };
  }
  const asBase = set => megaOf(set) ? { form: set.sp, ability: set.ability } : null;
  const evalSet = (set, r, env, o = {}) => duel(mine(set, { boost: o.boost, status: o.status }), foe(r, env.fmt), env, { hp: o.hp ?? 1, ohp: r.hp ?? 1, enter: o.enter, baseForm: o.enter ? asBase(set) : null, against: o.against });
  // Forma más usada de un rival (normal o Mega)
  const defForm = (k, f) => { if (k === 'palafin' && S.palafinhero) return 'palafinhero'; const u = x => S[x][f]?.u || 0; return (megasOf[k] || []).reduce((a, m) => u(m) > u(a) ? m : a, k); };
  const meta = (f, n) => Object.keys(S).filter(k => S[k][f]).sort((a, b) => S[b][f].u - S[a][f].u).slice(0, n);
  function combos(n, k) { const o = []; (function go(i, c) { if (c.length === k) { o.push(c); return; } for (let j = i; j < n; j++) go(j + 1, [...c, j]); })(0, []); return o; }
  // Vista previa: cubrir a cada rival con al menos un buen duelo, evitando llevar dos Megas.
  function pickTeam(sets, rivals, env) {
    const mat = sets.map(s => rivals.map(r => evalSet(s, r, env).score)), k = Math.min(env.fmt === 'd' ? 4 : 3, sets.length);
    let top = null;
    for (const c of combos(sets.length, k)) {
      let v = -25 * Math.max(0, c.filter(i => megaOf(sets[i])).length - 1) * rivals.length / 6;
      rivals.forEach((r, j) => { const col = c.map(i => mat[i][j]).sort((a, b) => b - a); v += col[0] + .35 * (col[1] || 0); });
      if (!top || v > top.v) top = { v, c };
    }
    const avg = i => mat[i].reduce((a, b) => a + b, 0) / rivals.length;
    return { mat, pick: top ? [...top.c].sort((a, b) => avg(b) - avg(a)) : [] };
  }
  const TY = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];
  const chart = t => Object.fromEntries(TY.map(a => [a, t.reduce((v, d) => v * (G.types.get(toID(a))?.effectiveness[d] ?? 1), 1)]));
  return { G, TY, STATS, NAT, CAP, toID, megasOf, bases, movesOf, stats, parseSpread, use, typical, suggest, megaOf, fightForm, evalSet, defForm, meta, pickTeam, chart, foe, mine, calcName, over, NEWMOVE };
})();
