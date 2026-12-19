import { describe, expect, it } from 'vitest';
import { aggregateTraining, bodyTrend, periodStart, within } from './logic';
import { isBodyMeasurement } from './schema';
describe('аналитика FORM',()=>{
 it('корректно ограничивает даты в коротком месяце',()=>{
  expect(periodStart('month','2026-03-31')).toBe('2026-02-28');expect(periodStart('week','2026-01-03')).toBe('2025-12-28');
  expect(within([{date:'2025-12-27'},{date:'2025-12-28'},{date:'2026-01-04'}],'week','2026-01-03')).toEqual([{date:'2025-12-28'}]);
 });
 it('сглаживает реальные наблюдения и отвергает некорректные даты',()=>{
  expect(bodyTrend([{id:'A',date:'2026-01-01',weightKg:60},{id:'B',date:'2026-01-01',weightKg:62},{id:'C',date:'2026-01-11',weightKg:64}],'weightKg')).toEqual([{date:'2026-01-01',value:62,average:62},{date:'2026-01-11',value:64,average:63}]);
  expect(isBodyMeasurement({id:'B',date:'2026-02-29',weightKg:62})).toBe(false);
 });
 it('исключает разминку и не смешивает объём разных упражнений',()=>{
  const ex={id:'bench',sessionId:'one',exerciseId:'press',name:'Жим',muscle:'Грудь',kind:'weight'};
  const s={sessionExerciseId:'bench',sessionId:'one',weight:30,reps:8,seconds:0,distanceKm:0,done:true,warmup:false};
  const data=aggregateTraining([{id:'one',date:'2026-01-01',startedAt:1,finishedAt:5}],[ex],[{...s,id:'a'},{...s,id:'b',weight:40,reps:5},{...s,id:'c',weight:100,warmup:true},{...s,id:'d',weight:100,done:false}]);
  expect(data.days[0]).toMatchObject({count:1,sets:2,volume:440,muscle:{Грудь:2}});
  expect(data.exercises[0].points[0].est).toBeCloseTo(46.666,2);
 })
});
