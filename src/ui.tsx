import {useEffect,useRef,type ReactNode} from 'react'
export function Metric({label,value,unit,detail,className=''}:{label:ReactNode;value:ReactNode;unit?:ReactNode;detail?:ReactNode;className?:string}){
 return <div className={'ui-metric '+className}><span className="ui-label">{label}</span><strong className="ui-value">{value}{unit&&<small> {unit}</small>}</strong>{detail!==undefined&&<span className="ui-detail">{detail}</span>}</div>
}
export function ProgressIndicator({value,target,label}:{value:number;target?:number;label:string}){
 if(target===undefined||!Number.isFinite(target)||target<=0)return null
 return <progress className="ui-progress" aria-label={label} value={Math.max(0,Math.min(value,target))} max={target}/>
}
export function SectionHeader({title,action,detail}:{title:ReactNode;action?:ReactNode;detail?:ReactNode}){
 return <div className="ui-section-head"><div><h2>{title}</h2>{detail!==undefined&&<p className="muted small">{detail}</p>}</div>{action}</div>
}
export function CompactCard({children,className='',label}:{children:ReactNode;className?:string;label?:string}){
 return <section className={'card ui-card '+className} aria-label={label}>{children}</section>
}
export function EmptyState({children,action}:{children:ReactNode;action?:ReactNode}){return <div className="ui-empty"><p className="muted">{children}</p>{action}</div>}
export function StatComparison({children,className=''}:{children:ReactNode;className?:string}){return <span className={'ui-comparison '+className}>{children}</span>}
export function QuickAction({icon,children,onClick}:{icon:ReactNode;children:ReactNode;onClick:()=>void}){return <button className="ui-quick-action" onClick={onClick}>{icon}<span>{children}</span></button>}
export function BottomSheet({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const dialog=ref.current;if(!dialog)return
  const viewport=window.visualViewport
  const fit=()=>{if(!viewport)return;dialog.style.setProperty('--sheet-height',Math.max(100,viewport.height-10)+'px');dialog.style.setProperty('--sheet-offset',Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)+'px')}
  if(!dialog.open)dialog.showModal()
  fit();viewport?.addEventListener('resize',fit);viewport?.addEventListener('scroll',fit)
  return()=>{viewport?.removeEventListener('resize',fit);viewport?.removeEventListener('scroll',fit);dialog.close()}
 },[])
 return <dialog ref={ref} className="ui-sheet" onCancel={e=>{e.preventDefault();onClose()}} aria-label={title}><div className="ui-sheet-head"><h2>{title}</h2><button className="icon quiet" onClick={onClose} aria-label="Закрыть">×</button></div><div className="ui-sheet-body">{children}</div></dialog>
}
