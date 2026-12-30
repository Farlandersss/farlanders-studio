import { validateMonsterActions } from './monsters.js';
import { validateReceipts } from './rule-compiler.js';
import { validRuleRef } from './rule-library.js';
import { validateProgram, validateRuleProfile } from './effects.js';
const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v, n) => typeof v === 'string' && v.trim().length > 0 && v.length <= n;
const id = (v) => typeof v === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(v) && !['constructor', 'prototype'].includes(v);
const int = (v, a, b) => Number.isSafeInteger(v) && v >= a && v <= b;
const key = (p) => p.x + ',' + p.y;
const exact = (v, keys, optional = []) => obj(v) && keys.every(k => Object.hasOwn(v, k)) && Object.keys(v).every(k => keys.includes(k) || optional.includes(k));
function ck(v, s) { if (!v)
    throw Error(s); }
function validSource(v) { return exact(v, ['document', 'page', 'note']) && str(v.document, 160) && int(v.page, 1, 10000) && typeof v.note === 'string' && v.note.length <= 400; }
function source(v) { ck(v === undefined || validSource(v), '来源页码或备注无效'); }
function ids(list, kind) { const a = new Set(); for (const v of list) {
    ck(obj(v) && id(v.id) && !a.has(v.id), kind + ' ID 无效或重复');
    a.add(v.id);
} return a; }
function validCell(p, m) { return exact(p, ['x', 'y']) && int(p.x, 0, m.width - 1) && int(p.y, 0, m.height - 1); }
export function rasterUrl(r) { return 'data:' + r.mime + ';base64,' + r.base64; }
export function validateRaster(r) {
    ck(exact(r, ['mime', 'base64', 'pixelWidth', 'pixelHeight'], ['source']) && ['image/png', 'image/jpeg'].includes(r.mime) && int(r.pixelWidth, 1, 4096) && int(r.pixelHeight, 1, 4096) && r.pixelWidth * r.pixelHeight <= 8000000, '地图图像格式/尺寸无效');
    ck(typeof r.base64 === 'string' && r.base64.length > 0 && r.base64.length <= 1000000 && r.base64.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(r.base64), '图像数据无效或超过 750 KB');
    const bytes = atob(r.base64);
    if (r.mime === 'image/png') {
        ck(bytes.length >= 24 && bytes.slice(0, 8) === '\x89PNG\r\n\x1a\n' && bytes.slice(12, 16) === 'IHDR', 'PNG 签名无效');
        const u = (n) => ((bytes.charCodeAt(n) * 16777216) + (bytes.charCodeAt(n + 1) << 16) + (bytes.charCodeAt(n + 2) << 8) + bytes.charCodeAt(n + 3));
        ck(u(16) === r.pixelWidth && u(20) === r.pixelHeight, 'PNG 声明尺寸不符');
    }
    else {
        ck(bytes.length >= 4 && bytes.charCodeAt(0) === 255 && bytes.charCodeAt(1) === 216 && bytes.charCodeAt(bytes.length - 2) === 255 && bytes.charCodeAt(bytes.length - 1) === 217, 'JPEG 签名无效');
        // Parse SOF dimensions to prevent false dimensions/decompression abuse.
        let n = 2, found = false;
        while (n + 4 < bytes.length) {
            if (bytes.charCodeAt(n++) !== 255)
                break;
            let mark = bytes.charCodeAt(n++);
            while (mark === 255)
                mark = bytes.charCodeAt(n++);
            if (mark === 218 || mark === 217)
                break;
            const len = bytes.charCodeAt(n) * 256 + bytes.charCodeAt(n + 1);
            if (len < 2 || n + len > bytes.length)
                break;
            if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(mark)) {
                ck(len >= 8 && bytes.charCodeAt(n + 3) * 256 + bytes.charCodeAt(n + 4) === r.pixelHeight && bytes.charCodeAt(n + 5) * 256 + bytes.charCodeAt(n + 6) === r.pixelWidth, 'JPEG 声明尺寸不符');
                found = true;
                break;
            }
            n += len;
        }
        ck(found, 'JPEG 缺少尺寸');
    }
    source(r.source);
}
export function validateCartography(c, sceneIds) {
    ck(exact(c, ['maps', 'enemies']) && Array.isArray(c.maps) && c.maps.length <= 30 && Array.isArray(c.enemies) && c.enemies.length <= 100, '战术地图数量/格式无效');
    ids(c.maps, '地图');
    const enemies = ids(c.enemies, '怪物');
    for (const e of c.enemies) {
        ck(exact(e, ['id', 'name', 'hp', 'ac', 'initiative', 'speed', 'attack'], ['source', 'libraryRef', 'ruleProfile', 'actions']) && str(e.name, 160) && int(e.hp, 1, 9999) && int(e.ac, 1, 40) && int(e.initiative, -20, 40) && int(e.speed, 0, 120) && exact(e.attack, ['bonus', 'count', 'sides', 'damageBonus']) && int(e.attack.bonus, -20, 40) && int(e.attack.count, 1, 20) && [4, 6, 8, 10, 12, 20].includes(e.attack.sides) && int(e.attack.damageBonus, -20, 40), '怪物模板无效：' + e.id);
        source(e.source);
        if (e.ruleProfile !== undefined)
            validateRuleProfile(e.ruleProfile);
        if (e.actions !== undefined)
            validateMonsterActions(e.actions);
        ck(e.libraryRef === undefined || validRuleRef(e.libraryRef), '规则库引用无效或版本不兼容');
    }
    let total = 0;
    for (const m of c.maps) {
        ck(exact(m, ['id', 'sceneId', 'title', 'width', 'height', 'feetPerCell', 'blocked', 'heroSpawn', 'enemies'], ['image', 'source', 'rules', 'ruleReviews']) && sceneIds.has(m.sceneId) && str(m.title, 160) && int(m.width, 2, 40) && int(m.height, 2, 40) && m.feetPerCell === 5 && Array.isArray(m.blocked) && m.blocked.length <= 1600 && Array.isArray(m.enemies) && m.enemies.length >= 1 && m.enemies.length <= 20, '地图结构/场景引用无效：' + m.id);
        ck(m.blocked.every((p) => validCell(p, m)) && new Set(m.blocked.map(key)).size === m.blocked.length, '障碍格无效');
        const blocked = new Set(m.blocked.map(key));
        ck(validCell(m.heroSpawn, m) && m.enemies.every((x) => exact(x, ['templateId', 'cell']) && enemies.has(x.templateId) && validCell(x.cell, m)), '出生点或怪物引用无效');
        const positions = [m.heroSpawn, ...m.enemies.map((x) => x.cell)];
        ck(positions.every(p => !blocked.has(key(p))) && new Set(positions.map(key)).size === positions.length, '出生点重叠或在障碍上');
        if (m.image) {
            validateRaster(m.image);
            total += m.image.base64.length;
            ck(total <= 1400000, '模组所有图像合计超过约 1 MB');
            ck(Math.abs(m.image.pixelWidth / m.image.pixelHeight / (m.width / m.height) - 1) <= .05, '地图图像比例与格数不匹配（请先裁切地图）');
        }
        source(m.source);
        if (m.rules !== undefined)
            validateProgram(m.rules, m);
        if (m.ruleReviews !== undefined)
            validateReceipts(m.ruleReviews, m.rules, m);
    }
}
export function sceneMaps(m, sceneId) { return m.cartography?.maps.filter(x => x.sceneId === sceneId) ?? []; }
export function moduleEncounter(m, mapId, sceneId, heroId) {
    ck(m.cartography, '此模组没有战术地图');
    validateCartography(m.cartography, new Set(m.scenes.map(x => x.id)));
    const map = m.cartography.maps.find(x => x.id === mapId && x.sceneId === sceneId);
    ck(map, '地图不属于当前场景');
    const grid = { id: 'module:' + map.id, title: map.title, width: map.width, height: map.height, feetPerCell: 5, blocked: structuredClone(map.blocked) };
    // No raster or private source/page text in AI board snapshot.
    return { grid, ...(map.rules ? { rules: structuredClone(map.rules) } : {}), heroes: [{ id: heroId, cell: structuredClone(map.heroSpawn) }], enemies: map.enemies.map(p => { const e = m.cartography.enemies.find(x => x.id === p.templateId); return { name: e.name, hp: e.hp, ac: e.ac, initiative: e.initiative, speed: e.speed, attack: structuredClone(e.attack), ...(e.ruleProfile ? { ruleProfile: structuredClone(e.ruleProfile) } : {}), ...(e.actions ? { actions: structuredClone(e.actions) } : {}), cell: structuredClone(p.cell) }; }) };
}
