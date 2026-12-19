import { describe, expect, it } from 'vitest'
import { estimateMaintenance, type MaintenanceInput } from './goals'
import { isGoal } from './goal'
const base = { age:30, heightCm:175, weightKg:70, sex:'male', activity:'active', standardAdultEstimate:true } as const

describe('adult EER maintenance only', () => {
  it.each([
    ['male','inactive',2550], ['male','lowActive',2750], ['male','active',2950], ['male','veryActive',3250],
    ['female','inactive',2200], ['female','lowActive',2350], ['female','active',2500], ['female','veryActive',2750],
  ] as const)('uses the %s / %s DRI equation', (sex, activity, kcal) => {
    expect(estimateMaintenance({...base, sex, activity})?.kcal).toBe(kcal)
  })
  it('rounds an example split using 4/9/4 kcal per g', () => {
    expect(estimateMaintenance({...base, heightCm:180, weightKg:80})).toEqual({kcal:3150, protein:160, fat:105, carbs:395})
  })
  it('never estimates below 19, at an unknown age, or without confirmation', () => {
    for (const patch of [{age:undefined}, {age:16}, {age:18}, {age:19.1}, {standardAdultEstimate:undefined}, {standardAdultEstimate:false}] satisfies Partial<MaintenanceInput>[]) expect(estimateMaintenance({...base,...patch})).toBeUndefined()
    expect(estimateMaintenance({...base,age:19})).toBeDefined()
  })
  it('rejects invalid values and untrusted enum keys', () => {
    for (const patch of [{heightCm:0}, {weightKg:Infinity}, {sex:undefined}, {activity:undefined}] satisfies Partial<MaintenanceInput>[]) expect(estimateMaintenance({...base,...patch})).toBeUndefined()
    expect(isGoal('muscle')).toBe(true)
    expect(isGoal('__proto__')).toBe(false)
  })
})
