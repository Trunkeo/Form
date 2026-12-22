import {useEffect,useState} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {ChevronLeft,ChevronRight,Plus,Star,Ellipsis} from 'lucide-react';
import FoodEditor,{Amount,Macro,Source} from './FoodEditor';
import QuickAdd from './QuickAdd';
import Recipes,{type RecipeDraft} from './Recipes';
import {calculate,dayShift,fmt,localDate,numberInput,scale,sum} from './logic';
import {copyPrevious,entriesTable,entryTotals,logItems,productsTable,putProduct,readNutritionSeries,readProducts,recentProducts,recipesTable,updateEntry} from './repository';
import {MEALS,UNITS,type FoodEntry,type FoodProduct,type Meal,type Unit} from './schema';
import {db} from '../storage';
import {NutritionSummary} from './NutritionSummary';
import {BottomSheet,SectionHeader} from '../ui';
import './nutrition.css';
const tabs={diary:'Дневник',recipes:'Блюда',products:'Продукты',history:'История'};
type Tab=keyof typeof tabs;
const labelDate=(x:string)=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'}).format(new Date(x+'T12:00:00'));
const meals=Object.keys(MEALS) as Meal[];
export default function Nutrition({quickAdd=0,manage=false}:{quickAdd?:number;manage?:boolean}={}){
 const [tab,setTab]=useState<Tab>(manage?'products':'diary'),[date,setDate]=useState(localDate),[meal,setMeal]=useState<Meal>('breakfast'),[add,setAdd]=useState(false),[editing,setEditing]=useState<FoodEntry>(),[recipe,setRecipe]=useState<RecipeDraft>(),[food,setFood]=useState<FoodProduct|null>(),[filter,setFilter]=useState(''),[status,setStatus]=useState(''),[error,setError]=useState('');
 const settings=useLiveQuery(()=>db.settings.get('settings'),[]);
 const products=useLiveQuery(readProducts,[],[]),r=useLiveQuery(()=>recipesTable().orderBy('name').toArray(),[],[]),history=useLiveQuery(readNutritionSeries,[],[]);
 const entries=useLiveQuery(()=>entriesTable().where('date').equals(date).sortBy('createdAt'),[date],[]),recents=useLiveQuery(()=>recentProducts(products),[products],[]);
 useEffect(()=>{if(quickAdd>0){setTab('diary');setEditing(undefined);setAdd(true)}},[quickAdd]);useEffect(()=>{if(manage)setTab('products')},[manage]);
 const day=entryTotals(entries),recentWeek=history.filter(x=>x.date>=dayShift(date,-6)&&x.date<=date),week=recentWeek.length?scale(sum(recentWeek),1/recentWeek.length):null;
 const act=async(fn:()=>Promise<unknown>,done='')=>{setError('');setStatus('');try{await fn();if(done)setStatus(done)}catch(e){setError(e instanceof Error?e.message:'Операция не выполнена.')}};
 const pickDay=(d:string)=>{if(!d)return;setDate(d);setAdd(false);setEditing(undefined);setStatus('');setError('')};
 const visibleProducts=products.filter(p=>[p.name,p.category,...p.aliases,p.barcode??''].some(x=>x.toLowerCase().includes(filter.toLowerCase().trim())));
 const pickTab=(k:Tab)=>{setTab(k);setError('');setStatus('')};
 return <div className="n-root n-stack"><div className="n-tabs" aria-label="Разделы питания">{(Object.keys(tabs) as Tab[]).map(k=><button key={k} aria-pressed={tab===k} onClick={()=>pickTab(k)}>{tabs[k]}</button>)}</div>
 {error&&<p role="alert" className="n-error">{error}</p>}{status&&<p role="status" className="n-success">{status}</p>}
 {tab==='diary'&&<>
 <div className="n-calendar"><button aria-label="Предыдущий день" onClick={()=>pickDay(dayShift(date,-1))}><ChevronLeft size={17}/></button><input type="date" aria-label="Дата дневника" value={date} onChange={e=>pickDay(e.target.value)}/><button aria-label="Следующий день" onClick={()=>pickDay(dayShift(date,1))}><ChevronRight size={17}/></button></div>
 <NutritionSummary totals={day} settings={settings} label="Питание за день"/>
 <SectionHeader title="Приёмы пищи" detail={!entries.length?'На эту дату записей нет.':undefined} action={<button className="n-primary" onClick={()=>{setEditing(undefined);setAdd(true)}}><Plus size={16}/>Добавить еду</button>}/>
 <div className="meal-list">{meals.map(m=>{const rows=entries.filter(x=>x.meal===m)
  return <article key={m} className="meal-group">
   <div className="meal-head"><h3>{MEALS[m]}</h3><span className="meal-total">{rows.length?fmt(entryTotals(rows).kcal,0)+' ккал':'—'}</span>
    <details className="meal-tools" name="meal-actions" onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}><summary aria-label={'Действия: '+MEALS[m]}><Ellipsis size={18}/></summary><div className="meal-menu">{!!rows.length&&<div className="meal-macro"><Macro data={entryTotals(rows)}/></div>}<button onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');void act(()=>copyPrevious(date,m),'Предыдущий приём пищи добавлен.')}}>Копировать прошлый</button>{rows.length>0&&<button onClick={()=>{setRecipe({name:'',yieldGrams:'',portions:'1',items:rows});pickTab('recipes')}}>Сохранить как блюдо</button>}</div></details>
    <button className="meal-add" aria-label={'Добавить: '+MEALS[m]} onClick={()=>{setEditing(undefined);setMeal(m);setAdd(true)}}><Plus size={17}/></button>
   </div>
   {rows.map(e=><FoodRow key={e.id} entry={e} onOpen={()=>{setAdd(false);setEditing(e)}}/>)}
  </article>
 })}</div>
 {add&&<BottomSheet title="Добавить еду" onClose={()=>setAdd(false)}><div className="n-root n-stack"><label>Приём пищи<select value={meal} onChange={e=>setMeal(e.target.value as Meal)}>{meals.map(m=><option key={m} value={m}>{MEALS[m]}</option>)}</select></label><QuickAdd products={products} recent={recents} recipes={r} save={async items=>{await logItems(date,meal,items);setAdd(false);setStatus('Записано.')}}/></div></BottomSheet>}
 {editing&&<BottomSheet title="Запись в дневнике" onClose={()=>setEditing(undefined)}><div className="n-root n-stack"><EntryEditor key={editing.id} entry={editing} close={()=>setEditing(undefined)} save={async x=>{await updateEntry(x);setEditing(undefined);setStatus('Запись обновлена.')}} remove={async()=>{if(window.confirm('Удалить запись «'+editing.snapshot.name+'»?')){await entriesTable().delete(editing.id);setEditing(undefined);setStatus('Запись удалена.')}}}/></div></BottomSheet>}
 </>}
 {tab==='recipes'&&<Recipes recipes={r} products={products} draft={recipe} onDraft={setRecipe} onError={setError}/>}
 {tab==='history'&&<div className="n-history n-stack"><article className="n-card n-stack"><h3>Среднее за 7 дней</h3><p className="n-muted">До {labelDate(date)} включительно · дней с записями: {recentWeek.length} из 7</p>{week?<Macro data={week}/>:<p className="n-muted">Нет данных за этот период.</p>}</article><h3>Дни с записями</h3>{history.length?history.slice().reverse().map(d=><button className="n-card n-result" key={d.date} onClick={()=>{pickDay(d.date);pickTab('diary')}}><b>{d.date}</b><Macro data={d}/></button>):<button onClick={()=>pickTab('diary')}>Открыть дневник</button>}</div>}
 {tab==='products'&&<>{food!==undefined?<FoodEditor key={food?.id??'new'} value={food??undefined} onSave={()=>{setFood(undefined);setStatus('Карточка сохранена.')}} onCancel={()=>setFood(undefined)}/>:<><button className="n-primary" onClick={()=>setFood(null)}>Создать продукт</button><label>Фильтр продуктов<input type="search" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Название или категория"/></label>
 <div className="n-directory">{visibleProducts.map(p=><article key={p.id} className="n-directory-item"><details><summary><span><b>{p.name}</b><small>{p.category}</small></span><span className="n-quantity">{fmt(p.per100.kcal,0)} ккал<small>на 100 {UNITS[p.base]}</small></span></summary><div className="n-details"><Macro data={p.per100}/><Source data={p}/><div className="n-actions"><button onClick={()=>setFood(p)}>Изменить</button>{p.updatedAt>0&&<button onClick={()=>{if(window.confirm(p.origin==='seed'?'Сбросить изменения карточки?':'Удалить продукт из локальной базы? Записи в дневнике останутся.'))void act(()=>productsTable().delete(p.id))}}>{p.origin==='seed'?'Сбросить карточку':'Удалить'}</button>}</div></div></details><button className="quiet" aria-pressed={!!p.favorite} aria-label={(p.favorite?'Убрать из избранного: ':'В избранное: ')+p.name} onClick={()=>void act(()=>putProduct({...p,favorite:p.favorite?0:1,updatedAt:Date.now()}))}><Star size={16} fill={p.favorite?'currentColor':'none'}/></button></article>)}{filter.trim()&&!visibleProducts.length&&<p className="n-muted">Совпадений нет.</p>}</div></>}</>}
 </div>;
}
function FoodRow({entry:e,onOpen}:{entry:FoodEntry;onOpen:()=>void}){
 const kcal=calculate(e.snapshot,e.amount,e.unit)?.kcal
 const portion=e.unit==='piece'&&e.snapshot.portion ? fmt(e.amount)+' порц. · ≈ '+fmt(e.amount*e.snapshot.portion)+' '+UNITS[e.snapshot.base] : fmt(e.amount)+' '+UNITS[e.unit]
 return <button className="food-row" onClick={onOpen}><span className="food-name">{e.snapshot.name}</span><span className="food-measure">{portion}</span><span className="food-kcal">{kcal!==undefined?fmt(kcal,0)+' ккал':'—'}</span></button>
}
function EntryEditor({entry:e,close,save,remove}:{remove:()=>Promise<void>;entry:FoodEntry;close:()=>void;save:(e:FoodEntry)=>Promise<void>}){
 const [qty,setQty]=useState(String(e.amount)),[unit,setUnit]=useState<Unit>(e.unit),[date,setDate]=useState(e.date),[meal,setMeal]=useState<Meal>(e.meal),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const n=calculate(e.snapshot,numberInput(qty),unit);
 return <form className="n-card n-stack" onSubmit={async evt=>{evt.preventDefault();if(!n||busy)return;setBusy(true);setError('');try{await save({...e,amount:numberInput(qty),unit,date,meal})}catch(err){setError(err instanceof Error?err.message:'Не удалось сохранить запись.')}finally{setBusy(false)}}}><h3>{e.snapshot.name}</h3><Source data={e.snapshot}/><div className="n-grid2"><label>Дата<input type="date" value={date} onChange={x=>setDate(x.target.value)} required/></label><label>Приём пищи<select value={meal} onChange={x=>setMeal(x.target.value as Meal)}>{meals.map(m=><option key={m} value={m}>{MEALS[m]}</option>)}</select></label></div><Amount snapshot={e.snapshot} qty={qty} unit={unit} setQty={setQty} setUnit={setUnit}/>{n&&<Macro data={n}/>}<div className="n-actions"><button className="n-primary" disabled={!n||busy}>Сохранить запись</button><button type="button" onClick={close}>Отмена</button><button type="button" className="danger" disabled={busy} aria-label={'Удалить '+e.snapshot.name} onClick={async()=>{setBusy(true);try{await remove()}catch{setError('Не удалось удалить запись.')}finally{setBusy(false)}}}>Удалить</button></div>{error&&<p role="alert" className="n-error">{error}</p>}</form>;
}
