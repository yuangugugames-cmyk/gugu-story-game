import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { TASKS, freshTasks, validTasks, activeStart, recordTask, claimTask, type TaskState } from './tasks';
type Pet = {
    name: string;
    color: string;
    trait: string;
    hp: number;
    max: number;
    hunger: number;
    mood: number;
    bond: number;
    atk: number;
    x: number;
    task: string;
    due: number;
    follow: boolean;
    scene?: number;
};
type Save = {
    coins: number;
    hp: number;
    max: number;
    x: number;
    scene: number;
    mute: boolean;
    bag: Record<string, number>;
    furniture: string[];
    pets: Pet[];
    log: string;
    tasks: TaskState;
    clock: number;
};
const traits = ['活潑', '懶惰', '暴躁', '貪吃', '膽小', '傲嬌'];
const maps = ['屋外院子', '房間'];
const goods: Record<string, {
    price: number;
    food?: number;
    hp?: number;
}> = { 橡果: { price: 12, food: 25 }, 小魚乾: { price: 25, food: 45 }, 麻糬: { price: 40, food: 80 }, 回血藥水: { price: 50, hp: 30 }, 床: { price: 1000 }, 食盆: { price: 200 } };
const clamp = (v: any, min: number, max: number, def: number) => { const n = Number(v); return Math.max(min, Math.min(max, Number.isFinite(n) ? n : def)); };
function fresh(): Save { return { coins: 500, hp: 100, max: 100, x: 430, scene: 0, mute: false, bag: { 橡果: 3, 小魚乾: 1, 回血藥水: 1 }, furniture: [], pets: [{ name: '灰咕咕', color: '#a1a3b1', trait: traits[Math.floor(Math.random() * 6)], hp: 100, max: 100, hunger: 80, mood: 70, bond: 20, atk: 12, x: 350, task: '待機', due: 0, follow: false, scene: 1 }, { name: '藍咕咕', color: '#71b9e5', trait: traits[Math.floor(Math.random() * 6)], hp: 100, max: 100, hunger: 80, mood: 70, bond: 20, atk: 12, x: 390, task: '待機', due: 0, follow: false, scene: 1 }], log: '歡迎來到咕咕物語！', tasks: freshTasks(), clock: 0.08 }; }
function load(): Save { try {
    const raw = JSON.parse(localStorage.getItem('gugu-save-v1') || 'null');
    if (!raw)
        return fresh();
    delete raw.equip;
    const d = fresh();
    const oldBeds = (raw.bag?.小床 || 0) + (raw.furniture?.filter((f: string) => f === '小床').length || 0);
    const bag = { ...raw.bag };
    delete bag.小床;
    const pets = Array.isArray(raw.pets) && raw.pets.length === 2 ? raw.pets : d.pets;
    return { ...d, ...raw, scene: raw.scene === 2 ? 1 : clamp(raw.scene, 0, 1, 0), coins: Math.max(0, Math.floor(Number(raw.coins) || 0) + oldBeds * 100), hp: clamp(raw.hp, 0, raw.max || 100, 100), max: Math.max(1, Number(raw.max) || 100), x: clamp(raw.x, 0, 1200, 430), clock: clamp(raw.clock, 0, 1, 0.08), pets: pets.map((p: any, i: number) => ({ ...d.pets[i], ...p, task: p.task === '打工' ? '待機' : p.task, max: Math.max(1, Number(p.max) || 100), hp: clamp(p.hp, 0, p.max || 100, 100), hunger: clamp(p.hunger, 0, 100, 80), mood: clamp(p.mood, 0, 100, 70), bond: clamp(p.bond, 0, 100, 20), x: clamp(p.x, 0, 1200, 350 + i * 40), follow: !!p.follow, scene: p.scene === 0 ? 0 : 1 })), bag: raw.bag ? Object.fromEntries(Object.entries(bag).filter(([k]) => !['木劍', '小草帽', '蝴蝶結'].includes(k))) : d.bag, furniture: (raw.furniture || []).filter((f: string) => f === '床' || f === '食盆'), tasks: validTasks(raw.tasks) };
}
catch {
    return fresh();
} }
function App() {
    const [s, setS] = useState<Save>(load), [modal, setModal] = useState(''), [selected, setSelected] = useState(0), [bubble, setBubble] = useState('');
    const canvas = useRef<HTMLCanvasElement>(null), keys = useRef<Record<string, boolean>>({}), fx = useRef<any[]>([]), current = useRef(s), playerSleep = useRef(false), sleepStarted = useRef(0), sleepTimers = useRef<number[]>([]), hungryTalk = useRef<Record<number, number>>({}), eating = useRef<Record<number, boolean>>({});
    current.current = s;
    const update = (fn: (n: Save) => void) => setS(old => { const n = structuredClone(old); fn(n); n.coins = Math.max(0, Math.floor(Number(n.coins) || 0)); n.hp = clamp(n.hp, 0, n.max, 100); n.x = clamp(n.x, 0, 1200, 430); n.scene = clamp(n.scene, 0, 1, 0); n.clock = ((Number(n.clock) || 0) % 1 + 1) % 1; n.pets.forEach(p => { p.max = Math.max(1, Number(p.max) || 100); p.hp = clamp(p.hp, 0, p.max, p.max); p.hunger = clamp(p.hunger, 0, 100, 80); p.mood = clamp(p.mood, 0, 100, 70); p.bond = clamp(p.bond, 0, 100, 20); p.atk = Math.max(1, Number(p.atk) || 12); p.x = clamp(p.x, 0, 1200, 350); }); return n; });
    const sound = (freq = 500) => { if (current.current.mute)
        return; try {
        const C = (window as any).AudioContext || (window as any).webkitAudioContext;
        const a = new C(), o = a.createOscillator(), g = a.createGain();
        o.type = 'square';
        o.frequency.value = freq;
        g.gain.setValueAtTime(.05, a.currentTime);
        g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .12);
        o.connect(g);
        g.connect(a.destination);
        o.start();
        o.stop(a.currentTime + .12);
    }
    catch { } };
    const say = (t: string) => { update(n => n.log = t); setBubble(t); window.setTimeout(() => setBubble(''), 2200); };
    const taskEvent = (n: Save, event: string) => recordTask(n.tasks, event);
    useEffect(() => { localStorage.setItem('gugu-save-v1', JSON.stringify(s)); }, [s]);
    const night = (clock: number) => clock >= 16 / 24 || clock < 1 / 24;
    const BED_SLOTS = [440, 510];
    const BOWL_X = 100;
    const atBed = (p: Pet, i: number) => p.task === '睡覺' && Math.abs(p.x - BED_SLOTS[i]) < 2;
    const wakePlayer = () => { if (!playerSleep.current)
        return; playerSleep.current = false; sleepTimers.current.forEach(clearTimeout); sleepTimers.current = []; };
    const startSleep = () => { if (playerSleep.current)
        return; playerSleep.current = true; sleepStarted.current = Date.now(); update(n => { n.x = 476; n.hp += 30; }); sleepTimers.current = [window.setTimeout(() => { update(n => { n.clock = 1 / 24; n.pets.forEach(p => { if (p.task === '睡覺') {
            p.task = '待機';
            p.scene = 1;
        } p.hp += 20; }); }); }, 3500)]; };
    useEffect(() => {
        const down = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); keys.current[k] = true; if (['a', 'd', 'arrowleft', 'arrowright'].includes(k))
            wakePlayer(); if (['arrowleft', 'arrowright'].includes(k))
            e.preventDefault(); if (k === 'e') {
            const i = current.current.pets.findIndex(p => (p.scene ?? 1) === current.current.scene && Math.abs(p.x - current.current.x) < 75);
            if (i >= 0) {
                setSelected(i);
                setModal('互動');
            }
        } };
        const up = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        const timer = window.setInterval(() => {
            const k = keys.current;
            update(n => {
                const speed = k.sprint ? 16 : 8;
                if (!playerSleep.current) {
                    if (k.a || k.arrowleft)
                        n.x -= speed;
                    if (k.d || k.arrowright)
                        n.x += speed;
                }
                if (!playerSleep.current || Date.now() - sleepStarted.current >= 4000)
                    n.clock = (n.clock + 1 / 7200) % 1;
                const isNight = night(n.clock);
                const oldNight = night((n.clock - 1 / 7200 + 1) % 1);
                n.pets.forEach((p, i) => {
                    const slot = BED_SLOTS[i];
                    if (isNight && !oldNight) {
                        p.follow = false;
                        p.task = '睡覺';
                        p.scene = 1;
                    }
                    if (!isNight && oldNight && p.task === '睡覺') {
                        p.task = '待機';
                        p.scene = 1;
                    }
                    if (p.follow && p.hunger < 50 && (!hungryTalk.current[i] || Date.now() - hungryTalk.current[i] > 6000))
                        hungryTalk.current[i] = Date.now();
                    if (p.hunger >= 100)
                        eating.current[i] = false;
                    if (p.hunger < 50 && !p.follow)
                        eating.current[i] = true;
                    if (!isNight && !p.follow && n.furniture.includes('食盆') && Object.keys(n.bag).some(k => k.startsWith('食盆:') && n.bag[k] > 0) && eating.current[i] && p.task === '待機') {
                        p.scene = 1;
                        p.x += clamp(BOWL_X - p.x, -8, 8, 0);
                        if (Math.abs(p.x - BOWL_X) < 9) {
                            const food = Object.keys(n.bag).find(k => k.startsWith('食盆:') && n.bag[k] > 0);
                            if (food) {
                                n.bag[food]--;
                                p.hunger = Math.min(100, p.hunger + (goods[food.slice(3)]?.food || 0));
                                if (p.hunger >= 100)
                                    eating.current[i] = false;
                                taskEvent(n, 'feed');
                            }
                        }
                    }
                    else if (p.task === '睡覺') {
                        p.scene = 1;
                        if (n.furniture.includes('床'))
                            p.x += clamp(slot - p.x, -4, 4, 0);
                    }
                    else if (p.follow) {
                        p.scene = n.scene;
                        const target = n.x - 48 + i * 50;
                        p.x += clamp(target - p.x, -8, 8, 0);
                    }
                    else if (p.task === '巡邏') {
                        p.scene = 0;
                        p.x += Math.sin(Date.now() / 650 + i) * 2.2;
                        p.x = clamp(p.x, 300, 520, 400);
                    }
                    else if (p.scene === 1 && p.task === '待機') {
                        p.x += Math.sin(Date.now() / 850 + i * 2) * (p.trait === '活潑' ? 2.2 : .9);
                    }
                    p.x = clamp(p.x, 0, 1200, 350);
                    p.hunger = Math.max(0, p.hunger - .003);
                    if (p.hunger < 10)
                        p.hp = Math.max(1, p.hp - .15);
                });
            });
        }, 200);
        return () => { clearInterval(timer); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
    }, []);
    useEffect(() => {
        const c = canvas.current;
        if (!c)
            return;
        const ctx = c.getContext('2d');
        if (!ctx)
            return;
        let raf = 0;
        const draw = () => {
            const n = current.current;
            const cam = n.scene === 0 ? clamp(n.x - 320, 0, 560, 0) : 0; // clock 0 = 06:00, .25 = 12:00, .75 = 24:00
            const clock = n.clock;
            const daylight = (1 + Math.cos(2 * Math.PI * (clock - .25))) / 2;
            const skyStops = [{ t: 0, c: [128, 190, 230] }, { t: .25, c: [166, 218, 246] }, { t: .5, c: [224, 187, 169] }, { t: .75, c: [30, 40, 78] }, { t: 1, c: [128, 190, 230] }];
            let idx = skyStops.findIndex((v, i) => i < skyStops.length - 1 && clock >= v.t && clock < skyStops[i + 1].t);
            if (idx < 0)
                idx = skyStops.length - 2;
            const a = skyStops[idx], b = skyStops[idx + 1], q = (clock - a.t) / (b.t - a.t), rgb = a.c.map((v, i) => Math.round(v + (b.c[i] - v) * q));
            const rgbStr = `rgb(${rgb.join(',')})`;
            if (n.scene === 1) {
                ctx.fillStyle = '#d9b98e';
                ctx.fillRect(0, 0, 640, 360);
                ctx.fillStyle = '#f6dfb9';
                ctx.fillRect(18, 18, 604, 270);
                ctx.fillStyle = '#c18b61';
                ctx.fillRect(0, 286, 640, 74);
                ctx.fillStyle = '#9b694d';
                ctx.fillRect(0, 278, 640, 8);
                ctx.fillStyle = '#8a5944';
                ctx.fillRect(60, 55, 520, 12);
                ctx.fillStyle = '#f8e9cd';
                ctx.fillRect(70, 67, 500, 211);
                ctx.fillStyle = '#9a654a';
                ctx.fillRect(115, 95, 112, 92);
                ctx.fillStyle = '#a9d9df';
                ctx.fillRect(123, 103, 96, 76);
                ctx.fillStyle = '#fff0d1';
                ctx.fillRect(169, 103, 5, 76);
                ctx.fillRect(123, 138, 96, 5);
                ctx.fillStyle = '#73503f';
                ctx.fillRect(254, 184, 52, 96);
                ctx.fillStyle = '#b47b54';
                ctx.fillRect(260, 190, 40, 88);
                ctx.fillStyle = '#d9a875';
                ctx.fillRect(265, 195, 30, 78);
                ctx.fillStyle = '#6b4938';
                ctx.fillRect(286, 231, 5, 5);
                ctx.fillStyle = '#a77a55';
                ctx.fillRect(310, 238, 80, 18);
                ctx.fillRect(320, 256, 8, 22);
                ctx.fillRect(372, 256, 8, 22);
                if (n.furniture.includes('床')) {
                    const r = (x: number, y: number, w: number, h: number, col: string) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
                    r(405, 214, 12, 68, '#684538');
                    r(535, 220, 12, 62, '#684538');
                    r(405, 222, 142, 12, '#684538');
                    r(412, 208, 128, 17, '#ad7651');
                    r(416, 211, 120, 14, '#f9e8ca');
                    r(420, 212, 34, 13, '#fff9e8');
                    r(458, 214, 75, 11, '#87b9bb');
                    r(458, 214, 75, 3, '#b9d9ce');
                    r(412, 225, 128, 8, '#684538');
                    r(420, 233, 9, 17, '#684538');
                    r(526, 233, 9, 17, '#684538');
                }
            }
            else {
                ctx.fillStyle = rgbStr;
                ctx.fillRect(0, 0, 640, 360);
                ctx.fillStyle = '#739c61';
                ctx.fillRect(0, 260, 640, 100);
                ctx.fillStyle = '#a9c578';
                ctx.fillRect(0, 258, 640, 7);
                const world = (x: number) => x - cam;
                const houseX = world(330);
                ctx.fillStyle = '#965d50';
                ctx.fillRect(houseX - 90, 90, 180, 165);
                ctx.fillStyle = '#bd8063';
                ctx.fillRect(houseX - 105, 75, 210, 35);
                ctx.fillStyle = '#f1d5a0';
                ctx.fillRect(houseX - 80, 110, 160, 145);
                ctx.fillStyle = '#73503f';
                ctx.fillRect(houseX - 22, 174, 44, 81);
                ctx.fillStyle = '#b47b54';
                ctx.fillRect(houseX - 17, 180, 34, 75);
                ctx.fillStyle = '#d9e9d9';
                ctx.fillRect(houseX - 66, 133, 35, 35);
                ctx.fillStyle = '#fff0d1';
                ctx.fillRect(houseX - 50, 133, 4, 35);
                ctx.fillRect(houseX - 66, 149, 35, 4);
                for (let x = 700; x < 1250; x += 38) {
                    ctx.fillStyle = x % 2 ? '#8bb56e' : '#79a75e';
                    ctx.fillRect(x - cam, 244, 30, 116);
                }
                ctx.fillStyle = '#80513c';
                ctx.fillRect(840 - cam, 270, 170, 62);
                ctx.fillStyle = '#a96f4d';
                ctx.fillRect(848 - cam, 278, 154, 46);
            }
            if (n.scene === 1 && n.furniture.includes('食盆')) {
                const r = (x: number, y: number, w: number, h: number, col: string) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
                r(BOWL_X - 18, 268, 36, 5, '#5b514d');
                r(BOWL_X - 21, 260, 42, 6, '#716763');
                r(BOWL_X - 17, 266, 34, 9, '#8e827b');
                r(BOWL_X - 13, 272, 26, 5, '#a99b8e');
                r(BOWL_X - 16, 262, 32, 3, '#c2b4a5');
                if (Object.keys(n.bag).some(k => k.startsWith('食盆:') && n.bag[k] > 0)) {
                    ctx.fillStyle = '#ffeb87';
                    ctx.beginPath();
                    ctx.moveTo(BOWL_X, 245);
                    ctx.lineTo(BOWL_X + 6, 252);
                    ctx.lineTo(BOWL_X, 259);
                    ctx.lineTo(BOWL_X - 6, 252);
                    ctx.fill();
                }
            }
            const worldToScreen = (x: number) => n.scene === 0 ? x - cam : x;
            const playerX = worldToScreen(n.x), playerLift = n.scene === 1 ? 18 : 0;
            if (n.scene === 1 && playerSleep.current) {
                ctx.fillStyle = '#f1c28d';
                ctx.fillRect(420, 211, 20, 14);
                ctx.fillStyle = '#bd7858';
                ctx.fillRect(440, 211, 48, 14);
                ctx.fillStyle = '#57485a';
                ctx.fillRect(488, 215, 14, 10);
            }
            else {
                ctx.fillStyle = '#f1c28d';
                ctx.fillRect(playerX - 9, 190 + playerLift, 18, 23);
                ctx.fillStyle = '#bd7858';
                ctx.fillRect(playerX - 13, 213 + playerLift, 26, 28);
                ctx.fillStyle = '#57485a';
                ctx.fillRect(playerX - 11, 241 + playerLift, 9, 19);
                ctx.fillRect(playerX + 3, 241 + playerLift, 9, 19);
            }
            n.pets.forEach((p, i) => {
                if ((p.scene ?? 1) !== n.scene)
                    return;
                const px = worldToScreen(p.x), petLift = n.scene === 1 ? 32 : 14, sleep = n.scene === 1 && n.furniture.includes('床') && atBed(p, i);
                ctx.save();
                if (sleep) {
                    ctx.translate(BED_SLOTS[i], 220);
                    ctx.rotate(Math.PI / 2);
                    ctx.fillStyle = p.color;
                    ctx.fillRect(-17, -27, 7, 27);
                    ctx.fillRect(10, -27, 7, 27);
                    ctx.fillRect(-23, -3, 46, 39);
                    ctx.fillStyle = '#eee0c8';
                    ctx.fillRect(-16, 16, 32, 20);
                    ctx.fillStyle = '#222';
                    ctx.fillRect(-10, 8, 7, 2);
                    ctx.fillRect(6, 8, 7, 2);
                    ctx.restore();
                    return;
                }
                ctx.fillStyle = p.color;
                ctx.fillRect(px - 17, 183 + petLift, 7, 27);
                ctx.fillRect(px + 10, 183 + petLift, 7, 27);
                ctx.fillRect(px - 23, 207 + petLift, 46, 39);
                ctx.fillStyle = '#eee0c8';
                ctx.fillRect(px - 16, 226 + petLift, 32, 20);
                ctx.fillStyle = '#34343b';
                ctx.fillRect(px - 10, 218 + petLift, 5, 5);
                ctx.fillRect(px + 6, 218 + petLift, 5, 5);
                ctx.fillStyle = '#5e4339';
                ctx.fillRect(px - 23, 198 + petLift, 46, 4);
                ctx.fillStyle = '#ed7774';
                ctx.fillRect(px - 23, 198 + petLift, 46 * p.hp / p.max, 4);
                ctx.fillStyle = '#fff';
                ctx.fillText(p.name, px - 22, 190 + petLift);
                if (p.follow && p.hunger < 50 && Date.now() - (hungryTalk.current[i] || 0) < 3000) {
                    ctx.font = '10px monospace';
                    ctx.fillText('我餓了，想去吃東西。', px - 45, 178 + petLift);
                }
                ctx.restore();
            });
            fx.current = fx.current.filter(f => f.life-- > 0);
            fx.current.forEach(f => { ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y--); });
            if (n.scene === 1) {
                ctx.fillStyle = `rgba(15,22,48,${(1 - daylight) * 0.48})`;
                ctx.fillRect(0, 0, 640, 360);
            }
            ;
            if (playerSleep.current) {
                const t = Date.now() - sleepStarted.current;
                const alpha = t < 3000 ? 0 : t < 4000 ? 1 - (t - 3000) / 1000 : 0;
                if (alpha > 0) {
                    ctx.fillStyle = `rgba(0,0,0,${alpha})`;
                    ctx.fillRect(0, 0, 640, 360);
                }
            }
            ;
            raf = requestAnimationFrame(draw);
        };
        draw();
        return () => cancelAnimationFrame(raf);
    }, []);
    const choosePet = (i: number) => 
