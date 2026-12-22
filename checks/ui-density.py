"""Matched-density snapshots on synthetic data in a NEW browser context; no personal data.
Usage: python checks/ui-density.py path/to/dist baseline 375
Repeat with a new tag and the new dist for comparable screen heights. Set SCENARIO
to populated (default), stress or empty. The stress assertions target the new UI.
Set FORM_QA_OUTPUT to choose screenshot/JSON artifact directory; optionally set
FORM_CHROMIUM for a system browser. Requires Python playwright + Chromium.
"""
import os,sys,json,tempfile,threading,datetime as dt
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright
d=Path(sys.argv[1]).resolve();tag=sys.argv[2];out=Path(os.environ.get('FORM_QA_OUTPUT',str(Path(tempfile.gettempdir())/'form-density')));w=int(sys.argv[3]) if len(sys.argv)>3 else 375
out.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(d)));threading.Thread(target=server.serve_forever,daemon=True).start()
now=dt.datetime.now().replace(hour=12,minute=0,second=0,microsecond=0)
tables={}
def row(table,**v):tables.setdefault(table,[]).append(v)
row('profiles',id='me',name='Тест',onboardingDone=True,goal='muscle',weightKg=73)
row('settings',id='settings',calorieTarget=2400,proteinTarget=110,fatTarget=80,carbsTarget=260,units='metric')
plan=dict(setsTarget=3,repMin=8,repMax=12,stepKg=2.5,restSeconds=90)
row('workoutTemplates',id='w1',program='Тренировочный сплит',title='Верх тела',weekdays=[1,4])
for n,days in enumerate([8,3,0]):
 dd=now-dt.timedelta(days=days)
 row('bodyMeasurements',id='m'+str(n),date=str(dd.date()),weightKg=[72.6,72.8,73][n],recordedAt=int(dd.timestamp()*1000))
for n,days in enumerate([4,0]):
 dd=now-dt.timedelta(days=days);sid='session'+str(n)
 row('workoutSessions',id=sid,title=['Прошлая силовая','Контрольная силовая'][n],date=str(dd.date()),startedAt=int(dd.timestamp()*1000),finishedAt=int(dd.timestamp()*1000)+3600000,notes='',templateId='w1')
 for i,(name,mu,sec,kind,eid) in enumerate([('Подтягивания','Спина','Бицепс','bodyweight','form-ex-05'),('Тяга верхнего блока','Спина','Бицепс','weight','form-ex-07')]):
  sidex=sid+'ex'+str(i)
  row('workoutSessionExercises',id=sidex,sessionId=sid,exerciseId=eid,name=name,muscle=mu,secondary=[sec],kind=kind,order=i,notes='',**plan)
  if n==0:row('workoutTemplateExercises',id='t'+str(i),templateId='w1',exerciseId=eid,order=i,**plan)
  for j in range(3):row('workoutSets',id=sidex+'set'+str(j),sessionId=sid,sessionExerciseId=sidex,order=j,weight=54 if i else 0,reps=10 if i else ([12,10,10] if n else [8,8,7])[j],seconds=0,distanceKm=0,warmup=False,done=True)
foods=['Овсяные хлопья','Молоко','Банан','Курица','Гречка','Томаты','Мандарин','Хлеб с семенами и орехами']
for i,name in enumerate(foods):
 snap=dict(name=name,base='g',per100=dict(kcal=100+i*9,protein=10,fat=3,carbs=12),sourceLabel='Синтетическая запись для UI QA')
 row('foodProducts',id='qa-food-'+str(i),**snap,aliases=[],category='Прочее',favorite=0,updatedAt=i+1,origin='custom')
 row('foodEntries',id='qa-'+str(i),productId='qa-food-'+str(i),date=str(now.date()),meal=['breakfast','breakfast','breakfast','lunch','lunch','lunch','snack','dinner'][i],amount=100+i*5,unit='g',snapshot=snap,createdAt=i+1)
scenario=os.getenv('SCENARIO','populated')
if scenario=='stress':
 tables['profiles'][0]['name']='Леонид'*12
 for food in tables['foodEntries'][:2]:food['snapshot']['name']='Оченьдлинноепользовательскоеназвание'*8;food['amount']=99999
 tables['workoutSessions'][1]['title']='Контрольная силовая '+'Неразрывныйтекст'*6
 for ex in tables['workoutSessionExercises']:
  if ex['exerciseId']=='form-ex-05':ex['muscle']='Плечи';ex['secondary']=['Ноги']
if scenario=='empty':
 tables={k:v for k,v in tables.items() if k=='profiles'}
 tables['profiles'][0]={'id':'me','name':'','onboardingDone':True}
def btn(p,n):return p.get_by_role('button',name=n,exact=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('FORM_CHROMIUM'),args=['--no-sandbox'])
 c=b.new_context(viewport=dict(width=w,height=812),is_mobile=True,has_touch=True,locale='ru-RU',service_workers='block')
 p=c.new_page();p.set_default_timeout(6000);p.goto('http://127.0.0.1:'+str(server.server_port));p.wait_for_selector('h1')
 p.evaluate('''ts=>new Promise((resolve,reject)=>{const a=indexedDB.open('FORM');a.onsuccess=()=>{const db=a.result;const tx=db.transaction(Object.keys(ts),'readwrite');tx.oncomplete=()=>{db.close();resolve(true)};tx.onerror=()=>reject(tx.error);for(const [k,v] of Object.entries(ts))for(const r of v)tx.objectStore(k).put(r)}})''',tables)
 p.reload();p.wait_for_selector('nav');metrics={}
 errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 integrity="""keys=>new Promise((resolve,reject)=>{const a=indexedDB.open('FORM');a.onsuccess=()=>{const db=a.result,t=db.transaction(keys),state={};for(const k of keys){let q=t.objectStore(k).getAll();q.onsuccess=()=>state[k]=q.result}t.oncomplete=()=>{db.close();resolve(state)};t.onerror=()=>reject(t.error)}})"""
 before=p.evaluate(integrity,list(tables))
 def capture(name):
  p.evaluate('window.scrollTo(0,0)');p.wait_for_timeout(300)
  m=p.evaluate('''()=>{const nav=document.querySelector('nav').getBoundingClientRect().top;
  const hs=[...document.querySelectorAll('h1,h2,h3')].filter(e=>e.getBoundingClientRect().height>0).map(e=>[e.textContent.trim(),Math.round(e.getBoundingClientRect().top)]);return {h:document.documentElement.scrollHeight,w:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,navTop:Math.round(nav),headings:hs,visibleHeadings:hs.filter(x=>x[1]<nav).length}}''')
  p.screenshot(path=str(out/f'{tag}-{w}-{name}.png'));metrics[name]=m
  print(name,m['h'],m['visibleHeadings'],m['overflow'],flush=True)
 def mov(tab):p.get_by_role('navigation').get_by_role('button',name=tab,exact=True).click()
 capture('home')
 mov('Питание');capture('nutrition')
 mov('Прогресс');capture('progress')
 mov('Профиль');capture('profile')
 mov('Тренировки');capture('plans')
 if scenario=='empty':
  for tab in ['Питание','Прогресс','Профиль','Главная']:mov(tab)
  assert before==p.evaluate(integrity,list(tables))
  assert not any(v['overflow'] for v in metrics.values())
  assert not errors,errors
  (out/f'{tag}-{w}.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2))
  print('empty: intact; no JS errors or overflow')
  b.close();server.shutdown();sys.exit()
 hist=btn(p,'История');hist.click();p.get_by_role('button',name='Контрольная силовая', exact=False).first.click()
 capture('report')
 if scenario=='stress':
  assert p.get_by_role('region',name='Разбивка по упражнениям').get_by_text('Плечи',exact=True).is_visible()
  mov('Питание');p.locator('.food-row').first.click();dlg=p.get_by_role('dialog');assert dlg.is_visible()
  qty=dlg.get_by_label('Количество',exact=True);qty.focus()
  p.set_viewport_size(dict(width=w,height=430));qty.scroll_into_view_if_needed()
  assert qty.evaluate("e=>{const r=e.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight+1}")
  assert dlg.evaluate("e=>e.getBoundingClientRect().right<=innerWidth+1")
  dlg.get_by_role('button',name='Сохранить запись').scroll_into_view_if_needed()
  p.keyboard.press('Escape');assert not dlg.is_visible()
  assert before==p.evaluate(integrity,list(tables))
  assert not any(v['overflow'] for v in metrics.values())
  assert not errors,errors
  print('stress: snapshot muscle classification preserved; dialog input, Save access, Esc and 430px keyboard-height emulation; local tables unchanged')
 assert not any(v['overflow'] for v in metrics.values())
 assert not errors,errors
 (out/f'{tag}-{w}.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2))
 b.close();server.shutdown()
