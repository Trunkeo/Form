import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Plus,Pencil,Trash2} from 'lucide-react';
import Chart,{fmt} from './Chart';
import {bodyTable,saveBody} from './data';
import {bodyTrend,dateKey,dateText,within,type Period} from './logic';
import {bodyFields,type BodyField,type BodyMeasurement} from './schema';
type Draft={date:string;id?:string;recordedAt?:number;values:Partial<Record<BodyField,string>>};
const blank=():Draft=>({date:dateKey(),values:{}});
export default function BodyPanel({rows,period,quickAdd}:{rows:BodyMeasurement[];period:Period;quickAdd?:number}){
 const [field,setField]=useState<BodyField>('weightKg'),[draft,setDraft]=useState<Draft|null>(()=>quickAdd?blank():null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[ask,setAsk]=useState<string>(),[full,setFull]=useState(false);
 const seen=useRef(quickAdd);useEffect(()=>{if(quickAdd&&seen.current!==quickAdd){setError('');setDraft(blank())}seen.current=quickAdd},[quickAdd]);
 const points=within(bodyTrend(rows,field),period),current=bodyFields.find(f=>f.key===field)!,weight=field==='weightKg',all=within(rows,period).slice().reverse(),history=full?all:all.slice(0,6),latest=points.at(-1)?.value;
 const series=[{key:'value',label:'Измерение',color:'#B7D99A'},...(weight?[{key:'average',label:'Среднее из последних 7 дней с записями',color:'#91A8D4'}]:[])];
 function edit(row:BodyMeasurement){const values:Draft['values']={};for(const {key} of bodyFields)if(row[key]!==undefined)values[key]=String(row[key]);setError('');setDraft({id:row.id,date:row.date,recordedAt:row.recordedAt,values})}
 async function submit(e:FormEvent){
  e.preventDefault();if(!draft||busy)return;setError('');
  const entry:BodyMeasurement={id:draft.id??crypto.randomUUID(),date:draft.date,recordedAt:draft.recordedAt??Date.now()};
  for(const {key,label} of bodyFields){const val=draft.values[key]?.trim();if(!val)continue;const n=Number(val.replace(',','.'));if(!/^\d+(?:[.,]\d+)?$/.test(val)||n<=0||n>1000){setError('Проверь поле «'+label+'».');return}entry[key]=n}
  if(!bodyFields.some(f=>entry[f.key]!==undefined)){setError('Введи хотя бы одно измерение.');return}
  setBusy(true);try{await saveBody(entry);setDraft(null)}catch{setError('Не удалось сохранить измерение. Поля не очищены.')}finally{setBusy(false)}
 }
 async function remove(id:string){setBusy(true);try{await bodyTable().delete(id);setAsk(undefined);if(draft?.id===id)setDraft(null)}catch{setError('Не удалось удалить измерение.')}finally{setBusy(false)}}
 return <><section className="p-card" aria-label="Измерения тела"><div className="p-card-head"><div><h2>Измерения</h2><p>Вес, рост и необязательные замеры</p></div><button className="p-button p-accent" onClick={()=>{setError('');setDraft(blank())}}><Plus size={16}/>Записать</button></div>
 {draft&&<form className="p-form" onSubmit={submit}><h3>{draft.id?'Изменить измерение':'Новое измерение'}</h3>
 <label className="p-field"><span>Дата измерения</span><input type="date" required max={dateKey()} value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label>
 <div className="p-form-grid">{bodyFields.map(({key,label,unit})=><label className="p-field" key={key}><span>{label}, {unit}</span><input inputMode="decimal" autoComplete="off" placeholder="Не задано" value={draft.values[key]??''} onChange={e=>setDraft({...draft,values:{...draft.values,[key]:e.target.value}})}/></label>)}</div>
 <div className="p-actions"><button className="p-button p-accent" disabled={busy}>Сохранить измерение</button><button type="button" className="p-button" disabled={busy} onClick={()=>{setDraft(null);setError('')}}>Отмена</button></div></form>}
 {error&&<p className="p-error" role="alert">{error}</p>}
 <label className="p-field"><span>Показатель</span><select value={field} onChange={e=>setField(e.target.value as BodyField)}>{bodyFields.map(f=><option key={f.key} value={f.key}>{f.label}</option>)}</select></label>
 {latest!==undefined&&<div className="p-stat"><strong>{fmt(latest)}</strong> {current.unit}<div>{current.label} · последнее за период</div></div>}
 <Chart rows={points} series={series} unit={current.unit} autoMin/>{weight&&points.length>0&&<p className="p-hint">Сглаживание использует до семи последних дней, в которые записан вес. Пустые дни не считаются.</p>}</section>
 <section className="p-card"><h2>История замеров</h2>{!history.length&&<p className="p-empty">В выбранном периоде записей нет.</p>}
 <ul className="p-list">{history.map(r=><li key={r.id}><div><strong>{dateText(r.date)}</strong><small>{bodyFields.flatMap(f=>r[f.key]===undefined?[]:[f.label.toLowerCase()+' '+fmt(r[f.key])+' '+f.unit]).join(' · ')}</small></div>
 <div className="p-actions">{ask===r.id?<><button className="p-button" disabled={busy} onClick={()=>void remove(r.id)}>Удалить</button><button className="p-button" onClick={()=>setAsk(undefined)}>Нет</button></>:<><button className="p-button p-icon" onClick={()=>edit(r)} aria-label={'Изменить измерение от '+dateText(r.date)}><Pencil size={17}/></button><button className="p-button p-icon" onClick={()=>setAsk(r.id)} aria-label={'Удалить измерение от '+dateText(r.date)}><Trash2 size={17}/></button></>}</div></li>)}</ul>{all.length>6&&<button className="p-button" onClick={()=>setFull(!full)}>{full?'Свернуть историю':'Вся история ('+all.length+')'}</button>}</section></>
}
