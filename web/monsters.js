import { applyPlay, d20 } from './play.js';
import { clearLine } from './spells.js';
import { ABILITIES, attackMode, hasCondition, damageAdjusted } from './effects.js';
import { acBonus, blessBonus, adjacent } from './tactics.js';
const int = (x, a, b) => Number.isSafeInteger(x) && x >= a && x <= b;
const exact = (x, req, opt = []) => x && typeof x === 'object' && !Array.isArray(x) && req.every(k => Object.hasOwn(x, k)) && Object.keys(x).every(k => req.includes(k) || opt.includes(k));
const id = (x) => typeof x === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(x);
const types = ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'];
function need(x, m) { if (!x)
    throw Error(m); }
export function validateMonsterActions(a) {
    need(Array.isArray(a) && a.length >= 1 && a.length <= 12, '怪物行动列表无效');
    const ids = new Set();
    for (const x of a) {
        const common = ['id', 'name', 'range', 'damageType', 'dice', 'kind'];
        need(exact(x, [...common, ...(x?.kind === 'attack' ? ['attackBonus', 'strikes', 'melee'] : ['ability', 'dc', 'half'])], ['recharge', 'uses']) && id(x.id) && !ids.has(x.id) && typeof x.name === 'string' && x.name.trim() && x.name.length <= 100 && int(x.range, 5, 150) && x.range % 5 === 0 && types.includes(x.damageType) && exact(x.dice, ['count', 'sides', 'bonus']) && int(x.dice.count, 1, 10) && [4, 6, 8, 10, 12].includes(x.dice.sides) && int(x.dice.bonus, -20, 20) && (x.recharge === undefined || [5, 6].includes(x.recharge)) && (x.uses === undefined || int(x.uses, 1, 10)), '怪物行动定义无效');
        need(x.kind === 'attack' ? int(x.attackBonus, -20, 40) && int(x.strikes, 1, 3) && typeof x.melee === 'boolean' && (!x.melee || x.range === 5) : x.kind === 'save' && ABILITIES.includes(x.ability) && int(x.dc, 1, 40) && typeof x.half === 'boolean', '怪物检定无效');
        ids.add(x.id);
    }
}
export function newActionState(actions) { validateMonsterActions(actions); return actions.map(a => ({ id: a.id, spent: false, used: 0 })); }
export function validateActionState(actions, state) { validateMonsterActions(actions); need(Array.isArray(state) && state.length === actions.length && state.every((x, i) => exact(x, ['id', 'spent', 'used']) && x.id === actions[i].id && typeof x.spent === 'boolean' && (!x.spent || actions[i].recharge !== undefined) && int(x.used, 0, actions[i].uses ?? 99999) && (!x.spent || x.used > 0)), '怪物行动资源无效'); }
function log(c, s) { need(c.vtt.log.length < 10000, '日志已满'); c.vtt.log.push(s); }
const hp = (c, id) => c.characters.find(x => x.id === id)?.currentHP ?? c.play?.combat?.enemies.find(x => x.id === id)?.hp ?? 0;
function reachable(c, a, actor, target) { const v = c.vtt, m = v.tokens.find(t => t.id === actor), t = v.tokens.find(t => t.id === target); return !!m && !!t && m.side === 'enemy' && t.side === 'hero' && hp(c, actor) > 0 && hp(c, target) > 0 && (a.kind === 'attack' && a.melee ? adjacent(m.cell, t.cell) : Math.hypot(m.cell.x - t.cell.x, m.cell.y - t.cell.y) * 5 <= a.range && clearLine(v.grid, m.cell, t.cell)); }
export function availableMonsterActions(c, actor) {
    const v = c.vtt, t = v?.tokens.find(t => t.id === actor);
    if (!t?.actions || !t.actionState || v?.status !== 'active' || v.turn !== actor || c.play?.combat?.action)
        return [];
    return t.actions.flatMap((a, i) => { const st = t.actionState[i]; if (st.spent || a.uses !== undefined && st.used >= a.uses)
        return []; const targets = v.tokens.filter(q => reachable(c, a, actor, q.id)).map(q => q.id); return targets.length ? [{ id: a.id, name: a.name, targets }] : []; });
}
export function rechargeMonster(c, actor, roll) { const t = c.vtt?.tokens.find(t => t.id === actor); if (!t?.actions || !t.actionState)
    return; for (const [i, a] of t.actions.entries()) {
    const st = t.actionState[i];
    if (!st.spent || !a.recharge || a.uses !== undefined && st.used >= a.uses)
        continue;
    const d = roll(6);
    need(int(d, 1, 6), '充能骰无效');
    if (d >= a.recharge)
        st.spent = false;
    log(c, t.name + ' ' + a.name + ' 充能 d6=' + d + (st.spent ? ' 未恢复' : ' 已恢复'));
} }
export function useMonsterAction(c, actor, actionId, target, snaps, roll) {
    need(availableMonsterActions(c, actor).some(x => x.id === actionId && x.targets.includes(target)), '怪物行动不可用、超出范围、被遮挡或资源耗尽');
    const m = c.vtt.tokens.find(x => x.id === actor), a = m.actions.find(x => x.id === actionId);
    const snap = snaps[target];
    need(snap && int(snap.armor_class, 1, 40), '需要英雄规则快照');
    let n = applyPlay(c, { type: 'spendAction', actor, kind: 'action' }, snaps, roll);
    const state = n.vtt.tokens.find(t => t.id === actor).actionState.find(x => x.id === actionId);
    state.used++;
    if (a.recharge)
        state.spent = true;
    log(n, m.name + ' 使用 ' + a.name);
    function damage(crit, half) { const ds = Array.from({ length: a.dice.count * (crit ? 2 : 1) }, () => { const d = roll(a.dice.sides); need(int(d, 1, a.dice.sides), '怪物伤害骰无效'); return d; }); let raw = Math.max(0, ds.reduce((x, y) => x + y, a.dice.bonus)); if (half)
        raw = Math.floor(raw / 2); const amount = damageAdjusted(n, target, a.damageType, raw, snaps); n = applyPlay(n, { type: 'damage', actor: target, amount, critical: crit, source: a.name }, snaps, roll); log(n, a.name + ' 伤害 ' + ds.join('+') + ' → ' + amount + ' ' + a.damageType); }
    if (a.kind === 'attack') {
        for (let i = 0; i < a.strikes && hp(n, target) > 0; i++) {
            let mode = attackMode(n, actor, target);
            if (!a.melee && adjacent(m.cell, n.vtt.tokens.find(x => x.id === target).cell)) {
                const adv = hasCondition(n, target, 'restrained');
                mode = adv ? 'normal' : 'disadvantage';
            }
            const d = d20(mode, roll), ac = snap.armor_class + acBonus(n, target), hit = d.selected === 20 || d.selected !== 1 && d.selected + a.attackBonus >= ac;
            log(n, a.name + ' 攻击 ' + (i + 1) + '：' + d.dice.join('/') + ' + ' + a.attackBonus + ' / AC ' + ac + ' ' + (hit ? '命中' : '未命中'));
            if (hit)
                damage(d.selected === 20, false);
        }
    }
    else {
        const mod = snap.abilities?.find((x) => x.name === a.ability)?.save;
        need(int(mod, -20, 40), '英雄豁免档案无效');
        const d = d20(a.ability === 'dexterity' && hasCondition(n, target, 'restrained') ? 'disadvantage' : 'normal', roll), extra = blessBonus(n, target, roll), pass = d.selected + mod + extra >= a.dc;
        log(n, a.name + ' ' + a.ability + ' 豁免 ' + d.dice.join('/') + ' + ' + mod + (extra ? ' + ' + extra : '') + ' / DC ' + a.dc + ' ' + (pass ? '成功' : '失败'));
        if (!pass || a.half)
            damage(false, pass);
    }
    return n;
}
