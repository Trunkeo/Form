export const GOALS = {
  muscle: { label: 'Нарастить мышцы', detail: 'Сравнивай рабочие веса и повторения в одних и тех же упражнениях.', view: 'training', action: 'Смотреть силовой прогресс' },
  gain: { label: 'Набрать вес', detail: 'Если ведёшь замеры, сравнивай динамику за несколько недель, а не отдельные дни.', view: 'body', action: 'Смотреть динамику замеров' },
  lose: { label: 'Снизить вес', detail: 'Если ведёшь замеры, сравнивай динамику за несколько недель, а не отдельные дни.', view: 'body', action: 'Смотреть динамику замеров' },
  maintain: { label: 'Поддерживать форму', detail: 'Смотри историю тренировок и возвращайся к ней, когда нужно.', view: 'training', action: 'Смотреть историю тренировок' },
} as const
export type Goal = keyof typeof GOALS
export type GoalView = (typeof GOALS)[Goal]['view']
export function isGoal(value: unknown): value is Goal {
  return typeof value === 'string' && Object.hasOwn(GOALS, value)
}
