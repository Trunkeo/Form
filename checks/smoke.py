"""Production smoke at a /form/ base path; no third-party accounts or live camera."""
import json, os, re, tempfile, threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright, expect

def button(page, title): return page.get_by_role('button', name=title, exact=True)
def nav(page,title): page.get_by_role('navigation',name='Разделы FORM').get_by_role('button',name=title,exact=True).click()
def fit(page):
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'mobile horizontal overflow'
with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
 root=Path(td)/'www';root.mkdir();(root/'form').symlink_to(Path('dist').resolve(),target_is_directory=True)
 class Quiet(SimpleHTTPRequestHandler):
  def log_message(self,*_): pass
 http=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
 threading.Thread(target=http.serve_forever,daemon=True).start()
 URL='http://127.0.0.1:'+str(http.server_port)+'/form/'
 browser=pw.chromium.launch(executable_path=os.getenv('FORM_CHROMIUM'),args=['--no-sandbox'])
 c=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,accept_downloads=True)
 p=c.new_page(); p.set_default_timeout(10000); errors=[]; p.on('pageerror',lambda e: errors.append(str(e)))
 p.goto(URL);button(p,'Пропустить').click(); expect(p.get_by_role('heading',name='Сегодня')).to_be_visible(); fit(p)
 p.evaluate("navigator.serviceWorker.ready.then(r=>r.scope)")
 assert p.evaluate("navigator.serviceWorker.getRegistrations().then(rs=>rs.some(r=>r.scope.endsWith('/form/')))")
 assert p.evaluate("fetch('./manifest.webmanifest').then(r=>r.json()).then(x=>x.display==='standalone' && x.icons.length===3)")
 button(p,'Добавить еду').click(); button(p,'Текст').click()
 p.get_by_label('Что съел').fill('банан 120 грамм'); button(p,'Разобрать текст').click()
 p.get_by_role('combobox',name='Вариант').select_option('usda-173944')
 button(p,'Записать всё').click(); expect(p.get_by_text('Записано.')).to_be_visible(); expect(p.get_by_text('120 г · 107 ккал')).to_be_visible(); fit(p)
 button(p,'Сохранить как блюдо').click(); p.get_by_label('Название блюда').fill('Банановая порция');p.get_by_label('Итоговая масса, г').fill('120');button(p,'Сохранить блюдо').click()
 expect(p.get_by_role('heading',name='Банановая порция')).to_be_visible()
 button(p,'Дневник').click();p.get_by_role('button',name=re.compile('^Банан без кожуры')).click(); p.get_by_label('Количество').fill('150');button(p,'Сохранить запись').click()
 expect(p.get_by_text('150 г · 134 ккал')).to_be_visible()
 nav(p,'Главная');button(p,'Записать вес').click();p.get_by_label('Вес, кг',exact=True).fill('64,5');button(p,'Сохранить измерение').click()
 expect(p.get_by_role('region',name='Измерения тела')).to_contain_text('64,5')
 expect(p.locator('.recharts-surface').first).to_be_visible();fit(p)
 nav(p,'Тренировки'); button(p,'Новый шаблон').click();p.get_by_label('Название дня').fill('Проверка жима');p.get_by_label('Программа / сплит (необязательно)').fill('Верх / Низ')
 p.get_by_role('combobox',name='Упражнение',exact=True).select_option('form-ex-01');button(p,'Добавить упражнение').click();button(p,'Сохранить шаблон').click()
 expect(p.get_by_role('heading',name='Проверка жима')).to_be_visible();button(p,'Начать').click();p.get_by_label('Вес, кг',exact=True).first.fill('40')
 button(p,'Отметить подход 1').click();expect(button(p,'Снять отметку 1')).to_be_visible();expect(p.get_by_text('Отдых ·',exact=False)).to_be_visible()
 p.reload();button(p,'Продолжить тренировку').click();expect(button(p,'Снять отметку 1')).to_be_visible();expect(p.get_by_label('Вес, кг',exact=True).first).to_have_value('40');fit(p)
 button(p,'Завершить тренировку').click();expect(p.get_by_text('Раб. подходы',exact=True)).to_be_visible();expect(p.get_by_text('320 кг',exact=True)).to_be_visible()
 button(p,'К тренировкам').click();button(p,'Начать').click();expect(p.get_by_text('Прошлый раз: 40 кг × 8',exact=True)).to_be_visible()
 nav(p,'Профиль')
 p.get_by_label('Основная цель').select_option('muscle')
 p.get_by_text('Пример расчёта КБЖУ · 19+', exact=True).click()
 years=p.get_by_label('Полных лет для расчёта')
 years.fill('16')
 expect(p.get_by_text('Эта формула применима только с 19 лет.',exact=False)).to_be_visible()
 expect(p.get_by_role('region',name='Пример расчёта')).not_to_be_visible()
 expect(p.get_by_label('Калории, ккал')).to_have_value('')
 button(p,'Сохранить настройки').click()
 expect(p.get_by_text('Настройки сохранены.')).to_be_visible()
 p.reload()
 expect(p.get_by_label('Основная цель')).to_have_value('muscle')
 p.get_by_text('Пример расчёта КБЖУ · 19+', exact=True).click()
 expect(p.get_by_label('Полных лет для расчёта')).to_have_value('')
 p.get_by_label('Рост, см', exact=True).fill('175')
 p.get_by_label('Вес, кг', exact=True).fill('70')
 p.get_by_label('Полных лет для расчёта').fill('30')
 p.get_by_label('Пол для формулы').select_option('male')
 p.get_by_label('Обычная активность за весь день').select_option('active')
 p.get_by_role('checkbox', name='Мне подходит общая формула',exact=False).check()
 result=p.get_by_role('region',name='Пример расчёта')
 expect(result).to_contain_text(re.compile(r'2\s?950 ккал'))
 expect(p.get_by_label('Калории, ккал')).to_have_value('')
 fit(p)
 p.get_by_label('Калории, ккал').fill('2400')
 button(p,'Очистить поля ориентиров').click()
 expect(p.get_by_label('Калории, ккал')).to_have_value('')
 p.get_by_label('Полных лет для расчёта').fill('')
 expect(result).not_to_be_visible()
 nav(p,'Главная')
 expect(p.get_by_role('heading',name='Нарастить мышцы')).to_be_visible()
 button(p,'Смотреть силовой прогресс').click()
 expect(p.get_by_role('heading',name='История упражнения')).to_be_visible()
 nav(p,'Профиль')
 with p.expect_download() as job: button(p,'Экспорт JSON').click()
 path=Path(td)/'backup.json';job.value.save_as(str(path));payload=json.loads(path.read_text())
 assert payload['tables']['profiles'][0]['goal']=='muscle'
 assert 'age' not in payload['tables']['profiles'][0]
 assert len(payload['tables']['foodEntries'])==1 and len(payload['tables']['recipes'])==1
 assert len(payload['tables']['workoutSessions'])==2 and len(payload['tables']['bodyMeasurements'])==1
 p.locator('input[type=file]').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{}'})
 expect(p.get_by_role('alert')).to_contain_text('Неизвестный формат')
 payload['tables']['profiles'][0]['goal']='gain'
 path.write_text(json.dumps(payload))
 p.locator('input[type=file]').set_input_files(str(path));expect(button(p,'Заменить данные')).to_be_visible();button(p,'Заменить данные').click()
 expect(p.get_by_label('Основная цель')).to_have_value('gain')
 expect(p.get_by_text('Данные восстановлены.',exact=False)).to_be_visible();expect(button(p,'Скачать копию до последнего импорта')).to_be_visible();fit(p)
 p.evaluate("new Promise(resolve=>{if(navigator.serviceWorker.controller)resolve(true);else navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(true),{once:true})})")
 c.set_offline(True);p.reload();expect(p.get_by_text('Офлайн',exact=True)).to_be_visible()
 nav(p,'Питание');expect(p.get_by_text('150 г · 134 ккал')).to_be_visible()
 button(p,'Добавить еду').click();p.get_by_label('Продукт').fill('овсянка');p.get_by_role('button',name='Овсяные хлопья',exact=False).click()
 p.get_by_label('Количество').fill('80');button(p,'Записать').click();expect(p.get_by_text('80 г · 303 ккал')).to_be_visible()
 p.reload();expect(p.get_by_text('80 г · 303 ккал')).to_be_visible()
 p.on('dialog',lambda dialog:dialog.accept());button(p,'Удалить Овсяные хлопья, сухие').click();expect(p.get_by_text('80 г · 303 ккал')).not_to_be_visible()
 button(p,'Добавить еду').click();button(p,'Штрихкод / онлайн').click();p.get_by_label('Штрихкод').fill('3017620422003');button(p,'Проверить').click();expect(p.get_by_text('Нет интернета.',exact=False)).to_be_visible()
 nav(p,'Прогресс');expect(p.get_by_role('heading',name='Прогресс')).to_be_visible();p.locator('.p-segment').get_by_role('button',name='Тренировки',exact=True).click();expect(p.get_by_role('heading',name='История упражнения')).to_be_visible();fit(p)
 assert not errors,errors
 # Keep the no-network PWA check above independent of this mocked provider.
 c2=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block')
 p2=c2.new_page();p2.set_default_timeout(10000);requests=[]
 def search_off(route):
  query=parse_qs(urlsplit(route.request.url).query)
  requests.append(query['search_terms'][0])
  route.fulfill(json={'products':[{'code':'1234567890128','product_name_ru':'Пельмени тестовые','brands':'Тест','product_quantity_unit':'g','nutriments':{'energy-kcal_100g':220,'proteins_100g':10,'fat_100g':12,'carbohydrates_100g':18}}]})
 c2.route('https://world.openfoodfacts.org/cgi/search.pl?**',search_off)
 p2.goto(URL);button(p2,'Пропустить').click();button(p2,'Добавить еду').click();button(p2,'Текст').click()
 p2.get_by_label('Что съел').fill('200 г пельменей, 150 г борща')
 button(p2,'Разобрать текст').click()
 lookups=p2.get_by_role('region',name='Другие источники');expect(lookups).to_have_count(2)
 assert not requests
 lookups.first.get_by_role('button',name='В Open Food Facts').click()
 p2.get_by_role('button',name=re.compile('^Пельмени тестовые')).click()
 expect(p2.get_by_role('heading',name='Сверить с этикеткой')).to_be_visible()
 button(p2,'Сохранить продукт').click()
 expect(p2.get_by_label('Количество',exact=True).first).to_have_value('200')
 assert requests==['пельменей'],requests
 button(p2,'В справочнике блюд').click()
 p2.get_by_role('button',name=re.compile(r'^Борщ \(справочный вариант\)')).click()
 expect(p2.get_by_label('Количество',exact=True).nth(1)).to_have_value('150')
 assert requests==['пельменей'],requests
 button(p2,'Записать всё').click()
 expect(p2.get_by_text('200 г · 440 ккал')).to_be_visible()
 expect(p2.get_by_text('150 г · 30 ккал')).to_be_visible()
 c2.set_offline(True)
 button(p2,'Добавить еду').click()
 p2.get_by_label('Продукт').fill('Пельмени тестовые')
 expect(p2.get_by_role('region',name='Добавить еду').get_by_role('button',name=re.compile('^Пельмени тестовые'))).to_be_visible()
 p2.get_by_label('Продукт').fill('борщ')
 expect(p2.get_by_role('region',name='Добавить еду').get_by_role('button',name=re.compile('^Борщ'))).to_be_visible()
 fit(p2)
 c2.close()
 print('PASS: dish lookup, OFF title-only, portions, offline cache; goal routing/persistence, adult estimate, teen gate, subpath PWA, Russian food, recipe/edit, saved workout/rest/previous, body chart, valid/invalid backup, offline reload and local search, mobile width and no page errors.')
 browser.close()

