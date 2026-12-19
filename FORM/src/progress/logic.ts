import type { BodyField, BodyMeasurement } from './schema';
export const periods = [{id:'week',text:'Неделя'},{id:'month',text:'Месяц'},{id:'quarter',text:'3 месяца'},{id:'year',text:'Год'},{id:'all',text:'Всё время'}] as const;
export type Period=typeof periods[number]['id'];
const DAY=86400000;
export const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export const dateTime=(d:string)=>Date.parse(d+'T00:00:00Z');
export const keyForTime=(ms:number)=>new Date(ms).toISOString().slice(0,10);
export const dateText=(d:string)=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(dateTime(d));
export const shortDate=(ms:number)=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'}).format(ms);
export function periodStart(period:Period,today=dateKey()){
 if(period==='all')return '';if(period==='week')return keyForTime(dateTime(today)-6*DAY);
 const d=new Date(dateTime(today)),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-({month:1,quarter:3,year:12})[period]);const end=new Date(d);end.setUTCMonth(end.getUTCMonth()+1,0);d.setUTCDate(Math.min(day,end.getUTCDate()));return keyForTime(+d)
}
export function within<T extends {date:string}>(rows:T[],p:Period,today=dateKey()){const start=periodStart(p,today);return rows.filter(x=>x.date>=start&&x.date<=today)}
export const mean=(a:number[])=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
export function bodyTrend(rows:BodyMeasurement[],field:BodyField){
 const map=new Map<string,number>();for(const row of rows){const val=row[field];if(typeof val==='number')map.set(row.date,val)}
 const sorted=[...map].sort(([a],[b])=>a.localeCompare(b));return sorted.map(([date,value],i)=>({date,value,average:mean(sorted.slice(Math.max(0,i-6),i+1).map(([,v])=>v))}))
}
export type TrainingSession={id:string;date:string;startedAt:number;finishedAt?:number};
export type TrainingExercise={id:string;sessionId:string;exerciseId:string;name:string;muscle:string;kind:string};
export type TrainingSet={id:string;sessionExerciseId:string;sessionId:string;weight:number;reps:number;seconds:number;distanceKm:number;done:boolean;warmup:boolean};
export type ExercisePoint={date:string;weights:number|null;reps:number|null;volume:number|null;sets:number;est:number|null;seconds:number|null;distance:number|null};
export type ExerciseStats={id:string;name:string;kind:string;points:ExercisePoint[];bestRep:{date:string;weight:number;reps:number}[]};
export type TrainingRecord={date:string;id:string;name:string;kind:'weight'|'reps';value:number;weight?:number};
export type TrainingDay={date:string;count:number;sets:number;volume:number|null;muscle:Record<string,number>};
export const max=(a:number[])=>a.length?a.reduce((x,y)=>Math.max(x,y)):null;
const add=(a:number|null,b:number|null)=>a===null?b:b===null?a:a+b;
const peak=(a:number|null,b:number|null)=>a===null?b:b===null?a:Math.max(a,b);
export function aggregateTraining(sessions:TrainingSession[],exercises:TrainingExercise[],sets:TrainingSet[]){
 const days=new Map<string,TrainingDay>(),stats=new Map<string,ExerciseStats>(),records:TrainingRecord[]=[];
 const exGroup=new Map<string,TrainingExercise[]>(),setGroup=new Map<string,TrainingSet[]>();
 const bestWeight=new Map<string,number>(),bestReps=new Map<string,Map<number,number>>();
 for(const x of exercises)(exGroup.get(x.sessionId)??exGroup.set(x.sessionId,[]).get(x.sessionId)!).push(x);
 for(const x of sets)if(x.done&&!x.warmup)(setGroup.get(x.sessionExerciseId)??setGroup.set(x.sessionExerciseId,[]).get(x.sessionExerciseId)!).push(x);
 for(const session of sessions.filter(s=>s.finishedAt!=null).sort((a,b)=>a.date.localeCompare(b.date)||a.startedAt-b.startedAt)){
   const day=days.get(session.date)??{date:session.date,count:0,sets:0,volume:null,muscle:Object.create(null) as Record<string,number>};day.count++;
   for(const ex of exGroup.get(session.id)??[]){
     const work=(setGroup.get(ex.id)??[]).filter(s=>s.sessionId===session.id);if(!work.length)continue;
     const load=ex.kind==='weight'||ex.kind==='weighted', lifting=load||ex.kind==='bodyweight';
     const valid=work.filter(s=>lifting&&s.reps>0), loaded=valid.filter(s=>load&&s.weight>0);
     const volume=loaded.length?loaded.reduce((a,s)=>a+s.weight*s.reps,0):null;
     const weights=max(loaded.map(s=>s.weight)), reps=max(valid.map(s=>s.reps));
     const est=max(loaded.filter(s=>ex.kind==='weight'&&s.reps<=10).map(s=>s.reps===1?s.weight:s.weight*(1+s.reps/30)));
     const seconds=max(work.filter(s=>!lifting&&s.seconds>0).map(s=>s.seconds)),distance=max(work.filter(s=>!lifting&&s.distanceKm>0).map(s=>s.distanceKm));
     day.sets+=work.length;day.volume=add(day.volume,volume);day.muscle[ex.muscle]=(day.muscle[ex.muscle]??0)+work.length;
     const series=stats.get(ex.exerciseId)??{id:ex.exerciseId,name:ex.name,kind:ex.kind,points:[],bestRep:[]};
     const prev=series.points.at(-1),point={date:session.date,weights,reps,volume,sets:work.length,est,seconds,distance};
     if(prev?.date===session.date) Object.assign(prev,{weights:peak(prev.weights,weights),reps:peak(prev.reps,reps),volume:add(prev.volume,volume),sets:prev.sets+work.length,est:peak(prev.est,est),seconds:peak(prev.seconds,seconds),distance:peak(prev.distance,distance)});
     else series.points.push(point);
     if(weights!==null && weights>(bestWeight.get(ex.exerciseId)??0)){bestWeight.set(ex.exerciseId,weights);records.push({date:session.date,id:ex.exerciseId,name:ex.name,kind:'weight',value:weights})}
     const old=bestReps.get(ex.exerciseId)??new Map<number,number>(), byLoad=new Map<number,number>();
     for(const s of valid){const w=load?Math.round(s.weight*1000)/1000:0;byLoad.set(w,Math.max(byLoad.get(w)??0,s.reps))}
     for(const [w,r] of byLoad){const p=old.get(w);series.bestRep.push({date:session.date,weight:w,reps:r});if(p===undefined||r>p){old.set(w,r);if(p!==undefined||!load)records.push({date:session.date,id:ex.exerciseId,name:ex.name,kind:'reps',value:r,weight:w})}}
     bestReps.set(ex.exerciseId,old);stats.set(ex.exerciseId,series);
   }
   days.set(session.date,day);
 }
 return {days:[...days.values()],exercises:[...stats.values()].sort((a,b)=>a.name.localeCompare(b.name,'ru')),records:records.reverse()};
}
