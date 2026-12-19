import Dexie, { type Table } from 'dexie'
import type { Goal } from './goals/goal'
import { nutritionSchema } from './nutrition/schema'
import { workoutSchema } from './workout/schema'
import { progressSchema } from './progress/schema'

export interface UserProfile {
  id: 'me'
  name: string
  goal?: Goal
  heightCm?: number
  weightKg?: number
  onboardingDone?: boolean
}

export interface AppSettings {
  id: 'settings'
  calorieTarget?: number
  proteinTarget?: number
  fatTarget?: number
  carbsTarget?: number
  restEnabled?: boolean
  restSeconds?: number
  progressionEnabled?: boolean
  progressionStepKg?: number
  units?: 'metric'
  lastBackupAt?: number
}

export interface ReplacedState {
  id: 'previous'
  createdAt: number
  json: string
}

export const BASE_SCHEMA = {
  profiles: 'id',
  settings: 'id',
  ...nutritionSchema,
  ...workoutSchema,
  ...progressSchema,
}
export const DATA_TABLES = Object.keys(BASE_SCHEMA)
export const DATABASE_VERSION = 2

export class FormDatabase extends Dexie {
  declare profiles: Table<UserProfile, 'me'>
  declare settings: Table<AppSettings, 'settings'>
  declare importSafeguards: Table<ReplacedState, 'previous'>
  constructor(name = 'FORM') {
    super(name)
    // Migrations must keep these prior declarations intact.
    this.version(1).stores(BASE_SCHEMA)
    this.version(2).stores({ ...BASE_SCHEMA, importSafeguards: 'id' })
  }
}
export const db = new FormDatabase()

export function localDate(date = new Date()): string {
  const part = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`
}

export function validLocalDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(value + 'T12:00:00')
  return !Number.isNaN(d.getTime()) && localDate(d) === value
}
