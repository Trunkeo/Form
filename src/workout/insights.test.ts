import {describe,expect,it} from 'vitest'
import {exerciseInsight,nearestWorkHistory} from './insights'
import type {WorkoutSet} from './schema'
const set=(weight:number,reps:number,extra:Partial<WorkoutSet>={}):WorkoutSet=>({id:'s',sessionId:'session',sessionExerciseId:'ex',order:0,weight,reps,seconds:0,distanceKm:0,warmup:false,done:true,...extra})
describe('История рабочих результатов',()=>{
 it('считает лучший подход со своим весом, а не процент от числа подходов',()=>{
  const r=exerciseInsight('bodyweight',[set(0,10),set(0,8),set(0,30,{warmup:true}),set(0,50,{done:false})],[set(0,8),set(0,7),set(0,6)])
  expect(r.work).toHaveLength(2);expect(r.warmups).toBe(1);expect(r.totalReps).toBe(18);expect(r.deltas).toMatchObject([{metric:'reps',before:8,after:10,percent:25}])
 })
 it('сопоставляет повторы при той же нагрузке, вес при тех же повторах',()=>{
  const r=exerciseInsight('weight',[set(40,12),set(55,8)],[set(40,10),set(50,8)])
  expect(r.deltas).toEqual([{metric:'reps',before:10,after:12,percent:20,anchor:{unit:'kg',value:40}},{metric:'weight',before:50,after:55,percent:10,anchor:{unit:'reps',value:8}}])
 })
 it('не называет ростом изменение в обоих параметрах или нулевой baseline',()=>{
  expect(exerciseInsight('weighted',[set(20,5)],[set(10,8)]).deltas).toEqual([])
  expect(exerciseInsight('bodyweight',[set(0,8)],[set(0,0)]).deltas).toEqual([])
  expect(exerciseInsight('weight',[set(30,8)],[]).deltas).toEqual([])
 })
 it('показывает снижение и отсутствие изменения без округления исходных данных',()=>{
  expect(exerciseInsight('bodyweight',[set(0,6)],[set(0,8)]).deltas[0].percent).toBe(-25)
  expect(exerciseInsight('bodyweight',[set(0,8)],[set(0,8)]).deltas[0].percent).toBe(0)
 })
 it('не вычисляет фиктивный прогресс повторений для кардио и времени',()=>{
  for(const kind of ['time','cardio'] as const){const r=exerciseInsight(kind,[set(10,10,{seconds:60})],[set(10,8,{seconds:40})]);expect(r.totalReps).toBe(0);expect(r.deltas).toEqual([])}
 })
 it('берёт ближайшую завершённую тренировку с рабочим подходом, не выбирает максимальный процент',()=>{
  const groups=[{id:'a',date:'2026-01-03',startedAt:3,sets:[set(0,2,{warmup:true})]},{id:'b',date:'2026-01-01',startedAt:1,sets:[set(0,4)]},{id:'c',date:'2026-01-02',startedAt:2,sets:[set(0,8)]}]
  expect(nearestWorkHistory(groups)?.id).toBe('c');expect(nearestWorkHistory([])).toBeUndefined()
  const d=exerciseInsight('weight',[set(20,20),set(30,10)],[set(20,10),set(30,10)]).deltas.find(x=>x.metric==='reps');expect(d?.anchor).toEqual({unit:'kg',value:30});expect(d?.percent).toBe(0)
 })
})
