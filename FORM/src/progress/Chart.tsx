import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { dateTime, keyForTime, dateText, shortDate } from './logic';
export const fmt=(n:number|null|undefined,digits=1)=>n==null?'—':new Intl.NumberFormat('ru-RU',{maximumFractionDigits:digits}).format(n);
type Point={date:string}&Record<string,string|number|null>;type Series={key:string;label:string;color:string};
const DAY=86400000;
export default function Chart({rows,series,unit,missingBreaks=false,autoMin=false}:{rows:Point[];series:Series[];unit:string;missingBreaks?:boolean;autoMin?:boolean}){
 const ordered=rows.filter(x=>Number.isFinite(dateTime(x.date))).slice().sort((a,b)=>a.date.localeCompare(b.date));
 if(!ordered.some(x=>series.some(s=>typeof x[s.key]==='number')))return <p className="p-empty">В этом периоде пока нет записей для графика.</p>;
 const data=ordered.flatMap((r,i)=>{const t=dateTime(r.date),prev=ordered[i-1];return missingBreaks&&prev&&t-dateTime(prev.date)>DAY?[{date:keyForTime(t-DAY),t:t-DAY},{...r,t}]:[{...r,t}]});
 const a=dateTime(ordered[0].date),b=dateTime(ordered.at(-1)!.date),span=(b-a)/DAY;
 const ticks=[...new Set([a,a+Math.round(span/3)*DAY,a+Math.round(span*2/3)*DAY,b])];
 return <div className="p-chart">{series.length>1&&<div className="p-legend">{series.map(s=><span key={s.key}><i aria-hidden style={{background:s.color}}/>{s.label}</span>)}</div>}<div style={{height:224,width:'100%',minWidth:0}}>
  <ResponsiveContainer width="100%" height="100%" minWidth={0}><LineChart data={data} margin={{top:10,right:12,bottom:3,left:0}} accessibilityLayer>
   <CartesianGrid stroke="#2A2D29" strokeDasharray="3 4" vertical={false}/>
   <XAxis type="number" dataKey="t" domain={a===b?[a-DAY,b+DAY]:[a,b]} ticks={ticks} tickFormatter={shortDate} tick={{fontSize:11,fill:'#B3B7AE'}} axisLine={false} tickLine={false}/>
   <YAxis width={48} domain={autoMin?[(v:number)=>Math.floor(Number(v)-1),(v:number)=>Math.ceil(Number(v)+1)]:[0,'auto']} tick={{fontSize:11,fill:'#B3B7AE'}} axisLine={false} tickLine={false}/>
   <Tooltip contentStyle={{background:'#222522',border:'1px solid #3C413A',borderRadius:10,color:'#F2F1ED'}} labelFormatter={v=>dateText(keyForTime(Number(v)))} formatter={(v,n)=>[fmt(Number(v))+' '+unit,n]}/>
   {series.map(s=><Line key={s.key} type="linear" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} dot={{r:ordered.length>60?1.6:3,strokeWidth:0,fill:s.color}} activeDot={{r:5}} isAnimationActive={false} connectNulls={false}/>)}
  </LineChart></ResponsiveContainer></div></div>;
}
