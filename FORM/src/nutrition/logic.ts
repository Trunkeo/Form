import type { FoodProduct, FoodSnapshot, Nutrients, Unit } from './schema';
export const zero = (): Nutrients => ({kcal:0,protein:0,fat:0,carbs:0});
export const scale = (n: Nutrients, k:number): Nutrients => ({kcal:n.kcal*k,protein:n.protein*k,fat:n.fat*k,carbs:n.carbs*k});
export function sum(rows: Nutrients[]): Nutrients {return rows.reduce((a,b)=>({kcal:a.kcal+b.kcal,protein:a.protein+b.protein,fat:a.fat+b.fat,carbs:a.carbs+b.carbs}),zero());}
export function calculate(s: FoodSnapshot, amount:number, unit:Unit): Nutrients | null {
  if (!Number.isFinite(amount) || amount<=0 || amount>100000) return null;
  const basis = unit===s.base ? amount : unit==='piece' && s.portion && s.portion>0 ? amount*s.portion : 0;
  return basis>0 ? scale(s.per100,basis/100) : null;
}
export const numberInput = (s:string) => s.trim() === '' ? NaN : Number(s.replace(',','.'));
export const fmt = (n:number, decimals=1) => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:decimals}).format(n);
export function localDate(d=new Date()) {return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
export function dayShift(s:string, delta:number) {const d=new Date(s+'T12:00:00'); d.setDate(d.getDate()+delta); return localDate(d);}
export const normalize = (s:string) => s.toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function score(text:string,p:FoodProduct) {
  const q=normalize(text); if (!q) return 0;
  const names=[p.name,...p.aliases].map(normalize);
  if (names.includes(q) || p.barcode===q) return 3;
  if (names.some(a=>a.startsWith(q))) return 2;
  return q.length>=2 && names.some(a=>a.includes(q) || q.split(' ').every(w=>a.includes(w))) ? 1 : 0;
}
export function searchLocal(text:string, products:FoodProduct[]): FoodProduct[] {
  return products.map(p=>({p,s:score(text,p)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s || a.p.name.localeCompare(b.p.name,'ru')).map(x=>x.p);
}
export type Parsed = { text:string; name:string; amount?:number; unit?:Unit; candidates:FoodProduct[]; confirmedId?:string };
const grams = /^(?:кг|кил)/i; const liter = /^(?:л$|лит)/i;
const unitsPattern = '(кг|килограммов|килограмма|килограмм|граммов|грамма|грамм|гр\\.?|г|миллилитров|миллилитра|миллилитр|мл|литров|литра|литр|л|порций|порции|порция|штук|штуки|штука|шт\\.?)';
export function parseFood(text:string, products:FoodProduct[]): Parsed[] {
  return text.trim().split(/[,;\n]+(?=\s)|(?<!\d),|,(?!\d)|[;\n]|\s+и\s+/iu).map(s=>s.trim()).filter(Boolean).map(part=>{
    const explicit = new RegExp('(^|\\s)(\\d+(?:[.,]\\d+)?)\\s*'+unitsPattern+'(?=\\s|$)','iu').exec(part);
    const bare = explicit ? undefined : /^(\d+(?:[.,]\d+)?)\s+(.+)$/u.exec(part) ?? undefined;
    const tail = explicit || bare ? undefined : /^(.+?)\s+(\d+(?:[.,]\d+)?)$/u.exec(part) ?? undefined;
    const raw = explicit?.[2] ?? bare?.[1] ?? tail?.[2];
    const name = explicit ? (part.slice(0,explicit.index)+' '+part.slice(explicit.index+explicit[0].length)).trim() : bare?.[2] ?? tail?.[1] ?? part;
    const u = explicit?.[3]?.toLowerCase(); let unit:Unit | undefined;
    const multiplier = u && (grams.test(u) || liter.test(u)) ? 1000 : 1;
    if (u) unit = /^(?:мл|миллилит|л|лит)/i.test(u) ? 'ml' : /^(?:ш|порц)/i.test(u) ? 'piece' : 'g';
    else if (bare) unit='piece';
    const q = Number(raw?.replace(',','.'))*multiplier;
    const amount = Number.isFinite(q) && q>0 && q<=100000 ? q : undefined;
    const scored = searchLocal(name,products);
    const exact = scored.filter(p=>score(name,p)===3);
    const compatible = exact.filter(p => !unit || unit===p.base || (unit==='piece' && p.portion!==undefined));
    const candidates = (compatible.length ? compatible : exact.length ? exact : scored).slice(0,10);
    return {text:part,name,amount,unit,candidates,confirmedId:compatible.length===1 ? compatible[0]?.id : undefined};
  });
}
