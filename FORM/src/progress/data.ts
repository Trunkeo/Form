import { db } from '../storage';
import { isBodyMeasurement, type BodyMeasurement } from './schema';
import { aggregateTraining, type TrainingSession, type TrainingExercise, type TrainingSet } from './logic';
import { readNutritionSeries } from '../nutrition/repository';

export const bodyTable = () => db.table<BodyMeasurement, string>('bodyMeasurements');
export async function allBody() { return (await bodyTable().orderBy('date').toArray()).sort((a,b) => a.date.localeCompare(b.date) || (a.recordedAt ?? 0) - (b.recordedAt ?? 0)); }
export async function readLatestBody() {
  const rows = await allBody();
  let weight: BodyMeasurement | undefined, height: BodyMeasurement | undefined;
  for (const row of rows) {
    if (row.weightKg !== undefined) weight = row;
    if (row.heightCm !== undefined) height = row;
  }
  return { weight, height };
}
export async function saveBody(row: BodyMeasurement) {
  if (!isBodyMeasurement(row)) throw new Error('Введи хотя бы одно корректное измерение.');
  await bodyTable().put(row);
}
export async function readProgress() {
  const [body, nutrition, sessions, exercises, sets] = await Promise.all([
    allBody(), readNutritionSeries(),
    db.table<TrainingSession, string>('workoutSessions').toArray(),
    db.table<TrainingExercise, string>('workoutSessionExercises').toArray(),
    db.table<TrainingSet, string>('workoutSets').toArray(),
  ]);
  return { body, nutrition, training: aggregateTraining(sessions, exercises, sets) };
}
