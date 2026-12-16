{
  'use strict';
  const E = window.Engine, { S, M, I, A, meta: META } = window.DATA, $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = { Normal: ['Normal', '#b9b5a6'], Fire: ['Fuego', '#ff9350'], Water: ['Agua', '#6fb2ff'], Electric: ['Eléctrico', '#ffd83d'], Grass: ['Planta', '#7fd069'], Ice: ['Hielo', '#8fe0e0'], Fighting: ['Lucha', '#f08a6c'], Poison: ['Veneno', '#cf8fe0'], Ground: ['Tierra', '#e0b878'], Flying: ['Volador', '#aebff5'], Psychic: ['Psíquico', '#ff92b4'], Bug: ['Bicho', '#b4cc45'], Rock: ['Roca', '#cdbb7c'], Ghost: ['Fantasma', '#a59ad6'], Dragon: ['Dragón', '#9a9cff'], Dark: ['Siniestro', '#a3938c'], Steel: ['Acero', '#b4c3cf'], Fairy: ['Hada', '#f7b3e4'] };
  const ST = { hp: 'PS', atk: 'Ataque', def: 'Defensa', spa: 'At. Esp.', spd: 'Def. Esp.', spe: 'Velocidad' };
  const NN = { Hardy: 'Fuerte', Lonely: 'Huraña', Brave: 'Audaz', Adamant: 'Firme', Naughty: 'Pícara', Bold: 'Osada', Relaxed: 'Plácida', Impish: 'Agitada', Lax: 'Floja', Timid: 'Miedosa', Hasty: 'Activa', Jolly: 'Alegre', Naive: 'Ingenua', Modest: 'Modesta', Mild: 'Afable', Quiet: 'Mansa', Rash: 'Alocada', Calm: 'Serena', Gentle: 'Amable', Sassy: 'Grosera', Careful: 'Cauta' };
  const START = { pikachu: ['kingambit', 'garchomp', 'azumarill', 'gyarados', 'gengar'], absol: ['froslass', 'corviknight', 'garchomp', 'arcanine', 'whimsicott'], tyranitar: ['arcanine', 'whimsicott', 'drampa', 'aggron', 'sylveon'], gardevoir: ['heracross', 'drampa', 'azumarill', 'corviknight', 'abomasnow'], charizard: ['azumarill', 'steelix', 'whimsicott', 'gengar', 'drampa'], lucario: ['sylveon', 'manectric', 'victreebel', 'gyarados', 'froslass'], snorlax: ['hawlucha', 'abomasnow', 'kingambit', 'beedrill', 'hydreigon'], palafin: ['gengar', 'aggron', 'beedrill', 'sylveon', 'hydreigon'], altaria: ['kingambit', 'arcanine', 'heracross', 'hawlucha', 'victreebel'], armarouge: ['hydreigon', 'hawlucha', 'steelix', 'manectric', 'victreebel'] };
  const KEY = 'champions-coach-v1';
  const fresh = () => ({ act: [], hp: {}, boost: {}, rv: [], ra: [], env: {} });
  let st = { fmt: 's', lang: 'es', mons: {}, teams: {}, cur: '', bt: fresh(), pend: {} }, db = null, cloud = 'local', draft = null, picker = null, uplift = null;
  try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; st.bt = { ...fresh(), ...st.bt }; } catch { }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { } };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const toast = t => { $('#toast').textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').textContent = '', 2600); };

  // ---------- guardado ----------
  function put(col, id, val) { // val=null borra
    if (val) st[col][id] = val; else delete st[col][id];
    st.pend[col + '/' + id] = val; keep(); flush();
  }
  let busy = false;
  async function flush() {
    if (!db || busy) return; busy = true;
    try {
      for (let k; (k = Object.keys(st.pend)[0]);) { const v = st.pend[k], j = JSON.stringify(v); if (v) await db.doc(k).set(JSON.parse(j)); else await db.doc(k).delete(); if (JSON.stringify(st.pend[k]) === j) delete st.pend[k]; keep(); }
    } catch (e) { toast('No se pudo guardar en tu cuenta. Queda en este dispositivo y se reintenta.'); }
    busy = false;
  }
  (async () => {
    try { db = await window.claude?.use?.('db') || null; } catch { db = null; }
    if (!db) return; cloud = 'cuenta';
    for (const col of ['mons', 'teams']) db.collection(col).onSnapshot(s => {
      if (s.metadata?.fromCache && !s.docs.length) return;
      const o = Object.fromEntries(s.docs.map(d => [d.id, JSON.parse(JSON.stringify(d.data()))]).filter(([, v]) => col === 'teams' ? Array.isArray(v.ids) : S[v.sp]));
      for (const k in st.pend) { const [c, id] = k.split('/'); if (c === col) { if (st.pend[k]) o[id] = st.pend[k]; else delete o[id]; } }
      if (JSON.stringify(o) === JSON.stringify(st[col])) return;
      st[col] = o; keep(); if (!$('#edit').open) render();
    }, () => toast('No se pudo leer tu cuenta. Uso lo guardado en este dispositivo.'));
    flush();
  })();

  // ---------- nombres y piezas ----------
  const nm = o => o ? (st.lang === 'en' ? o.n : o[st.lang] || o.n) : '';
  const sn = k => { const x = S[k]; if (!x) return k; let n = x.n; if (st.lang === 'de' && x.de) n = n.replace(n.split('-')[0], x.de); return x.stone ? 'Mega ' + n.replace('-Mega', '').replace(/-([XYZ])$/, ' $1') : n; };
  const mn = k => nm(M[k]), it = k => k ? nm(I[k]) || k : 'Sin objeto', ab = k => nm(A[k]) || k;
  const ty = t => `<span class="ty" style="background:${T[t][1]}">${T[t][0]}</span>`;
  const disc = k => { const t = S[k].t, a = T[t[0]][1], b = T[t[1] || t[0]][1]; return `<span class="disc" aria-hidden="true" style="background:linear-gradient(115deg,${a} 50%,${b} 50%)">${esc(S[k].n.slice(0, 2))}</span>`; };
  const pc = x => Math.round(x * 100), tone = s => s >= 60 ? 'good' : s >= 42 ? 'mid' : 'bad';
  const nat = n => { const x = E.NAT[n]; return x ? `${NN[n]} (+${ST[x[0]]}, −${ST[x[1]]})` : NN[n]; };
  const myName = m => esc(m.nick || sn(m.sp));
  const team = () => { const t = st.teams[st.cur] || Object.values(st.teams)[0]; const ids = t ? t.ids : Object.keys(st.mons).slice(0, 6); return ids.filter(i => st.mons[i]); };
  const env = () => ({ ...st.bt.env, fmt: st.fmt }), slots = () => st.fmt === 'd' ? 2 : 1;
  const total = p => E.STATS.reduce((a, k) => a + (+p[k] || 0), 0);
  const use = k => { const f = st.fmt; return [k, ...(E.megasOf[k] || [])].reduce((a, x) => a + (S[x][f]?.u || 0), 0); };

  // ---------- combate ----------
  function evalTeam() {
    const bt = st.bt, rs = bt.ra.map(i => bt.rv[i]).filter(Boolean), ids = team(), e = env();
    const act = bt.act.filter(i => ids.includes(i) && (bt.hp[i] ?? 1) > 0), free = act.length < slots();
    let against = null;
    if (act[0] && rs[0] && !free) { const d = E.evalSet(st.mons[act[0]], rs[0], e, { hp: bt.hp[act[0]] ?? 1, boost: bt.boost[act[0]] }); against = d.th[0]?.mv; }
    const out = ids.map(id => {
      const hp = bt.hp[id] ?? 1, on = act.includes(id);
      const ds = hp > 0 ? rs.map(r => E.evalSet(st.mons[id], r, e, { hp, boost: on ? bt.boost[id] : null, enter: !on && !free, against })) : [];
      return { id, hp, on, ds, score: ds.length ? Math.round(ds.reduce((a, d) => a + d.score, 0) / ds.length) : 0 };
    }).sort((a, b) => (b.hp > 0) - (a.hp > 0) || b.score - a.score);
    return { out, rs, act, free };
  }
  const koText = (d) => !d.best ? 'no le hace daño' : d.nA === 1 ? 'lo debilita de un golpe' : d.nA > 9 ? 'casi no le hace daño' : `lo debilita en ${d.nA} golpes`;
  const order = d => d.first === null ? 'Empatan en velocidad' : d.first ? 'Atacas primero' : 'Ataca primero el rival';
  function notes(d, r) {
    const n = [], u = E.use(r.form, st.fmt);
    if (d.op.est) n.push('No hay estadísticas de este rival todavía: estimo su set.');
    const sc = r.item == null && u?.i.find(x => x[0] === 'choicescarf'); if (sc && sc[1] >= 10 && d.op.item !== 'choicescarf' && d.first && d.vOp * 1.5 > d.vMe && !(d.best?.pr > 0)) n.push(`El ${sc[1]} % lleva ${it('choicescarf')} y entonces ataca antes que tú.`);
    const fs = r.item == null && u?.i.find(x => x[0] === 'focussash'); if (fs && fs[1] >= 10 && d.nA === 1) n.push(`El ${fs[1]} % lleva ${it('focussash')} y aguantaría con 1 PS.`);
    if (d.best && M[d.best.mv].a && M[d.best.mv].a < 90) n.push(`${mn(d.best.mv)} falla a veces: ${M[d.best.mv].a} % de precisión.`);
    return n;
  }
  function verdict(x) {
    const { out, rs, act, free } = x; if (!rs.length || !out.length) return '';
    const cur = out.filter(o => o.on), bench = out.filter(o => !o.on && o.hp > 0), rn = rs.map(r => esc(sn(r.form))).join(' y ');
    let h, o, li = [];
    if (free) { o = bench[0]; if (!o) return ''; h = `Saca a ${myName(st.mons[o.id])}`; }
    else {
      const worst = cur[cur.length - 1], b = bench[0];
      if (b && b.score >= worst.score + 10 && b.score >= 40) { o = b; h = slots() === 2 ? `Cambia a ${myName(st.mons[worst.id])} por ${myName(st.mons[b.id])}` : `Cambia a ${myName(st.mons[b.id])}`; }
      else { o = cur[0]; const m = o.ds[0].best; h = slots() === 2 ? 'Quédate con los dos que tienes' : `Quédate${m ? ' y usa ' + esc(mn(m.mv)) : ' con ' + myName(st.mons[o.id])}`; }
    }
    const show = slots() === 2 && o.on ? cur : [o];
    for (const s of show) {
      const i = s.ds.reduce((a, d, j) => (d.best?.w || 0) > (s.ds[a].best?.w || 0) ? j : a, 0), d = s.ds[i], who = myName(st.mons[s.id]);
      li.push(`<li><b>${d.best ? esc(mn(d.best.mv)) : 'Sin ataque útil'}${rs.length > 1 ? ' a ' + esc(sn(rs[i].form)) : ''}</b>${who}: ${d.best ? `${pc(d.best.lo)}–${pc(d.best.hi)} % de daño, ${koText(d)}` : koText(d)}</li>`);
    }
    const d = o.ds[0];
    li.push(`<li><b>${order(d)}</b>Velocidad ${d.vMe} contra ${d.vOp}</li>`);
    if (d.threat) li.push(`<li><b>Cuidado con ${esc(mn(d.threat.mv))}</b>${pc(d.threat.lo)}–${pc(d.threat.hi)} % de daño a ${myName(st.mons[o.id])}${d.entry ? `. Al entrar recibe cerca de ${pc(d.entry)} %` : ''}</li>`);
    for (const n of notes(d, rs[0])) li.push(`<li>${esc(n)}</li>`);
    const low = o.score < 42 ? '<p>Es un duelo difícil para todo tu equipo: esta es la opción menos mala.</p>' : '';
    return `<section class="verdict"><div><p>Contra ${rn}</p><h2>${h}</h2>${low}<ul>${li.join('')}</ul></div></section>`;
  }
  const hpCtl = (a, i, hp, l) => `<label class="row"><span class="s" style="width:6.2em">PS ${pc(hp)} %</span><input class="g" type="range" min="0" max="100" step="5" value="${pc(hp)}" data-c="${a}" data-i="${esc(i)}" aria-label="PS de ${l}"></label>`;
  const steps = (w, i, b = {}) => ['off', 'def', 'spe'].map((k, j) => `<span class="step"><span class="s">${['Ataques', 'Defensas', 'Velocidad'][j]}</span><button data-a="boost" data-w="${w}" data-i="${esc(i)}" data-k="${k}" data-v="-1" aria-label="Bajar">−</button><b>${(b[k] || 0) > 0 ? '+' : ''}${b[k] || 0}</b><button data-a="boost" data-w="${w}" data-i="${esc(i)}" data-k="${k}" data-v="1" aria-label="Subir">+</button></span>`).join(' ');
  function card(o, n, x) {
    const m = st.mons[o.id], f = E.fightForm(m);
    const body = o.ds.map((d, i) => `<div>${x.rs.length > 1 ? `<b>Contra ${esc(sn(x.rs[i].form))}</b><br>` : ''}${d.best ? `${ty(M[d.best.mv].t)} <b>${esc(mn(d.best.mv))}</b> ${pc(d.best.lo)}–${pc(d.best.hi)} %, ${koText(d)}` : 'No le hace daño'}<br><span class="s">${order(d)}. ${d.threat ? `Recibe ${esc(mn(d.threat.mv))}: ${pc(d.threat.lo)}–${pc(d.threat.hi)} %` : 'Sin amenaza directa'}</span></div>`).join('');
    const more = o.ds[0]?.my.length ? `<details data-d="mv${esc(o.id)}"><summary>Todos sus ataques</summary>${o.ds.map(d => d.my.map(h => `<div class="row sp s"><span>${esc(mn(h.mv))}</span><span>${pc(h.lo)}–${pc(h.hi)} %</span></div>`).join('')).join('<hr>')}</details>` : '';
    return `<div class="c ${n === 0 && x.rs.length ? 'top' : ''} ${o.hp <= 0 ? 'ko' : ''}"><div class="row">${disc(f)}<div class="g"><h3>${myName(m)}</h3><span class="s">${f !== m.sp ? esc(sn(f)) + ', ' : ''}${esc(it(m.item))}</span></div>${x.rs.length && o.hp > 0 ? `<span class="num ${tone(o.score)}">${o.score}</span>` : ''}</div>${x.rs.length && o.hp > 0 ? `<div class="bar ${tone(o.score)}"><i style="width:${o.score}%"></i></div>` : ''}${body}${hpCtl('myhp', o.id, o.hp, myName(m))}<button data-a="act" data-i="${esc(o.id)}" aria-pressed="${o.on}" ${o.hp <= 0 ? 'disabled' : ''}>${o.on ? 'En el campo' : 'Poner en el campo'}</button>${o.on ? `<details data-d="bm${esc(o.id)}"><summary>Subidas y bajadas</summary><div class="row">${steps('me', o.id, st.bt.boost[o.id])}</div></details>` : ''}${more}</div>`;
  }
  function refine(i) {
    const r = st.bt.rv[i], k = r.k, fs = [k, ...(E.megasOf[k] || [])], u = E.use(r.form, st.fmt), x = E.foe(r, st.fmt), ch = E.chart(S[r.form].t);
    const grp = v => E.TY.filter(t => ch[t] === v).map(ty).join(' ');
    const sel = (key, list, cur, f) => `<select data-c="rset" data-i="${i}" data-k="${key}" aria-label="${key}"><option value="">Lo más usado</option>${list.map(([v, p]) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(f(v))}${p ? ` (${p} %)` : ''}</option>`).join('')}</select>`;
    const items = [...(u?.i || [])]; if (r.item && !items.some(y => y[0] === r.item)) items.push([r.item]);
    return `<div class="c"><div class="row">${disc(r.form)}<div class="g"><h3>${esc(sn(r.form))}</h3>${S[r.form].t.map(ty).join(' ')}</div><button data-a="rdel" data-i="${i}">Quitar</button></div>
    ${fs.length > 1 && k !== 'palafin' ? `<div class="seg">${fs.map(f => `<button data-a="form" data-i="${i}" data-v="${f}" aria-pressed="${f === r.form}">${f === k ? 'Normal' : esc(sn(f).replace(/^Mega .*?( [XYZ])?$/, 'Mega$1'))}</button>`).join('')}</div>` : ''}
    ${hpCtl('rhp', i, r.hp ?? 1, esc(sn(r.form)))}<details data-d="bo${i}"><summary>Subidas y bajadas</summary><div class="row">${steps('op', i, r.boost)}</div></details>
    <div class="s">${grp(4) ? `Daño ×4: ${grp(4)}<br>` : ''}Daño ×2: ${grp(2) || 'nada'}${grp(0) ? `<br>Inmune: ${grp(0)}` : ''}</div>
    <div><b>Ataques que puede tener</b> <span class="s">toca los que ya viste</span><div class="row" style="margin-top:6px">${x.moves.map(([m, p]) => `<button data-a="seen" data-i="${i}" data-v="${m}" aria-pressed="${(r.seen || []).includes(m)}">${esc(mn(m))}${x.est || (r.seen || []).includes(m) ? '' : ` <span class="s">${p} %</span>`}</button>`).join('')}<button data-a="seenadd" data-i="${i}">Otro ataque</button></div></div>
    <div class="two"><label class="f"><span class="s">Objeto</span>${S[r.form].stone ? `<span>${esc(it(S[r.form].stone))}</span>` : sel('item', items, r.item, it)}</label><label class="f"><span class="s">Habilidad</span>${sel('ability', S[r.form].a.map(a => [a, u?.a.find(y => y[0] === a)?.[1]]), r.ability, ab)}</label>${u?.p.length > 1 ? `<label class="f"><span class="s">Reparto de puntos</span>${sel('spread', u.p, r.spread, s => { const z = E.parseSpread(s); return NN[z.nature] + ': ' + E.STATS.filter(q => z.pts[q] > 3).map(q => z.pts[q] + ' ' + ST[q]).join(', '); })}</label>` : ''}</div></div>`;
  }
  function preview() {
    const ids = team(), rv = st.bt.rv; if (rv.length < 2 || ids.length < 2) return '';
    const p = E.pickTeam(ids.map(i => st.mons[i]), rv.map(r => ({ k: r.k, form: r.form })), env());
    return `<section><h2>Qué llevar contra estos ${rv.length}</h2><p>${p.pick.map((i, n) => `<b>${myName(st.mons[ids[i]])}</b>${n === 0 ? ' (abre)' : ''}`).join(', ')}. Cubren mejor a todos los rivales que anotaste.</p><details><summary>Ver cada duelo</summary><div class="scroll"><table><tr><th>Tu equipo</th>${rv.map(r => `<th>${esc(sn(r.form))}</th>`).join('')}</tr>${ids.map((id, i) => `<tr><th>${myName(st.mons[id])}</th>${p.mat[i].map(v => `<td class="${tone(v)}"><b>${v}</b></td>`).join('')}</tr>`).join('')}</table></div></details></section>`;
  }
  function vBattle() {
    if (!team().length) return vEmpty();
    const bt = st.bt, x = evalTeam(), e = bt.env, tg = (k, l) => `<button data-a="env" data-k="${k}" aria-pressed="${!!e[k]}">${l}</button>`;
    const cells = Array.from({ length: 6 }, (_, i) => { const r = bt.rv[i]; return r ? `<button data-a="ract" data-i="${i}" class="${bt.ra.includes(i) ? 'on' : ''} ${(r.hp ?? 1) <= 0 ? 'ko' : ''}" aria-pressed="false">${disc(r.form)}${esc(sn(r.form))}</button>` : i === bt.rv.length ? `<button data-a="radd"><span class="disc" style="color:var(--ink);border-color:var(--ink)" aria-hidden="true">+</span>Añadir</button>` : '<button disabled aria-label="Hueco vacío"></button>'; }).join('');
    const opt = (l, c) => l.map(([v, t]) => `<option value="${v}" ${c === v ? 'selected' : ''}>${t}</option>`).join('');
    return `<section><div class="row sp" style="margin-bottom:10px"><h2 style="margin:0">Equipo rival</h2><button data-a="newb">Nuevo combate</button></div><div class="foe">${cells}</div><p class="s" style="margin-top:8px">${bt.rv.length ? `Toca ${slots() === 2 ? 'los dos rivales que están' : 'el rival que está'} en el campo.` : 'Añade los rivales que ves antes del combate, o solo el que tienes enfrente.'}</p></section>
    ${verdict(x)}<section><div class="row sp" style="margin-bottom:10px"><h2 style="margin:0">Tu equipo${x.rs.length ? ', del mejor al peor' : ''}</h2>${teamSel()}</div><div class="list">${x.out.map((o, n) => card(o, n, x)).join('')}</div></section>
    ${bt.ra.length ? `<section><h2>Lo que sabes del rival</h2><div class="list">${bt.ra.map(refine).join('')}</div></section>` : ''}
    ${preview()}
    <section><details ${Object.values(e).some(Boolean) ? 'open' : ''}><summary>Clima, campo y velocidad</summary><div class="row"><select data-c="env" data-k="weather" aria-label="Clima">${opt([['', 'Sin clima'], ['Sun', 'Sol'], ['Rain', 'Lluvia'], ['Sand', 'Tormenta de arena'], ['Snow', 'Nieve']], e.weather || '')}</select><select data-c="env" data-k="terrain" aria-label="Campo">${opt([['', 'Sin campo'], ['Electric', 'Campo eléctrico'], ['Grassy', 'Campo de hierba'], ['Misty', 'Campo de niebla'], ['Psychic', 'Campo psíquico']], e.terrain || '')}</select>${tg('tr', 'Espacio raro')}${tg('twMe', 'Tu viento afín')}${tg('twOp', 'Viento afín rival')}${tg('scrMe', 'Tus pantallas')}${tg('scrOp', 'Pantallas rivales')}</div></details>
    <details><summary>Cómo leer la puntuación</summary><p>Va de 0 a 100. Simula el duelo uno contra uno: quién ataca primero, cuántos golpes necesita cada uno y, si hay que cambiar, el golpe que recibe quien entra. Más de 60 es un buen duelo; menos de 42, uno malo.</p><p>Los sets rivales salen de los combates de Pokémon Showdown de ${META.stats}, en partidas de nivel alto. No cuenta estados, ataques de apoyo ni curación, así que un Pokémon defensivo puede rendir mejor de lo que dice su número.</p></details></section>`;
  }
  const teamSel = () => { const t = Object.entries(st.teams); return t.length ? `<select data-c="cur" aria-label="Equipo">${t.map(([i, x]) => `<option value="${esc(i)}" ${i === (st.cur in st.teams ? st.cur : t[0][0]) ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''; };

  // ---------- inicial ----------
  const power = (k, f) => [k, ...START[k]].reduce((a, n) => a + [n, ...(E.megasOf[n] || [])].reduce((b, x) => b + (S[x]?.[f]?.u || 0), 0), 0);
  function startBars() {
    const r = Object.keys(START).map(k => [k, power(k, 's') + power(k, 'd')]).sort((a, b) => b[1] - a[1]), mx = r[0][1];
    return r.map(([k, v]) => `<div class="hb"><span>${esc(sn(k))}</span><div class="bar"><i style="width:${v / mx * 100}%"></i></div><b>${Math.round(v)}</b></div>`).join('');
  }
  const vEmpty = () => `<section class="verdict"><div><h2>Empieza cargando tu equipo inicial</h2><p>Toca el que elegiste en el juego. Cada Pokémon entra con un set recomendado, que luego ajustas en Mi caja con lo que veas en tu pantalla.</p></div></section><section><div class="list">${Object.entries(START).map(([k, v]) => `<button data-a="start" data-v="${k}" class="c" style="text-align:left"><span class="row">${disc(k)}<b>${esc(sn(k))}</b>${k === 'pikachu' ? '<span class="tag">Mi recomendación</span>' : ''}</span><span class="s">con ${v.map(x => esc(sn(x))).join(', ')}</span></button>`).join('')}</div><p style="margin-top:16px"><button data-a="add">Añadir un Pokémon suelto</button></p></section>`;

  // ---------- caja ----------
  function vBox() {
    const l = Object.entries(st.mons).sort((a, b) => (a[1].at || 0) - (b[1].at || 0)); if (!l.length) return vEmpty();
    return `<section><div class="row sp" style="margin-bottom:12px"><h2 style="margin:0">Mi caja: ${l.length} Pokémon</h2><button class="p" data-a="add">Añadir Pokémon</button></div><div class="list">${l.map(([id, m]) => {
      const f = E.fightForm(m), s = E.stats(f, m.pts, m.nature), left = E.CAP.total - total(m.pts);
      return `<div class="c"><div class="row">${disc(f)}<div class="g"><h3>${myName(m)}</h3>${S[f].t.map(ty).join(' ')}</div><button data-a="edit" data-i="${esc(id)}">Editar</button></div>${m.sug ? '<div><span class="tag">Set recomendado: confirma con el juego</span></div>' : ''}<div class="s">${esc(nat(m.nature))}<br>${esc(ab(m.ability))}, ${esc(it(m.item))}${f !== m.sp ? `<br>Estadísticas como ${esc(sn(f))}` : ''}</div><div class="st">${E.STATS.map(k => `<span>${ST[k]}</span><b>${s[k]}</b><div class="bar" style="color:var(--red)"><i style="width:${Math.min(100, s[k] / 2.3)}%"></i></div>`).join('')}</div><div class="row">${m.moves.filter(x => M[x]).map(x => `<span class="ty" style="background:${T[M[x].t][1]}">${esc(mn(x))}</span>`).join('')}</div>${left > 0 ? `<small>Te quedan ${left} puntos por repartir</small>` : ''}</div>`;
    }).join('')}</div></section><section><div class="row"><label for="lang">Idioma de los nombres</label><select id="lang" data-c="lang">${[['es', 'Español'], ['de', 'Deutsch'], ['en', 'English']].map(([v, t]) => `<option value="${v}" ${st.lang === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div><p class="s" style="margin-top:8px">${cloud === 'cuenta' ? 'Tu caja se guarda en tu cuenta y la ves en todos tus dispositivos.' : 'Tu caja se guarda solo en este dispositivo.'}</p><details><summary>Copia de seguridad</summary><p>Copia este texto para llevar tu caja a otro sitio, o pega uno y toca Restaurar.</p><textarea id="bk" aria-label="Copia de seguridad">${esc(JSON.stringify({ mons: st.mons, teams: st.teams }))}</textarea><div class="row"><button data-a="copy">Copiar</button><button data-a="restore">Restaurar</button></div></details></section>`;
  }
  function openEdit(id, d) { draft = { id, del: false, ...JSON.parse(JSON.stringify(d)) }; drawEdit(); if (!$('#edit').open) $('#edit').showModal(); $('#edit').scrollTop = 0; }
  function drawEdit() {
    const d = draft, f = E.fightForm(d), left = E.CAP.total - total(d.pts), s = E.stats(f, d.pts, d.nature), top = $('#edit').scrollTop;
    $('#edit').innerHTML = `<div class="top row sp"><div class="row">${disc(f)}<h3>${esc(sn(f))}</h3></div><button data-a="closeE">Cancelar</button></div><div style="display:grid;gap:14px">
    <div class="two"><label class="f"><span class="s">Apodo (opcional)</span><input class="in" id="nick" style="cursor:text" maxlength="20" value="${esc(d.nick || '')}"></label><label class="f"><span class="s">Naturaleza</span><select data-c="dnat">${Object.keys(NN).map(n => `<option value="${n}" ${n === d.nature ? 'selected' : ''}>${nat(n)}</option>`).join('')}</select></label>
    <label class="f"><span class="s">Habilidad</span><select data-c="dab">${S[d.sp].a.map(a => `<option value="${a}" ${a === d.ability ? 'selected' : ''}>${esc(ab(a))}</option>`).join('')}</select></label><div class="f"><span class="s">Objeto</span><button data-a="ditem">${esc(it(d.item))}</button></div></div>
    <div class="f"><b>Ataques</b><div class="two">${[0, 1, 2, 3].map(i => `<button data-a="dmv" data-i="${i}">${d.moves[i] ? `${ty(M[d.moves[i]].t)} ${esc(mn(d.moves[i]))}` : 'Elegir ataque'}</button>`).join('')}</div></div>
    <div class="f"><div class="row sp"><b>Puntos de estadística</b><span id="left" class="${left < 0 ? 'bad' : ''}">${left < 0 ? `Sobran ${-left}` : `Quedan ${left} de 66`}</span></div><div class="ed">${E.STATS.map(k => `<span>${ST[k]}</span><input type="range" min="0" max="32" value="${+d.pts[k] || 0}" data-p="${k}" aria-label="Puntos de ${ST[k]}"><input type="number" inputmode="numeric" min="0" max="32" value="${+d.pts[k] || 0}" data-p="${k}" aria-label="Puntos de ${ST[k]}, número"><b id="v-${k}">${s[k]}</b>`).join('')}</div></div>
    <div class="row"><button class="p g" data-a="save" ${left < 0 ? 'disabled' : ''}>Guardar</button><button data-a="dsug">Usar set recomendado</button>${d.id ? `<button data-a="ddel">${d.del ? 'Toca otra vez para borrar' : 'Borrar'}</button>` : ''}</div></div>`;
    $('#edit').scrollTop = top;
  }

  // ---------- equipos ----------
  function vTeams() {
    if (!Object.keys(st.mons).length) return vEmpty();
    const chart = t => { const c = {}; for (const a of E.TY) { c[a] = [0, 0]; for (const id of t.ids) { const m = st.mons[id]; if (!m) continue; const v = E.chart(S[E.fightForm(m)].t)[a]; if (v > 1) c[a][0]++; if (v < 1) c[a][1]++; } } return c; };
    return `<section><div class="row sp" style="margin-bottom:12px"><h2 style="margin:0">Equipos</h2><button class="p" data-a="tnew">Crear equipo</button></div><div class="list">${Object.entries(st.teams).map(([id, t]) => {
      const c = chart(t), weak = E.TY.filter(a => c[a][0] >= 3 || c[a][0] >= 2 && c[a][0] > c[a][1]), ms = t.ids.map(i => st.mons[i]).filter(Boolean), megas = ms.filter(m => E.megaOf(m)).length, its = ms.map(m => m.item).filter(Boolean), dup = its.filter((x, i) => its.indexOf(x) !== i), dsp = ms.map(m => m.sp).some((x, i, a) => a.indexOf(x) !== i);
      return `<div class="c"><label class="f"><span class="s">Nombre</span><input class="in" style="cursor:text" data-c="tname" data-i="${esc(id)}" maxlength="30" value="${esc(t.name)}"></label>${t.ids.map(i => st.mons[i] ? `<div class="row">${disc(E.fightForm(st.mons[i]))}<span class="g">${myName(st.mons[i])}</span><button data-a="trem" data-i="${esc(id)}" data-v="${esc(i)}">Sacar</button></div>` : '').join('')}${ms.length < 6 ? `<button data-a="tadd" data-i="${esc(id)}">Añadir de mi caja (${ms.length} de 6)</button>` : ''}<div class="s">${weak.length ? `Débil a ${weak.map(ty).join(' ')}` : 'Sin debilidades repetidas graves'}</div>${dup.length ? `<div class="bad">Objeto repetido: ${esc([...new Set(dup)].map(it).join(', '))}. El juego no lo permite en clasificatorias.</div>` : ''}${dsp ? '<div class="bad">Hay una especie repetida.</div>' : ''}${megas > 1 ? `<div class="s">Llevas ${megas} posibles Megas; solo una puede megaevolucionar por combate.</div>` : ''}<div class="row"><button data-a="tuse" data-i="${esc(id)}" aria-pressed="${st.cur === id}">${st.cur === id ? 'Equipo en uso' : 'Usar en combate'}</button><button data-a="tdel" data-i="${esc(id)}">Borrar</button></div></div>`;
    }).join('') || '<p>Todavía no tienes equipos. Crea uno y añade Pokémon de tu caja.</p>'}</div></section>`;
  }

  // ---------- plan ----------
  const ROAD = {
    s: [['corviknight', 'Entra sin miedo a los ataques de Dragón y Hada que castigan a Garchomp, es inmune a Tierra y recupera PS.'], ['primarina', 'El más usado en individuales. Frena dragones y aporta daño especial, que en el equipo de Pikachu solo tiene Gengar.'], ['rotomheat', 'Electricidad y Fuego juntos: gana a Corviknight y a Mega Metagross, dos de los que peor le van al equipo de Pikachu.'], ['mimikyu', 'Su disfraz le regala un turno; con Danza Espada remata partidas.'], ['gholdengo', 'Ataca fuerte por el lado especial y casi ningún ataque de apoyo le afecta.']],
    d: [['sneasler', 'Muy rápido y muy agresivo: el más usado en dobles.'], ['rillaboom', 'Pone campo de hierba y quita iniciativa con Sorpresa.'], ['incineroar', 'Intimida, usa Sorpresa y entra y sale todo el tiempo.'], ['whimsicott', 'Viento Afín con prioridad: tu Garchomp y tu Kingambit atacan primero.'], ['basculegion', 'Remata al final del combate.']]
  };
  function vPlan() {
    const f = st.fmt, own = new Set(Object.values(st.mons).map(m => m.sp)), g = S.garchomp[f], mate = k => Math.max(0, ...[k, ...(E.megasOf[k] || [])].map(x => g?.t.find(y => y[0] === x)?.[1] || 0));
    const rec = ROAD[f].map(([k, w]) => `<div class="c"><div class="row">${disc(k)}<div class="g"><h3>${esc(sn(k))}</h3>${S[k].t.map(ty).join(' ')}</div>${own.has(k) ? '<span class="tag">Ya lo tienes</span>' : ''}</div><div>${w}</div><div class="s">En el ${use(k).toFixed(0)} % de los equipos de nivel alto${mate(k) ? `; acompaña a Garchomp en el ${mate(k)} %` : ''}.</div>${own.has(k) ? '' : `<button data-a="got" data-v="${k}">Ya lo recluté</button>`}</div>`).join('');
    return `<section class="verdict"><div><h2>Elige a Pikachu por sus compañeros</h2><p>Pikachu casi no se usa en partidas de nivel alto. Pero trae a Garchomp y a Kingambit, que sirven en individuales y en dobles desde el primer día.</p></div></section>
    <section><h2>Cuánto vale cada equipo inicial</h2><p>Suma del porcentaje de uso de los seis, con sus Megas, en individuales y dobles de nivel alto (${META.stats}).</p><div style="display:grid;gap:6px;max-width:760px">${startBars()}</div><p class="s" style="margin-top:10px">Solo en individuales, Absol queda empatado con Pikachu: trae a Garchomp y a Corviknight. Usar mucho a un Pokémon no garantiza ganar con él, pero indica que los buenos jugadores confían en él.</p></section>
    <section><h2>Ruta para dominar el juego</h2><ol class="road">
    <li><div><h3>Elige a Pikachu y termina el tutorial</h3><p>Guarda los Puntos de Victoria y los tickets: no gastes nada en Pikachu ni en Azumarill.</p></div></li>
    <li><div><h3>Entrena primero a Garchomp y a Kingambit</h3><p>Garchomp: 32 en Ataque, 32 en Velocidad y 2 en PS. Kingambit: 32 en Ataque y 32 en PS, con el resto en Def. Esp. Cada uno necesita 66 puntos.</p></div></li>
    <li><div><h3>Juega individuales hasta reconocer los rivales comunes</h3><p>Llevas tres Pokémon y hay uno en el campo, así que aprendes a cambiar a tiempo. Anota al rival en Combate antes de cada decisión.</p></div></li>
    <li><div><h3>Recluta para tapar debilidades</h3><p>El rancho cambia cada 22 horas. Puedes probar un Pokémon gratis al día durante 7 días y quedártelo si te convence. Sigue la lista de abajo.</p></div></li>
    <li><div><h3>Añade una sola Mega principal</h3><p>Gyarados y Gengar, de tu equipo inicial, tienen Mega. Haz los entrenamientos del tutorial: una guía indica que regalan megapiedras, entre ellas la de Gyarados.</p></div></li>
    <li><div><h3>Pasa a dobles con una base ya entrenada</h3><p>Garchomp y Kingambit siguen siendo útiles. Cambia el formato arriba y verás otra lista de reclutas.</p></div></li></ol></section>
    <section><h2>A quién reclutar en ${f === 's' ? 'individuales' : 'dobles'}, en orden</h2><div class="list">${rec}</div></section>
    <section><h2>Qué le falta a tu equipo ahora</h2><p>Prueba a los 40 Pokémon más usados junto a tu equipo, contra los 24 rivales más frecuentes, y mide cuál tapa más huecos.</p>${team().length ? `<button class="y" data-a="uplift">Analizar mi equipo</button><div id="up" style="margin-top:12px">${uplift || ''}</div>` : '<p class="s">Carga primero tu equipo en Combate.</p>'}</section>
    <section><details><summary>De dónde salen los datos</summary><p>Reglas, ataques y especies: Pokémon Showdown, regulación ${META.reg} (2 de diciembre de 2026 a 3 de marzo de 2027). Daño: calculadora de Smogon en modo Champions. Uso: estadísticas de Smogon de ${META.stats}; los Pokémon que llegaron en diciembre todavía no tienen estadísticas. Costes y rancho: Serebii. Esta página es una herramienta de aficionado, sin relación con Nintendo ni The Pokémon Company.</p></details></section>`;
  }
  async function runUplift() {
    const ids = team(), e = { fmt: st.fmt }, foes = E.meta(st.fmt, 24).map(k => ({ form: k })), have = new Set(ids.map(i => st.mons[i].sp)), w = foes.map(r => S[r.form][st.fmt].u);
    const el = () => $('#up'), tick = () => new Promise(r => setTimeout(r)), sc = s => foes.map(r => E.evalSet(s, r, e).score);
    const base = foes.map(() => 0); for (const i of ids) { sc(st.mons[i]).forEach((v, j) => base[j] = Math.max(base[j], v)); await tick(); }
    const cand = E.bases.filter(k => !have.has(k) && use(k) > 0).sort((a, b) => use(b) - use(a)).slice(0, 40), res = [];
    for (const [n, k] of cand.entries()) {
      if (el()) el().textContent = `Analizando ${n + 1} de ${cand.length}…`; await tick();
      let bst = null;
      for (const fm of [k, ...(E.megasOf[k] || []).filter(x => S[x].stone && S[x][st.fmt])]) { if (fm === k && !S[k][st.fmt]) continue; const s = E.suggest(k, st.fmt); if (fm !== k) { const t = E.typical(fm, st.fmt); Object.assign(s, { item: S[fm].stone, nature: t.nature, pts: t.pts, moves: t.moves.map(x => x[0]).slice(0, 4) }); } const v = sc(s), g = v.reduce((a, x, j) => a + Math.max(0, x - base[j]) * w[j], 0) / w.reduce((a, b) => a + b, 0); if (!bst || g > bst.g) bst = { k, fm, g, fix: foes.filter((r, j) => v[j] >= 60 && base[j] < 55).map(r => r.form) }; }
      if (bst) res.push(bst);
    }
    res.sort((a, b) => b.g - a.g); const weak = foes.map((r, j) => [r.form, base[j]]).filter(x => x[1] < 55).sort((a, b) => a[1] - b[1]).slice(0, 6);
    uplift = `<p>${weak.length ? `Ahora mismo no tienes buena respuesta a: ${weak.map(x => `<b>${esc(sn(x[0]))}</b>`).join(', ')}.` : 'Tienes al menos un buen duelo contra todos los rivales frecuentes.'}</p><div class="list">${res.slice(0, 6).map((r, i) => `<div class="c ${i ? '' : 'top'}"><div class="row">${disc(r.fm)}<div class="g"><h3>${esc(sn(r.fm))}</h3>${S[r.fm].t.map(ty).join(' ')}</div></div><div class="s">${r.fix.length ? `Gana a ${r.fix.slice(0, 5).map(x => esc(sn(x))).join(', ')}` : 'Mejora varios duelos que ya tienes'}</div></div>`).join('')}</div>`;
    if (el()) el().innerHTML = uplift; window.__up = { base, res };
  }

  // ---------- selector ----------
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function openPick(title, list, cb) { picker = { list: list.map(x => ({ ...x, q: norm(x.q) })), cb }; $('#pt').textContent = title; $('#pq').value = ''; drawPick(); $('#pick').showModal(); $('#pq').focus(); }
  function drawPick() { const q = norm($('#pq').value).trim(), l = picker.list.filter(x => !q || x.q.includes(q)).sort((a, b) => q ? (b.q.startsWith(q) - a.q.startsWith(q)) : 0).slice(0, 60); $('#pl').innerHTML = l.map(x => `<button data-a="pk" data-v="${esc(x.v)}">${x.h}</button>`).join('') || '<p>Nada coincide. Prueba con el nombre en inglés.</p>'; }
  const spList = () => E.bases.filter(k => !/^(castform.+|aegislashblade|palafinhero)$/.test(k)).sort((a, b) => use(b) - use(a)).map(k => ({ v: k, q: [S[k].n, S[k].de].join(' '), h: `${disc(k)}<span class="g">${esc(sn(k))}</span>${S[k].t.map(ty).join(' ')}` }));
  const mvList = k => { const u = E.use(k, st.fmt)?.m.map(x => x[0]) || []; return E.movesOf(k).filter(m => M[m]).sort((a, b) => (u.includes(b) - u.includes(a)) || mn(a).localeCompare(mn(b))).map(m => ({ v: m, q: [M[m].es, M[m].n, M[m].de].join(' '), h: `${ty(M[m].t)}<span class="g">${esc(mn(m))}</span><span class="s">${M[m].c === 'E' ? 'Apoyo' : (M[m].c === 'P' ? 'Físico ' : 'Especial ') + (M[m].p || '')}</span>` })); };
  const itList = k => { const ok = new Set((E.megasOf[k] || []).map(x => S[x].stone)), stones = new Set(Object.values(S).map(x => x.stone).filter(Boolean)); return [{ v: '', q: 'sin objeto', h: 'Sin objeto' }, ...Object.keys(I).filter(i => !stones.has(i) || ok.has(i)).sort((a, b) => ok.has(b) - ok.has(a) || it(a).localeCompare(it(b))).map(i => ({ v: i, q: [I[i].es, I[i].n, I[i].de].join(' '), h: `<span class="g">${esc(it(i))}</span>${ok.has(i) ? '<span class="tag">Megapiedra</span>' : ''}` }))]; };

  // ---------- acciones ----------
  const addTo = id => { let t = st.cur in st.teams ? st.cur : Object.keys(st.teams)[0]; if (!t) { t = uid(); put('teams', t, { name: 'Mi equipo', ids: [] }); st.cur = t; } const x = st.teams[t]; if (x.ids.filter(i => st.mons[i]).length < 6) put('teams', t, { ...x, ids: [...x.ids.filter(i => st.mons[i]), id] }); };
  const newDraft = k => openEdit('', { ...E.suggest(k, st.fmt), nick: '', sug: true });
  const act = {
    fmt: d => { st.fmt = d.v; st.bt.act = st.bt.act.slice(0, slots()); st.bt.ra = st.bt.ra.slice(0, slots()); uplift = null; },
    close: () => { $('#pick').close(); return 1; }, closeE: () => { $('#edit').close(); return 1; },
    pk: d => { const cb = picker.cb; $('#pick').close(); return cb(d.v); },
    start: d => { const t = uid(), ids = []; for (const k of [d.v, ...START[d.v]]) { const i = uid() + ids.length; ids.push(i); put('mons', i, { ...E.suggest(k, st.fmt), nick: '', sug: true, at: Date.now() + ids.length }); } giveItems(ids); put('teams', t, { name: 'Inicial de ' + S[d.v].n, ids }); st.cur = t; toast('Equipo cargado'); },
    add: () => { openPick('Añadir a mi caja', spList(), v => { newDraft(v); return 1; }); return 1; },
    got: d => { newDraft(d.v); return 1; },
    edit: d => { openEdit(d.i, st.mons[d.i]); return 1; },
    ditem: () => { openPick('Objeto', itList(draft.sp), v => { draft.item = v; drawEdit(); return 1; }); return 1; },
    dmv: d => { openPick('Ataque ' + (+d.i + 1), mvList(draft.sp), v => { const j = draft.moves.indexOf(v); if (j >= 0) draft.moves[j] = draft.moves[d.i]; draft.moves[d.i] = v; drawEdit(); return 1; }); return 1; },
    dsug: () => { Object.assign(draft, E.suggest(draft.sp, st.fmt), { sug: true }); drawEdit(); return 1; },
    ddel: () => { if (!draft.del) { draft.del = true; drawEdit(); return 1; } const i = draft.id; put('mons', i, null); for (const [t, x] of Object.entries(st.teams)) if (x.ids.includes(i)) put('teams', t, { ...x, ids: x.ids.filter(y => y !== i) }); $('#edit').close(); },
    save: () => { const { id, del, ...m } = draft, i = id || uid(); m.moves = m.moves.filter(Boolean); m.sug = false; m.at ||= Date.now(); put('mons', i, m); if (!id) addTo(i); $('#edit').close(); uplift = null; toast('Guardado'); },
    copy: async () => { try { await navigator.clipboard.writeText($('#bk').value); toast('Copiado'); } catch { $('#bk').select(); toast('Selecciona y copia el texto'); } return 1; },
    restore: () => { try { const o = JSON.parse($('#bk').value); for (const [i, m] of Object.entries(o.mons || {})) if (S[m.sp] && m.pts && Array.isArray(m.moves)) put('mons', i, m); for (const [i, t] of Object.entries(o.teams || {})) if (Array.isArray(t.ids)) put('teams', i, t); toast('Restaurado'); } catch { toast('Ese texto no es una copia válida'); return 1; } },
    tnew: () => { const i = uid(); put('teams', i, { name: 'Equipo ' + (Object.keys(st.teams).length + 1), ids: [] }); },
    tadd: d => { const t = st.teams[d.i]; openPick('Añadir al equipo', Object.entries(st.mons).filter(([i]) => !t.ids.includes(i)).map(([i, m]) => ({ v: i, q: [m.nick, S[m.sp].n, S[m.sp].de].join(' '), h: `${disc(E.fightForm(m))}<span class="g">${myName(m)}</span>` })), v => { put('teams', d.i, { ...t, ids: [...t.ids.filter(i => st.mons[i]), v] }); }); return 1; },
    trem: d => { const t = st.teams[d.i]; put('teams', d.i, { ...t, ids: t.ids.filter(x => x !== d.v) }); }, tdel: d => put('teams', d.i, null),
    tuse: d => { st.cur = d.i; st.bt = fresh(); uplift = null; },
    newb: () => { st.bt = fresh(); },
    radd: () => { openPick('¿Qué Pokémon lleva el rival?', spList(), v => { const b = st.bt; b.rv.push({ k: v, form: E.defForm(v, st.fmt), hp: 1 }); if (b.ra.length < slots()) b.ra.push(b.rv.length - 1); }); return 1; },
    ract: d => { const b = st.bt, i = +d.i; b.ra = b.ra.includes(i) ? (slots() === 2 && b.ra.length > 1 ? b.ra.filter(x => x !== i) : b.ra) : [...b.ra, i].slice(-slots()); },
    rdel: d => { const b = st.bt, i = +d.i; b.rv.splice(i, 1); b.ra = b.ra.filter(x => x !== i).map(x => x > i ? x - 1 : x); },
    form: d => { const r = st.bt.rv[d.i]; st.bt.rv[d.i] = { k: r.k, form: d.v, hp: r.hp, seen: r.seen, boost: r.boost }; },
    seen: d => { const r = st.bt.rv[d.i], s = r.seen || []; r.seen = s.includes(d.v) ? s.filter(x => x !== d.v) : [...s, d.v].slice(-4); },
    seenadd: d => { const r = st.bt.rv[d.i]; openPick('¿Qué ataque usó?', mvList(r.k), v => { if (!(r.seen || []).includes(v)) r.seen = [...(r.seen || []), v].slice(-4); }); return 1; },
    act: d => { const b = st.bt, a = b.act.filter(i => st.mons[i] && (b.hp[i] ?? 1) > 0); if (a.includes(d.i)) b.act = a.filter(x => x !== d.i); else b.act = [...a, d.i].slice(-slots()); for (const k in b.boost) if (!b.act.includes(k)) delete b.boost[k]; },
    boost: d => { const b = d.w === 'me' ? (st.bt.boost[d.i] ||= {}) : (st.bt.rv[d.i].boost ||= {}); b[d.k] = Math.max(-6, Math.min(6, (b[d.k] || 0) + +d.v)); },
    env: d => { st.bt.env[d.k] = !st.bt.env[d.k]; },
    uplift: () => { runUplift(); return 1; }
  };
  // Reparte los seis objetos que el juego entrega con el equipo inicial (según KeenGamer y Vandal).
  function giveItems(ids) {
    const bag = ['focussash', 'leftovers', 'sitrusberry', 'lumberry', 'whiteherb', 'quickclaw'].filter(x => I[x]), left = new Set(ids), pairs = [];
    for (const i of ids) for (const b of bag) pairs.push([i, b, E.use(st.mons[i].sp, st.fmt)?.i.find(x => x[0] === b)?.[1] || 0]);
    pairs.sort((a, b) => b[2] - a[2] || bag.indexOf(a[1]) - bag.indexOf(b[1]));
    for (const [i, b] of pairs) if (left.has(i) && bag.includes(b)) { put('mons', i, { ...st.mons[i], item: b }); left.delete(i); bag.splice(bag.indexOf(b), 1); }
  }
  const chg = {
    myhp: (d, v) => { st.bt.hp[d.i] = v / 100; if (+v === 0) st.bt.act = st.bt.act.filter(x => x !== d.i); }, rhp: (d, v) => { st.bt.rv[d.i].hp = v / 100; if (+v === 0) st.bt.ra = st.bt.ra.filter(x => x !== +d.i); },
    rset: (d, v) => { const r = st.bt.rv[d.i]; if (v) r[d.k] = v; else delete r[d.k]; }, env: (d, v) => { st.bt.env[d.k] = v; }, cur: (d, v) => { st.cur = v; st.bt.act = []; }, lang: (d, v) => { st.lang = v; },
    dnat: (d, v) => { draft.nature = v; drawEdit(); return 1; }, dab: (d, v) => { draft.ability = v; return 1; }, tname: (d, v) => { put('teams', d.i, { ...st.teams[d.i], name: v.trim() || 'Equipo' }); return 1; }
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const r = act[b.dataset.a]?.(b.dataset); if (r !== 1 && !(r instanceof Promise)) { keep(); render(); } });
  document.addEventListener('change', e => { const c = e.target.dataset.c; if (c && chg[c](e.target.dataset, e.target.value) !== 1) { keep(); render(); } });
  document.addEventListener('input', e => {
    if (e.target.id === 'pq') drawPick(); if (e.target.id === 'nick') draft.nick = e.target.value;
    const k = e.target.dataset.p; if (!k) return;
    draft.pts[k] = Math.max(0, Math.min(32, Math.round(+e.target.value) || 0));
    for (const x of document.querySelectorAll(`#edit [data-p=${k}]`)) if (x !== e.target) x.value = draft.pts[k];
    const s = E.stats(E.fightForm(draft), draft.pts, draft.nature), l = E.CAP.total - total(draft.pts); E.STATS.forEach(q => $('#v-' + q).textContent = s[q]);
    $('#left').textContent = l < 0 ? `Sobran ${-l}` : `Quedan ${l} de 66`; $('#left').className = l < 0 ? 'bad' : ''; $('#edit [data-a=save]').disabled = l < 0;
  });
  const VIEWS = { combate: vBattle, caja: vBox, equipos: vTeams, plan: vPlan };
  const view = () => VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'combate';
  function render() {
    const key = d => d.dataset.d || d.querySelector('summary').textContent, v = view(), open = [...document.querySelectorAll('#app details[open]')].map(key), y = scrollY;
    $('#app').innerHTML = VIEWS[v]();
    for (const d of document.querySelectorAll('#app details')) if (open.includes(key(d))) d.open = true;
    for (const a of document.querySelectorAll('#nav a')) a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    for (const b of document.querySelectorAll('#fmt button')) b.setAttribute('aria-pressed', b.dataset.v === st.fmt); scrollTo(0, y);
  }
  addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
  render();
}
