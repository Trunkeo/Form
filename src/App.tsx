import {lazy,Suspense,useEffect,useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {useRegisterSW} from 'virtual:pwa-register/react'
import {CalendarDays,ChartNoAxesCombined,ChevronRight,Dumbbell,House,Plus,Scale,Settings2,Utensils,WifiOff} from 'lucide-react'
import {db,type AppSettings,type UserProfile} from './storage'
import Nutrition from './nutrition/Nutrition'
import {NutritionSummary} from './nutrition/NutritionSummary'
import {CompactCard,Metric,SectionHeader,QuickAction,EmptyState} from './ui'
import {readNutritionDay} from './nutrition/repository'
import {allBody,bodyTable} from './progress/data'
import Workout from './workout/Workout'
import {workoutHome} from './workout/repository'
import {localDate} from './workout/model'
import BackupPanel from './backup/BackupPanel'
import { GoalField, NutritionEstimate } from './goals/GoalFields'
import { GOALS, isGoal, type Goal, type GoalView } from './goals/goal'
const Progress=lazy(()=>import('./progress/Progress'))
const numbers=(v:number)=>v.toLocaleString('ru-RU',{maximumFractionDigits:1})
const tabs=[['home','Главная',House],['workout','Тренировки',Dumbbell],['nutrition','Питание',Utensils],['progress','Прогресс',ChartNoAxesCombined],['profile','Профиль',Settings2]] as const
type Tab=typeof tabs[number][0]
function readTab():Tab {const raw=location.hash.slice(1);return tabs.some(x=>x[0]===raw)?raw as Tab:'home'}
function formatDay(date:string){return new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'})}
function Home({date,go,openGoalView,profile,settings}:{date:string;go:(tab:Tab,action?:boolean)=>void;openGoalView:(view:GoalView)=>void;profile?:UserProfile;settings?:AppSettings}){
 const totals=useLiveQuery(()=>readNutritionDay(date),[date]),body=useLiveQuery(allBody),training=useLiveQuery(workoutHome,[date])
 const recent=body?.filter(x=>x.weightKg!==undefined)??[]
 const latest=recent.at(-1),first=recent.find(x=>Date.parse(latest?.date??date)-Date.parse(x.date)<=30*86400000&&x.date!==latest?.date)
 const weight=latest?.weightKg??profile?.weightKg,change=first?.weightKg!==undefined&&latest?.weightKg!==undefined?latest.weightKg-first.weightKg:undefined
 const goal=isGoal(profile?.goal)?GOALS[profile.goal]:undefined
 const today=new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})
 const shortChange=change!==undefined?(change>0?'+':'')+numbers(change)+' кг':''
 return <div className="stack home-screen"><header className="page-head"><p className="eyebrow date-label">{today}</p><h1>{profile?.name?'Привет, '+profile.name:'Сегодня'}</h1></header>
 {totals?<NutritionSummary totals={totals} settings={settings} label="Питание за день"/>:<CompactCard><p role="status" className="muted small">Открываем питание…</p></CompactCard>}
 <section className="grid-3 home-actions" aria-label="Быстрые действия">
 <QuickAction icon={<Plus size={19}/>} onClick={()=>go('nutrition',true)}>Добавить еду</QuickAction>
 <QuickAction icon={<Dumbbell size={19}/>} onClick={()=>go('workout',true)}>{training?.active?'Продолжить':'Тренировка'}</QuickAction>
 <QuickAction icon={<Scale size={19}/>} onClick={()=>go('progress',true)}>Записать вес</QuickAction>
 </section>
 <CompactCard className="home-overview" label="Тренировки и замеры">
  <SectionHeader title="Тренировки" action={<button className="icon quiet" aria-label="Открыть тренировки" onClick={()=>go('workout')}><ChevronRight size={18}/></button>}/>
  <div className="grid-2 home-metrics"><Metric label="За эту неделю" value={training?training.count:'—'} unit="тр."/>
  <Metric label="Последняя" value={training?.last?formatDay(training.last.date):'—'} detail={training?.last?.title}/></div>
  {training?.active?<button className="wide primary" onClick={()=>go('workout',true)}>Продолжить тренировку <ChevronRight size={18}/></button>:training?.next?<p className="home-next"><CalendarDays size={15}/><span>Следующая · {training.next.title}</span><b>{formatDay(training.next.date)}</b></p>:<EmptyState>Нет запланированной тренировки.</EmptyState>}
  {!!training?.pr.length&&<details className="home-disclosure"><summary>Последние рекорды · {training.pr.length}</summary>{training.pr.map((p,i)=><p key={i} className="small">{p}</p>)}</details>}
  <div className="home-weight">
   <SectionHeader title="Масса тела" action={<button className="icon quiet" aria-label="Динамика массы тела" onClick={()=>openGoalView('body')}><ChevronRight size={18}/></button>}/>
   <div className="grid-2 home-metrics"><Metric label={latest?formatDay(latest.date):'Последняя запись'} value={weight===undefined?'—':numbers(weight)} unit={weight===undefined?undefined:'кг'}/><Metric label={first&&latest?formatDay(first.date)+' – '+formatDay(latest.date):'Изменение'} value={shortChange||'—'}/></div>
  </div>
 </CompactCard>
 {goal&&<details className="home-disclosure card"><summary>Цель · {goal.label}</summary><p className="muted small">{goal.detail}</p><button className="wide quiet" onClick={()=>openGoalView(goal.view)}>{goal.action}<ChartNoAxesCombined size={17} aria-hidden="true"/></button></details>}
 </div>
}
const textNumber=(v:number|undefined)=>v===undefined?'':String(v)
function readNumber(s:string,min:number,max:number,integer=false){if(!s.trim())return undefined; const v=Number(s.replace(',','.'));if(!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw Error('Проверь введённые числа.');return v}
function ProfileForm({profile,settings,initial=false}:{profile?:UserProfile;settings?:AppSettings;initial?:boolean}){
 const [name,setName]=useState(profile?.name??''),[height,setHeight]=useState(textNumber(profile?.heightCm)),[weight,setWeight]=useState(textNumber(profile?.weightKg))
 const [kcal,setKcal]=useState(textNumber(settings?.calorieTarget)),[protein,setProtein]=useState(textNumber(settings?.proteinTarget)),[fat,setFat]=useState(textNumber(settings?.fatTarget)),[carbs,setCarbs]=useState(textNumber(settings?.carbsTarget))
 const [rest,setRest]=useState(settings?.restEnabled??true),[seconds,setSeconds]=useState(textNumber(settings?.restSeconds??90)),[prog,setProg]=useState(settings?.progressionEnabled??true),[step,setStep]=useState(textNumber(settings?.progressionStepKg??2.5))
 const [goal,setGoal]=useState<Goal|undefined>(isGoal(profile?.goal)?profile.goal:undefined)
 const [notice,setNotice]=useState(''),[error,setError]=useState('')
 async function save(skip=false){setError('');setNotice('');try{const p:UserProfile={id:'me',name:skip?'':name.trim(),onboardingDone:true,goal:skip?undefined:goal,heightCm:skip?undefined:readNumber(height,30,300),weightKg:skip?undefined:readNumber(weight,1,700)}
 await db.transaction('rw',[db.profiles,db.settings,bodyTable()],async()=>{
   const before=await db.profiles.get('me')
   const heightCm=p.heightCm!==before?.heightCm?p.heightCm:undefined
   const weightKg=p.weightKg!==before?.weightKg?p.weightKg:undefined
   if(heightCm!==undefined||weightKg!==undefined)await bodyTable().add({id:crypto.randomUUID(),date:localDate(),recordedAt:Date.now(),heightCm,weightKg})
   await db.profiles.put(p);if(!skip&&!initial){const previous=await db.settings.get('settings');await db.settings.put({...previous,id:'settings',units:'metric',calorieTarget:readNumber(kcal,1,50000),proteinTarget:readNumber(protein,1,10000),fatTarget:readNumber(fat,1,10000),carbsTarget:readNumber(carbs,1,10000),restEnabled:rest,restSeconds:readNumber(seconds,0,1800,true)??90,progressionEnabled:prog,progressionStepKg:readNumber(step,0,100)??2.5})}});setNotice('Настройки сохранены.')}catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить настройки.')}}
 const field=(label:string,value:string,set:(s:string)=>void,mode:'numeric'|'decimal'='decimal')=><label className="field">{label}<input inputMode={mode} value={value} onChange={e=>set(e.target.value)}/></label>
 return <form className="profile-form stack" onSubmit={e=>{e.preventDefault();void save()}}><section className="card stack"><SectionHeader title="О себе"/><label className="field">Имя<input value={name} onChange={e=>setName(e.target.value)} maxLength={100} autoComplete="given-name"/></label><div className="grid-2">{field('Рост, см',height,setHeight)}{field('Вес, кг',weight,setWeight)}</div>
 <GoalField goal={goal} onChange={setGoal}/></section>
 {!initial&&<><details className="card profile-group"><summary>Ориентиры питания</summary><div className="stack profile-fields"><NutritionEstimate height={height} weight={weight}/><p className="muted small">Пустое поле отключает ориентир. FORM не назначает нормы.</p><div className="grid-2">{field('Калории, ккал',kcal,setKcal)}{field('Белки, г',protein,setProtein)}{field('Жиры, г',fat,setFat)}{field('Углеводы, г',carbs,setCarbs)}</div>{[kcal,protein,fat,carbs].some(Boolean)&&<button type="button" onClick={()=>{setKcal('');setProtein('');setFat('');setCarbs('')}}>Очистить поля ориентиров</button>}</div></details><details className="card profile-group"><summary>Тренировки</summary><div className="stack profile-fields"><label className="check"><input type="checkbox" checked={rest} onChange={e=>setRest(e.target.checked)}/>Таймер отдыха после подхода</label>{rest&&field('Отдых по умолчанию, с',seconds,setSeconds,'numeric')}<label className="check"><input type="checkbox" checked={prog} onChange={e=>setProg(e.target.checked)}/>Предложения по прогрессии</label>{prog&&field('Шаг по умолчанию, кг',step,setStep)}<label className="field">Единицы измерения<select defaultValue="metric"><option value="metric">Метрические · кг, г, см, ккал</option></select></label></div></details></>}
 {error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="accent">{notice}</p>}<div className="row wrap"><button className="primary profile-save">{initial?'Продолжить':'Сохранить настройки'}</button>{initial&&<button type="button" onClick={()=>void save(true)}>Пропустить</button>}</div></form>
}
function Profile({profile,settings,go,initial=false,restoredAt}:{profile?:UserProfile;settings?:AppSettings;go:(tab:Tab,action?:boolean)=>void;initial?:boolean;restoredAt?:number}){
 return <div className="stack"><header className="page-head"><h1>{initial?'Начнём?':'Профиль'}</h1>{initial&&<p className="muted">Заполнять ничего не обязательно. Всё можно изменить позже.</p>}</header>
 <ProfileForm key={restoredAt ?? 0} profile={profile} settings={settings} initial={initial}/>
 {!initial&&<><details className="card profile-group"><summary>Локальные справочники</summary><div className="stack profile-fields"><button className="wide" onClick={()=>go('nutrition',true)}>Управление продуктами <ChevronRight size={16}/></button><button className="wide" onClick={()=>go('workout',true)}>Управление упражнениями <ChevronRight size={16}/></button></div></details><BackupPanel/><details className="card profile-group"><summary>О приложении · FORM 1.4</summary><p className="muted small">Личный журнал, не медицинская рекомендация. Для установки в Safari открой «Поделиться» → «На экран Домой».</p></details></>}</div>
}
export default function App(){
 const [tab,setTab]=useState(readTab),[date,setDate]=useState(localDate),[action,setAction]=useState<{mode?:'quick'|'manage'|GoalView;seq:number}>({seq:0}),[online,setOnline]=useState(navigator.onLine)
 const data=useLiveQuery(()=>db.transaction('r',[db.profiles,db.settings,db.importSafeguards],async()=>({profile:await db.profiles.get('me'),settings:await db.settings.get('settings'),restoredAt:(await db.importSafeguards.get('previous'))?.createdAt})))
 const {needRefresh:[needRefresh],updateServiceWorker}=useRegisterSW()
 useEffect(()=>{const hash=()=>{setTab(readTab());window.scrollTo(0,0)};const network=()=>setOnline(navigator.onLine);const day=()=>setDate(localDate());const id=setInterval(day,30000);addEventListener('hashchange',hash);addEventListener('online',network);addEventListener('offline',network);document.addEventListener('visibilitychange',day);return()=>{clearInterval(id);removeEventListener('hashchange',hash);removeEventListener('online',network);removeEventListener('offline',network);document.removeEventListener('visibilitychange',day)}},[])
 function open(next:Tab,mode?:'quick'|'manage'|GoalView){setAction(x=>({mode,seq:x.seq+1}));setTab(next);location.hash=next;window.scrollTo(0,0)}
 const quick=action.mode==='quick'?action.seq:0
 return <div className="app-shell"><div className="app-top row spread"><span className="wordmark">FORM<span>.</span></span>{!online&&<span className="row muted small"><WifiOff size={16}/>Офлайн</span>}</div><main className="stack" id="main">
 {needRefresh&&<div className="card row spread wrap"><p>Доступна новая версия FORM.</p><button onClick={()=>void updateServiceWorker(true)}>Обновить</button></div>}
 {!data?<p role="status" className="muted">Открываем локальное хранилище…</p>:!data.profile?.onboardingDone?<Profile initial profile={data.profile} settings={data.settings} restoredAt={data.restoredAt} go={t=>open(t)}/>:<>
 {tab==='home'&&<Home date={date} profile={data.profile} settings={data.settings} go={(t,quick)=>open(t,quick?'quick':undefined)} openGoalView={view=>open('progress',view)}/>}
 {tab==='workout'&&<Workout quickStart={quick} manage={action.mode==='manage'}/>}
 {tab==='nutrition'&&<><h1>Питание</h1><Nutrition quickAdd={quick} manage={action.mode==='manage'}/></>}
 {tab==='progress'&&<Suspense fallback={<p role="status" className="muted">Открываем графики…</p>}><Progress quickAdd={quick||undefined} initialView={action.mode==='training'?'training':'body'}/></Suspense>}
 {tab==='profile'&&<Profile profile={data.profile} settings={data.settings} restoredAt={data.restoredAt} go={(t,manage)=>open(t,manage?'manage':undefined)}/>}
 </>}
 </main>{data?.profile?.onboardingDone&&<nav className="bottom-nav" aria-label="Разделы FORM">{tabs.map(([id,label,Icon])=><button key={id} type="button" aria-current={tab===id?'page':undefined} onClick={()=>open(id)}><Icon size={18}/><span>{label}</span></button>)}</nav>}</div>
}
