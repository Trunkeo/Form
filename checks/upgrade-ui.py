"""Upgrade an isolated copy of the v1.3 production app at the same origin; compare all local rows."""
import json, os, shutil, sys, tempfile, threading, time
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from datetime import date
from playwright.sync_api import sync_playwright,expect
old=Path(sys.argv[1]).resolve();new=Path(sys.argv[2] if len(sys.argv)>2 else 'dist').resolve()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
 root=Path(td)/'www';root.mkdir();app=root/'Form';shutil.copytree(old,app)
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
 threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/Form/'
 b=pw.chromium.launch(executable_path=os.getenv('FORM_CHROMIUM'),args=['--no-sandbox'])
 c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,accept_downloads=True)
 p=c.new_page();p.set_default_timeout(12000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url);p.get_by_role('button',name='Пропустить',exact=True).click()
 def nav(name):p.get_by_role('navigation',name='Разделы FORM').get_by_role('button',name=name,exact=True).click()
 p.get_by_role('button',name='Добавить еду',exact=True).click()
 p.get_by_label('Продукт').fill('банан');p.get_by_role('button',name='Банан без кожуры',exact=False).first.click()
 p.get_by_label('Количество').fill('130');p.get_by_role('button',name='Записать',exact=True).click()
 expect(p.get_by_text('130 г · 116 ккал')).to_be_visible()
 nav('Тренировки')
 p.get_by_role('button',name='Свободная тренировка',exact=True).click()
 p.get_by_role('combobox',name='Упражнение',exact=True).select_option('form-ex-05');p.get_by_role('button',name='Добавить в тренировку',exact=True).click()
 p.get_by_label('Повторы',exact=True).first.fill('12');p.get_by_role('button',name='Отметить подход 1').click()
 p.get_by_role('button',name='Завершить тренировку').click()
 nav('Главная')
 p.evaluate('navigator.serviceWorker.ready')
 p.reload()
 p.wait_for_function('navigator.serviceWorker.controller != null')
 # Seed an explicitly custom classification in the test profile using the schema;
 # comparison includes historical snapshot and custom exercise rows, not just totals.
 p.evaluate("""()=>new Promise((resolve,reject)=>{const a=indexedDB.open('FORM');a.onsuccess=()=>{const d=a.result,t=d.transaction('exercises','readwrite');t.objectStore('exercises').put({id:'qa-custom',name:'Проверка пользовательской классификации',muscle:'Трицепс',secondary:['Спина'],equipment:'Другое',kind:'bodyweight'});t.oncomplete=()=>{d.close();resolve(true)};t.onerror=()=>reject(t.error)}})""")
 def snapshot():
  return p.evaluate("""()=>new Promise((resolve,reject)=>{const a=indexedDB.open('FORM');a.onsuccess=()=>{const d=a.result,names=Array.from(d.objectStoreNames),tx=d.transaction(names,'readonly'),rows={};for(const n of names){const r=tx.objectStore(n).getAll();r.onsuccess=()=>{rows[n]=r.result}}tx.oncomplete=()=>{resolve({version:d.version,rows});d.close()};tx.onerror=()=>reject(tx.error)}})""")
 before=snapshot()
 shutil.rmtree(app);shutil.copytree(new,app)
 # Explicitly check for the new worker and approve the app's normal update prompt.
 p.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update())')
 p.reload()
 update=p.get_by_role('button',name='Обновить',exact=True)
 try:
  expect(update).to_be_visible(timeout=7000);update.click()
 except AssertionError:
  # If the new worker already acquired control after a reload, verify the new UI instead.
  pass
 expect(p.get_by_role('region',name='Тренировки и замеры')).to_be_visible(timeout=15000)
 nav('Питание');expect(p.locator('.food-row').filter(has_text='Банан')).to_contain_text('130 г')
 assert snapshot()==before,'Database schema or content changed'
 c.set_offline(True);p.reload();expect(p.locator('.food-row').filter(has_text='Банан')).to_contain_text('116 ккал')
 assert not errors,errors
 print('PASS: v1.3→1.4 normal SW update, all existing rows and DB version identical, custom exercise group preserved, offline diary.')
 b.close();server.shutdown()
