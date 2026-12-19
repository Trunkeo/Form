import {BUILTIN_EXERCISES,weighted} from './model'
import type {ExerciseKind,WorkoutSessionExercise,WorkoutSet} from './schema'
import type {Delta,exerciseInsight} from './insights'

type ExerciseResult={
 ex: WorkoutSessionExercise
 sets: WorkoutSet[]
 insight: ReturnType<typeof exerciseInsight>
 previousDate?: string
}
const num=(n:number,digits=2)=>n.toLocaleString('ru-RU',{maximumFractionDigits:digits})
const dateText=(d:string)=>new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'})
function setText(kind:ExerciseKind,s:WorkoutSet){
 if(kind==='time'||kind==='cardio')return num(s.seconds)+' с'+(kind==='cardio'&&s.distanceKm?' · '+num(s.distanceKm)+' км':'')
 if(weighted(kind))return (kind==='weighted'?'+':'')+num(s.weight)+' кг × '+num(s.reps)+' повт.'
 return num(s.reps)+' повт.'
}
function compactSets(kind:ExerciseKind,sets:WorkoutSet[]){
 const out:{result:string;count:number}[]=[]
 for(const s of sets){
  const result=setText(kind,s),last=out.at(-1)
  if(last?.result===result)last.count++
  else out.push({result,count:1})
 }
 return out.map(({result,count})=>count>1?count+' × ('+result+')':result)
}
function changeText(d:Delta,kind:ExerciseKind){
 const unit=d.metric==='reps'?'повт.':kind==='weighted'?'кг доп. веса':'кг'
 const at=d.anchor?(d.anchor.unit==='kg'?' при '+(kind==='weighted'?'+':'')+num(d.anchor.value)+' кг':' при '+num(d.anchor.value)+' повт.'):''
 const rounded=Math.round(d.percent*10)/10
 const delta=rounded===0?(d.percent===0?'без изменений':'< 0,1% по модулю'):(rounded>0?'+':'−')+num(Math.abs(rounded),1)+'%'
 return {beforeAfter:num(d.before)+' → '+num(d.after)+' '+unit+at,delta}
}
export default function WorkoutReport({rows}:{rows:ExerciseResult[]}){
 const results=rows.filter(r=>r.sets.some(s=>s.done))
 const muscles=new Map<string,number>()
 for(const {ex,insight} of results){
  if(insight.work.length)muscles.set(ex.muscle,(muscles.get(ex.muscle)??0)+insight.work.length)
 }
 return <div className="workout-breakdown stack">
  {!!muscles.size&&<section aria-label="Основные группы" className="stack">
   <h3>Основная нагрузка</h3>
   <div className="muscle-tags">{[...muscles].sort((a,b)=>b[1]-a[1]).map(([muscle,count])=><span className="small" key={muscle}>{muscle} · {count} подх.</span>)}</div>
   <p className="muted small">Рабочие подходы по основной группе упражнения. Дополнительные группы указаны ниже.</p>
  </section>}
  <section className="stack" aria-label="Разбивка по упражнениям">
   <h3>По упражнениям</h3>
   {results.length===0&&<p className="muted small">Выполненных подходов нет.</p>}
   {results.map(({ex,sets,insight,previousDate})=>{
    const standard=BUILTIN_EXERCISES.find(x=>x.id===ex.exerciseId&&x.kind===ex.kind&&x.muscle===ex.muscle)
    const secondary=[...new Set(ex.secondary??standard?.secondary??[])].filter(x=>x!==ex.muscle)
    const compact=compactSets(ex.kind,insight.work)
    return <article className="inset stack" key={ex.id}>
     <div><h3>{ex.name}</h3><p className="small muted">Основная группа: {ex.muscle}{secondary.length?' · Дополнительно: '+secondary.join(', '):''}</p></div>
     <p className="small">{insight.work.length?insight.work.length+' раб. подх.'+(insight.totalReps?' · '+insight.totalReps+' повт. всего':''):'Только разминка'}{insight.work.length>0&&insight.warmups>0?' · разминка: '+insight.warmups:''}</p>
     {compact.length>0&&<p className="small">{compact.slice(0,3).join(' · ')}{compact.length>3?' · …':''}</p>}
     {(insight.warmups>0||compact.length>3)&&<details>
      <summary className="workout-result-summary small">Все выполненные подходы</summary>
      <ol className="workout-sets-list">{sets.map((s,i)=>s.done&&<li className="small" key={s.id}>{i+1}. {setText(ex.kind,s)}{s.warmup?' · разминка':''}</li>)}</ol>
     </details>}
     {insight.work.length>0&&ex.kind!=='time'&&ex.kind!=='cardio'&&<div className="workout-compare">
      <p className="small muted">{previousDate?'Сравнение с '+dateText(previousDate):'Пока нет прошлых рабочих подходов'}</p>
      {insight.deltas.map(d=>{const t=changeText(d,ex.kind);return <p className="small" key={d.metric}>{t.beforeAfter} · <strong className={d.percent>0?'accent':undefined}>{t.delta}</strong></p>})}
      {previousDate&&insight.deltas.length===0&&<p className="small muted">Нет подходов с одинаковым весом или числом повторов. Процент не рассчитан.</p>}
     </div>}
    </article>
   })}
  </section>
 </div>
}
