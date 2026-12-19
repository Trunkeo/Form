import type { BaseUnit, Nutrients } from './schema';
const host='https://world.openfoodfacts.org';
const fields='code,product_name,product_name_ru,brands,nutriments,product_quantity_unit,serving_quantity,serving_quantity_unit';
const identity={app_name:'FORM',app_version:'1.2',app_platform:'Web'};
type UnknownRecord = Record<string,unknown>;
const obj=(x:unknown):UnknownRecord=>x && typeof x==='object' && !Array.isArray(x)? x as UnknownRecord : {};
const getStr=(x:unknown)=>typeof x==='string'?x.trim().slice(0,200):'';
const textEntities:Record<string,string>={'&quot;':'"','&#34;':'"','&amp;':'&','&nbsp;':' ','&apos;':"'",'&#39;':"'"};
const humanText=(x:unknown)=>getStr(x).replace(/&(?:quot|#34|amp|nbsp|apos|#39);/g,match=>textEntities[match]).trim();
const getNum=(x:unknown,max:number): number|undefined => {const n=typeof x==='number'?x:typeof x==='string'&&x.trim()?Number(x):NaN;return Number.isFinite(n)&&n>=0&&n<=max?n:undefined};
export type OffResult={ barcode:string;name:string;brand:string;per100:Partial<Nutrients>;base?:BaseUnit;portion?:number;url:string; };
export const barcodeValid = (s:string) => /^(?:\d{8}|\d{12,14})$/.test(s);
export function normalizedBarcodes(s:string){const s0=s.replace(/\s/g,'');return [...new Set([s0,s0.length===12?'0'+s0:s0,s0.length===13&&s0.startsWith('0')?s0.slice(1):s0])];}
export function readOff(x:unknown): OffResult|null {
 const p=obj(x), barcode=getStr(p.code), name=humanText(p.product_name_ru)||humanText(p.product_name);if(!barcodeValid(barcode)||!name)return null;
 const n=obj(p.nutriments),per100={kcal:getNum(n['energy-kcal_100g'],1000),protein:getNum(n.proteins_100g,100),fat:getNum(n.fat_100g,100),carbs:getNum(n.carbohydrates_100g,100)};
 const unit=getStr(p.product_quantity_unit).toLowerCase(),base= unit==='g'||unit==='kg'?'g':unit==='ml'||unit==='cl'||unit==='l'?'ml':undefined;
 const portion=base && p.serving_quantity_unit===base ? getNum(p.serving_quantity,100000) || undefined : undefined;
 return {barcode,name,brand:humanText(p.brands),per100,base,portion,url:host+'/product/'+barcode};
}
const last:Record<'search'|'barcode',number>={search:0,barcode:0};
async function request(path:string,params:Record<string,string>,kind:keyof typeof last) {
 if(!navigator.onLine)throw Error('Нет интернета. Локальные продукты и дневник доступны.');
 const now=Date.now(); if(now-last[kind]<(kind==='search'?6500:4500))throw Error('Подожди несколько секунд перед новым запросом.');last[kind]=now;
 const ctl=new AbortController(), timer=window.setTimeout(()=>ctl.abort(),9000);
 try{
   const response=await fetch(host+path+'?'+new URLSearchParams({...params,...identity}),{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}});
   if(response.status===404 && kind==='barcode')return {};
   if(response.status===429 || response.status===503)throw Error('Open Food Facts ограничил запросы. Попробуй позже.');
   if(!response.ok)throw Error('Open Food Facts сейчас недоступен.');
   return obj(await response.json());
 } catch(e){if(e instanceof Error && (e.name==='AbortError'||e instanceof TypeError))throw Error('Нет ответа Open Food Facts. Проверь интернет или введи данные с упаковки.');throw e;}
 finally{clearTimeout(timer);}
}
export async function searchOff(query:string) {
 const q=query.trim();if(q.length<3||q.length>80)throw Error('Введи название продукта: от 3 до 80 символов.');
 const data=await request('/cgi/search.pl',{search_terms:q,search_simple:'1',action:'process',json:'1',page_size:'12',fields},'search');
 return [...new Map((Array.isArray(data.products)?data.products:[]).map(readOff).filter((x):x is OffResult=>!!x).map(x=>[x.barcode,x])).values()];
}
export async function lookupOff(code:string) {
 if(!barcodeValid(code))throw Error('Нужны 8 или 12–14 цифр штрихкода.');
 const d=await request('/api/v2/product/'+encodeURIComponent(code)+'.json',{fields},'barcode');return readOff(d.product);
}
