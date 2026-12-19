import {useEffect,useRef,useState} from 'react';
import type {IScannerControls} from '@zxing/browser';
import {barcodeValid,lookupOff,normalizedBarcodes,searchOff,type OffResult} from './off';
import type {FoodProduct} from './schema';
function Camera({onCode,onClose}:{onCode:(s:string)=>void;onClose:()=>void}){
 const video=useRef<HTMLVideoElement>(null),onResult=useRef(onCode);onResult.current=onCode;
 const [error,setError]=useState(''),[starting,setStarting]=useState(true);
 useEffect(()=>{
  let alive=true,done=false,controls:IScannerControls|undefined;
  const element=video.current;
  function release(){controls?.stop();const stream=element?.srcObject;if(typeof MediaStream!=='undefined'&&stream instanceof MediaStream)stream.getTracks().forEach(t=>t.stop());if(element)element.srcObject=null;}
  async function start(){try{
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia||!element)throw Error('Для камеры нужен HTTPS или localhost. Можно ввести код вручную.');
    const {BrowserMultiFormatReader}=await import('@zxing/browser');if(!alive)return;
    const reader=new BrowserMultiFormatReader();
    controls=await reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'}},audio:false},element,(result,_error,ctrl)=>{
      if(!alive||done||!result)return;const code=result.getText().replace(/\s/g,'');if(!barcodeValid(code))return;done=true;ctrl.stop();onResult.current(code);
    });
    if(!alive||done)release();else setStarting(false);
   }catch(e){if(!alive)return;setStarting(false);setError(e instanceof Error&&e.name==='NotAllowedError'?'Нет разрешения на камеру. Разреши её в Safari или введи код вручную.':e instanceof Error&&e.name==='NotFoundError'?'Камера не найдена. Введи код вручную.':e instanceof Error&&e.message.startsWith('Для камеры')?e.message:'Не удалось запустить камеру. Введи код вручную.');}}
  void start();return ()=>{alive=false;release();};
 },[]);
 return <div className="n-stack"><video ref={video} playsInline muted autoPlay className="n-camera" aria-label="Рамка камеры для штрихкода"/>{starting&&!error&&<p className="n-muted">Запускаю камеру…</p>}{error&&<p role="alert" className="n-error">{error}</p>}<button type="button" onClick={onClose}>Закрыть камеру</button></div>;
}
export default function BarcodeTools({products,onProduct,onRemote,onCreate}:{products:FoodProduct[];onProduct:(p:FoodProduct)=>void;onRemote:(r:OffResult)=>void;onCreate:(code:string)=>void}){
 const [query,setQuery]=useState(''),[code,setCode]=useState(''),[scan,setScan]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[results,setResults]=useState<OffResult[]>([]);
 const running=useRef(false);
 async function run(type:'name'|'code',value:string){
  if(running.current)return;setMessage('');setResults([]);running.current=true;setBusy(true);
  try{
   if(type==='code'){
    const [main]=normalizedBarcodes(value);
    if(!main||!barcodeValid(main))throw Error('Нужны 8 или 12–14 цифр штрихкода.');
    const keys=normalizedBarcodes(main);
    const found=products.find(p=>p.barcode&&keys.includes(p.barcode));if(found){onProduct(found);return;}
    const p=await lookupOff(main);if(!p)throw Error('Штрихкод не найден. Можно ввести данные с упаковки.');setResults([p]);
   }else{const list=await searchOff(value);setResults(list);if(!list.length)setMessage('Совпадений нет. Попробуй другое название.');}
  }catch(e){setMessage(e instanceof Error?e.message:'Не удалось открыть онлайн-каталог.');}finally{running.current=false;setBusy(false);}
 }
 return <div className="n-stack"><p className="n-muted">В <a href="https://world.openfoodfacts.org/terms-of-use" target="_blank" rel="noreferrer">Open Food Facts</a> отправляется только название или штрихкод. Камера читает код на устройстве.</p>
 <form className="n-row" onSubmit={e=>{e.preventDefault();void run('name',query);}}><label>Название онлайн<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Название с упаковки" maxLength={80}/></label><button disabled={busy}>Найти</button></form>
 <form className="n-row" onSubmit={e=>{e.preventDefault();void run('code',code);}}><label>Штрихкод<input inputMode="numeric" value={code} onChange={e=>setCode(e.target.value.replace(/[^\d]/g,''))} maxLength={14}/></label><button disabled={busy}>Проверить</button></form>
 {!scan&&<button type="button" onClick={()=>setScan(true)} disabled={busy}>Сканировать камерой</button>}
 {scan&&<Camera onClose={()=>setScan(false)} onCode={s=>{setScan(false);setCode(s);void run('code',s);}}/>}
 {busy&&<p role="status">Ищу…</p>}{message&&<p role="status" className="n-muted">{message}</p>}
 {results.map(r=><button type="button" className="n-result" key={r.barcode} onClick={()=>onRemote(r)}><b>{r.name}</b><small>{r.brand || r.barcode}{Object.values(r.per100).some(x=>x===undefined)?' · КБЖУ неполные':''}</small></button>)}
 <button type="button" onClick={()=>onCreate(code)}>Ввести данные с этикетки</button><small>Данные: Open Food Facts (ODbL / DbCL). Проверь значения на упаковке.</small></div>;
}
