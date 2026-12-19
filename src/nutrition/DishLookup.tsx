import {useEffect,useRef,useState} from 'react';
import {fmt} from './logic';
import {normalizedBarcodes,searchOff,type OffResult} from './off';
import {searchReferenceDishes} from './referenceDishes';
import {putProduct} from './repository';
import type {FoodProduct} from './schema';

type Results = {kind:'reference'; rows:FoodProduct[]} | {kind:'packaged'; rows:OffResult[]};
type Props = {query:string; products:FoodProduct[]; onSelect:(p:FoodProduct)=>void; onRemote:(r:OffResult)=>void};

export default function DishLookup({query,products,onSelect,onRemote}:Props){
  const q=query.trim();
  const [results,setResults]=useState<Results>(),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const alive=useRef(true),lock=useRef(false);
  useEffect(()=>{alive.current=true; return ()=>{alive.current=false}},[]);
  if(q.length<2 || q.length>80)return null;
  async function act(task:()=>Promise<void>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage('');
    try{await task()}catch(e){if(alive.current)setMessage(e instanceof Error?e.message:'Не удалось получить данные. Попробуй ещё раз.')}finally{lock.current=false;if(alive.current)setBusy(false)}
  }
  function search(kind:Results['kind']){void act(async()=>{
    setResults(undefined);
    const found:Results=kind==='reference'?{kind,rows:await searchReferenceDishes(q)}:{kind,rows:await searchOff(q)};
    if(!alive.current)return;
    setResults(found);
    if(!found.rows.length)setMessage(kind==='reference'?'В справочнике блюд совпадений нет. Измени название или внеси свой рецепт.':'В Open Food Facts совпадений нет. Попробуй название и марку с этикетки.');
  })}
  function chooseReference(row:FoodProduct){void act(async()=>{
    const cached=products.find(p=>p.id===row.id);
    const product=cached??await putProduct({...row,updatedAt:Date.now()});
    if(alive.current)onSelect(product);
  })}
  function choosePackaged(row:OffResult){
    const keys=normalizedBarcodes(row.barcode);
    const cached=products.find(p=>p.id==='off-'+row.barcode || (p.barcode && keys.includes(p.barcode)));
    if(cached)onSelect(cached);else onRemote(row);
  }
  return <section className="n-card n-stack" aria-label="Другие источники">
    <h4>Поиск за пределами личной базы</h4>
    <p className="n-muted">Для обычного блюда выбери справочник. Для готового блюда с упаковки проверь марку и этикетку.</p>
    <div className="n-actions"><button type="button" disabled={busy} onClick={()=>search('reference')}>В справочнике блюд</button><button type="button" disabled={busy||q.length<3} onClick={()=>search('packaged')}>В Open Food Facts</button></div>
    <small>Кнопка Open Food Facts отправит только показанный запрос «{q}». FORM не прикладывает профиль или записи дневника.</small>
    {busy&&<p role="status">Ищу или сохраняю…</p>}{message&&<p role="status">{message}</p>}
    {results?.kind==='reference'&&results.rows.length>0&&<div className="n-stack"><p>Справочные примеры · рецепт и КБЖУ твоей порции могут отличаться.</p>{results.rows.map(row=><button type="button" key={row.id} className="n-result" disabled={busy} onClick={()=>chooseReference(row)}><b>{row.name}</b><small>≈ {fmt(row.per100.kcal,0)} ккал / 100 {row.base==='g'?'г':'мл'} · {row.sourceLabel}</small></button>)}</div>}
    {results?.kind==='packaged'&&results.rows.length>0&&<div className="n-stack"><p>Готовые продукты · Open Food Facts (ODbL / DbCL)</p>{results.rows.map(row=><button type="button" key={row.barcode} className="n-result" disabled={busy} onClick={()=>choosePackaged(row)}><b>{row.name}</b><small>{row.brand||row.barcode}{Object.values(row.per100).some(x=>x===undefined)?' · КБЖУ неполные':''}</small></button>)}</div>}
  </section>;
}
