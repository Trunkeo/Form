import {useState,type FormEvent} from 'react';
import type {OffResult} from './off';
import {fmt,numberInput} from './logic';
import {putProduct,uid} from './repository';
import {UNITS,type FoodProduct,type FoodSnapshot,type Nutrients,type Unit} from './schema';
const labels:Record<keyof Nutrients,string>={kcal:'ккал',protein:'Белки, г',fat:'Жиры, г',carbs:'Углеводы, г'};
export const unitsFor=(s:FoodSnapshot):Unit[]=>s.portion?[s.base,'piece']:[s.base];
export const unitLabel=(s:FoodSnapshot,u:Unit)=>u==='piece'&&s.portion?'шт. / порц. (≈ '+fmt(s.portion)+' '+UNITS[s.base]+')':UNITS[u];
export function Macro({data}:{data:Nutrients}) {return <p className="n-macro"><strong>{fmt(data.kcal,0)} ккал</strong><span>Б {fmt(data.protein)}</span><span>Ж {fmt(data.fat)}</span><span>У {fmt(data.carbs)}</span></p>}
export function Source({data}:{data:FoodSnapshot}){return <small>{data.sourceUrl?<a href={data.sourceUrl} target="_blank" rel="noreferrer">{data.sourceLabel}</a>:data.sourceLabel}</small>}
export function Amount({snapshot:s,qty,unit,setQty,setUnit,label='Количество'}:{snapshot:FoodSnapshot;qty:string;unit:Unit;setQty:(s:string)=>void;setUnit:(u:Unit)=>void;label?:string}){
 return <div className="n-grid2"><label>{label}<input inputMode="decimal" value={qty} onChange={e=>setQty(e.target.value)} placeholder="0"/></label><label>Единица<select value={unit} onChange={e=>setUnit(e.target.value as Unit)}>{unitsFor(s).map(u=><option key={u} value={u}>{unitLabel(s,u)}</option>)}</select></label></div>
}
const str=(n:number|undefined)=>n===undefined?'':String(n);
export default function FoodEditor({value,remote,initialCode='',onSave,onCancel}:{value?:FoodProduct;remote?:OffResult;initialCode?:string;onSave:(p:FoodProduct)=>void;onCancel:()=>void}){
 const [name,setName]=useState(value?.name??remote?.name??''),[base,setBase]=useState(value?.base??remote?.base??(remote?'':'g')),[cat,setCat]=useState(value?.category??'Свой продукт'),[aliases,setAliases]=useState(value?.aliases.join(', ')??''),[barcode,setCode]=useState(value?.barcode??remote?.barcode??initialCode),[portion,setPortion]=useState(str(value?.portion??remote?.portion)),[source,setSource]=useState(value?.sourceLabel??(remote?'Open Food Facts · ODbL / DbCL':'Вручную, по этикетке'));
 const n=value?.per100??remote?.per100;
 const [nums,setNums]=useState<Record<keyof Nutrients,string>>({kcal:str(n?.kcal),protein:str(n?.protein),fat:str(n?.fat),carbs:str(n?.carbs)}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e:FormEvent){e.preventDefault();if(busy)return;setBusy(true);setError('');try{
   if(base!=='g'&&base!=='ml')throw Error('Выбери единицу на этикетке: 100 г или 100 мл.');
   const p:FoodProduct={id:value?.id??(remote?'off-'+remote.barcode:uid()),name:name.trim(),aliases:aliases.split(',').map(s=>s.trim()).filter(Boolean),category:cat.trim(),base,per100:{kcal:numberInput(nums.kcal),protein:numberInput(nums.protein),fat:numberInput(nums.fat),carbs:numberInput(nums.carbs)},sourceLabel:source.trim(),sourceUrl:value?.sourceUrl??remote?.url,portion:portion.trim()?numberInput(portion):undefined,barcode:barcode.trim()||undefined,favorite:value?.favorite??0,updatedAt:Date.now(),origin:value?.origin??(remote?'off':'custom')};
   await putProduct(p);onSave(p);
 }catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить продукт.')}finally{setBusy(false)}}
 return <form className="n-card n-stack" onSubmit={submit}><h3>{remote?'Сверить с этикеткой':value?'Редактировать продукт':'Новый продукт'}</h3>{remote&&<p className="n-muted">Сверь КБЖУ и единицу с упаковкой. Пустое поле не считается нулём. Данные <a href={remote.url} target="_blank" rel="noreferrer">Open Food Facts</a>.</p>}
 <label>Название<input value={name} onChange={e=>setName(e.target.value)} required maxLength={200}/></label>
 <div className="n-grid2"><label>Категория<input value={cat} onChange={e=>setCat(e.target.value)} required maxLength={100}/></label><label>Значения на<select value={base} onChange={e=>setBase(e.target.value)} required><option value="">Выбрать</option><option value="g">100 г</option><option value="ml">100 мл</option></select></label></div>
 <div className="n-grid2">{(Object.keys(labels) as (keyof Nutrients)[]).map(k=><label key={k}>{labels[k]}<input inputMode="decimal" value={nums[k]} onChange={e=>setNums({...nums,[k]:e.target.value})} required/></label>)}</div>
 <div className="n-grid2"><label>Одна порция ({base==='ml'?'мл':'г'}), если известна<input inputMode="decimal" value={portion} onChange={e=>setPortion(e.target.value)}/></label><label>Штрихкод<input inputMode="numeric" value={barcode} onChange={e=>setCode(e.target.value)} maxLength={14}/></label></div>
 <label>Синонимы через запятую<input value={aliases} onChange={e=>setAliases(e.target.value)} maxLength={500}/></label><label>Источник<input value={source} onChange={e=>setSource(e.target.value)} required maxLength={180}/></label>
 {error&&<p role="alert" className="n-error">{error}</p>}<div className="n-actions"><button className="n-primary" disabled={busy}>Сохранить продукт</button><button type="button" onClick={onCancel}>Отмена</button></div></form>;
}
