export const workoutSchema = { exercises:'id,name,muscle', workoutTemplates:'id,program,title', workoutTemplateExercises:'id,templateId,exerciseId', workoutSessions:'id,date,startedAt,finishedAt,templateId', workoutSessionExercises:'id,sessionId,exerciseId', workoutSets:'id,sessionExerciseId,sessionId' }
export const muscleGroups = ['Грудь','Спина','Плечи','Бицепс','Трицепс','Ноги','Пресс','Кардио'] as const
export const equipmentTypes = ['Штанга','Гантели','Тренажёр','Свой вес','Свой вес + отягощение','Другое'] as const
export const exerciseKinds = ['weight','bodyweight','weighted','time','cardio'] as const
export type ExerciseKind = typeof exerciseKinds[number]
export interface Exercise { id:string; name:string; muscle:string; secondary:string[]; equipment:string; kind:ExerciseKind; builtIn?:boolean }
export interface Plan { setsTarget:number; repMin:number; repMax:number; restSeconds:number; stepKg:number }
export interface WorkoutTemplate { id:string; program:string; title:string; weekdays:number[] }
export interface WorkoutTemplateExercise extends Plan { id:string; templateId:string; exerciseId:string; order:number }
export interface WorkoutSession { id:string; date:string; startedAt:number; finishedAt?:number; templateId?:string; title:string; notes:string; restUntil?:number }
export interface WorkoutSessionExercise extends Plan { id:string; sessionId:string; exerciseId:string; name:string; muscle:string; secondary?:string[]; kind:ExerciseKind; order:number; notes:string }
export interface WorkoutSet { id:string; sessionId:string; sessionExerciseId:string; order:number; weight:number; reps:number; seconds:number; distanceKm:number; warmup:boolean; done:boolean; rir?:number; rpe?:number; techniqueOk?:boolean }
type Obj = Record<string,unknown>
const object=(o:unknown):o is Obj=> !!o && typeof o==='object' && !Array.isArray(o)
const str=(v:unknown)=>typeof v==='string' && v.length<=2000
const id=(v:unknown)=>typeof v==='string' && v.length>0 && v.length<=120
const n=(v:unknown,min:number,max:number,integer=false)=>typeof v==='number' && Number.isFinite(v) && v>=min && v<=max && (!integer || Number.isInteger(v))
const int=(v:unknown,min:number,max:number)=>n(v,min,max,true)
const opt=(v:unknown,f:(x:unknown)=>boolean)=>v===undefined || f(v)
const plan=(r:Obj)=>int(r.setsTarget,1,25)&&int(r.repMin,1,1000)&&int(r.repMax,Number(r.repMin),1000)&&int(r.restSeconds,0,1800)&&n(r.stepKg,0,100)
const kind=(v:unknown)=>exerciseKinds.some(x=>x===v)
const muscle=(v:unknown)=>muscleGroups.some(x=>x===v)
const time=(v:unknown)=>int(v,0,8640000000000000)
function dateKey(v:unknown) { if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false; const ms=Date.parse(v+'T00:00:00Z'); return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===v }
function check(fn:(row:Obj)=>boolean) { return (v:unknown)=>object(v)&&id(v.id)&&fn(v) }
export const workoutValidators = {
  exercises: check(r=>id(r.name)&&muscle(r.muscle)&&Array.isArray(r.secondary)&&r.secondary.every(muscle)&&str(r.equipment)&&kind(r.kind)&&opt(r.builtIn,x=>typeof x==='boolean')),
  workoutTemplates: check(r=>str(r.program)&&id(r.title)&&Array.isArray(r.weekdays)&&r.weekdays.length<=7&&r.weekdays.every(x=>int(x,0,6))),
  workoutTemplateExercises: check(r=>id(r.templateId)&&id(r.exerciseId)&&int(r.order,0,1000)&&plan(r)),
  workoutSessions: check(r=>dateKey(r.date)&&time(r.startedAt)&&opt(r.finishedAt,x=>time(x)&&Number(x)>=Number(r.startedAt))&&id(r.title)&&str(r.notes)&&opt(r.templateId,id)&&opt(r.restUntil,time)),
  workoutSessionExercises: check(r=>id(r.sessionId)&&id(r.exerciseId)&&id(r.name)&&muscle(r.muscle)&&opt(r.secondary,x=>Array.isArray(x)&&x.length<=muscleGroups.length&&x.every(muscle))&&kind(r.kind)&&int(r.order,0,1000)&&str(r.notes)&&plan(r)),
  workoutSets: check(r=>id(r.sessionId)&&id(r.sessionExerciseId)&&int(r.order,0,1000)&&n(r.weight,0,5000)&&int(r.reps,0,1000)&&int(r.seconds,0,86400)&&n(r.distanceKm,0,1000)&&typeof r.warmup==='boolean'&&typeof r.done==='boolean'&&opt(r.rir,x=>int(x,0,10))&&opt(r.rpe,x=>n(x,1,10))&&opt(r.techniqueOk,x=>typeof x==='boolean')),
}
