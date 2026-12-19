import 'fake-indexeddb/auto'
import {beforeEach,describe,expect,it} from 'vitest'
import {db} from '../storage'
import {DEFAULT_PLAN,BUILTIN_EXERCISES,e1rm,progression,volume} from './model'
import type {WorkoutSet,WorkoutTemplate,WorkoutSession} from './schema'
import {editSet,finishSession,getActive,getSummary,readSession,saveTemplate,startSession,sessions,sessionExercises,sets} from './repository'
const base:WorkoutSet={id:'a',sessionId:'s',sessionExerciseId:'ex',order:0,weight:32.5,reps:12,seconds:0,distanceKm:0,warmup:false,done:true,rir:2,techniqueOk:true}
describe('тренировочная логика',()=>{
 it('не включает разминку, невыполненные подходы и собственный вес в тоннаж',()=>{expect(volume('weight',[base,{...base,warmup:true},{...base,done:false}])).toBe(390);expect(volume('bodyweight',[base])).toBe(0)})
 it('не повышает вес без верхней границы, техники и запаса',()=>{const p={...DEFAULT_PLAN,setsTarget:1};expect(progression('weight',p,[base])).toMatchObject({kind:'increase',weight:35});expect(progression('weight',p,[{...base,reps:11}])?.kind).toBe('hold');expect(progression('weight',p,[{...base,techniqueOk:undefined}])?.kind).toBe('hold');expect(progression('weight',p,[{...base,rir:1}])?.kind).toBe('hold');expect(progression('weight',p,[{...base,warmup:true}])).toBeNull()})
 it('ограничивает приблизительный 1ПМ подходящими упражнениями и ≤10 повторами',()=>{expect(e1rm('weight',70,1)).toBe(70);expect(e1rm('weight',60,5)).toBe(70);expect(e1rm('weighted',30,5)).toBeUndefined();expect(e1rm('weight',60,15)).toBeUndefined()})
})
describe('локальная тренировка',()=>{
 beforeEach(async()=>{for(const t of db.tables)await t.clear()})
 it('хранит подход и абсолютный таймер после открытия базы, показывает предыдущий результат',async()=>{
  const t:WorkoutTemplate={id:'tpl',title:'Жим',program:'Верх / низ',weekdays:[1,3]}
  await saveTemplate(t,[{...DEFAULT_PLAN,id:'row',templateId:t.id,exerciseId:BUILTIN_EXERCISES[0].id,order:0}])
  const id=await startSession(t.id);const r=(await readSession(id))[0];const s=r.sets[0]
  await editSet(r.ex,s.id,{weight:42.5,reps:10,done:true});const active=await getActive();expect(active?.restUntil).toBeGreaterThan(Date.now());expect(active?.id).toBe(id)
  await expect(startSession(t.id)).rejects.toThrow('активную')
  db.close();await db.open()
  expect((await getActive())?.restUntil).toBe(active?.restUntil)
  expect((await readSession(id))[0].sets[0]).toMatchObject({weight:42.5,reps:10,done:true})
  await finishSession(id);expect(await getActive()).toBeUndefined()
  const done=await db.table<WorkoutSession,string>('workoutSessions').get(id);expect(done?.finishedAt).toBeDefined();expect((await getSummary(done!)).totals.volume).toBe(425)
  const followup=await startSession(t.id);expect((await readSession(followup))[0].sets[0]).toMatchObject({weight:42.5,reps:10,done:false})
 })
 it('сравнивает с ближайшей завершённой тренировкой того же типа, даже из другого шаблона',async()=>{
  async function add(id:string,day:number,reps:number,options:{active?:boolean;warmup?:boolean;otherKind?:boolean}={}){
   const startedAt=Date.UTC(2026,0,day,12),date='2026-01-'+String(day).padStart(2,'0')
   const session:WorkoutSession={id,date,startedAt,finishedAt:options.active?undefined:startedAt+60000,title:id,notes:''}
   await sessions().put(session)
   await sessionExercises().put({...DEFAULT_PLAN,id:'ex-'+id,sessionId:id,exerciseId:'form-ex-05',name:'Подтягивания',muscle:'Спина',kind:options.otherKind?'weight':'bodyweight',order:0,notes:''})
   await sets().put({...base,id:'set-'+id,sessionId:id,sessionExerciseId:'ex-'+id,reps,weight:options.otherKind?30:0,warmup:!!options.warmup})
   return session
  }
  await add('baseline',1,8)
  await add('warmup',2,14,{warmup:true})
  await add('active',3,20,{active:true})
  await add('changed-kind',4,13,{otherKind:true})
  const current=await add('current',5,10)
  await add('future',6,25)
  const report=await getSummary(current)
  expect(report.rows[0].previousDate).toBe('2026-01-01')
  expect(report.rows[0].insight.deltas).toMatchObject([{metric:'reps',before:8,after:10,percent:25}])
  expect(report.pr).toEqual(['Подтягивания: 10 повт.'])
 })
})
