import { ROSTER } from './knight.js';
import { page } from './util.js';

const $ = (id) => document.getElementById(id);
const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
const HEART = 'M12 21C5 15 2 11.5 2 7.6 2 4.5 4.4 2.5 7 2.5c2 0 3.9 1.1 5 3 1.1-1.9 3-3 5-3 2.6 0 5 2 5 5.1 0 3.9-3 7.4-10 13.400z';

// What a knight is carrying, shortest first when there is a lot of it.
const powers = (p) => { const s = (n, v) => (v > 0 ? `${n} ${Math.ceil(v)}` : ''); return [s({ arrows: 'Arrows', spells: 'Spells' }[p.knight.ammo] || 'Crossbow', p.bow), s('Big sword', p.big), s('Armour', p.armour), s('Fire', p.fire), s('Garlic', p.reek), s('Ale', p.fast)].filter(Boolean).slice(0, 3).join(', '); };

export class Hud {
  constructor() { this.cards = new Map(); this.bannerT = 0; }
  roster(players) {
    $('cards').innerHTML = ''; this.cards.clear();
    for (const p of players) {
      const c = el('card', `<b style="color:${p.info.css}">${p.info.name}</b><span class="k">0</span><div class="hearts">${Array.from({ length: 6 }, (_, i) => `<svg viewBox="0 0 24 24"><defs><clipPath id="h${p.i}${i}"><rect x="0" y="0" width="24" height="24"/></clipPath></defs><path class="bg" d="${HEART}"/><path class="fg" d="${HEART}" clip-path="url(#h${p.i}${i})"/></svg>`).join('')}</div><div class="cd"><i></i></div><div class="st"></div>`);
      c.style.setProperty('--c', p.info.css); $('cards').append(c);
      this.cards.set(p.i, { c, rects: [...c.querySelectorAll('rect')], k: c.querySelector('.k'), cd: c.querySelector('.cd i'), st: c.querySelector('.st') });
    }
  }
  hit(p) { const c = this.cards.get(p.i)?.c; if (c) { c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); } }
  update(g) {
    for (const p of g.players) {
      const c = this.cards.get(p.i); if (!c) continue;
      c.rects.forEach((r, i) => r.setAttribute('width', Math.max(0, Math.min(1, p.hp - i)) * 24)); c.k.textContent = p.stats.kills; c.cd.style.width = (1 - p.heavyCd / 3) * 100 + '%'; c.c.classList.toggle('ready', p.heavyCd <= 0); c.c.classList.toggle('down', p.down);
      c.st.textContent = p.dead ? (g.story ? 'Dead until a checkpoint' : 'Dead until next wave') : p.down ? (p.revive > 0.02 ? `Getting up ${Math.round(p.revive * 100)}%` : `Bleeding out ${Math.ceil(p.bleed)}`) : p.lost ? `${p.input.label} lost` : p.latched ? 'Dodge! Baby on board' : powers(p);
    }
    if (!g.story) $('wave').textContent = g.wave ? `Wave ${g.wave}` : ''; const left = g.rats.length + g.queue.length; if (!g.story) $('left').textContent = g.phase === 'fight' ? `${left} ${left === 1 ? 'rat' : 'rats'} left` : '';
    $('combo').textContent = g.combo >= 8 ? `${g.combo} kills in a row${g.gifts?.(g.combo) || ''}` : ''; $('combo').style.fontSize = `${Math.min(40, 20 + g.combo * 0.3)}px`;
    if (this.b) $('bossfill').style.width = Math.max(0, this.b.hp / this.b.max) * 100 + '%';
  }
  // What the story wants right now. bar: 0 to 1, or null for none.
  goal(task) { $('wave').textContent = task?.title || ''; $('left').textContent = task?.detail || ''; const b = task?.bar; $('goalbar').hidden = b == null; if (b != null) $('goalfill').style.width = b * 100 + '%'; }
  say(name, text, color) { const s = $('say'); s.hidden = !name; if (name) { s.style.setProperty('--c', color); s.firstChild.textContent = name; s.lastChild.textContent = text; } }
  // Health over townspeople. Anyone in danger off the screen is shown at its edge.
  tags(g, camera) {
    this.pool ??= []; this.v ??= camera.position.clone(); let n = 0; const W = page.w, H = page.h;
    for (const f of g.folk) {
      if (f.down || !f.prey) continue; const v = this.v.set(f.x, 2.15, f.z).project(camera); let x = (v.x + 1) * W / 2, y = (1 - v.y) * H / 2; const off = x < 0 || x > W; if (off && f.hp >= f.max) continue; x = Math.max(off ? 70 : 0, Math.min(W - (off ? 70 : 0), x)); y = Math.max(120, y);
      const t = this.pool[n] ??= (() => { const e = el('tag', '<div class="life"><i></i></div><div class="bub">!</div>'); $('tags').append(e); return { e, life: e.firstChild, fill: e.firstChild.firstChild, bub: e.lastChild }; })(); n++;
      t.e.hidden = false; t.e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; t.e.classList.toggle('edge', off); t.fill.style.width = Math.max(0, f.hp / f.max) * 100 + '%'; t.life.classList.toggle('low', f.hp <= f.max / 2); t.bub.hidden = !off;
    }
    for (let i = n; i < this.pool.length; i++) this.pool[i].e.hidden = true;
    $('onward').classList.toggle('on', !!g.guide && !g.guide.hit && g.phase === 'story' && this.v.set(g.guide.x, 0, g.guide.z).project(camera).x > 0.55);
  }
  modes(kind) { for (const b of document.querySelectorAll('#modes button')) b.classList.toggle('on', b.dataset.kind === kind); }
  fade() { const f = $('fade'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  black(on) { $('fade').style.opacity = on ? 1 : ''; if (on) $('fade').classList.remove('go'); }
  boss(r) { this.b = r; $('boss').classList.toggle('on', !!r); if (r) $('bossname').textContent = r.name; }
  banner(title, sub) { const b = $('banner'); b.innerHTML = ''; b.append(el('t', title), el('s', sub)); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
  // The name of a move, over the spot where it happened.
  pop(text, x, y, z, camera, color) { const v = (this.pv ??= camera.position.clone()).set(x, y, z).project(camera); if (Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05 || document.querySelectorAll('.pop').length > 4) return; const e = el('pop'); e.textContent = text; e.style.color = color; e.style.left = `${((v.x + 1) * 50).toFixed(1)}%`; e.style.top = `${((1 - v.y) * 50).toFixed(1)}%`; $('hud').append(e); setTimeout(() => e.remove(), 1100); }
  toast(text, color = '#e9dfc6', life = 3200) { const t = el('toast'); t.textContent = text; t.style.color = color; $('toasts').append(t); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); t.style.animationDuration = `${life}ms`; setTimeout(() => t.remove(), life); }
  screen(name) { document.body.dataset.screen = name; }
  lobby(players) {
    $('slots').innerHTML = ''; $('slots').classList.toggle('many', ROSTER.length > 4);
    for (let i = 0; i < ROSTER.length; i++) { const p = players.find((q) => q.i === i); const s = el('slot' + (p ? ' on' : ''), p ? `<b><i>‹</i>${p.info.name}<i>›</i></b><span>${p.input.label}</span>` : `<b>${ROSTER[i].name}</b><span>Free</span>`); if (p) s.style.setProperty('--c', p.info.css); $('slots').append(s); }
    $('go').textContent = players.length ? 'Left and right change your knight. Enter or Start to fight' : 'Scan the code, click, or press any controller button to join';
  }
  over(g) {
    const won = g.phase === 'won', people = (g.saved ? `${g.saved} ${g.saved === 1 ? 'person' : 'people'} saved` : 'Nobody left to save') + (g.lost ? `, ${g.lost} eaten` : ''); document.body.toggleAttribute('data-won', won); $('overtitle').textContent = won ? g.story?.chapter.wonTitle || 'The road goes on' : 'Eaten'; $('overgo').textContent = won ? ({ outskirts: 'Enter or Start for chapter two', city: 'Enter or Start for chapter three', castle: 'Enter or Start for chapter four' }[g.story.chapter.id] || 'Enter or Start to play it again') : g.story ? 'Enter or Start to try that bit again' : 'Enter or Start to go again'; this.awards(g);
    if (g.story) { $('overwave').textContent = won ? `${g.story.chapter.title} is done: ${people}, ${g.kills} rats killed. ${g.story.chapter.after}` : `${g.story.chapter.lost} ${people}.`; return; }
    const best = Number(localStorage.ratBest || 0); if (g.wave > best) localStorage.ratBest = g.wave;
    $('overwave').textContent = `You reached wave ${g.wave} and killed ${g.kills} rats.` + (g.wave > best && best ? ' A new record.' : best ? ` Best so far: wave ${Math.max(best, g.wave)}.` : '');
  }
  awards(g) {
    const top = (k) => g.players.reduce((a, b) => (b.stats[k] > a.stats[k] ? b : a)); const A = [['kills', 'Butcher of the Year', (v) => `${v} kills`], ['hurt', 'Most Delicious', (v) => `${v} ${v === 1 ? 'heart' : 'hearts'} lost`], ['revives', 'Patron Saint', (v) => `${v} ${v === 1 ? 'revive' : 'revives'}`], ['saved', 'Shepherd of Idiots', (v) => `${v} ${v === 1 ? 'person' : 'people'} saved`], ['downs', 'Best Nap', (v) => `down ${v} ${v === 1 ? 'time' : 'times'}`], ['moves', 'Show-Off', (v) => `${v} fancy ${v === 1 ? 'move' : 'moves'}`], ['cheese', 'Ate It Off the Floor', (v) => `${v} ${v === 1 ? 'cheese' : 'cheeses'}`], ['latched', 'Rat Magnet', (v) => `${v} ${v === 1 ? 'baby' : 'babies'} attached`]];
    $('awards').innerHTML = ''; for (const [k, name, f] of A) { const p = top(k); if (!p?.stats[k]) continue; const d = el('award', `<b>${name}</b><span>${p.info.name}</span><i>${f(p.stats[k])}</i>`); d.style.setProperty('--c', p.info.css); $('awards').append(d); }
  }
}
