import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { dateTime, keyForTime, dateText, shortDate } from './logic';
export const fmt=(n:number|null|undefined,digits=1)=>n==null?'—':new Intl.NumberFormat('ru-RU',{maximumFractionDigits:digits}).format(n);
type Point={date:string}&Record<string,string|number|null>;type Series={key:string;label:string;color:string};
const DAY=86400000;
export default function Chart({rows,series,unit,missingBreaks=false,gapDays=1,autoMin=false}:{rows:Point[];series:Series[];unit:string;missingBreaks?:boolean;gapDays?:number;autoMin?:boolean}){
 const ordered=rows.filter(x=>Number.isFinite(dateTime(x.date))).slice().sort((a,b)=>a.date.localeCompare(b.date));
 if(!ordered.some(x=>series.some(s=>typeof x[s.key]==='number')))return <p className="p-empty">За этот период данных нет.</p>;
 const data=ordered.flatMap((r,i)=>{const t=dateTime(r.date),prev=ordered[i-1];return missingBreaks&&prev&&t-dateTime(prev.date)>gapDays*DAY?[{date:keyForTime(t-DAY),t:t-DAY},{...r,t}]:[{...r,t}]});
 const a=dateTime(ordered[0].date),b=dateTime(ordered.at(-1)!.date),span=(b-a)/DAY;
 const ticks=[...new Set([a,a+Math.round(span/3)*DAY,a+Math.round(span*2/3)*DAY,b])];
 return <figure className="p-chart" aria-label={series.map(s=>s.label).join(', ')+', '+unit}>
 <div className="p-plot"><ResponsiveContainer width="100%" height="100%" minWidth={0}><LineChart data={data} margin={{top:7,right:14,bottom:0,left:0}} accessibilityLayer>
   <CartesianGrid stroke="var(--border)" horizontal vertical={false}/>
   <XAxis type="number" dataKey="t" domain={a===b?[a-DAY,b+DAY]:[a,b]} ticks={ticks} tickFormatter={shortDate} tick={{fontSize:10,fill:'var(--muted)'}} axisLine={false} tickLine={false} height={23} minTickGap={5}/>
   <YAxis width={47} domain={autoMin?[(v:number)=>Math.floor(Number(v)-1),(v:number)=>Math.ceil(Number(v)+1)]:[0,'auto']} tickFormatter={n=>new Intl.NumberFormat('ru',{notation:Math.abs(n)>=10000?'compact':'standard',maximumFractionDigits:1}).format(n)} tick={{fontSize:10,fill:'var(--muted)'}} axisLine={false} tickLine={false}/>
   <Tooltip contentStyle={{background:'var(--surface)',border:'1px solid var(--border)',borderRadius:8,color:'var(--text)'}} labelFormatter={v=>dateText(keyForTime(Number(v)))} formatter={(v,n)=>[fmt(Number(v))+' '+unit,n]}/>
   {series.map((s,i)=><Line key={s.key} type="linear" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} strokeDasharray={i===1?'4 3':undefined} dot={{r:ordered.length>60?1.4:2.4,strokeWidth:0,fill:s.color}} activeDot={{r:4}} isAnimationActive={false} connectNulls={false}/>)}
  </LineChart></ResponsiveContainer></div>{series.length>1&&<figcaption className="p-legend">{series.map(s=><span key={s.key}><i aria-hidden style={{background:s.color}}/>{s.label}</span>)}</figcaption>}</figure>;
}
