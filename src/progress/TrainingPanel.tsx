import {useState} from 'react';
import {EmptyState,Metric,SectionHeader,StatComparison} from '../ui';
import type {readProgress} from './data';
import Chart,{fmt} from './Chart';
import {dateText,within,dateTime,keyForTime,type Period} from './logic';
type Training=Awaited<ReturnType<typeof readProgress>>['training'];
const metrics=[['weights','Рабочий вес','кг'],['reps','Повторения','повт.'],['volume','Тоннаж','кг'],['sets','Рабочие подходы','подх.'],['est','Примерный 1ПМ','кг'],['seconds','Время подхода','с'],['distance','Дистанция подхода','км']] as const;
const chartModes=[['exercise','Упражнение'],['frequency','Частота'],['load','Мышцы']] as const;
type Mode=typeof chartModes[number][0];
export default function TrainingPanel({data,period}:{data:Training;period:Period}){
 const [pick,setPick]=useState(''),[mode,setMode]=useState<string>('weights'),[graph,setGraph]=useState<Mode>('exercise');
 const ex=data.exercises.find(x=>x.id===pick)??data.exercises[0],days=within(data.days,period),points=ex?within(ex.points,period):[],available=metrics.filter(([k])=>!ex||k==='sets'||ex.points.some(p=>p[k]!==null)),metric=available.find(x=>x[0]===mode)??available[0];
 const best=new Map<number,number>();if(ex)for(const w of within(ex.bestRep,period))best.set(w.weight,Math.max(best.get(w.weight)??0,w.reps));
 const muscles=new Map<string,number>(),freq=new Map<string,number>(),recs=within(data.records,period);
 for(const d of days){for(const [k,v] of Object.entries(d.muscle))muscles.set(k,(muscles.get(k)??0)+v);const t=dateTime(d.date),start=keyForTime(t-((new Date(t).getUTCDay()+6)%7)*86400000);freq.set(start,(freq.get(start)??0)+d.count)}
 const totalSets=days.reduce((a,x)=>a+x.sets,0),volume=days.some(x=>x.volume!==null)?days.reduce((a,x)=>a+(x.volume??0),0):null;
 const readings=points.flatMap(p=>typeof p[metric[0]]==='number'?[{date:p.date,value:p[metric[0]] as number}]:[]);
 const first=readings[0],latest=readings.at(-1),delta=latest&&first&&latest.date!==first.date?latest.value-first.value:null;
 const comparable=(metric[0]==='weights'||metric[0]==='reps'&&ex?.kind==='bodyweight');
 return <section className="p-data"><SectionHeader title="Тренировки за период"/>{!days.length?<EmptyState>За этот период завершённых тренировок нет.</EmptyState>:<div className="p-kpis"><Metric label="Тренировок" value={fmt(days.reduce((a,d)=>a+d.count,0),0)}/><Metric label="Раб. подходы" value={fmt(totalSets,0)}/><Metric label="Тоннаж" value={fmt(volume,0)} unit={volume===null?undefined:'кг'}/></div>}
 {(!!ex||!!days.length)&&<><div className="p-mode p-graph-tabs" role="group" aria-label="График тренировок">{chartModes.map(([id,label])=><button type="button" key={id} onClick={()=>setGraph(id)} aria-pressed={id===graph}>{label}</button>)}</div>
 {graph==='exercise'&&(ex?<><SectionHeader title="История упражнения" action={points.length>0?<span className="p-count">{points.length} дн.</span>:undefined}/>
 <select aria-label="Упражнение" value={ex.id} onChange={e=>setPick(e.target.value)}>{data.exercises.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select>
 <div className="p-lead"><Metric label={latest?dateText(latest.date):'Последнее значение'} value={fmt(latest?.value)} unit={latest?metric[2]:undefined}/><select aria-label="Показатель упражнения" value={metric[0]} onChange={e=>setMode(e.target.value)}>{available.map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></div>
 {comparable&&first&&delta!==null&&first.value>0&&<div className="p-delta"><StatComparison>{delta>0?'+':''}{fmt(delta)} {metric[2]} ({delta>0?'+':''}{fmt(delta/first.value*100)}%)</StatComparison><small>с {dateText(first.date)}</small></div>}
 <Chart rows={points} series={[{key:metric[0],label:metric[1],color:'#B7D99A'}]} unit={metric[2]}/>
 {metric[0]==='est'&&<details className="p-fold p-method"><summary>Как считается 1ПМ</summary><p>Оценка по рабочим подходам до 10 повторений по формуле Эпли. Не цель и не рекомендация к повышению нагрузки.</p></details>}
 {!!best.size&&<details className="p-fold"><summary>Лучшие повторения на весе <span className="p-count">{best.size}</span></summary><ul className="p-compact-list">{[...best].sort((a,b)=>b[0]-a[0]).map(([kg,r])=><li key={kg}><span>{kg?fmt(kg)+' кг':'Собственный вес'}</span><b>{r} повт.</b></li>)}</ul></details>}</>:<EmptyState>Нет упражнений с рабочими подходами.</EmptyState>)}
 {graph==='frequency'&&<><SectionHeader title="Тренировки по неделям"/><Chart rows={[...freq].map(([date,count])=>({date,count}))} missingBreaks gapDays={7} series={[{key:'count',label:'Тренировок',color:'#B7D99A'}]} unit="тр."/></>}
 {graph==='load'&&<><SectionHeader title="Работа мышц"/>{muscles.size?<><p className="p-note">Рабочие подходы по основной группе</p><ul className="p-bars">{[...muscles].sort((a,b)=>b[1]-a[1]).map(([m,n])=><li key={m}><span>{m}</span><span className="p-track" aria-hidden="true"><i style={{width:100*n/Math.max(1,totalSets)+'%'}}/></span><b>{fmt(n,0)}</b></li>)}</ul></>:<EmptyState>Нет рабочих подходов.</EmptyState>}</>}</>}
 {!!recs.length&&<details className="p-fold"><summary>Рекорды и первые результаты <span className="p-count">{recs.length}</span></summary><ul className="p-list">{recs.slice(0,24).map((r,i)=>{
 const exercise=data.exercises.find(x=>x.id===r.id);
 // Weight records and unloaded first reps are emitted at the first observation. Multiple
 // sessions on one date can set further records; the stored, reverse-chronological
 // record order breaks that tie. Loaded rep records already require a prior baseline.
 const earlier=data.records.slice(data.records.indexOf(r)+1).some(other=>other.id===r.id&&other.kind===r.kind&&(r.kind==='weight'||other.weight===r.weight));
 const priorDay=r.kind==='weight'?exercise?.points.some(p=>p.date<r.date&&p.weights!==null):exercise?.bestRep.some(p=>p.date<r.date&&p.weight===(r.weight??0));
 const previous=!!(earlier||priorDay||r.kind==='reps'&&(r.weight??0)>0);
 return <li key={i}><div><strong>{r.name}</strong><small>{dateText(r.date)} · {previous?'Новый максимум':'Первый результат'}</small></div><b>{r.kind==='weight'?fmt(r.value)+' кг':r.value+' повт.'+(r.weight?' · '+fmt(r.weight)+' кг':'')}</b></li>})}</ul></details>}</section>
}
