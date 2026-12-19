import {db} from '../storage'
import {BUILTIN_EXERCISES,DEFAULT_PLAN,localDate,localDay,volume,workSets,weighted} from './model'
import {workoutValidators} from './schema'
import type {Exercise,Plan,WorkoutSession,WorkoutSessionExercise,WorkoutSet,WorkoutTemplate,WorkoutTemplateExercise} from './schema'
export const exercises=()=>db.table<Exercise,string>('exercises'),templates=()=>db.table<WorkoutTemplate,string>('workoutTemplates'),templateExercises=()=>db.table<WorkoutTemplateExercise,string>('workoutTemplateExercises')
export const sessions=()=>db.table<WorkoutSession,string>('workoutSessions'),sessionExercises=()=>db.table<WorkoutSessionExercise,string>('workoutSessionExercises'),sets=()=>db.table<WorkoutSet,string>('workoutSets')
export const newId=()=>crypto.randomUUID()
const ordered=<T extends {order:number}>(x:T[])=>x.sort((a,b)=>a.order-b.order)
export async function library(){return [...BUILTIN_EXERCISES,...await exercises().toArray()].sort((a,b)=>a.name.localeCompare(b.name,'ru'))}
export async function findExercise(id:string){return BUILTIN_EXERCISES.find(e=>e.id===id)??await exercises().get(id)}
export async function saveExercise(ex:Exercise){
 if(ex.builtIn||BUILTIN_EXERCISES.some(x=>x.id===ex.id)||!workoutValidators.exercises(ex))throw Error('Проверьте название и параметры упражнения.')
 await exercises().put(ex)
}
export async function templateRows(id:string){return ordered(await templateExercises().where('templateId').equals(id).toArray())}
export async function saveTemplate(head:WorkoutTemplate,rows:WorkoutTemplateExercise[]){
 const normalized=rows.map((r,order)=>({...r,order,templateId:head.id}))
 if(!workoutValidators.workoutTemplates(head)||!normalized.length||!normalized.every(workoutValidators.workoutTemplateExercises))throw Error('Укажите название и добавьте упражнения с корректными параметрами.')
 await db.transaction('rw',[templates(),templateExercises(),exercises()],async()=>{
   for(const row of normalized)if(!await findExercise(row.exerciseId))throw Error('Одно из упражнений не найдено.')
   await templates().put(head);await templateExercises().where('templateId').equals(head.id).delete();await templateExercises().bulkAdd(normalized)
 })
}
export async function removeTemplate(id:string){await db.transaction('rw',[templates(),templateExercises()],async()=>{await templateExercises().where('templateId').equals(id).delete();await templates().delete(id)})}
export async function cloneTemplate(t:WorkoutTemplate){const id=newId();await saveTemplate({...t,id,title:t.title.slice(0,110)+' (копия)'},(await templateRows(t.id)).map(x=>({...x,id:newId(),templateId:id})))}
export async function getActive(){return (await sessions().toArray()).filter(s=>s.finishedAt===undefined).sort((a,b)=>b.startedAt-a.startedAt)[0]}
export async function previousFor(exerciseId:string,before:number,except?:string){
 const related=await sessionExercises().where('exerciseId').equals(exerciseId).toArray()
 const map=new Map((await sessions().bulkGet(related.map(x=>x.sessionId))).filter((s):s is WorkoutSession=>s!==undefined&&s.finishedAt!==undefined&&s.startedAt<before&&s.id!==except).map(s=>[s.id,s]))
 const nearest=related.filter(e=>map.has(e.sessionId)).sort((a,b)=>(map.get(b.sessionId)?.startedAt??0)-(map.get(a.sessionId)?.startedAt??0)||a.order-b.order)[0]
 return nearest?ordered(await sets().where('sessionExerciseId').equals(nearest.id).toArray()).filter(x=>x.done):[]
}
function blankSet(s:WorkoutSessionExercise,order:number,prev?:WorkoutSet):WorkoutSet{
 return {id:newId(),sessionId:s.sessionId,sessionExerciseId:s.id,order,weight:prev?.weight??0,reps:prev?.reps??(s.kind==='time'||s.kind==='cardio'?0:s.repMin),seconds:prev?.seconds??(s.kind==='time'||s.kind==='cardio'?60:0),distanceKm:prev?.distanceKm??0,warmup:false,done:false}
}
async function createRows(s:WorkoutSession,x:Exercise,order:number,plan:Plan){
 const group:WorkoutSessionExercise={...plan,id:newId(),sessionId:s.id,exerciseId:x.id,name:x.name,muscle:x.muscle,kind:x.kind,order,notes:''}
 const previous=workSets(await previousFor(x.id,s.startedAt,s.id));await sessionExercises().add(group)
 await sets().bulkAdd(Array.from({length:group.setsTarget},(_,i)=>blankSet(group,i,previous[i]??previous.at(-1))))
}
export async function startSession(templateId?:string,date=localDate()):Promise<string>{
 return db.transaction('rw',[exercises(),templates(),templateExercises(),sessions(),sessionExercises(),sets()],async()=>{
   if(date>localDate())throw Error('Выберите сегодняшнюю или прошедшую дату.')
   if(await getActive())throw Error('Сначала завершите активную тренировку.')
   const t=templateId?await templates().get(templateId):undefined
   if(templateId&&!t)throw Error('Шаблон не найден.')
   const s:WorkoutSession={id:newId(),templateId:t?.id,title:t?.title??'Свободная тренировка',date,startedAt:date===localDate()?Date.now():localDay(date).getTime(),notes:''}
   if(!workoutValidators.workoutSessions(s))throw Error('Выберите корректную дату.')
   await sessions().add(s)
   if(t)for(const r of await templateRows(t.id)){const x=await findExercise(r.exerciseId);if(!x)throw Error('Упражнение из шаблона не найдено.');await createRows(s,x,r.order,{setsTarget:r.setsTarget,repMin:r.repMin,repMax:r.repMax,restSeconds:r.restSeconds,stepKg:r.stepKg})}
   return s.id
 })
}
export async function readSession(id:string){
 const rows=ordered(await sessionExercises().where('sessionId').equals(id).toArray()),all=await sets().where('sessionId').equals(id).toArray()
 return rows.map(ex=>({ex,sets:ordered(all.filter(s=>s.sessionExerciseId===ex.id))}))
}
export async function modifyExercise(sessionId:string,exerciseId:string,replaceId?:string){
 await db.transaction('rw',[exercises(),sessions(),sessionExercises(),sets(),db.settings],async()=>{
   const s=await sessions().get(sessionId),x=await findExercise(exerciseId)
   if(!s||!x)throw Error('Тренировка или упражнение не найдены.')
   const rows=await readSession(sessionId),prev=rows.find(r=>r.ex.id===replaceId)
   if(replaceId&&!prev)throw Error('Заменяемое упражнение не найдено.')
   if(prev){await sets().where('sessionExerciseId').equals(prev.ex.id).delete();await sessionExercises().delete(prev.ex.id)}
   const cfg=await db.settings.get('settings'),p=prev?.ex
   const plan=p?{setsTarget:p.setsTarget,repMin:p.repMin,repMax:p.repMax,restSeconds:p.restSeconds,stepKg:p.stepKg}:{...DEFAULT_PLAN,restSeconds:cfg?.restSeconds??90,stepKg:cfg?.progressionStepKg??2.5}
   await createRows(s,x,p?.order??Math.max(-1,...rows.map(r=>r.ex.order))+1,plan)
 })
}
export async function addSet(ex:WorkoutSessionExercise){
 await db.transaction('rw',sets(),async()=>{const current=ordered(await sets().where('sessionExerciseId').equals(ex.id).toArray());if(current.length>=25)throw Error('Не больше 25 подходов на упражнение.');await sets().add(blankSet(ex,Math.max(-1,...current.map(x=>x.order))+1,current.at(-1)))})
}
function validDone(kind:WorkoutSessionExercise['kind'],s:WorkoutSet){return kind==='time'||kind==='cardio'?s.seconds>0:s.reps>0&&(!weighted(kind)||s.weight>0)}
export async function editSet(ex:WorkoutSessionExercise,id:string,patch:Partial<WorkoutSet>){
 await db.transaction('rw',[sets(),sessions(),db.settings],async()=>{
   const old=await sets().get(id),session=await sessions().get(ex.sessionId)
   if(!old||!session)throw Error('Подход не найден.')
   const next={...old,...patch}
   if(!workoutValidators.workoutSets(next))throw Error('Проверьте значения подхода.')
   if(patch.done===true&&!validDone(ex.kind,next))throw Error('Укажите результат подхода перед отметкой.')
   if(next.done&&!validDone(ex.kind,next))next.done=false
   await sets().put(next)
   if(!old.done&&next.done&&session.finishedAt===undefined){const cfg=await db.settings.get('settings');if(cfg?.restEnabled!==false&&ex.restSeconds>0)await sessions().update(session.id,{restUntil:Date.now()+ex.restSeconds*1000})}
 })
}
export async function finishSession(id:string,durationMinutes?:number){
 await db.transaction('rw',[sessions(),sets(),sessionExercises()],async()=>{
   const s=await sessions().get(id);if(!s)throw Error('Тренировка не найдена.')
   if(!(await readSession(id)).some(r=>r.sets.some(x=>x.done)))throw Error('Отметьте хотя бы один выполненный подход.')
   if(durationMinutes!==undefined&&(!Number.isFinite(durationMinutes)||durationMinutes<1||durationMinutes>600))throw Error('Укажите длительность от 1 до 600 минут.')
   await sessions().update(id,{finishedAt:Math.max(s.startedAt,durationMinutes!==undefined?s.startedAt+durationMinutes*60000:Date.now()),restUntil:undefined})
 })
}
export async function changeSessionDate(s:WorkoutSession,date:string){
 if(date>localDate())throw Error('Дата не должна быть в будущем.')
 const old=new Date(s.startedAt),d=localDay(date);d.setHours(old.getHours(),old.getMinutes(),old.getSeconds(),old.getMilliseconds())
 const next={...s,date,startedAt:+d,finishedAt:s.finishedAt===undefined?undefined:+d+(s.finishedAt-s.startedAt)}
 if(!workoutValidators.workoutSessions(next)||localDate(d)!==date)throw Error('Проверьте дату.')
 await sessions().update(s.id,{date:next.date,startedAt:next.startedAt,finishedAt:next.finishedAt})
}
export async function cancelSession(id:string){await db.transaction('rw',[sessions(),sessionExercises(),sets()],async()=>{await sets().where('sessionId').equals(id).delete();await sessionExercises().where('sessionId').equals(id).delete();await sessions().delete(id)})}
export const sessionTotals=(rows:Awaited<ReturnType<typeof readSession>>)=>({exercises:rows.filter(r=>r.sets.some(s=>s.done)).length,sets:rows.reduce((n,r)=>n+workSets(r.sets).length,0),volume:rows.reduce((n,r)=>n+volume(r.ex.kind,r.sets),0)})
export async function getSummary(s:WorkoutSession){
 const rows=await readSession(s.id),totals=sessionTotals(rows)
 const prior=s.templateId?(await sessions().where('templateId').equals(s.templateId).toArray()).filter(x=>x.finishedAt!==undefined&&x.startedAt<s.startedAt).sort((a,b)=>b.startedAt-a.startedAt)[0]:undefined
 const pr:string[]=[]
 for(const item of rows){
   const all=await sessionExercises().where('exerciseId').equals(item.ex.exerciseId).toArray()
   const historical=new Set((await sessions().bulkGet(all.map(g=>g.sessionId))).filter((x):x is WorkoutSession=>x!==undefined&&x.finishedAt!==undefined&&x.startedAt<s.startedAt).map(x=>x.id))
   const hist=all.filter(g=>historical.has(g.sessionId)).map(g=>g.id)
   const prev=hist.length?workSets(await sets().where('sessionExerciseId').anyOf(hist).toArray()):[], now=workSets(item.sets)
   if(!prev.length||!now.length)continue
   const best=Math.max(...now.map(x=>x.weight))
   if(weighted(item.ex.kind)&&best>Math.max(...prev.map(x=>x.weight))){pr.push(item.ex.name+': '+best+' кг');continue}
   const reps=new Map<number,number>();for(const x of prev) reps.set(x.weight,Math.max(reps.get(x.weight)??0,x.reps))
   const r=now.filter(x=>reps.has(x.weight)&&x.reps>(reps.get(x.weight)??0)).sort((a,b)=>b.reps-a.reps)[0]
   if(r){pr.push(item.ex.name+': '+r.reps+' повт.');continue}
   const sec=Math.max(...now.map(x=>x.seconds));if((item.ex.kind==='time'||item.ex.kind==='cardio')&&sec>Math.max(...prev.map(x=>x.seconds)))pr.push(item.ex.name+': '+sec+' с')
 }
 return {rows,totals,prior:prior?sessionTotals(await readSession(prior.id)):undefined,pr}
}
export async function workoutHome(){
 const all=await sessions().toArray(),date=localDate(),start=localDay(date);start.setDate(start.getDate()-((start.getDay()+6)%7))
 const completed=all.filter(x=>x.finishedAt!==undefined&&x.date<=date).sort((a,b)=>b.startedAt-a.startedAt)
 const count=completed.filter(x=>x.date>=localDate(start)).length, ts=await templates().toArray()
 let next:{title:string,date:string}|undefined
 for(let i=0;i<7&&!next;i++){const d=localDay(date);d.setDate(d.getDate()+i);const hit=ts.find(x=>x.weekdays.includes(d.getDay())&&!completed.some(s=>s.templateId===x.id&&s.date===localDate(d)));if(hit)next={title:hit.title,date:localDate(d)}}
 const last=completed[0],pr:string[]=[]
 for(const s of completed.slice(0,4)){pr.push(...(await getSummary(s)).pr);if(pr.length>=3)break}
 return {next,count,last,pr:pr.slice(0,3),active:all.some(x=>x.finishedAt===undefined)}
}

export async function renameProgram(from:string,to:string){
 const name=to.trim();if(!name||name.length>120)throw Error('Введите название программы.')
 await templates().where('program').equals(from).modify({program:name})
}
export async function cloneProgram(program:string){
 await db.transaction('rw',[templates(),templateExercises(),exercises()],async()=>{
   const base=program.slice(0,100)+' (копия)';let name=base,n=2
   while(await templates().where('program').equals(name).count())name=base+' '+n++
   for(const t of await templates().where('program').equals(program).toArray()){
     const id=newId();await saveTemplate({...t,id,program:name},(await templateRows(t.id)).map(x=>({...x,id:newId(),templateId:id})))
   }
 })
}
