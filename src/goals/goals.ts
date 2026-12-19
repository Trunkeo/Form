export type ReferenceSex = 'male' | 'female'
export type ActivityLevel = 'inactive' | 'lowActive' | 'active' | 'veryActive'
export type MaintenanceInput = {
  age?: number; heightCm?: number; weightKg?: number; sex?: ReferenceSex
  activity?: ActivityLevel; standardAdultEstimate?: boolean
}
export type MaintenanceEstimate = { kcal: number; protein: number; fat: number; carbs: number }

// NASEM 2023 Table S-3: intercept, age in years, height in cm, weight in kg.
// https://www.nationalacademies.org/read/26818/chapter/2
const EER = {
  male: { inactive: [753.07, -10.83, 6.50, 14.10], lowActive: [581.47, -10.83, 8.30, 14.94], active: [1004.82, -10.83, 6.52, 15.91], veryActive: [-517.88, -10.83, 15.61, 19.11] },
  female: { inactive: [584.90, -7.01, 5.72, 11.71], lowActive: [575.77, -7.01, 6.60, 12.14], active: [710.25, -7.01, 6.54, 12.34], veryActive: [511.83, -7.01, 9.07, 12.56] },
} as const
const inRange = (x: number | undefined, min: number, max: number): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max
const roundTo = (x: number, step: number) => Math.round(x / step) * step

export function estimateMaintenance(input: MaintenanceInput): MaintenanceEstimate | undefined {
  const { age, heightCm, weightKg, sex, activity, standardAdultEstimate } = input
  if (standardAdultEstimate !== true || !inRange(age, 19, 120) || !Number.isInteger(age) ||
    !inRange(heightCm, 100, 250) || !inRange(weightKg, 30, 350) ||
    (sex !== 'male' && sex !== 'female') ||
    (activity !== 'inactive' && activity !== 'lowActive' && activity !== 'active' && activity !== 'veryActive')) return
  const [offset, a, h, w] = EER[sex][activity]
  const energy = offset + a * age + h * heightCm + w * weightKg
  if (energy <= 0) return
  const kcal = roundTo(energy, 50)
  // Illustrative adult AMDR split, not personalized gram requirements.
  return { kcal, protein: roundTo(kcal * 0.20 / 4, 5), fat: roundTo(kcal * 0.30 / 9, 5), carbs: roundTo(kcal * 0.50 / 4, 5) }
}
