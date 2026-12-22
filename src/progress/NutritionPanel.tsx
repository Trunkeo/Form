import {useState} from 'react';
import {EmptyState,Metric,SectionHeader} from '../ui';
import type {readProgress} from './data';
import Chart,{fmt} from './Chart';
import {dateTime,keyForTime,mean,within,type Period} from './logic';
type Rows=Awaited<ReturnType<typeof readProgress>>['nutrition'];
const macro=['protein','fat','carbs'] as const, names=['Белки','Жиры','Углеводы'], colors=['#B7D99A','#E9B893','#9DB4DC'];
export default function NutritionPanel({data,period}:{data:Rows;period:Period}){
 const [grain,setGrain]=useState('day'),[mode,setMode]=useState('energy'),rows=within(data,period),buckets=new Map<string,Rows>();
 for(const row of rows){const t=dateTime(row.date),date=grain==='month'?row.date.slice(0,7)+'-01':grain==='week'?keyForTime(t-((new Date(t).getUTCDay()+6)%7)*86400000):row.date;const b=buckets.get(date);if(b)b.push(row);else buckets.set(date,[row])}
 const plot=[...buckets].map(([date,b])=>({date,kcal:mean(b.map(x=>x.kcal)),protein:mean(b.map(x=>x.protein)),fat:mean(b.map(x=>x.fat)),carbs:mean(b.map(x=>x.carbs))}));
 return <section className="p-data"><SectionHeader title="Питание за период" action={rows.length>0?<span className="p-count">{rows.length} дн. с записями</span>:undefined}/>{!rows.length?<EmptyState>За этот период нет записей о еде.</EmptyState>:<>
 <div className="p-kpis p-food-kpis"><Metric label="Калории" value={fmt(mean(rows.map(x=>x.kcal)),0)} unit="ккал"/>{macro.map((k,i)=><Metric key={k} label={names[i]} value={fmt(mean(rows.map(x=>x[k])))} unit="г"/>)}</div>
 <p className="p-note">В среднем за день с записями</p>
 <div className="p-control-line"><div role="group" aria-label="Показатель питания" className="p-mode">{[['energy','Калории'],['macro','БЖУ']].map(([id,t])=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>setMode(id)}>{t}</button>)}</div><select aria-label="Группировка по времени" value={grain} onChange={e=>setGrain(e.target.value)}><option value="day">По дням</option><option value="week">По неделям</option><option value="month">По месяцам</option></select></div>
 <Chart rows={plot} missingBreaks gapDays={grain==='day'?1:grain==='week'?7:31} series={mode==='energy'?[{key:'kcal',label:grain==='day'?'Калории':'Средняя калорийность',color:'#B7D99A'}]:macro.map((key,i)=>({key,label:names[i],color:colors[i]}))} unit={mode==='energy'?'ккал':'г'}/></>}</section>
}
