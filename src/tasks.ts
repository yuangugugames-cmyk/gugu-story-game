export const TASKS=[
 {title:'初次拜訪房間',event:'room',reward:20},
 {title:'餵食咕咕一次',event:'feed',reward:20},
 {title:'摸一摸咕咕',event:'pet',reward:25},
 {title:'購買一張床',event:'buyBed',reward:30},
 {title:'在房間放置床',event:'placeBed',reward:40},
 {title:'用麻糬餵食咕咕',event:'mochi',reward:25},
 {title:'和咕咕聊天',event:'chat',reward:20},
 {title:'安排咕咕巡邏',event:'patrol',reward:25},
 {title:'召喚一隻咕咕',event:'summon',reward:30},
] as const;
export type TaskState={done:boolean[];claimed:boolean[]};
export const freshTasks=():TaskState=>({done:Array(9).fill(false),claimed:Array(9).fill(false)});
export function validTasks(t:any):TaskState{const f=freshTasks();return {done:f.done.map((_,i)=>Boolean(t?.done?.[i])),claimed:f.claimed.map((_,i)=>Boolean(t?.claimed?.[i]))}}
export function activeStart(t:TaskState){for(let i=0;i<9;i+=3)if(!t.claimed.slice(i,i+3).every(Boolean))return i;return 9}
export function recordTask(t:TaskState,event:string){const i=activeStart(t);if(i>=9)return;for(let j=i;j<Math.min(i+3,9);j++)if(TASKS[j].event===event&&!t.claimed[j])t.done[j]=true}
export function claimTask(t:TaskState,i:number){if(i<activeStart(t)||i>=activeStart(t)+3||!t.done[i]||t.claimed[i])return 0;t.claimed[i]=true;return TASKS[i].reward}
