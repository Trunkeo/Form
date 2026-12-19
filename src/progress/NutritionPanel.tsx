import {useState} from 'react';
import type {readProgress} from './data';
import Chart,{fmt} from './Chart';
import {dateTime,keyForTime,mean,within,type Period} from './logic';
type Rows=Awaited<ReturnType<typeof readProgress>>['nutrition'];
const macro=['protein','fat','carbs'] as const, names=['Белки','Жиры','Углеводы'], colors=['#B7D99A','#E9B893','#9DB4DC'];
export default function NutritionPanel({data,period}:{data:Rows;period:Period}){
 const [grain,setGrain]=useState('day'),[mode,setMode]=useState('energy'),rows=within(data,period), buckets=new Map<string,Rows>();
 for(const row of rows){const t=dateTime(row.date),date=grain==='month'?row.date.slice(0,7)+'-01':grain==='week'?keyForTime(t-((new Date(t).getUTCDay()+6)%7)*86400000):row.date;const b=buckets.get(date);if(b)b.push(row);else buckets.set(date,[row])}
 const plot=[...buckets].map(([date,b])=>({date,kcal:mean(b.map(x=>x.kcal)),protein:mean(b.map(x=>x.protein)),fat:mean(b.map(x=>x.fat)),carbs:mean(b.map(x=>x.carbs))}));
 return <section className="p-card"><h2>Питание за период</h2>{!rows.length?<p className="p-empty">Графики появятся, когда в дневнике будут записи о еде.</p>:<>
 <div className="p-kpis p-food-kpis"><div className="p-stat"><strong>{fmt(mean(rows.map(x=>x.kcal)),0)}</strong><div>ккал в день</div></div>{macro.map((k,i)=><div className="p-stat" key={k}><strong>{fmt(mean(rows.map(x=>x[k])))}</strong><div>{names[i]}, г</div></div>)}</div>
 <p className="p-hint">Дней с записями: {rows.length}. Среднее только по этим дням, не по всем календарным дням.</p><div className="p-form-grid"><label className="p-field"><span>Группировка</span><select value={grain} onChange={e=>setGrain(e.target.value)}><option value="day">Дни</option><option value="week">Недели</option><option value="month">Месяцы</option></select></label>
 <label className="p-field"><span>Показатель</span><select value={mode} onChange={e=>setMode(e.target.value)}><option value="energy">Калории</option><option value="macro">БЖУ</option></select></label></div>
 <Chart rows={plot} missingBreaks={grain==='day'} series={mode==='energy'?[{key:'kcal',label:grain==='day'?'Калории':'Средняя калорийность',color:'#B7D99A'}]:macro.map((key,i)=>({key,label:names[i],color:colors[i]}))} unit={mode==='energy'?'ккал':'г'}/></>}</section>
}
