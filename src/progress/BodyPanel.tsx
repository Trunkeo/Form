import {useEffect,useRef,useState,type FormEvent} from 'react';
import {BottomSheet,EmptyState,Metric,SectionHeader,StatComparison} from '../ui';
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
 const series=[{key:'value',label:'Измерение',color:'#B7D99A'},...(weight?[{key:'average',label:'Среднее · 7 записанных дней',color:'#91A8D4'}]:[])];
 function edit(row:BodyMeasurement){const values:Draft['values']={};for(const {key} of bodyFields)if(row[key]!==undefined)values[key]=String(row[key]);setError('');setDraft({id:row.id,date:row.date,recordedAt:row.recordedAt,values})}
 async function submit(e:FormEvent){
  e.preventDefault();if(!draft||busy)return;setError('');
  const entry:BodyMeasurement={id:draft.id??crypto.randomUUID(),date:draft.date,recordedAt:draft.recordedAt??Date.now()};
  for(const {key,label} of bodyFields){const val=draft.values[key]?.trim();if(!val)continue;const n=Number(val.replace(',','.'));if(!/^\d+(?:[.,]\d+)?$/.test(val)||n<=0||n>1000){setError('Проверь поле «'+label+'».');return}entry[key]=n}
  if(!bodyFields.some(f=>entry[f.key]!==undefined)){setError('Введи хотя бы одно измерение.');return}
  setBusy(true);try{await saveBody(entry);setDraft(null)}catch{setError('Не удалось сохранить измерение. Поля не очищены.')}finally{setBusy(false)}
 }
 async function remove(id:string){setBusy(true);try{await bodyTable().delete(id);setAsk(undefined);if(draft?.id===id)setDraft(null)}catch{setError('Не удалось удалить измерение.')}finally{setBusy(false)}}
 const first=points[0],last=points.at(-1),delta=first&&last&&points.length>=2?last.value-first.value:null;
 const close=()=>{if(!busy){setDraft(null);setError('')}};
 const inputField=({key,label,unit}:typeof bodyFields[number])=><label className="p-field" key={key}><span>{label}, {unit}</span><input autoFocus={!draft?.id&&key==="weightKg"} inputMode="decimal" autoComplete="off" placeholder="—" value={draft?.values[key]??''} onChange={e=>draft&&setDraft({...draft,values:{...draft.values,[key]:e.target.value}})}/></label>;
 return <><section className="p-data" aria-label="Измерения тела"><SectionHeader title="Измерения" action={<button className="quiet" onClick={()=>{setError('');setDraft(blank())}}><Plus size={16}/>Записать</button>}/>
 {draft&&<BottomSheet title={draft.id?'Изменить измерение':'Новое измерение'} onClose={close}><form className="p-form" onSubmit={submit}>
 <div className="p-form-grid">{inputField(bodyFields[0])}<label className="p-field"><span>Дата измерения</span><input type="date" required max={dateKey()} value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label></div>
 <details className="p-fold" open={draft.id&&bodyFields.slice(1).some(f=>draft.values[f.key])?true:undefined}><summary>Рост и другие замеры</summary><div className="p-form-grid">{bodyFields.slice(1).map(inputField)}</div></details>
 {error&&<p className="p-error" role="alert">{error}</p>}
 <div className="p-actions"><button className="primary" disabled={busy}>Сохранить измерение</button><button type="button" className="quiet" disabled={busy} onClick={close}>Отмена</button></div></form></BottomSheet>}
 {!draft&&error&&<p className="p-error" role="alert">{error}</p>}
 <div className="p-lead"><Metric label={current.label} value={fmt(latest)} unit={latest!==undefined?current.unit:undefined} detail={last?dateText(last.date):undefined}/><select aria-label="Показатель измерений" value={field} onChange={e=>setField(e.target.value as BodyField)}>{bodyFields.map(f=><option key={f.key} value={f.key}>{f.label}</option>)}</select></div>
 {delta!==null&&first.value>0&&<div className="p-delta"><StatComparison>{delta>0?'+':''}{fmt(delta)} {current.unit} ({delta>0?'+':''}{fmt(delta/first.value*100)}%)</StatComparison><small>с {dateText(first.date)}</small></div>}
 {points.length>0?<Chart rows={points} series={series} unit={current.unit} autoMin/>:rows.length>0?<p className="p-empty">За этот период показатель не записан.</p>:null}
 {weight&&points.length>1&&<details className="p-fold p-method"><summary>Как считается среднее</summary><p>До семи последних дней, в которые записан вес. Дни без записей не считаются.</p></details>}</section>
 <section className="p-data"><SectionHeader title="История замеров" action={all.length>0?<span className="p-count">{all.length}</span>:undefined}/>{!history.length&&<EmptyState>За этот период замеров нет.</EmptyState>}
 <ul className="p-list">{history.map(r=><li key={r.id}><div><strong>{dateText(r.date)}</strong><small>{bodyFields.flatMap(f=>r[f.key]===undefined?[]:[f.label.toLowerCase()+' '+fmt(r[f.key])+' '+f.unit]).join(' · ')}</small></div>
 <div className="p-actions">{ask===r.id?<><button className="danger" disabled={busy} onClick={()=>void remove(r.id)}>Удалить</button><button className="quiet" onClick={()=>setAsk(undefined)}>Нет</button></>:<><button className="quiet icon" onClick={()=>edit(r)} aria-label={'Изменить измерение от '+dateText(r.date)}><Pencil size={15}/></button><button className="quiet icon" onClick={()=>setAsk(r.id)} aria-label={'Удалить измерение от '+dateText(r.date)}><Trash2 size={15}/></button></>}</div></li>)}</ul>{all.length>6&&<button className="quiet" onClick={()=>setFull(!full)}>{full?'Свернуть историю':'Вся история ('+all.length+')'}</button>}</section></>
}
