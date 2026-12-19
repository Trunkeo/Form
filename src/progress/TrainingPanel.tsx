import {useState} from 'react';
import type {readProgress} from './data';
import Chart,{fmt} from './Chart';
import {dateText,within,dateTime,keyForTime,type Period} from './logic';
type Training=Awaited<ReturnType<typeof readProgress>>['training'];
const metrics=[['weights','Рабочий вес','кг'],['reps','Повторения','повт.'],['volume','Тоннаж','кг'],['sets','Рабочие подходы','подх.'],['est','Примерный 1ПМ','кг'],['seconds','Время подхода','с'],['distance','Дистанция подхода','км']] as const;
export default function TrainingPanel({data,period}:{data:Training;period:Period}){
 const [pick,setPick]=useState(''),[mode,setMode]=useState<string>('weights');
 const ex=data.exercises.find(x=>x.id===pick)??data.exercises[0],days=within(data.days,period),points=ex?within(ex.points,period):[],available=metrics.filter(([k])=>!ex||k==='sets'||ex.points.some(p=>p[k]!==null)),metric=available.find(x=>x[0]===mode)??available[0];
 const best=new Map<number,number>();if(ex)for(const w of within(ex.bestRep,period))best.set(w.weight,Math.max(best.get(w.weight)??0,w.reps));
 const muscles=new Map<string,number>(),freq=new Map<string,number>(),recs=within(data.records,period);
 for(const d of days){for(const [k,v] of Object.entries(d.muscle))muscles.set(k,(muscles.get(k)??0)+v);const t=dateTime(d.date),start=keyForTime(t-((new Date(t).getUTCDay()+6)%7)*86400000);freq.set(start,(freq.get(start)??0)+d.count)}
 const totalSets=days.reduce((a,x)=>a+x.sets,0),volume=days.some(x=>x.volume!==null)?days.reduce((a,x)=>a+(x.volume??0),0):null;
 return <><section className="p-card"><h2>За период</h2>{!days.length?<p className="p-empty">Графики появятся после первой завершённой тренировки.</p>:<>
 <div className="p-kpis"><div className="p-stat"><strong>{days.reduce((a,d)=>a+d.count,0)}</strong><div>Тренировок</div></div><div className="p-stat"><strong>{totalSets}</strong><div>Рабочих подходов</div></div><div className="p-stat"><strong>{fmt(volume,0)}</strong><div>Тоннаж, кг</div></div></div><h3>Тренировки по неделям</h3>
 <Chart rows={[...freq].map(([date,count])=>({date,count}))} series={[{key:'count',label:'Тренировок',color:'#B7D99A'}]} unit="тр."/>
 {!!muscles.size&&<><h3>Рабочие подходы по группам</h3><ul className="p-bars">{[...muscles].sort((a,b)=>b[1]-a[1]).map(([m,n])=><li key={m}><div><span>{m}</span><b>{n}</b></div><div className="p-track"><span style={{width:100*n/Math.max(1,totalSets)+'%'}}/></div></li>)}</ul><p className="p-hint">По основной мышечной группе. Разминка исключена.</p></>}</>}</section>
 {ex&&<section className="p-card"><h2>История упражнения</h2><div className="p-form-grid"><label className="p-field"><span>Упражнение</span><select value={ex.id} onChange={e=>setPick(e.target.value)}>{data.exercises.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label><label className="p-field"><span>Показатель</span><select value={metric[0]} onChange={e=>setMode(e.target.value)}>{available.map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></label></div>
 <p className="p-hint">{points.length} дн. с рабочими подходами за период.</p><Chart rows={points} series={[{key:metric[0],label:metric[1],color:'#B7D99A'}]} unit={metric[2]}/>
 {metric[0]==='est'&&<p className="p-hint">Приблизительная оценка по рабочим подходам до 10 повторений, формула Эпли. Не цель и не рекомендация к повышению нагрузки.</p>}{!!best.size&&<><h3>Лучшие повторения на весе</h3><ul className="p-list">{[...best].sort((a,b)=>b[0]-a[0]).slice(0,12).map(([kg,r])=><li key={kg}><span>{kg?fmt(kg)+' кг':'Собственный вес'}</span><strong>{r} повт.</strong></li>)}</ul></>}</section>}
 {!!recs.length&&<section className="p-card"><h2>Личные рекорды</h2><ul className="p-list">{recs.slice(0,24).map((r,i)=><li key={i}><div><strong>{r.name}</strong><small>{dateText(r.date)}</small></div><span>{r.kind==='weight'?fmt(r.value)+' кг':r.value+' повт.'+(r.weight?' · '+fmt(r.weight)+' кг':'')}</span></li>)}</ul></section>}</>
}
