export const progressSchema: Record<string, string> = { bodyMeasurements: 'id,date' };
export const bodyFields = [
  { key: 'weightKg', label: 'Вес', unit: 'кг' }, { key: 'heightCm', label: 'Рост', unit: 'см' },
  { key: 'waistCm', label: 'Талия', unit: 'см' }, { key: 'chestCm', label: 'Грудь', unit: 'см' },
  { key: 'hipsCm', label: 'Бёдра', unit: 'см' }, { key: 'armCm', label: 'Плечо', unit: 'см' },
  { key: 'thighCm', label: 'Бедро', unit: 'см' },
] as const;
export type BodyField = typeof bodyFields[number]['key'];
export type BodyMeasurement = { id: string; date: string; recordedAt?: number } & Partial<Record<BodyField, number>>;
export function isBodyMeasurement(value: unknown): value is BodyMeasurement {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== 'string' || row.id.trim().length === 0 || typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) return false;
  const ms = Date.parse(row.date+'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== row.date) return false;
  if (row.recordedAt !== undefined && (typeof row.recordedAt !== 'number' || !Number.isFinite(row.recordedAt) || row.recordedAt < 0)) return false;
  let any = false;
  for (const { key } of bodyFields) {
    const n = row[key];
    if (n === undefined) continue;
    if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0 || n > 1000) return false;
    any = true;
  }
  return any;
}
