import { blessBonus } from './tactics.js';
import { applyPlay, d20 } from './play.js';
export const ABILITIES = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'];
const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const int = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b;
const str = (v, n) => typeof v === 'string' && v.trim().length > 0 && v.length <= n;
const keys = (v, required, optional = []) => obj(v) && required.every(k => Object.hasOwn(v, k)) && Object.keys(v).every(k => required.includes(k) || optional.includes(k));
const id = (v) => typeof v === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(v) && !['constructor', 'prototype'].includes(v);
const conditions = ['poisoned', 'restrained'];
const damageTypes = ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'];
const skillAbilities = { 'acrobatics': 'dexterity', 'animal handling': 'wisdom', 'arcana': 'intelligence', 'athletics': 'strength', 'deception': 'charisma', 'history': 'intelligence', 'insight': 'wisdom', 'intimidation': 'charisma', 'investigation': 'intelligence', 'medicine': 'wisdom', 'nature': 'intelligence', 'perception': 'wisdom', 'performance': 'charisma', 'persuasion': 'charisma', 'religion': 'intelligence', 'sleight of hand': 'dexterity', 'stealth': 'dexterity', 'survival': 'wisdom' };
function need(v, m) { if (!v)
    throw Error(m); }
const isDice = (d) => keys(d, ['count', 'sides', 'bonus']) && int(d.count, 1, 10) && [4, 6, 8, 10, 12, 20].includes(d.sides) && int(d.bonus, -20, 20);
const isEffect = (v) => v?.type === 'damage' ? keys(v, ['type', 'dice', 'damageType']) && isDice(v.dice) && damageTypes.includes(v.damageType) : v?.type === 'heal' ? keys(v, ['type', 'dice']) && isDice(v.dice) : v?.type === 'condition' && keys(v, ['type', 'condition', 'targetTurnEnds']) && conditions.includes(v.condition) && int(v.targetTurnEnds, 1, 10);
const isCost = (v) => v?.type === 'action' ? keys(v, ['type', 'kind']) && ['action', 'bonus'].includes(v.kind) : v?.type === 'slot' ? keys(v, ['type', 'pool', 'level']) && ['standard', 'pact'].includes(v.pool) && int(v.level, 1, 9) : v?.type === 'item' && keys(v, ['type', 'name', 'quantity']) && str(v.name, 160) && int(v.quantity, 1, 10);
function validDefenses(v) { return keys(v, ['resistances', 'immunities', 'vulnerabilities']) && ['resistances', 'immunities', 'vulnerabilities'].every(k => Array.isArray(v[k]) && v[k].length <= 13 && v[k].every((x) => damageTypes.includes(x)) && new Set(v[k]).size === v[k].length); }
export function damageAdjusted(c, target, type, amount, snaps) {
    const t = c.vtt?.tokens.find(x => x.id === target);
    need(t, '伤害目标不存在');
    const d = t.side === 'enemy' ? t.ruleProfile?.defenses : snaps[target]?.defenses;
    const has = (k) => Array.isArray(d?.[k]) && d[k].some((x) => t.side === 'enemy' ? x === type : x?.name?.toLowerCase() === type && x.active === true);
    // Resistance first (round down), then vulnerability; immunity overrides.
    if (has('immunities'))
        return 0;
    if (has('resistances'))
        amount = Math.floor(amount / 2);
    if (has('vulnerabilities'))
        amount *= 2;
    return amount;
}
export function validateRuleProfile(v) { need(keys(v, ['checks', 'saves'], ['defenses']) && [v.checks, v.saves].every(r => keys(r, [...ABILITIES]) && ABILITIES.every(a => int(r[a], -20, 40))) && (v.defenses === undefined || validDefenses(v.defenses)), '规则检定档案无效'); }
export function validateProgram(p, g) {
    need(keys(p, ['schema', 'rules']) && p.schema === 1 && Array.isArray(p.rules) && p.rules.length >= 1 && p.rules.length <= 24, '规则程序格式或数量无效');
    const ids = new Set();
    for (const r of p.rules) {
        need(keys(r, ['id', 'name', 'trigger', 'side', 'target', 'repeat', 'onSuccess', 'onFailure'], ['test', 'condition', 'cost']) && id(r.id) && !ids.has(r.id) && str(r.name, 100) && ['hero', 'enemy', 'any'].includes(r.side) && ['actor', 'adjacentEnemy'].includes(r.target) && ['once', 'perActor', 'repeat'].includes(r.repeat), '规则定义无效');
        ids.add(r.id);
        const t = r.trigger;
        need(t?.type === 'enterCell' ? keys(t, ['type', 'cell']) && keys(t.cell, ['x', 'y']) && int(t.cell.x, 0, g.width - 1) && int(t.cell.y, 0, g.height - 1) && !g.blocked.some(x => x.x === t.cell.x && x.y === t.cell.y) : keys(t, ['type']) && ['turnStart', 'turnEnd', 'use'].includes(t.type), '触发器无效');
        need(t.type === 'use' || r.target === 'actor', '自动规则只能作用于事件单位');
        if (r.condition !== undefined)
            need(keys(r.condition, [], ['targetStatus', 'minHP']) && Object.keys(r.condition).length > 0 && (r.condition.targetStatus === undefined || conditions.includes(r.condition.targetStatus)) && (r.condition.minHP === undefined || int(r.condition.minHP, 1, 9999)), '前置条件无效');
        if (r.test !== undefined) {
            const q = r.test;
            need(keys(q, ['type', 'ability', 'dc'], ['skill']) && ['check', 'save'].includes(q.type) && ABILITIES.includes(q.ability) && int(q.dc, 1, 40) && (q.skill === undefined || q.type === 'check' && Object.hasOwn(skillAbilities, q.skill) && skillAbilities[q.skill] === q.ability), '检定无效');
        }
        need([r.onSuccess, r.onFailure].every(a => Array.isArray(a) && a.length <= 4 && a.every(isEffect)) && r.onSuccess.length + r.onFailure.length > 0 && (r.test !== undefined || r.onFailure.length === 0), '结果分支无效');
        if (t.type === 'use') {
            need(Array.isArray(r.cost) && r.cost.length >= 1 && r.cost.length <= 2 && r.cost.every(isCost) && r.cost.filter((c) => c.type === 'action').length === 1 && new Set(r.cost.map((c) => c.type)).size === r.cost.length, '主动规则须消耗动作且成本无重复');
            need(r.side === 'hero' || r.cost.every((c) => c.type === 'action'), '敌人暂不支持物品/法术位成本');
        }
        else
            need(r.cost === undefined, '自动规则不能消耗主动资源');
    }
}
export function createRuleState(program, g) { validateProgram(program, g); return { schema: 1, program: structuredClone(program), fired: [], statuses: [], events: [] }; }
export function validateRuleState(s, g, ids) {
    need(keys(s, ['schema', 'program', 'fired', 'statuses', 'events']) && s.schema === 1, '规则运行状态无效');
    validateProgram(s.program, g);
    const rules = new Set(s.program.rules.map((r) => r.id));
    need(Array.isArray(s.fired) && s.fired.length <= 1224 && s.fired.every((r) => keys(r, ['ruleId', 'actor']) && rules.has(r.ruleId) && ids.has(r.actor)) && new Set(s.fired.map((r) => r.ruleId + '\0' + r.actor)).size === s.fired.length, '规则触发记录无效');
    need(Array.isArray(s.statuses) && s.statuses.length <= 2000 && s.statuses.every((r) => keys(r, ['target', 'condition', 'remaining', 'ruleId'], ['sourceActor']) && ids.has(r.target) && (r.sourceActor === undefined || ids.has(r.sourceActor)) && conditions.includes(r.condition) && int(r.remaining, 1, 10) && rules.has(r.ruleId)) && new Set(s.statuses.map((r) => r.target + '\0' + r.condition + '\0' + r.ruleId + '\0' + (r.sourceActor ?? ''))).size === s.statuses.length, '状态计时无效');
    need(Array.isArray(s.events) && s.events.length <= 2000 && s.events.every((e) => keys(e, ['ruleId', 'event', 'actor', 'target', 'kind', 'detail'], ['dice', 'total', 'dc', 'success']) && rules.has(e.ruleId) && ids.has(e.actor) && ids.has(e.target) && ['enterCell', 'turnStart', 'turnEnd', 'use'].includes(e.event) && ['test', 'damage', 'heal', 'status', 'cost', 'expire', 'fire'].includes(e.kind) && str(e.detail, 500) && (e.dice === undefined || Array.isArray(e.dice) && e.dice.length >= 1 && e.dice.length <= 10 && e.dice.every((x) => int(x, 1, 20))) && (e.total === undefined || int(e.total, -20, 9999)) && (e.dc === undefined || int(e.dc, 1, 40)) && (e.success === undefined || typeof e.success === 'boolean')), '规则事件日志无效');
}
export function hasCondition(c, id, condition) { return c.vtt?.rules?.statuses.some(s => s.target === id && s.condition === condition) ?? false; }
export function effectiveSpeed(c, id) { return hasCondition(c, id, 'restrained') ? 0 : c.vtt?.tokens.find(t => t.id === id)?.speed ?? 0; }
export function attackMode(c, actor, target) {
    const adv = hasCondition(c, target, 'restrained'), dis = hasCondition(c, actor, 'restrained') || hasCondition(c, actor, 'poisoned');
    return adv === dis ? 'normal' : adv ? 'advantage' : 'disadvantage';
}
const hp = (c, id) => c.play?.combat?.enemies.find(x => x.id === id)?.hp ?? c.characters.find(x => x.id === id)?.currentHP ?? 0;
const used = (s, r, actor) => r.repeat !== 'repeat' && s.fired.some(x => x.ruleId === r.id && (r.repeat === 'once' || x.actor === actor));
export function availableRules(c, actor) { const v = c.vtt, s = v?.rules, t = v?.tokens.find(x => x.id === actor); return !s || !t ? [] : s.program.rules.filter(r => r.trigger.type === 'use' && (r.side === 'any' || r.side === t.side) && !used(s, r, actor) && !(r.cost ?? []).some(k => k.type === 'action' && c.play?.combat?.[k.kind])).map(({ id, name, target, cost }) => ({ id, name, target, cost })); }
function log(c, e) { const s = c.vtt.rules; need(s.events.length < 2000 && c.vtt.log.length < 10000, '规则日志已满，请保存并开始新遭遇'); s.events.push(e); c.vtt.log.push(e.detail); }
function modifier(c, id, test, snaps) {
    const t = c.vtt.tokens.find(x => x.id === id);
    if (t.side === 'enemy') {
        need(t.ruleProfile, '敌人没有已声明的检定档案');
        need(!test.skill, '敌人技能检定尚未配置');
        return (test.type === 'save' ? t.ruleProfile.saves : t.ruleProfile.checks)[test.ability];
    }
    const h = c.characters.find(x => x.id === id), s = snaps[id];
    need(h && s && s.level === h.build.levels.length, '需要当前 WASM 角色快照');
    const a = s.abilities?.find((v) => v.name === test.ability);
    const n = test.skill ? s.skills?.find((v) => v.name === test.skill && v.ability === test.ability)?.total : test.type === 'save' ? a?.save : a?.modifier;
    need(int(n, -20, 40), 'WASM 检定加值不可用');
    return n;
}
// Never accepts a raw AI-produced rule, only an event and the already-validated local program.
export function resolveRuleEvent(c, event, snaps, roll) {
    if (!c.vtt?.rules)
        return c;
    let n = structuredClone(c);
    const v = n.vtt, s = v.rules;
    validateRuleState(s, v.grid, new Set(v.tokens.map(t => t.id)));
    const actor = v.tokens.find(t => t.id === event.actor);
    need(actor && hp(n, actor.id) > 0, '规则事件单位无效');
    const manual = event.type === 'use';
    let matched = false;
    for (const r of s.program.rules) {
        if (r.trigger.type !== event.type || manual && r.id !== event.ruleId || r.side !== 'any' && r.side !== actor.side || used(n.vtt.rules, r, actor.id))
            continue;
        if (r.trigger.type === 'enterCell' && (!event.cell || r.trigger.cell.x !== event.cell.x || r.trigger.cell.y !== event.cell.y))
            continue;
        if (hp(n, actor.id) <= 0)
            break;
        const target = r.target === 'actor' ? actor : n.vtt.tokens.find(t => t.id === event.target);
        if (!target || hp(n, target.id) <= 0 || manual && r.target === 'actor' && event.target !== actor.id || r.target === 'adjacentEnemy' && (target.side === actor.side || Math.abs(target.cell.x - actor.cell.x) + Math.abs(target.cell.y - actor.cell.y) !== 1)) {
            if (manual)
                throw Error('规则目标无效或非相邻敌方');
            continue;
        }
        if (r.condition && (r.condition.minHP !== undefined && hp(n, target.id) < r.condition.minHP || r.condition.targetStatus && !hasCondition(n, target.id, r.condition.targetStatus))) {
            if (manual)
                throw Error('规则前置条件不满足');
            continue;
        }
        matched = true;
        const rec = (kind, detail, extra = {}) => log(n, { ruleId: r.id, event: event.type, actor: actor.id, target: target.id, kind, detail, ...extra });
        if (r.repeat !== 'repeat')
            n.vtt.rules.fired.push({ ruleId: r.id, actor: actor.id });
        rec('fire', '规则触发：' + r.name + ' → ' + target.name);
        for (const cost of r.cost ?? []) {
            if (cost.type === 'action')
                n = applyPlay(n, { type: 'spendAction', actor: actor.id, kind: cost.kind }, snaps, roll);
            else if (cost.type === 'slot')
                n = applyPlay(n, { type: 'slot', actor: actor.id, pool: cost.pool, level: cost.level }, snaps, roll);
            else
                n = applyPlay(n, { type: 'item', actor: actor.id, name: cost.name, delta: -cost.quantity }, snaps, roll);
            rec('cost', '规则资源消耗：' + JSON.stringify(cost));
        }
        let pass = true;
        if (r.test) {
            const q = r.test, mod = modifier(n, target.id, q, snaps), dis = q.type === 'check' && hasCondition(n, target.id, 'poisoned') || q.type === 'save' && q.ability === 'dexterity' && hasCondition(n, target.id, 'restrained');
            const d = d20(dis ? 'disadvantage' : 'normal', roll), extra = q.type === 'save' ? blessBonus(n, target.id, roll) : 0, total = d.selected + mod + extra;
            pass = total >= q.dc;
            rec('test', target.name + ' ' + q.type + ' ' + q.ability + '：' + d.dice.join('/') + ' + (' + mod + ')' + (extra ? ' + 祝福 ' + extra : '') + ' = ' + total + ' / DC ' + q.dc + ' ' + (pass ? '成功' : '失败'), { dice: d.dice, total, dc: q.dc, success: pass });
        }
        for (const e of pass ? r.onSuccess : r.onFailure) {
            if (e.type === 'condition') {
                if (hp(n, target.id) <= 0)
                    continue;
                const list = n.vtt.rules.statuses, old = list.find(x => x.target === target.id && x.condition === e.condition && x.ruleId === r.id && (x.sourceActor ?? actor.id) === actor.id);
                if (old) {
                    if (old.remaining <= e.targetTurnEnds) {
                        old.remaining = e.targetTurnEnds;
                        old.ruleId = r.id;
                    }
                }
                else
                    list.push({ target: target.id, condition: e.condition, remaining: e.targetTurnEnds, ruleId: r.id, sourceActor: actor.id });
                rec('status', target.name + ' 获得 ' + e.condition + '（目标回合结束计时 ' + e.targetTurnEnds + '）');
                continue;
            }
            // Do not apply damage to a defeated target in later effects; healing requires non-dead target in applyPlay.
            if (e.type === 'damage' && hp(n, target.id) <= 0)
                continue;
            const dice = Array.from({ length: e.dice.count }, () => { const v = roll(e.dice.sides); need(int(v, 1, e.dice.sides), '效果骰值无效'); return v; });
            const raw = Math.max(0, dice.reduce((a, b) => a + b, e.dice.bonus));
            const amount = e.type === 'damage' ? damageAdjusted(n, target.id, e.damageType, raw, snaps) : raw;
            n = applyPlay(n, { type: e.type, actor: target.id, amount, source: r.name }, snaps, roll);
            rec(e.type, target.name + ' ' + (e.type === 'damage' ? e.damageType + ' 伤害' : '治疗') + ' ' + amount + (raw !== amount ? '（防御前 ' + raw + '）' : ''), { dice, total: amount });
        }
    }
    if (manual)
        need(matched, '规则不可用、未授权或已经触发');
    return n;
}
export function expireTargetTurn(c, actor) {
    const s = c.vtt?.rules;
    if (!s)
        return;
    for (const t of [...s.statuses])
        if (t.target === actor) {
            t.remaining--;
            if (t.remaining === 0) {
                s.statuses = s.statuses.filter(x => x !== t);
                log(c, { ruleId: t.ruleId, event: 'turnEnd', actor, target: actor, kind: 'expire', detail: '状态来源结束：' + t.condition + ' · ' + actor + ' · ' + t.ruleId });
            }
        }
}
export function ruleDemoProgram() {
    return { schema: 1, rules: [
            { id: 'mist-sigil', name: '雾纹警戒线', trigger: { type: 'enterCell', cell: { x: 3, y: 3 } }, side: 'hero', target: 'actor', repeat: 'once', test: { type: 'save', ability: 'dexterity', dc: 13 }, onSuccess: [], onFailure: [{ type: 'damage', damageType: 'force', dice: { count: 1, sides: 4, bonus: 0 } }, { type: 'condition', condition: 'restrained', targetTurnEnds: 1 }] },
            { id: 'training-focus', name: '训练专注', trigger: { type: 'use' }, side: 'hero', target: 'actor', repeat: 'once', test: { type: 'check', ability: 'wisdom', dc: 10 }, cost: [{ type: 'action', kind: 'bonus' }], onSuccess: [{ type: 'heal', dice: { count: 1, sides: 4, bonus: 0 } }], onFailure: [] },
            { id: 'mist-pulse', name: '雾脉冲', trigger: { type: 'use' }, side: 'enemy', target: 'adjacentEnemy', repeat: 'once', test: { type: 'save', ability: 'constitution', dc: 11 }, cost: [{ type: 'action', kind: 'action' }], onSuccess: [], onFailure: [{ type: 'damage', damageType: 'poison', dice: { count: 1, sides: 4, bonus: 0 } }, { type: 'condition', condition: 'poisoned', targetTurnEnds: 1 }] }
        ] };
}
