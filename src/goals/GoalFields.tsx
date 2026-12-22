import { useState } from 'react'
import { GOALS, isGoal, type Goal } from './goal'
import { estimateMaintenance } from './goals'

export function GoalField({ goal, onChange }: { goal?: Goal; onChange: (goal?: Goal) => void }) {
  return <section className="stack" aria-labelledby="goal-title">
    <h3 id="goal-title">Цель</h3>
    <label className="field">Основная цель
      <select value={goal ?? ''} onChange={e => onChange(isGoal(e.target.value) ? e.target.value : undefined)}>
        <option value="">Пока без цели</option>
        {Object.entries(GOALS).map(([id, value]) => <option key={id} value={id}>{value.label}</option>)}
      </select>
    </label>
    {goal && <details><summary className="small muted">Как работает цель</summary><p className="muted small">{GOALS[goal].detail} Цель не меняет ориентиры питания автоматически.</p></details>}
  </section>
}

const activities = [
  ['inactive', 'Низкая'],
  ['lowActive', 'Немного активный день'],
  ['active', 'Активный день'],
  ['veryActive', 'Очень активный день'],
] as const
type Activity = typeof activities[number][0]

function number(value: string) {
  return value.trim() ? Number(value.replace(',', '.')) : undefined
}

export function NutritionEstimate({ height, weight }: { height: string; weight: string }) {
  const [age, setAge] = useState('')
  const [sex, setSex] = useState<'' | 'male' | 'female'>('')
  const [activity, setActivity] = useState<'' | Activity>('')
  const [standard, setStandard] = useState(false)
  const years = number(age)
  const adult = years !== undefined && Number.isInteger(years) && years >= 19 && years <= 120
  const estimate = adult ? estimateMaintenance({
    age: years, heightCm: number(height), weightKg: number(weight), sex: sex || undefined,
    activity: activity || undefined, standardAdultEstimate: standard,
  }) : undefined
  return <details className="inset">
    <summary>Пример расчёта КБЖУ · 19+</summary>
    <div className="stack">
      <p className="muted small">Расчёт показывает пример для поддержания веса, не дефицит или профицит. Цель не назначает рацион. Возраст и параметры расчёта не сохраняются.</p>
      <label className="field">Полных лет для расчёта
        <input inputMode="numeric" value={age} maxLength={3}
          onChange={e => { setAge(e.target.value); setStandard(false) }} />
      </label>
      {age !== '' && !adult && <p className="muted small" role="status">Эта формула применима только с 19 лет. Если тебе меньше 19, цель и история доступны без расчёта рациона.</p>}
      {adult && <>
        <label className="field">Пол для формулы
          <select value={sex} onChange={e => {setSex(e.target.value === 'male' || e.target.value === 'female' ? e.target.value : '')}}>
            <option value="">Выбери вариант</option><option value="male">Мужской</option><option value="female">Женский</option>
          </select>
        </label>
        <label className="field">Обычная активность за весь день
          <select value={activity} onChange={e => {setActivity(activities.find(([id]) => id === e.target.value)?.[0] ?? '')}}>
            <option value="">Выбери вариант</option>
            {activities.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <p className="muted small">Учитывай обычные перемещения, работу и тренировки. Рост и вес берутся из полей «О себе» выше.</p>
        <label className="check small"><input type="checkbox" checked={standard} onChange={e => {setStandard(e.target.checked)}} />Мне подходит общая формула: нет беременности, грудного вскармливания или медицинского плана питания.</label>
        {standard && !estimate && <p className="muted small">Проверь, что заполнены рост, вес, пол и активность, а значения подходят для расчёта.</p>}
      </>}
      {estimate && <section className="stack inset" aria-label="Пример расчёта">
        <h3>Оценка для поддержания</h3>
        <strong className="number">≈ {estimate.kcal.toLocaleString('ru-RU')} ккал в день</strong>
        <div className="grid-3">
          <div className="macro"><span className="muted small">Белки</span><strong>{estimate.protein} г</strong></div>
          <div className="macro"><span className="muted small">Жиры</span><strong>{estimate.fat} г</strong></div>
          <div className="macro"><span className="muted small">Углеводы</span><strong>{estimate.carbs} г</strong></div>
        </div>
        <p className="muted small">Один пример распределения энергии: 20% из белков, 30% из жиров и 50% из углеводов. Это не персональная норма; оценка может отличаться от реальной потребности на несколько сотен ккал.</p>
      </section>}
      <p className="muted small">Источники: <a href="https://www.nationalacademies.org/read/26818/chapter/2" target="_blank" rel="noreferrer">формулы DRI 2023</a> и <a href="https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients.html" target="_blank" rel="noreferrer">справочные диапазоны БЖУ</a>.</p>
    </div>
  </details>
}
