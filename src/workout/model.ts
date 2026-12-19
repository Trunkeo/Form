import type {Exercise, ExerciseKind, Plan, WorkoutSet} from './schema'
export const DEFAULT_PLAN:Plan = {setsTarget:3,repMin:8,repMax:12,restSeconds:90,stepKg:2.5}
export const KIND_LABELS:Record<ExerciseKind,string>={weight:'Вес и повторы',bodyweight:'Собственный вес и повторы',weighted:'Отягощение и повторы',time:'Время',cardio:'Время и расстояние'}
export function localDate(d=new Date()) {return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function localDay(date:string) { const [y,m,d]=date.split('-').map(Number); return new Date(y,m-1,d,12) }
export function workSets(sets:WorkoutSet[]) { return sets.filter(s=>s.done&&!s.warmup) }
export function weighted(kind:ExerciseKind) {return kind==='weight'||kind==='weighted'}
export function volume(kind:ExerciseKind,sets:WorkoutSet[]) {return weighted(kind)? workSets(sets).reduce((a,s)=>a+s.weight*s.reps,0):0}
export function e1rm(kind:ExerciseKind,weight:number,reps:number) { return kind==='weight' && weight>0 && reps>0 && reps<=10 ? (reps===1?weight:weight*(1+reps/30)) : undefined }
export function progression(kind:ExerciseKind,plan:Plan,sets:WorkoutSet[]) {
  if(!weighted(kind))return null
  const working=workSets(sets)
  if(!working.length)return null
  const kg=working[0].weight
  if(kg<=0 || working.some(s=>s.weight!==kg)) return {kind:'hold' as const,reason:'Сравнивайте подходы с одинаковым рабочим весом.'}
  if(sets.some(s=>!s.warmup&&!s.done) || working.length<plan.setsTarget || working.some(s=>s.reps<plan.repMax))return {kind:'hold' as const,weight:kg,reason:'Сохраняйте вес и постепенно добавляйте повторы в выбранном диапазоне.'}
  if(working.some(s=>s.techniqueOk!==true || (s.rir===undefined && s.rpe===undefined) || (s.rir!==undefined&&s.rir<2)||(s.rpe!==undefined&&s.rpe>8)))return {kind:'hold' as const,weight:kg,reason:'Для повышения нужен подтверждённый контроль техники и запас: RIR ≥ 2 или RPE ≤ 8.'}
  if(plan.stepKg<=0)return {kind:'hold' as const,weight:kg,reason:'Шаг повышения отключён в шаблоне.'}
  if(kg+plan.stepKg>5000)return null
  return {kind:'increase' as const,weight:Math.round((kg+plan.stepKg)*1000)/1000,reason:'Во всех рабочих подходах достигнут верх диапазона, техника и запас отмечены. Повышать вес необязательно.'}
}
export const weekDays=['Вс','Пн','Вт','Ср','Чт','Пт','Сб']
const rows: Array<[string,string,string,ExerciseKind,string[]]> = [
 ['Жим штанги лёжа','Грудь','Штанга','weight',['Трицепс','Плечи']],['Жим гантелей на наклонной','Грудь','Гантели','weight',['Трицепс','Плечи']],['Отжимания','Грудь','Свой вес','bodyweight',['Трицепс','Плечи']],['Сведение рук в кроссовере','Грудь','Тренажёр','weight',[]],['Подтягивания','Спина','Свой вес','bodyweight',['Бицепс']],['Подтягивания с весом','Спина','Свой вес + отягощение','weighted',['Бицепс']],['Тяга верхнего блока','Спина','Тренажёр','weight',['Бицепс']],['Тяга штанги в наклоне','Спина','Штанга','weight',['Бицепс']],['Тяга гантели одной рукой','Спина','Гантели','weight',['Бицепс']],['Становая тяга','Спина','Штанга','weight',['Ноги']],['Жим гантелей сидя','Плечи','Гантели','weight',['Трицепс']],['Подъём гантелей в стороны','Плечи','Гантели','weight',[]],['Жим штанги стоя','Плечи','Штанга','weight',['Трицепс']],['Подъём штанги на бицепс','Бицепс','Штанга','weight',[]],['Сгибание рук с гантелями','Бицепс','Гантели','weight',[]],['Разгибание рук на блоке','Трицепс','Тренажёр','weight',[]],['Отжимания на брусьях','Трицепс','Свой вес','bodyweight',['Грудь']],['Брусья с отягощением','Трицепс','Свой вес + отягощение','weighted',['Грудь']],['Приседания со штангой','Ноги','Штанга','weight',['Пресс']],['Жим ногами','Ноги','Тренажёр','weight',[]],['Румынская тяга','Ноги','Штанга','weight',['Спина']],['Болгарские выпады','Ноги','Гантели','weight',[]],['Подъём на носки','Ноги','Тренажёр','weight',[]],['Планка','Пресс','Свой вес','time',[]],['Скручивания','Пресс','Свой вес','bodyweight',[]],['Беговая дорожка','Кардио','Тренажёр','cardio',[]],['Велотренажёр','Кардио','Тренажёр','cardio',[]],['Гребной тренажёр','Кардио','Тренажёр','cardio',['Спина','Ноги']],
]
export const BUILTIN_EXERCISES:Exercise[]=rows.map(([name,muscle,equipment,kind,secondary],i)=>({id:'form-ex-'+String(i+1).padStart(2,'0'),name,muscle,equipment,kind,secondary,builtIn:true}))
