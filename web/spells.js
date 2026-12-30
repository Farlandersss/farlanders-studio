import { CONCENTRATION, beginFocus, acBonus, blessBonus } from './tactics.js';
import { applyPlay, d20, resourceView } from './play.js';
import { hasCondition, damageAdjusted } from './effects.js';
export const SPELLS = [
    { id: 'ID_2024_SPELL_FIRE_BOLT', name: '火焰箭 / Fire Bolt', level: 0, shape: { type: 'single', range: 120 }, test: 'attack', damageType: 'fire', dice: { count: 1, sides: 10, scale: 'cantrip' }, halfOnSave: false },
    { id: 'ID_2024_SPELL_BURNING_HANDS', name: '燃烧之手 / Burning Hands', level: 1, shape: { type: 'cone', length: 15 }, test: 'dex-save', damageType: 'fire', dice: { count: 3, sides: 6, scale: 'slot' }, halfOnSave: true },
    { id: 'ID_2024_SPELL_FIREBALL', name: '火球术 / Fireball', level: 3, shape: { type: 'sphere', range: 150, radius: 20 }, test: 'dex-save', damageType: 'fire', dice: { count: 8, sides: 6, scale: 'slot' }, halfOnSave: true },
    { id: 'ID_2024_SPELL_LIGHTNING_BOLT', name: '闪电束 / Lightning Bolt', level: 3, shape: { type: 'line', length: 100, width: 5 }, test: 'dex-save', damageType: 'lightning', dice: { count: 8, sides: 6, scale: 'slot' }, halfOnSave: true },
    { id: 'ID_2024_SPELL_BLESS', name: CONCENTRATION.ID_2024_SPELL_BLESS.name, level: 1, shape: { type: 'single', range: 30 }, test: 'focus' },
    { id: 'ID_2024_SPELL_SHIELD_OF_FAITH', name: CONCENTRATION.ID_2024_SPELL_SHIELD_OF_FAITH.name, level: 1, shape: { type: 'single', range: 60 }, test: 'focus' }
];
const int = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b;
function need(v, m) { if (!v)
    throw Error(m); }
const same = (a, b) => a.x === b.x && a.y === b.y;
const dist = (a, b) => 5 * Math.hypot(a.x - b.x, a.y - b.y);
const inside = (g, p) => int(p.x, 0, g.width - 1) && int(p.y, 0, g.height - 1);
// Segment intersection with closed obstacle squares. Corner contact is blocked (conservative).
export function clearLine(g, a, b) {
    if (!inside(g, a) || !inside(g, b))
        return false;
    const dx = b.x - a.x, dy = b.y - a.y;
    for (const p of g.blocked) {
        let lo = 0, hi = 1;
        for (const [start, delta, min, max] of [[a.x, dx, p.x - .5, p.x + .5], [a.y, dy, p.y - .5, p.y + .5]]) {
            if (delta === 0) {
                if (start < min || start > max) {
                    lo = 1;
                    hi = 0;
                    break;
                }
            }
            else {
                const l = (min - start) / delta, h = (max - start) / delta;
                lo = Math.max(lo, Math.min(l, h));
                hi = Math.min(hi, Math.max(l, h));
            }
        }
        if (lo <= hi)
            return false;
    }
    return true;
}
export function spellCells(g, origin, aim, shape) {
    need(inside(g, aim) && inside(g, origin) && !g.blocked.some(p => same(p, aim)), '法术瞄准格无效');
    if (shape.type === 'single' || shape.type === 'sphere')
        need(dist(origin, aim) <= shape.range && clearLine(g, origin, aim), '法术目标超出射程或被墙阻挡');
    if (shape.type === 'single')
        return [aim];
    if (shape.type !== 'sphere')
        need(!same(origin, aim), '须指定非自身方向');
    const dx = aim.x - origin.x, dy = aim.y - origin.y, len = Math.hypot(dx, dy);
    const out = [];
    for (let y = 0; y < g.height; y++)
        for (let x = 0; x < g.width; x++) {
            const p = { x, y };
            if (shape.type === 'sphere') {
                if (dist(aim, p) <= shape.radius && clearLine(g, aim, p))
                    out.push(p);
                continue;
            }
            const along = ((x - origin.x) * dx + (y - origin.y) * dy) * 5 / len, cross = Math.abs((x - origin.x) * dy - (y - origin.y) * dx) * 5 / len;
            if (along > 0 && along <= shape.length + 1e-9 && cross <= (shape.type === 'cone' ? along / 2 : shape.width / 2) + 1e-9 && clearLine(g, origin, p))
                out.push(p);
        }
    return out;
}
function casterFor(s, r, name) {
    const c = s?.spellcasting?.find((x) => x.name === name);
    need(c && !c.other && int(c.dc, 1, 40) && int(c.attack, -20, 40), '施法职业或 WASM 加值无效');
    const entry = c.spells?.find((x) => x.id === r.id && x.level === r.level);
    need(entry && (r.level === 0 ? entry.known || entry.prepared || entry.always_prepared : c.prepare ? entry.prepared || entry.always_prepared : entry.known || entry.always_prepared), '该职业未学会或未准备此法术');
    need(!c.prepare || c.prepare_limit == null || c.prepared_count <= c.prepare_limit, '已准备数量超过职业上限');
    return c;
}
export function castOptions(c, actor, s) {
    const h = c.characters.find(h => h.id === actor);
    if (!h || h.engine !== 'wasm' || s?.level !== h.build.levels.length)
        return [];
    const v = resourceView(c, actor, s), out = [];
    for (const r of SPELLS)
        for (const profile of s.spellcasting ?? []) {
            try {
                casterFor(s, r, profile.name);
            }
            catch {
                continue;
            }
            if (r.level === 0)
                out.push({ spell: r, castingClass: profile.name, pool: 'none', slotLevel: 0 });
            else {
                for (let i = r.level; i <= 9; i++)
                    if (v.limits.standard[i - 1] > v.used.slots[i - 1])
                        out.push({ spell: r, castingClass: profile.name, pool: 'standard', slotLevel: i });
                if (v.limits.pact[1] >= r.level && v.limits.pact[0] > v.used.pact)
                    out.push({ spell: r, castingClass: profile.name, pool: 'pact', slotLevel: v.limits.pact[1] });
            }
        }
    return out;
}
export function castSpell(c, a, snaps, roll) {
    const v = c.vtt, h = c.characters.find(h => h.id === a.actor), s = snaps[a.actor], caster = v.tokens.find(t => t.id === a.actor);
    need(v.status === 'active' && v.turn === a.actor && caster?.side === 'hero' && caster.hp > 0 && h?.engine === 'wasm' && s?.level === h.build.levels.length, '法术施放单位无效');
    const r = SPELLS.find(x => x.id === a.spellId);
    need(r, '法术尚未进入已验证目录');
    const kind = r.test === 'focus' ? CONCENTRATION[r.id].kind : 'action';
    need(!c.play?.combat?.[kind], kind === 'action' ? '主要动作已使用' : '附赠动作已使用');
    need(a.pool === 'none' || !c.play?.combat?.slotSpellUsed, '本回合已消耗法术位施法');
    const profile = casterFor(s, r, a.castingClass);
    need(castOptions(c, a.actor, s).some(x => x.spell.id === a.spellId && x.castingClass === a.castingClass && x.pool === a.pool && x.slotLevel === a.slotLevel), '法术位等级、类型或剩余数量无效');
    const cells = spellCells(v.grid, caster.cell, a.aim, r.shape);
    const targets = v.tokens.filter(t => t.hp > 0 && cells.some(p => same(p, t.cell)));
    need(targets.length > 0, '没有可结算的活棋子（本版本不支持空区域/物件）');
    if (r.shape.type === 'single')
        need(targets.length === 1 && (r.test === 'focus' ? targets[0].id === a.actor : targets[0].id !== a.actor), '须指定有效单体目标（专注训练仅支持自身）');
    // Validate target save profiles prior to costs; all creatures included, no AI-selected victim list.
    const saveBonus = (t) => { const b = t.side === 'hero' ? snaps[t.id]?.abilities?.find((x) => x.name === 'dexterity')?.save : t.ruleProfile?.saves.dexterity; need(int(b, -20, 40), '目标缺少敏捷豁免档案：' + t.name); return b; };
    if (r.test === 'dex-save')
        for (const t of targets)
            saveBonus(t);
    let n = applyPlay(c, { type: 'spendAction', actor: a.actor, kind }, snaps, roll);
    if (a.pool !== 'none')
        n = applyPlay(n, { type: 'slot', actor: a.actor, pool: a.pool, level: a.slotLevel, spell: true }, snaps, roll);
    const add = (str) => { need(n.vtt.log.length < 10000, '日志已满'); n.vtt.log.push(str); };
    add('施放 ' + r.name + ' · ' + a.castingClass + ' · ' + (a.pool === 'none' ? '戏法' : a.pool + ' ' + a.slotLevel + '环') + ' · 瞄准 ' + a.aim.x + ',' + a.aim.y + ' · ' + targets.length + ' 个目标');
    if (r.test === 'focus') {
        beginFocus(n, a.actor, r.id);
        return n;
    }
    let crit = false;
    const decisions = targets.map(t => {
        if (r.test === 'attack') {
            // Adjacent hostile creature imposes ranged attack disadvantage; advantage cancels.
            const near = v.tokens.some(q => q.side !== caster.side && q.hp > 0 && dist(q.cell, caster.cell) <= 5);
            const advantage = hasCondition(c, t.id, 'restrained'), disadvantage = near || hasCondition(c, a.actor, 'restrained') || hasCondition(c, a.actor, 'poisoned');
            const d = d20(advantage === disadvantage ? 'normal' : advantage ? 'advantage' : 'disadvantage', roll), ac = (t.side === 'hero' ? snaps[t.id]?.armor_class : c.play?.combat?.enemies.find(e => e.id === t.id)?.ac) + acBonus(c, t.id);
            need(int(ac, 1, 42), '目标 AC 无效');
            const bonus = blessBonus(c, a.actor, roll);
            crit = d.selected === 20;
            const hit = crit || (d.selected !== 1 && d.selected + profile.attack + bonus >= ac);
            add(t.name + ' 法术攻击 ' + d.dice.join('/') + ' + ' + profile.attack + (bonus ? ' + 祝福 ' + bonus : '') + ' / AC ' + ac + ' → ' + (crit ? '重击' : hit ? '命中' : '未命中'));
            return { t, hit, half: false };
        }
        const d = d20(hasCondition(c, t.id, 'restrained') ? 'disadvantage' : 'normal', roll), b = saveBonus(t), bonus = blessBonus(c, t.id, roll), pass = d.selected + b + bonus >= profile.dc;
        add(t.name + ' 敏捷豁免 ' + d.dice.join('/') + ' + ' + b + (bonus ? ' + 祝福 ' + bonus : '') + ' / DC ' + profile.dc + ' → ' + (pass ? '成功' : '失败'));
        return { t, hit: !pass || r.halfOnSave, half: pass };
    });
    if (decisions.some(x => x.hit)) {
        const count = (r.dice.count + (r.dice.scale === 'cantrip' ? [5, 11, 17].filter(l => s.level >= l).length : a.slotLevel - r.level)) * (crit ? 2 : 1);
        const ds = Array.from({ length: count }, () => { const value = roll(r.dice.sides); need(int(value, 1, r.dice.sides), '伤害骰无效'); return value; }), raw = ds.reduce((x, y) => x + y, 0);
        add('共同伤害骰 ' + ds.join('+') + ' = ' + raw + ' · ' + r.damageType);
        for (const { t, hit, half } of decisions) {
            if (!hit)
                continue;
            const base = half ? Math.floor(raw / 2) : raw, amount = damageAdjusted(c, t.id, r.damageType, base, snaps);
            n = applyPlay(n, { type: 'damage', actor: t.id, amount, critical: crit, source: r.name }, snaps, roll);
            add(t.name + ' ' + (half ? '豁免半伤 ' + base : '基础伤害 ' + base) + ' → 防御调整 ' + amount);
        }
    }
    return n;
}
// The shipped bridge exposes derive/select but not set_prepared. A bounded local state
// edit mirrors the upstream PreparedSpells shape; the UI re-derives and verifies.
export function editPrepared(state, s, className, spellId, prepared) {
    const p = s?.spellcasting?.find((x) => x.name === className), entry = p?.spells?.find((x) => x.id === spellId);
    need(p?.prepare && entry && entry.level > 0 && !entry.always_prepared && typeof prepared === 'boolean', '此法术不可手动准备');
    need(p.prepare_source !== 'spellbook' || entry.known === true, '法术不在法术书中');
    need(!prepared || entry.prepared || p.prepare_limit == null || p.prepared_count < p.prepare_limit, '准备数量超过上限');
    const next = structuredClone(state);
    need(Array.isArray(next.prepared), 'WASM 准备状态格式无效');
    const old = next.prepared.find((r) => r.class === className);
    const list = (old?.spells ?? []).filter((id) => id !== spellId);
    if (prepared)
        list.push(spellId);
    if (old)
        old.spells = list;
    else
        next.prepared.push({ class: className, spells: list });
    return next;
}
