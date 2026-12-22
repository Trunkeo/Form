import {weighted} from './model'
import type {ExerciseKind,WorkoutSessionExercise,WorkoutSet} from './schema'
import type {Delta,exerciseInsight} from './insights'

type ExerciseResult={ex:WorkoutSessionExercise;sets:WorkoutSet[];insight:ReturnType<typeof exerciseInsight>;previousDate?:string}
const num=(n:number,digits=2)=>n.toLocaleString('ru-RU',{maximumFractionDigits:digits})
const dateText=(d:string)=>new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'})
const weight=(kind:ExerciseKind,n:number)=>(kind==='weighted'?'+':'')+num(n)
function measure(kind:ExerciseKind,s:WorkoutSet){
 if(kind==='time'||kind==='cardio')return num(s.seconds)+' с'+(kind==='cardio'&&s.distanceKm?' · '+num(s.distanceKm)+' км':'')
 return (weighted(kind)?weight(kind,s.weight)+' кг × ':'')+num(s.reps)+' повт.'
}
function Comparison({delta:d,kind,date}:{delta:Delta;kind:ExerciseKind;date?:string}){
 const unit=d.metric==='reps'?'повт.':kind==='weighted'?'кг доп. веса':'кг'
 const at=d.anchor?(d.anchor.unit==='kg'?' при '+weight(kind,d.anchor.value)+' кг':' при '+num(d.anchor.value)+' повт.'):''
 const rounded=Math.round(d.percent*10)/10
 const change=rounded===0?(d.percent===0?'без изменений':'< 0,1% по модулю'):(rounded>0?'+':'−')+num(Math.abs(rounded),1)+'%'
 return <p className="wk-comparison" title={date?'Сравнение с '+dateText(date):undefined}>Лучший подход{at}: <b>{num(d.before)} → {num(d.after)} {unit}</b> <span className={d.percent>0?'accent':''}>({change})</span></p>
}
function SetTable({kind,rows}:{kind:ExerciseKind;rows:WorkoutSet[]}){
 const isWeighted=weighted(kind),timed=kind==='time'||kind==='cardio'
 if(!rows.length)return null
 const same=kind==='bodyweight'||isWeighted&&rows.every(r=>r.weight===rows[0].weight)||kind==='time'
 if(same)return <div className="wk-set-strip" aria-label="Результаты рабочих подходов"><span>{kind==='bodyweight'?'Свой вес':timed?'Время, с':weight(kind,rows[0].weight)+' кг'}</span><ol aria-label={timed?'Секунды по подходам':'Повторения по подходам'}>{rows.map(s=><li key={s.id}>{num(timed?s.seconds:s.reps)}</li>)}</ol></div>
 return <table className="wk-set-table"><caption className="wk-sr">Результаты рабочих подходов</caption><thead><tr><th>№</th><th>{timed?'Время, с':kind==='weighted'?'Доп. вес, кг':'Вес, кг'}</th><th>{timed?'Дистанция, км':'Повторы'}</th></tr></thead><tbody>{rows.map((s,i)=><tr key={s.id}><th scope="row">{i+1}</th><td>{num(timed?s.seconds:s.weight)}</td><td>{timed?(s.distanceKm?num(s.distanceKm):'—'):num(s.reps)}</td></tr>)}</tbody></table>
}
export default function WorkoutReport({rows}:{rows:ExerciseResult[]}){
 const results=rows.filter(r=>r.sets.some(s=>s.done)),muscles=new Map<string,number>()
 for(const {ex,insight} of results)if(insight.work.length)muscles.set(ex.muscle,(muscles.get(ex.muscle)??0)+insight.work.length)
 const load=[...muscles].sort((a,b)=>b[1]-a[1])
 return <div className="workout-breakdown">
 {!!load.length&&<section aria-label="Основные группы" className="wk-load">
 <div className="wk-section-caption"><h3>Нагрузка по мышцам</h3><span>раб. подходы</span></div>
 <ul>{load.map(([name,value])=><li key={name}><span>{name}</span><span className="wk-load-track" aria-hidden="true"><i style={{width:100*value/load[0][1]+'%'}}/></span><b>{value}</b></li>)}</ul>
 </section>}
 <section aria-label="Разбивка по упражнениям" className="wk-breakdown-list">
 <div className="wk-section-caption"><h3>Упражнения</h3><span>{results.length}</span></div>
 {!results.length&&<p className="muted small">Нет выполненных подходов.</p>}
 {results.map(({ex,sets,insight,previousDate})=>{
 const extra=[...new Set(ex.secondary??[])].filter(x=>x!==ex.muscle),first=insight.deltas.find(d=>d.percent!==0),more=insight.deltas.filter(d=>d!==first)
 return <article className="wk-ex-result" key={ex.id}>
 <h3>{ex.name}</h3><p className="wk-muscles"><b>{ex.muscle}</b>{extra.length?' · '+extra.join(' · '):''}</p>
 <SetTable kind={ex.kind} rows={insight.work}/>
 {!insight.work.length&&<p className="muted small">Только разминка</p>}
 {first&&<Comparison kind={ex.kind} delta={first} date={previousDate}/>}
 {(insight.warmups>0||more.length>0||!!ex.notes||!!previousDate||insight.totalReps>0)&&<details className="wk-detail"><summary>Подробности</summary><div>
 {!!insight.totalReps&&<p>{num(insight.totalReps)} повт. всего</p>}
 {previousDate&&<p>Предыдущее выполнение: {dateText(previousDate)}</p>}
 {more.map(d=><Comparison key={d.metric} kind={ex.kind} delta={d} date={previousDate}/>)}
 {insight.warmups>0&&<p>Разминка: {sets.filter(s=>s.done&&s.warmup).map(s=>measure(ex.kind,s)).join(' · ')}</p>}
 {ex.notes&&<p>{ex.notes}</p>}</div></details>}
 </article>})}</section></div>
}
