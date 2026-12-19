import { DATA_TABLES, DATABASE_VERSION, db, type FormDatabase } from '../storage'
import { nutritionValidators } from '../nutrition/schema'
import { workoutValidators } from '../workout/schema'
import { isGoal } from '../goals/goal'
import { isBodyMeasurement } from '../progress/schema'

export interface Backup {
  format: 'FORM'
  schemaVersion: number
  createdAt: string
  tables: Record<string, unknown[]>
}

type RecordValue = Record<string, unknown>
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024
const isObject = (x: unknown): x is RecordValue => !!x && typeof x === 'object' && !Array.isArray(x)
const pos = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x > 0
const flag = (x: unknown) => typeof x === 'boolean'
const optional = (r: RecordValue, fields: string[], pred: (v: unknown) => boolean) =>
  fields.every(key => r[key] === undefined || pred(r[key]))
const validators: Record<string,(x: unknown) => boolean> = {
  ...nutritionValidators,
  ...workoutValidators,
  bodyMeasurements: isBodyMeasurement,
  profiles: x => isObject(x) && x.id === 'me' && typeof x.name === 'string'
    && x.name.length <= 120 && optional(x, ['heightCm','weightKg'], pos)
    && optional(x, ['onboardingDone'], flag) && optional(x, ['goal'], isGoal),
  settings: x => isObject(x) && x.id === 'settings'
    && optional(x,['calorieTarget','proteinTarget','fatTarget','carbsTarget','lastBackupAt'],pos)
    && optional(x,['restSeconds'], v=>typeof v==='number' && Number.isInteger(v) && v>=0 && v<=1800)
    && optional(x,['progressionStepKg'], v=>typeof v==='number' && Number.isFinite(v) && v>=0 && v<=100)
    && optional(x,['restEnabled','progressionEnabled'],flag) && (x.units === undefined || x.units === 'metric'),
}

export function parseBackup(raw: string): Backup {
  if (raw.length > MAX_BACKUP_BYTES) throw new Error('Файл слишком большой.')
  let parsed: unknown
  try { parsed = JSON.parse(raw) } catch { throw new Error('Файл не является корректным JSON.') }
  if (!isObject(parsed) || parsed.format !== 'FORM' || (parsed.schemaVersion !== 1 && parsed.schemaVersion !== DATABASE_VERSION)
    || typeof parsed.createdAt !== 'string' || !Number.isFinite(Date.parse(parsed.createdAt)) || !isObject(parsed.tables)) {
    throw new Error('Неизвестный формат или версия копии FORM.')
  }
  const input = parsed.tables
  if (Object.keys(input).some(k => !DATA_TABLES.includes(k))) throw new Error('Файл содержит неизвестные разделы.')
  const tables: Record<string, unknown[]> = {}
  for (const name of DATA_TABLES) {
    const rows = input[name]
    if (!Array.isArray(rows) || !validators[name]) throw new Error(`Отсутствует или повреждён раздел «${name}».`)
    const ids = new Set<string>()
    for (const row of rows) {
      if (!isObject(row) || typeof row.id !== 'string' || !row.id || row.id.length > 200 ||
          ids.has(row.id) || !validators[name](row)) throw new Error(`Некорректная запись в разделе «${name}».`)
      ids.add(row.id)
    }
    tables[name] = rows
  }
  const relation = (child: string, field: string, parent: string) => {
    const ids = new Set((tables[parent] ?? []).map(row => (row as RecordValue).id))
    for (const row of tables[child] ?? []) {
      const fieldValue = (row as RecordValue)[field]
      if (!ids.has(fieldValue)) throw new Error(`Нарушена связь записей в разделе «${child}».`)
    }
  }
  relation('recipeIngredients','recipeId','recipes')
  relation('workoutTemplateExercises','templateId','workoutTemplates')
  relation('workoutSessionExercises','sessionId','workoutSessions')
  relation('workoutSets','sessionExerciseId','workoutSessionExercises')
  const parents = new Map(tables.workoutSessionExercises.map(raw => { const r = raw as RecordValue; return [r.id, r.sessionId] }))
  for (const raw of tables.workoutSets) { const r = raw as RecordValue; if (parents.get(r.sessionExerciseId) !== r.sessionId) throw new Error('Подход относится к другому занятию.') }
  if (tables.workoutSessions.filter(raw => (raw as RecordValue).finishedAt === undefined).length > 1) throw new Error('В копии больше одной активной тренировки.')
  return { format: 'FORM', schemaVersion: DATABASE_VERSION, createdAt: parsed.createdAt, tables }
}

export async function exportBackup(database: FormDatabase = db): Promise<Backup> {
  const tables = DATA_TABLES.map(name => database.table(name))
  const rows = await database.transaction('r', tables, () => Promise.all(tables.map(t => t.toArray())))
  return {format:'FORM',schemaVersion:DATABASE_VERSION,createdAt:new Date().toISOString(),
    tables:Object.fromEntries(DATA_TABLES.map((name,i)=>[name,rows[i]]))}
}

export async function restoreBackup(candidate: Backup, database: FormDatabase = db): Promise<void> {
  const safe = parseBackup(JSON.stringify(candidate))
  const tables = DATA_TABLES.map(name => database.table(name))
  await database.transaction('rw', [...tables, database.importSafeguards], async () => {
    const current = await exportBackup(database)
    await database.importSafeguards.put({id:'previous',createdAt:Date.now(),json:JSON.stringify(current)})
    for (const table of tables) {
      await table.clear()
      if (safe.tables[table.name].length) await table.bulkAdd(safe.tables[table.name])
    }
  })
}
