import type {AppSettings} from '../storage'
import {fmt} from './logic'
import type {Nutrients} from './schema'
import {ProgressIndicator} from '../ui'
import './nutrition.css'

const macros = [['protein','Белки','proteinTarget'],['fat','Жиры','fatTarget'],['carbs','Углеводы','carbsTarget']] as const
const validTarget=(value:number|undefined):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>0

/** Only recorded food and manually saved targets are shown; no recommendations are generated. */
export function NutritionSummary({totals,settings,label='За день',className=''}:{totals:Nutrients;settings?:AppSettings;label?:string;className?:string}){
 const target=settings?.calorieTarget,has=validTarget(target),remaining=has?target-totals.kcal:0
 return <section className={'food-summary '+className} aria-label={label}>
  <header><h2>{label}</h2>{has&&<span className="nutrition-goal">Ориентир {fmt(target,0)} ккал</span>}</header>
  <div className="energy-line"><div className="food-energy"><strong>{fmt(totals.kcal,0)}</strong> <span>ккал</span></div>
  {has&&<div className="food-budget"><span>{remaining>=0?'Осталось':'Сверх ориентира'}</span><b>{fmt(Math.abs(remaining),0)} <small>ккал</small></b></div>}</div>
  {has&&<ProgressIndicator value={totals.kcal} target={target} label="Калории относительно ориентира"/>}
  <dl className="nutrient-grid">{macros.map(([key,title,field])=>{const cap=settings?.[field]
   return <div key={key}><dt>{title}</dt><dd><strong>{fmt(totals[key])}</strong>{validTarget(cap)?<small> / {fmt(cap)} г</small>:<small> г</small>}</dd>{validTarget(cap)&&<ProgressIndicator value={totals[key]} target={cap} label={title+' относительно ориентира'}/>}</div>
  })}</dl>
 </section>
}
