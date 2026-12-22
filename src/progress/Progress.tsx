import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { readProgress } from './data';
import { periods, type Period } from './logic';
import BodyPanel from './BodyPanel';
import TrainingPanel from './TrainingPanel';
import NutritionPanel from './NutritionPanel';
import './progress.css';
const views=[{id:'body',name:'Тело'},{id:'training',name:'Тренировки'},{id:'nutrition',name:'Питание'}] as const;
const short:Record<Period,string>={week:'7 дней',month:'Месяц',quarter:'3 мес.',year:'Год',all:'Всё'};
export default function Progress({quickAdd, initialView='body'}:{quickAdd?:number; initialView?:typeof views[number]['id']}={}){
 const [period,setPeriod]=useState<Period>('month'),[view,setView]=useState<typeof views[number]['id']>(initialView),[retry,setRetry]=useState(0);
 const seenQuick=useRef(quickAdd);useEffect(()=>{if(quickAdd&&seenQuick.current!==quickAdd)setView('body');seenQuick.current=quickAdd},[quickAdd]);
 const result=useLiveQuery(async()=>{try{return {data:await readProgress()}}catch{return {error:true} as const}},[retry]);
 return <section className="p-progress" aria-label="Прогресс"><h1>Прогресс</h1>
 <div role="group" className="p-segment" aria-label="Раздел аналитики">{views.map(v=><button type="button" key={v.id} aria-pressed={view===v.id} onClick={()=>setView(v.id)}>{v.name}</button>)}</div>
 <div className="p-range" role="group" aria-label="Период">{periods.map(p=><button type="button" key={p.id} aria-pressed={period===p.id} aria-label={p.text} onClick={()=>setPeriod(p.id)}>{short[p.id]}</button>)}</div>
 {!result&&<p className="p-empty" role="status">Загружаем записи…</p>}{result&&'error' in result&&<div role="alert"><p>Не удалось прочитать локальные записи.</p><button onClick={()=>setRetry(retry+1)}>Повторить</button></div>}
 {result?.data&&(view==='body'?<BodyPanel rows={result.data.body} period={period} quickAdd={quickAdd}/>:view==='training'?<TrainingPanel data={result.data.training} period={period}/>:<NutritionPanel data={result.data.nutrition} period={period}/>)}</section>;
}
