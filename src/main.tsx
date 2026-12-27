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
    const choosePet = (i: number) => { setSelected(i); setModal('互動'); sound(650); };
    const feed = (name: string) => { const item = goods[name]; update(n => { if (!n.bag[name])
        return; n.bag[name]--; const p = n.pets[selected]; p.hunger += item.food || 0; p.hp += 10; p.mood += 8; if (name === '麻糬')
        p.bond += 5; taskEvent(n, 'feed'); if (name === '麻糬')
        taskEvent(n, 'mochi'); }); fx.current.push({ x: s.pets[selected].x, y: 180, text: '♥', color: '#f56', life: 30 }); sound(800); };
    const petAction = (a: string) => { const p = s.pets[selected]; if (a === '給吃的') {
        setModal('喂食');
        return;
    } if (a === '安排事情') {
        setModal('安排');
        return;
    } if (a === '聊天') {
        update(n => taskEvent(n, 'chat'));
        say(p.trait === '貪吃' ? '咕咕！肚子餓了，想吃橡果！' : p.bond > 60 ? '最喜歡你啦！' : `咕咕！今天有點${p.trait}！`);
        sound(700);
        return;
    } update(n => { const q = n.pets[selected]; if (a === '摸一摸') {
        q.mood += 8;
        q.bond += 4;
        taskEvent(n, 'pet');
        if (q.trait === '暴躁' && Math.random() < .25)
            n.hp -= 5;
    }
    else {
        q.hp -= 8;
        q.bond -= 20;
        q.mood -= 20;
        if (Math.random() < .5)
            n.hp -= 8;
    } }); fx.current.push({ x: p.x, y: 180, text: a === '摸一摸' ? '♥' : '★', color: a === '摸一摸' ? '#f56' : '#fff', life: 30 }); sound(a === '摸一摸' ? 800 : 130); };
    const buy = (name: string) => { const it = goods[name]; if (s.coins < it.price) {
        say('胖胖幣不足！');
        return;
    } update(n => { n.coins -= it.price; n.bag[name] = (n.bag[name] || 0) + 1; if (name === '床')
        taskEvent(n, 'buyBed'); }); sound(900); };
    const bar = (v: number, max: number, color: string) => <div className="bar"><i style={{ width: `${clamp(v, 0, max, 0) / Math.max(1, max) * 100}%`, background: color }}/></div>;
    const btn = (t: string, fn: () => void, disabled = false) => <button disabled={disabled} onClick={fn}>{t}</button>;
    const progress = s.clock, barColors = ['#d56a20', '#ee9a42', '#f2c744', '#91c9ed', '#28529d', '#8d56b4'];
    const colorIndex = Math.min(5, Math.floor(progress * 6));
    const timeColor = barColors[colorIndex];
    const totalMinutes = Math.floor((6 + s.clock * 24) * 60);
    const hour = Math.floor(totalMinutes / 60) % 24, minute = totalMinutes % 60;
    return <main className="game"><header className="panel top"><div>🧑 玩家 HP {Math.floor(s.hp)}/{s.max}{bar(s.hp, s.max, '#e76d69')}<div>🪙 {s.coins} 胖胖幣</div>{btn(s.mute ? '🔇' : '🔊', () => update(n => n.mute = !n.mute))}</div><div className="time-widget"><span>☀️</span><div className="time-track"><i style={{ left: `${progress * 100}%`, background: timeColor }}/></div><span>🌙</span><small>{String(hour).padStart(2, '0')}:{String(minute).padStart(2, '0')}</small></div><div style={{ display: 'flex', gap: 14 }}>{s.pets.map((p, i) => <div key={i} onClick={() => choosePet(i)} style={{ cursor: 'pointer' }}><span style={{ color: p.color }}>●</span> {p.name} ♥{Math.floor(p.hp)}/{p.max}{bar(p.hp, p.max, '#e76d69')}</div>)}</div></header><section className="scene"><canvas ref={canvas} width={640} height={360} onClick={e => { const r = e.currentTarget.getBoundingClientRect(); const x = (e.clientX - r.left) * 640 / r.width; const cam = s.scene === 0 ? clamp(s.x - 320, 0, 560, 0) : 0; if (s.scene === 0 && Math.abs(x - (330 - cam)) < 28 && s.x > 220 && s.x < 470) {
        update(n => { n.scene = 1; n.x = 280; n.pets.forEach(p => { if (p.follow) {
            p.scene = 1;
            p.x = 350;
        } }); });
        return;
    } if (s.scene === 1 && s.furniture.includes('食盆') && Math.abs(x - BOWL_X) < 24) {
        const food = Object.keys(s.bag).filter(k => k.startsWith('食盆:') && s.bag[k] > 0).map(k => `${k.slice(3)} ${s.bag[k]}份`).join('、');
        say(food ? `食盆：${food}` : '食盆是空的');
        return;
    } if (s.scene === 1 && Math.abs(x - 280) < 32 && Math.abs(s.x - 280) < 100) {
        update(n => { n.scene = 0; n.x = 330; n.pets.forEach(p => { if (p.follow) {
            p.scene = 0;
            p.x = 380;
        } }); });
        return;
    } const i = s.pets.findIndex(p => (p.scene ?? 1) === s.scene && Math.abs((s.scene === 0 ? p.x - cam : p.x) - x) < 35); if (i >= 0)
        choosePet(i); }}/><span className="orientation-hint">建議橫屏玩</span><button className="scene-action task-button" onClick={() => setModal('任務')}>任務{s.tasks.done.some((v, i) => v && !s.tasks.claimed[i]) && <span className="alert">!</span>}</button><details className="scene-action summon"><summary>召喚咕咕</summary>{s.pets.map((p, i) => <button key={p.name} onClick={() => { update(n => { n.pets.forEach((q, j) => { q.follow = j === i; if (q.follow) {
        q.scene = n.scene;
        q.x = n.x - 48 + j * 38;
    } }); taskEvent(n, 'summon'); }); say(`${p.name}開始跟隨！`); }}>{p.name}</button>)}<button onClick={() => { update(n => { n.pets.forEach((p, j) => { p.follow = true; p.scene = n.scene; p.x = n.x - 48 + j * 38; }); taskEvent(n, 'summon'); }); say('所有咕咕開始跟隨！'); }}>全選</button><button onClick={() => update(n => n.pets.forEach((p, i) => { p.follow = false; p.scene = 1; p.x = 350 + i * 55; p.task = night(n.clock) ? '睡覺' : '待機'; p.due = 0; }))}>停止跟隨</button></details><div className="bubble">{maps[s.scene]}<br />{s.log}</div>{bubble && <div className="bubble" style={{ top: 70 }}>{bubble}</div>}<div className="controls">{(['◀', '▶'] as const).map((t, i) => <button key={t} onPointerDown={e => { e.preventDefault(); wakePlayer(); keys.current[i ? 'd' : 'a'] = true; }} onPointerUp={() => keys.current[i ? 'd' : 'a'] = false} onPointerLeave={() => keys.current[i ? 'd' : 'a'] = false} onPointerCancel={() => keys.current[i ? 'd' : 'a'] = false}>{t}</button>)}<button style={{ touchAction: 'none' }} onPointerDown={e => { e.preventDefault(); keys.current.sprint = true; }} onPointerUp={() => keys.current.sprint = false} onPointerLeave={() => keys.current.sprint = false} onPointerCancel={() => keys.current.sprint = false}>衝刺</button></div></section><nav className="nav">{btn('睡覺', () => { if (s.scene !== 1 || !s.furniture.includes('床') || Math.abs(s.x - 476) > 105) {
        say('請先走到房間床旁邊！');
        return;
    } startSleep(); }, s.scene !== 1 || !s.furniture.includes('床') || Math.abs(s.x - 476) > 105)}{['地圖', '背包', '商店', '家具'].map(t => btn(t, () => { sound(); setModal(t); }))}{btn('休息回血', () => { if (s.scene !== 1) {
        say('請回房間休息');
        return;
    } update(n => { n.hp += 30; n.pets.forEach(p => p.hp += 20); }); say('休息恢復了體力！'); })}</nav><div className="overlay" style={{ display: modal ? 'flex' : 'none' }} onClick={() => setModal('')}><section className="panel dialog" onClick={e => e.stopPropagation()}><div className="modal-head"><b>✦ {modal}</b>{btn('✕', () => setModal(''))}</div>{modal === '互動' && <><div className="status-card"><b>{s.pets[selected].name} · {s.pets[selected].trait}</b><p>HP {Math.floor(s.pets[selected].hp)}/{s.pets[selected].max}　戰鬥力 {s.pets[selected].atk}</p>{[['飽食', s.pets[selected].hunger], ['心情', s.pets[selected].mood], ['親密', s.pets[selected].bond]].map(([t, v]: any) => <div className="status-row" key={t}><span>{t} {Math.floor(v)}/100</span>{bar(v, 100, '#8bbf80')}</div>)}<p>目前狀態：{s.pets[selected].task}</p></div>{['摸一摸', '打一頓', '給吃的', '聊天', '安排事情'].map(a => btn(a, () => petAction(a)))}</>}{modal === '喂食' && Object.keys(goods).filter(k => goods[k].food).map(k => btn(`${k} ×${s.bag[k] || 0}`, () => feed(k), !s.bag[k]))}{modal === '任務' && <div className="task-list">{activeStart(s.tasks) === 9 ? <p>九個任務全部完成！</p> : TASKS.slice(activeStart(s.tasks), activeStart(s.tasks) + 3).map((t, i) => { const j = activeStart(s.tasks) + i; return <div className="status-card" key={j}>{j + 1}. {t.title}<br />獎勵：{t.reward} 胖胖幣　{s.tasks.claimed[j] ? '已領取' : s.tasks.done[j] ? btn('領取', () => update(n => { n.coins += claimTask(n.tasks, j); })) : '未完成'}</div>; })}</div>}{modal === '安排' && ['巡邏', '睡覺', '待機'].map(t => btn(t, () => { update(n => { const p = n.pets[selected]; if (p.task === '睡覺' && t === '待機')
        return; p.task = t; p.due = 0; if (t === '巡邏') {
        p.follow = false;
        p.scene = 0;
        p.x = 380;
        taskEvent(n, 'patrol');
    } if (t === '睡覺') {
        p.follow = false;
        p.scene = 1;
        p.x = 350 + selected * 55;
        p.task = '睡覺';
    } if (t === '待機') {
        p.follow = false;
        p.scene = 1;
        p.x = 350 + selected * 55;
    } }); say(`${s.pets[selected].name}開始${t}`); setModal('互動'); }))}{modal === '地圖' && maps.map((m, i) => btn(m, () => { update(n => { n.scene = i; n.x = i === 0 ? 430 : 280; n.pets.forEach((p, j) => { if (p.follow) {
        p.scene = i;
        p.x = (i === 0 ? 380 : 350) + j * 38;
    } }); if (i === 1)
        taskEvent(n, 'room'); }); setModal(''); }))}{modal === '商店' && Object.keys(goods).filter(k => goods[k].food || k === '床' || k === '食盆' || k === '回血藥水').map(k => btn(`${k} ${goods[k].price}幣`, () => buy(k)))}{modal === '背包' && Object.keys(s.bag).filter(k => s.bag[k] > 0).map(k => btn(`${k} ×${s.bag[k]}`, () => { if (goods[k]?.food) {
        setModal('喂食');
        return;
    } if (k === '回血藥水')
        update(n => { n.bag[k]--; n.hp += 30; n.pets[selected].hp += 30; });
    else if (k === '床' || k === '食盆')
        setModal('家具'); }))} {modal === '家具' && btn(`在房間放置食盆 ×${s.bag['食盆'] || 0}`, () => { if (!s.bag['食盆'] || s.scene !== 1 || s.furniture.includes('食盆')) {
        say('請在房間準備食盆（每個房間限一個）');
        return;
    } update(n => { n.bag['食盆']--; n.furniture.push('食盆'); }); })}{modal === '家具' && s.furniture.includes('食盆') && Object.keys(goods).filter(k => goods[k].food).map(k => btn(`放入${k} ×${s.bag[k] || 0}`, () => { if (!s.bag[k])
        return; update(n => { n.bag[k]--; n.bag['食盆:' + k] = (n.bag['食盆:' + k] || 0) + 1; }); say('已放入食盆'); }))}{modal === '家具' && s.furniture.includes('食盆') && <p>食盆：{Object.keys(goods).filter(k => goods[k].food).map(k => `${k} ${s.bag['食盆:' + k] || 0}份`).join('、')}</p>}{modal === '家具' && btn(`在房間放置床 ×${s.bag['床'] || 0}`, () => { if (!s.bag['床']) {
        say('請先到商店購買');
        return;
    } if (s.scene !== 1) {
        say('床只能放在房間！');
        return;
    } if (s.furniture.includes('床')) {
        say('房間已經有床了！');
        return;
    } update(n => { n.bag['床']--; n.furniture.push('床'); taskEvent(n, 'placeBed'); }); })}</section></div></main>;
}
createRoot(document.getElementById('root')!).render(<App />);
