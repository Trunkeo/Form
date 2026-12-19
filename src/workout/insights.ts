import type {ExerciseKind,WorkoutSet} from './schema'
import {weighted,workSets} from './model'

export type Delta={metric:'reps'|'weight';before:number;after:number;percent:number;anchor?:{unit:'kg'|'reps';value:number}}
export type HistoryGroup={id:string;date:string;startedAt:number;sets:WorkoutSet[]}
export function nearestWorkHistory(groups:HistoryGroup[]){
 return groups.filter(g=>g.sets.some(s=>s.done&&!s.warmup)).sort((a,b)=>b.startedAt-a.startedAt||a.id.localeCompare(b.id))[0]
}
function byAnchor(rows:WorkoutSet[],anchor:'weight'|'reps',value:'weight'|'reps'){
 const peaks=new Map<number,number>()
 for(const row of rows){const a=row[anchor],v=row[value];if(Number.isFinite(a)&&Number.isFinite(v)&&a>0&&v>0)peaks.set(a,Math.max(peaks.get(a)??0,v))}
 return peaks
}
export function exerciseInsight(kind:ExerciseKind,sets:WorkoutSet[],previous:WorkoutSet[]=[]){
 const work=workSets(sets),prior=workSets(previous),deltas:Delta[]=[]
 const push=(metric:Delta['metric'],before:number,after:number,anchor?:Delta['anchor'])=>{
  if(before<=0||after<=0||!Number.isFinite(before)||!Number.isFinite(after))return
  deltas.push({metric,before,after,percent:(after-before)/before*100,anchor})
 }
 if(weighted(kind)){
  for(const [a,v,unit] of [['weight','reps','kg'],['reps','weight','reps']] as const){
   const now=byAnchor(work,a,v),then=byAnchor(prior,a,v)
   // Highest common anchor is deterministic; never select the largest gain.
   const anchor=[...now.keys()].filter(k=>then.has(k)).sort((x,y)=>y-x)[0]
   if(anchor!==undefined)push(v,then.get(anchor)!,now.get(anchor)!,{unit,value:anchor})
  }
 }else if(kind==='bodyweight'){
  const best=(rows:WorkoutSet[])=>rows.reduce((n,s)=>Math.max(n,s.reps),0)
  push('reps',best(prior),best(work))
 }
 return {work,warmups:sets.filter(s=>s.done&&s.warmup).length,totalReps:(kind==='bodyweight'||weighted(kind))?work.reduce((n,s)=>n+s.reps,0):0,deltas}
}
