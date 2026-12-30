import { validateMonsterActions, validateActionState, newActionState, availableMonsterActions, rechargeMonster, useMonsterAction } from './monsters.js';
import { advanceAdventure, evaluateAdventure } from './modules.js';
import { validateTactics, adjacent, tickFocus, clearTactics, endFocus } from './tactics.js';
import { castSpell } from './spells.js';
import { applyPlay, randomDie } from './play.js';
import { validateProgram, validateRuleState, validateRuleProfile, createRuleState, resolveRuleEvent, expireTargetTurn, effectiveSpeed, attackMode, availableRules, ruleDemoProgram } from './effects.js';
const int = (v, l, h) => Number.isSafeInteger(v) && v >= l && v <= h;
const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const str = (x) => typeof x === 'string' && x.length > 0 && x.length <= 160;
const exact = (x, keys) => obj(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k));
function need(v, m) { if (!v)
    throw Error(m); }
const key = (c) => c.x + ',' + c.y;
const same = (a, b) => a.x === b.x && a.y === b.y;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
function validCell(p, g) { return exact(p, ['x', 'y']) && int(p.x, 0, g.width - 1) && int(p.y, 0, g.height - 1); }
function validAttack(p) { return exact(p, ['bonus', 'count', 'sides', 'damageBonus']) && int(p.bonus, -20, 40) && int(p.count, 1, 20) && [4, 6, 8, 10, 12, 20].includes(p.sides) && int(p.damageBonus, -20, 40); }
function validateGrid(g) {
    need(obj(g) && str(g.id) && str(g.title) && int(g.width, 2, 40) && int(g.height, 2, 40) && g.feetPerCell === 5 && Array.isArray(g.blocked) && g.blocked.length <= 1600, '地图格式无效');
    need(g.blocked.every((p) => validCell(p, g)) && new Set(g.blocked.map(key)).size === g.blocked.length, '阻挡格无效');
}
function turn(c) { const b = c.play?.combat; need(b, '没有进行中的战斗'); return b.order[b.index].id; }
function hp(c, id) { return c.play?.combat?.enemies.find(e => e.id === id)?.hp ?? c.characters.find(h => h.id === id)?.currentHP ?? null; }
function verifyToken(t, g) { return obj(t) && str(t.id) && str(t.name) && ['hero', 'enemy'].includes(t.side) && validCell(t.cell, g) && !g.blocked.some(x => same(x, t.cell)) && int(t.speed, 0, 120) && validAttack(t.attack) && int(t.maxHP, 1, 9999) && int(t.hp, 0, t.maxHP); }
export function validateVtt(c) {
    const v = c.vtt;
    if (v === undefined)
        return;
    need(obj(v) && v.schema === 1 && str(v.id) && int(v.seq, 0, 100000) && ['active', 'victory', 'defeat', 'aborted'].includes(v.status) && str(v.turn) && int(v.used, 0, 120) && Array.isArray(v.tokens) && v.tokens.length >= 2 && v.tokens.length <= 51 && Array.isArray(v.log) && v.log.length <= 10000 && v.log.every(x => typeof x === 'string' && x.length <= 2000), 'VTT 存档无效');
    validateGrid(v.grid);
    need(v.tokens.every(t => verifyToken(t, v.grid)) && new Set(v.tokens.map(t => t.id)).size === v.tokens.length && new Set(v.tokens.filter(t => t.hp > 0).map(t => key(t.cell))).size === v.tokens.filter(t => t.hp > 0).length, '棋子位置或属性无效');
    need(v.tokens.filter(t => t.side === 'hero').length === 1 && v.tokens.some(t => t.side === 'enemy') && v.tokens.some(t => t.id === v.turn), '遭遇参照无效');
    for (const t of v.tokens) {
        if (t.ruleProfile !== undefined)
            validateRuleProfile(t.ruleProfile);
        if (t.actions !== undefined) {
            need(t.side === 'enemy', '英雄不可载入怪物行动');
            validateActionState(t.actions, t.actionState);
        }
        else
            need(t.actionState === undefined, '孤立怪物行动资源');
    }
    if (v.rules !== undefined)
        validateRuleState(v.rules, v.grid, new Set(v.tokens.map(t => t.id)));
    validateTactics(c);
    if (v.status === 'active') {
        const b = c.play?.combat;
        need(b && turn(c) === v.turn && b.order.length === v.tokens.length && b.order.every(t => v.tokens.some(x => x.id === t.id)), '棋盘与战斗回合不同步');
        for (const t of v.tokens)
            need(hp(c, t.id) === t.hp && (t.side === 'hero' ? c.characters.some(h => h.id === t.id) : b.enemies.some(e => e.id === t.id)), '棋盘与战斗生命值不同步');
        need(v.used <= (v.tokens.find(t => t.id === v.turn)?.speed ?? 0), '移动预算无效');
    }
}
export function demoSpec(heroId) { return { grid: { id: 'riverglass-workshop', title: '荒弃工坊 · 原创训练遭遇', width: 10, height: 8, feetPerCell: 5, blocked: [{ x: 4, y: 0 }, { x: 4, y: 1 }, { x: 4, y: 2 }, { x: 4, y: 4 }, { x: 4, y: 5 }, { x: 4, y: 6 }] }, heroes: [{ id: heroId, cell: { x: 1, y: 3 } }], enemies: [{ name: '失控木偶', hp: 9, ac: 12, initiative: 0, cell: { x: 7, y: 3 }, speed: 20, attack: { bonus: 3, count: 1, sides: 4, damageBonus: 1 } }] }; }
export function ruleDemoSpec(heroId) { const s = demoSpec(heroId); s.grid.id = 'rule-training'; s.grid.title = '雾纹工坊 · 规则训练遭遇'; s.rules = ruleDemoProgram(); return s; }
export function spellDemoSpec(heroId) {
    const spec = demoSpec(heroId);
    spec.grid.id = 'spell-training';
    spec.grid.title = '晶焰试炼 · 法术训练遭遇';
    spec.grid.blocked = [];
    const vals = { strength: 0, dexterity: 0, constitution: 0, intelligence: 0, wisdom: 0, charisma: 0 };
    const enemy = (name, cell, defenses) => ({ name, cell, hp: 24, ac: 12, initiative: 0, speed: 20, attack: { bonus: 3, count: 1, sides: 4, damageBonus: 1 }, ruleProfile: { checks: { ...vals }, saves: { ...vals }, ...(defenses ? { defenses } : {}) } });
    spec.enemies = [enemy('普通晶像', { x: 3, y: 3 }, undefined), enemy('耐火晶像', { x: 3, y: 4 }, { resistances: ['fire'], immunities: [], vulnerabilities: [] }), enemy('远处晶像', { x: 7, y: 6 }, undefined)];
    return spec;
}
export function tacticsDemoSpec(heroId) { const s = spellDemoSpec(heroId); s.grid.id = "tactics-training"; s.grid.title = "银辉工坊 · 专注与反应训练"; s.enemies[0].cell = { x: 2, y: 3 }; s.opportunity = true; return s; }
export function beginEncounter(c, spec, snaps, roll = randomDie) {
    need(!c.play?.combat && c.vtt?.status !== 'active', '已有战斗');
    validateGrid(spec.grid);
    if (spec.rules)
        validateProgram(spec.rules, spec.grid);
    for (const e of spec.enemies) {
        if (e.ruleProfile !== undefined)
            validateRuleProfile(e.ruleProfile);
        if (e.actions !== undefined)
            validateMonsterActions(e.actions);
    }
    need(Array.isArray(spec.heroes) && spec.heroes.length === 1 && Array.isArray(spec.enemies) && spec.enemies.length >= 1 && spec.enemies.length <= 20, 'P7 暂支持单英雄与 1–20 个敌人');
    const h = c.characters.find(h => h.id === spec.heroes[0].id), s = h && snaps[h.id];
    need(h && h.engine === 'wasm' && s && s.level === h.build.levels.length && int(s.speed?.walk, 5, 120) && int(s.proficiency_bonus, 2, 6) && int(s.abilities?.[0]?.modifier, -5, 10) && int(s.hit_points, 1, 9999), '需要有效 WASM 角色快照（先完成种族选择，使步行速度大于零）');
    need(spec.enemies.every(e => obj(e) && str(e.name) && int(e.hp, 1, 9999) && int(e.ac, 1, 40) && int(e.initiative, -20, 40) && int(e.speed, 0, 120) && validCell(e.cell, spec.grid) && validAttack(e.attack)), '敌人模板无效');
    const cells = [spec.heroes[0].cell, ...spec.enemies.map(e => e.cell)];
    need(cells.every(p => validCell(p, spec.grid) && !spec.grid.blocked.some(b => same(b, p))) && new Set(cells.map(key)).size === cells.length, '起始位置无效');
    const n = applyPlay(c, { type: 'start', heroes: [h.id], enemies: spec.enemies.map(({ name, hp, ac, initiative }) => ({ name, hp, ac, initiative })) }, snaps, roll);
    const b = n.play.combat;
    const mod = s.abilities[0].modifier;
    // Explicit training weapon profile, not auto equip: assumed proficient, 1d6 + STR.
    const tokens = [{ id: h.id, name: h.name, side: 'hero', cell: spec.heroes[0].cell, speed: s.speed.walk, attack: { bonus: mod + s.proficiency_bonus, count: 1, sides: 6, damageBonus: mod }, hp: h.currentHP, maxHP: s.hit_points }, ...b.enemies.map((e, i) => ({ id: e.id, name: e.name, side: 'enemy', cell: spec.enemies[i].cell, speed: spec.enemies[i].speed, attack: spec.enemies[i].attack, hp: e.hp, maxHP: e.maxHP, ...(spec.enemies[i].ruleProfile ? { ruleProfile: spec.enemies[i].ruleProfile } : {}), ...(spec.enemies[i].actions ? { actions: spec.enemies[i].actions, actionState: newActionState(spec.enemies[i].actions) } : {}) }))];
    n.vtt = { schema: 1, id: crypto.randomUUID(), seq: 0, grid: structuredClone(spec.grid), tokens: structuredClone(tokens), used: 0, status: 'active', turn: turn(n), log: ['开始遭遇；训练武器已明确指定（1d6+力量，假定熟练）。'], ...(spec.opportunity === true ? { tactics: { schema: 1, opportunity: true } } : {}) };
    if (spec.rules) {
        n.vtt.rules = createRuleState(spec.rules, n.vtt.grid);
        let started = resolveRuleEvent(n, { type: 'turnStart', actor: turn(n) }, snaps, roll);
        started = settle(started, snaps, roll);
        validateVtt(started);
        return started;
    }
    validateVtt(n);
    return n;
}
// Four-direction shortest path; blocked terrain and occupied living cells are impassable.
export function path(v, actor, to) {
    const a = v.tokens.find(t => t.id === actor);
    if (!a || !validCell(to, v.grid))
        return null;
    const blocked = new Set([...v.grid.blocked.map(key), ...v.tokens.filter(t => t.id !== actor && t.hp > 0).map(t => key(t.cell))]);
    if (blocked.has(key(to)))
        return null;
    const pending = [a.cell], prev = new Map([[key(a.cell), null]]);
    for (let i = 0; i < pending.length; i++) {
        const p = pending[i];
        if (same(p, to)) {
            const out = [];
            let cur = p;
            while (cur) {
                out.unshift(cur);
                cur = prev.get(key(cur)) ?? null;
            }
            return out;
        }
        for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
            const q = { x: p.x + dx, y: p.y + dy }, k = key(q);
            if (validCell(q, v.grid) && !blocked.has(k) && !prev.has(k)) {
                prev.set(k, p);
                pending.push(q);
            }
        }
    }
    return null;
}
export function envelope(c, command) { need(c.vtt, '没有棋盘'); return { protocol: 'farlanders-vtt/1', campaignId: c.id, revision: c.revision, encounterId: c.vtt.id, seq: c.vtt.seq, command }; }
export function parseEnvelope(c, raw) {
    let p = raw;
    if (typeof raw === 'string') {
        need(raw.length <= 4096, '命令过大');
        let s = raw.trim();
        if (s.startsWith('```'))
            s = s.replace(/^```(?:json)?\s*\n/, '').replace(/\n```$/, '');
        try {
            p = JSON.parse(s);
        }
        catch {
            throw Error('命令不是 JSON');
        }
    }
    const v = c.vtt;
    need(v?.status === 'active', '没有进行中的地图遭遇');
    need(exact(p, ['protocol', 'campaignId', 'revision', 'encounterId', 'seq', 'command']) && p.protocol === 'farlanders-vtt/1' && p.campaignId === c.id && p.revision === c.revision && p.encounterId === v.id && p.seq === v.seq, '命令过期、跨战役或协议不匹配');
    const a = p.command;
    need(obj(a) && str(a.actor), '命令无效');
    if (a.type === 'move')
        need(exact(a, ['type', 'actor', 'to']) && validCell(a.to, v.grid), '移动命令无效');
    else if (a.type === 'attack')
        need(exact(a, ['type', 'actor', 'target']) && str(a.target), '攻击命令无效');
    else if (a.type === 'castSpell')
        need(exact(a, ['type', 'actor', 'spellId', 'castingClass', 'pool', 'slotLevel', 'aim']) && str(a.spellId) && str(a.castingClass) && ['none', 'standard', 'pact'].includes(a.pool) && int(a.slotLevel, 0, 9) && validCell(a.aim, v.grid), '施法命令无效');
    else if (a.type === 'monsterAction')
        need(exact(a, ['type', 'actor', 'actionId', 'target']) && str(a.actionId) && str(a.target), '怪物行动命令无效');
    else if (a.type === 'react')
        need(exact(a, ['type', 'actor', 'accept']) && typeof a.accept === 'boolean', '反应命令无效');
    else if (a.type === 'disengage')
        need(exact(a, ['type', 'actor']), '撤离命令无效');
    else if (a.type === 'endFocus')
        need(exact(a, ['type', 'actor']), '解除专注命令无效');
    else if (a.type === 'useRule')
        need(exact(a, ['type', 'actor', 'ruleId', 'target']) && str(a.ruleId) && str(a.target), '规则行动无效');
    else
        need(a.type === 'endTurn' && exact(a, ['type', 'actor']), '动作未授权');
    return p;
}
// Synchronize canonical play HP and terminate before advancing any dead actor.
function finish(c, snaps, roll) {
    const w = c.vtt;
    for (const t of w.tokens) {
        const v = hp(c, t.id);
        need(v !== null, '战斗数据缺失');
        t.hp = v;
    }
    const outcome = w.tokens.every(x => x.side !== 'hero' || x.hp === 0) ? 'defeat' : w.tokens.every(x => x.side !== 'enemy' || x.hp === 0) ? 'victory' : null;
    if (!outcome)
        return c;
    clearTactics(c, '遭遇结束');
    w.status = outcome;
    w.log.push(outcome === 'victory' ? '遭遇胜利' : '英雄失去行动能力；停止本实验遭遇（死亡豁免仍由原战斗面板人工处理）');
    if (outcome === 'victory' && c.adventure && w.grid.id.startsWith('module:')) {
        const p = evaluateAdventure(c.adventure), scene = c.adventure.definition.scenes.find(x => x.id === p.sceneId), mapId = w.grid.id.slice(7), choice = scene?.choices.find(x => x.requiresVictory === mapId);
        if (choice) {
            c.adventure = advanceAdventure(c.adventure, choice.id, mapId);
            w.log.push('模组胜利结算：' + choice.result);
        }
    }
    return applyPlay(c, { type: 'end' }, snaps, roll);
}
function advance(c, snaps, roll) {
    let n = c;
    for (let i = 0; i < 51; i++) {
        n = applyPlay(n, { type: 'next' }, snaps, roll);
        const w = n.vtt;
        w.used = 0;
        w.turn = turn(n);
        w.log.push(n.play.events.at(-1).text);
        if (hp(n, w.turn) === 0)
            continue;
        tickFocus(n, w.turn);
        rechargeMonster(n, w.turn, roll);
        n = resolveRuleEvent(n, { type: 'turnStart', actor: w.turn }, snaps, roll);
        n = finish(n, snaps, roll);
        if (n.vtt.status !== 'active' || hp(n, n.vtt.turn) > 0)
            return n;
    }
    throw Error('没有可行动的单位');
}
function settle(c, snaps, roll) {
    const n = finish(c, snaps, roll);
    return n.vtt.status === 'active' && hp(n, n.vtt.turn) === 0 ? advance(n, snaps, roll) : n;
}
// A pending movement stores the already-validated remaining route, not an AI result.
function moveSteps(c, actor, steps, snaps, roll, skipFirst = false) {
    let n = c;
    const before = c.vtt.used;
    for (const [i, cell] of steps.entries()) {
        const w = n.vtt, t = w.tokens.find(x => x.id === actor);
        if (hp(n, actor) === 0 || w.used + 5 > effectiveSpeed(n, actor))
            break;
        const h = w.tokens.find(x => x.side === 'hero' && x.hp > 0);
        if (!(skipFirst && i === 0) && w.tactics?.opportunity && !n.play.combat.disengaged && t.side === 'enemy' && h && adjacent(t.cell, h.cell) && !adjacent(cell, h.cell) && !n.play.combat.reactionUsed.includes(h.id)) {
            w.tactics.pending = { mover: actor, reactor: h.id, route: structuredClone(steps.slice(i)) };
            w.log.push('移动暂停：' + h.name + ' 可对 ' + t.name + ' 发动借机攻击');
            break;
        }
        t.cell = structuredClone(cell);
        w.used += 5;
        n = resolveRuleEvent(n, { type: 'enterCell', actor, cell }, snaps, roll);
    }
    const w = n.vtt, actual = w.tokens.find(x => x.id === actor);
    w.log.push(actual.name + ' 移动 ' + (w.used - before) + ' 尺至 ' + key(actual.cell));
    return n;
}
export function applyVtt(c, raw, role, snaps, roll = randomDie) {
    validateVtt(c);
    const req = parseEnvelope(c, raw), a = req.command, v = c.vtt, t = v.tokens.find(x => x.id === a.actor);
    need(t && t.hp > 0, '单位无法行动');
    const pending = v.tactics?.pending;
    if (pending) {
        need(a.type === 'react' && role === 'player' && a.actor === pending.reactor, '先处理待定借机攻击');
    }
    else if (a.type === 'endFocus') {
        need(role === 'player' && t.side === 'hero' && v.tactics?.focus?.caster === t.id, '没有可主动解除的专注');
    }
    else {
        need(a.type !== 'react' && t.id === v.turn, '不是存活单位的当前回合');
        need((role === 'player' && t.side === 'hero') || (role === 'dm' && t.side === 'enemy'), '角色操作权限不匹配');
    }
    let n = structuredClone(c);
    if (a.type === 'react') {
        need(pending, '没有待处理反应');
        delete n.vtt.tactics.pending;
        if (a.accept) {
            n = applyPlay(n, { type: 'attack', actor: t.id, target: pending.mover, mode: attackMode(n, t.id, pending.mover), ...t.attack, reaction: true }, snaps, roll);
            n.vtt.log.push(n.play.events.at(-1).text);
        }
        else
            n.vtt.log.push(t.name + ' 放弃借机攻击');
        if (hp(n, pending.mover) > 0)
            n = moveSteps(n, pending.mover, pending.route, snaps, roll, true);
    }
    else if (a.type === 'endFocus')
        endFocus(n, '主动解除');
    else if (a.type === 'disengage') {
        need(v.tactics?.opportunity, '未启用撤离实验');
        n = applyPlay(n, { type: 'disengage', actor: t.id }, snaps, roll);
        n.vtt.log.push(n.play.events.at(-1).text);
    }
    else if (a.type === 'move') {
        const route = path(v, t.id, a.to);
        need(route && route.length > 1, '路线不存在或无需移动');
        const cost = (route.length - 1) * 5;
        need(v.used + cost <= effectiveSpeed(c, t.id), '超过本回合剩余移动或受到束缚');
        n = moveSteps(n, t.id, route.slice(1), snaps, roll);
    }
    else if (a.type === 'monsterAction') {
        need(role === 'dm', '仅敌人可用怪物行动');
        n = useMonsterAction(n, t.id, a.actionId, a.target, snaps, roll);
    }
    else if (a.type === 'attack') {
        need(!t.actions, '使用已声明的怪物行动');
        const target = v.tokens.find(x => x.id === a.target);
        need(target && target.side !== t.side && target.hp > 0 && dist(t.cell, target.cell) === 1, '近战目标无效或超出 5 尺');
        n = applyPlay(n, { type: 'attack', actor: t.id, target: target.id, mode: attackMode(n, t.id, target.id), ...t.attack }, snaps, roll);
        n.vtt.log.push(n.play.events.at(-1).text);
    }
    else if (a.type === 'castSpell') {
        need(role === 'player', '敌人施法尚未实现');
        n = castSpell(n, a, snaps, roll);
    }
    else if (a.type === 'useRule') {
        need(v.rules, '没有本地规则程序');
        n = resolveRuleEvent(n, { type: 'use', actor: t.id, ruleId: a.ruleId, target: a.target }, snaps, roll);
    }
    else {
        expireTargetTurn(n, t.id);
        n = resolveRuleEvent(n, { type: 'turnEnd', actor: t.id }, snaps, roll);
        n = finish(n, snaps, roll);
        if (n.vtt.status === 'active')
            n = advance(n, snaps, roll);
    }
    if (n.vtt.status === 'active')
        n = settle(n, snaps, roll);
    n.vtt.seq++;
    validateVtt(n);
    return n;
}
export function abortEncounter(c, snaps) { validateVtt(c); need(c.vtt?.status === 'active', '没有进行中的遭遇'); const n = applyPlay(c, { type: 'end' }, snaps); clearTactics(n, '中止遭遇'); n.vtt.status = 'aborted'; n.vtt.seq++; n.vtt.log.push('用户中止遭遇'); validateVtt(n); return n; }
export function boardSnapshot(c) { validateVtt(c); need(c.vtt, '没有棋盘'); const { id, seq, grid, tokens, status, turn: active, used } = c.vtt; return { protocol: 'farlanders-board/1', campaignId: c.id, revision: c.revision, encounterId: id, seq, grid: structuredClone(grid), tokens: tokens.map(({ id, name, side, cell, hp, maxHP, speed }) => ({ id, name, side, cell, hp, maxHP, speed: effectiveSpeed(c, id) })), status, active, used, ...(c.vtt.rules ? { conditions: [...new Map(c.vtt.rules.statuses.slice().sort((a, b) => a.remaining - b.remaining).map(({ target, condition, remaining }) => [target + '\0' + condition, { target, condition, remaining }])).values()], availableRules: availableRules(c, active) } : {}), ...(c.vtt.tactics ? { tactics: structuredClone(c.vtt.tactics) } : {}), ...(c.vtt.tactics?.opportunity ? { disengaged: c.play?.combat?.disengaged ?? false } : {}), ...(c.vtt.tokens.some(t => t.actions) ? { monsterActions: availableMonsterActions(c, active), declaredMonsterActions: !!tokens.find(t => t.id === active)?.actions } : {}), acted: c.play?.combat?.action ?? false }; }
export function dmBoardPrompt(c) { const b = boardSnapshot(c); need(!c.vtt?.tactics?.pending, '等待玩家处理借机攻击'); need(b.status === 'active' && b.tokens.find(t => t.id === b.active)?.side === 'enemy', '只有敌人回合可请求 AI'); return '扮演敌人；仅提出一个动作，不自己掷骰、修改HP或编造结果。四方向移动，每格5尺，不能穿越墙和活棋子。攻击仅相邻敌对棋子。只输出以下同结构JSON（保留标识与版本），command 为 move {type,actor,to:{x,y}} / attack {type,actor,target} / endTurn {type,actor}。' + (b.declaredMonsterActions ? ' 当前敌人仅能使用 monsterAction {type,actor,actionId,target}，从 monsterActions 列表选择，不使用 attack。' : '') + (c.vtt?.tactics?.opportunity ? ' 撤离可用 disengage {type,actor}，消耗主要动作后移动不会触发英雄借机攻击。' : '') + (c.vtt?.rules ? '或 useRule {type,actor,ruleId,target}，仅允许战况 availableRules 中的标识；不能传规则定义、骰值或结果。' : '') + '\n战况：' + JSON.stringify(b) + '\n响应模板：' + JSON.stringify(envelope(c, { type: 'endTurn', actor: b.active })); }
// Local deterministic tactical policy; never presented as an LLM.
export function localOpponentCommand(c) {
    const v = c.vtt;
    need(v.status === 'active' && !v.tactics?.pending, '等待玩家处理反应');
    const t = v.tokens.find(x => x.id === v.turn), h = v.tokens.find(x => x.side === 'hero' && x.hp > 0);
    need(t.side === 'enemy' && h, '不是敌人回合');
    const end = { type: 'endTurn', actor: t.id };
    if (c.play?.combat?.action)
        return end;
    const action = availableMonsterActions(c, t.id)[0];
    if (action)
        return { type: 'monsterAction', actor: t.id, actionId: action.id, target: action.targets[0] };
    if (!t.actions && adjacent(t.cell, h.cell))
        return { type: 'attack', actor: t.id, target: h.id };
    const moves = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => path(v, t.id, { x: h.cell.x + dx, y: h.cell.y + dy })).filter((r) => !!r && r.length > 1).sort((a, b) => a.length - b.length);
    const steps = Math.min(Math.floor(Math.max(0, effectiveSpeed(c, t.id) - v.used) / 5), (moves[0]?.length ?? 1) - 1);
    return steps > 0 ? { type: 'move', actor: t.id, to: moves[0][steps] } : end;
}
