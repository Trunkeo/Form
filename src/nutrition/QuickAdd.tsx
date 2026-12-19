import {useState} from 'react';
import BarcodeTools from './BarcodeTools';
import DishLookup from './DishLookup';
import FoodEditor,{Amount,Macro,Source,unitLabel,unitsFor} from './FoodEditor';
import {calculate,fmt,numberInput,parseFood,searchLocal,type Parsed} from './logic';
import type {OffResult} from './off';
import {ingredientsTable,recipeSnapshot,snapshot,type DraftItem} from './repository';
import type {FoodProduct,FoodSnapshot,Recipe,Unit} from './schema';
type Review=Parsed&{chosen?:FoodProduct;qty:string;chosenUnit?:Unit;lookup:string};
const modes={search:'Поиск',text:'Текст',off:'Штрихкод / онлайн',recipes:'Блюда'};
type Mode=keyof typeof modes;
export default function QuickAdd({products,recent,recipes,save,close}:{products:FoodProduct[];recent:FoodProduct[];recipes:Recipe[];save:(items:DraftItem[])=>Promise<void>;close:()=>void}){
 const [mode,setMode]=useState<Mode>('search'),[query,setQuery]=useState(''),[text,setText]=useState(''),[review,setReview]=useState<Review[]>([]);
 const [picked,setPicked]=useState<{productId:string;snapshot:FoodSnapshot}>(),[qty,setQty]=useState(''),[unit,setUnit]=useState<Unit>('g');
 const [editor,setEditor]=useState<{remote?:OffResult;code?:string;reviewIndex?:number}>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 function pick(productId:string,s:FoodSnapshot,portion=false){setPicked({productId,snapshot:s});setQty(portion?'1':'');setUnit(portion?'piece':s.base);setError('')}
 function product(p:FoodProduct){pick(p.id,snapshot(p))}
 async function recipe(r:Recipe){try{const ingredients=await ingredientsTable().where('recipeId').equals(r.id).toArray();if(!ingredients.length)throw Error('Добавь ингредиенты в рецепт.');pick('recipe-'+r.id,recipeSnapshot(r,ingredients),true)}catch(e){setError(e instanceof Error?e.message:'Не удалось открыть блюдо.')}}
 function change(i:number,row:Partial<Review>){setReview(prev=>prev.map((r,j)=>i===j?{...r,...row}:r))}
 function choose(i:number,p:FoodProduct){const u=review[i]?.chosenUnit;change(i,{chosen:p,chosenUnit:u&&unitsFor(p).includes(u)?u:undefined,lookup:''})}
 async function commit(items:DraftItem[]){if(busy)return;setBusy(true);setError('');try{await save(items)}catch(e){setError(e instanceof Error?e.message:'Не удалось записать еду.')}finally{setBusy(false)}}
 function list(title:string,rows:FoodProduct[]){return rows.length>0&&<div className="n-stack"><h4>{title}</h4>{rows.map(p=><button type="button" className="n-result" key={p.id} onClick={()=>product(p)}><b>{p.name}</b><small>{fmt(p.per100.kcal,1)} ккал / 100 {p.base==='g'?'г':'мл'}</small></button>)}</div>}
 const matches=query.trim()?searchLocal(query,products):[], n=picked?calculate(picked.snapshot,numberInput(qty),unit):null;
 return <section className="n-card n-stack" aria-label="Добавить еду"><div className="n-row n-between"><h3>Добавить еду</h3><button type="button" onClick={close}>Закрыть</button></div>
 <div className="n-tabs" aria-label="Способ записи">{(Object.keys(modes) as Mode[]).map(k=><button key={k} aria-pressed={mode===k} onClick={()=>{setMode(k);setPicked(undefined);setEditor(undefined);setError('')}}>{modes[k]}</button>)}</div>
 {editor?<FoodEditor key={editor.remote?.barcode??editor.code??'new'} initialCode={editor.code} remote={editor.remote} onCancel={()=>setEditor(undefined)} onSave={p=>{if(editor.reviewIndex!==undefined)choose(editor.reviewIndex,p);else product(p);setEditor(undefined)}}/>:
 picked?<div className="n-stack"><h4>{picked.snapshot.name}</h4><Source data={picked.snapshot}/><Amount snapshot={picked.snapshot} qty={qty} unit={unit} setQty={setQty} setUnit={setUnit}/>{n&&<Macro data={n}/>}<div className="n-actions"><button disabled={!n||busy} className="n-primary" onClick={()=>void commit([{...picked,amount:numberInput(qty),unit}])}>Записать</button><button onClick={()=>setPicked(undefined)}>Назад к списку</button></div></div>:
 mode==='search'?<div className="n-stack"><label>Продукт<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Например, банан" type="search"/></label>{query.trim()?(matches.length?list('Совпадения',matches):<p className="n-muted">Не нашёл в локальной базе.</p>):<>{list('Недавние',recent)}{list('Избранное',products.filter(p=>p.favorite))}{list('Каталог',products)}</>}<DishLookup key={query.trim()} query={query} products={products} onSelect={product} onRemote={remote=>setEditor({remote})}/><button onClick={()=>setEditor({})}>Создать продукт вручную</button></div>:
 mode==='off'?<BarcodeTools products={products} onProduct={product} onRemote={remote=>setEditor({remote})} onCreate={code=>setEditor({code})}/>:
 mode==='recipes'?<div className="n-stack">{recipes.length?recipes.map(r=><button className="n-result" key={r.id} onClick={()=>void recipe(r)}><b>{r.name}</b><small>Порция ≈ {fmt(r.yieldGrams/r.portions)} г</small></button>):<p className="n-muted">Сохрани первое блюдо во вкладке «Блюда».</p>}</div>:
 <div className="n-stack"><form className="n-stack" onSubmit={e=>{e.preventDefault();setError('');setReview(parseFood(text,products).map(r=>({...r,chosen:r.candidates.find(p=>p.id===r.confirmedId),qty:r.amount?.toString()??'',chosenUnit:r.unit,lookup:''})))}}><label>Что съел<textarea rows={2} placeholder="200 г гречки, 150 г курицы, 2 яйца" maxLength={700} value={text} onChange={e=>setText(e.target.value)}/></label><button disabled={!text.trim()}>Разобрать текст</button></form>
 {review.map((r,i)=>{const s=r.chosen&&snapshot(r.chosen),opts=r.lookup?searchLocal(r.lookup,products).slice(0,20):r.candidates,unique=[...new Map([...(r.chosen?[r.chosen]:[]),...opts].map(p=>[p.id,p])).values()],u=s&&r.chosenUnit&&unitsFor(s).includes(r.chosenUnit)?r.chosenUnit:undefined,calc=s&&u?calculate(s,numberInput(r.qty),u):null;
 return <div key={i} className="n-card n-stack"><b>{r.text}</b><label>Уточнить название<input type="search" value={r.lookup} placeholder={r.name} onChange={e=>change(i,{lookup:e.target.value})}/></label><label>Вариант<select value={r.chosen?.id??''} onChange={e=>{const p=unique.find(x=>x.id===e.target.value);if(p)choose(i,p);else change(i,{chosen:undefined})}}><option value="">{unique.length?'Выбери продукт':'Не найдено'}</option>{unique.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 {!s&&<><DishLookup key={r.lookup.trim()||r.name} query={r.lookup.trim()||r.name} products={products} onSelect={p=>choose(i,p)} onRemote={remote=>setEditor({remote,reviewIndex:i})}/><button onClick={()=>setEditor({reviewIndex:i})}>Создать продукт вручную</button></>}
 {s&&<><Source data={s}/><div className="n-grid2"><label>Количество<input inputMode="decimal" value={r.qty} onChange={e=>change(i,{qty:e.target.value})}/></label><label>Единица<select value={u??''} onChange={e=>change(i,{chosenUnit:(e.target.value as Unit)||undefined})}><option value="">Уточни</option>{unitsFor(s).map(v=><option key={v} value={v}>{unitLabel(s,v)}</option>)}</select></label></div>{calc&&<Macro data={calc}/>}</>}</div>})}
 {!!review.length&&<button className="n-primary" disabled={busy} onClick={()=>{const items:DraftItem[]=[];for(const r of review){const u=r.chosenUnit;if(!r.chosen||!u){setError('Уточни продукт, количество и единицу в каждой строке.');return}const s=snapshot(r.chosen),amount=numberInput(r.qty);if(!calculate(s,amount,u)){setError('Проверь количество и совместимость единиц.');return}items.push({productId:r.chosen.id,snapshot:s,amount,unit:u})}void commit(items)}}>Записать всё</button>}</div>}
 {error&&<p role="alert" className="n-error">{error}</p>}</section>;
}
