import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Upload } from 'lucide-react'
import {db, localDate } from '../storage'
import { exportBackup, restoreBackup, parseBackup, MAX_BACKUP_BYTES, type Backup } from './backup'

function download(json: string, suffix = '') {
  const url = URL.createObjectURL(new Blob([json], {type:'application/json'}))
  const link = document.createElement('a')
  link.href = url; link.download = 'FORM-' + localDate() + suffix + '.json'
  document.body.append(link); link.click(); link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 15_000)
}

export default function BackupPanel() {
  const previous = useLiveQuery(() => db.importSafeguards.get('previous'))
  const settings = useLiveQuery(() => db.settings.get('settings'))
  const [backup,setBackup] = useState<Backup>()
  const [busy,setBusy] = useState(false)
  const [status,setStatus] = useState('')
  const [error,setError] = useState('')
  const [persist,setPersist] = useState('')
  const reminder = !settings?.lastBackupAt || Date.now() - settings.lastBackupAt > 30 * 86400000
  async function exportFile() {
    setBusy(true);setError('');setStatus('')
    try {
      download(JSON.stringify(await exportBackup(),null,2))
      await db.settings.update('settings',{lastBackupAt:Date.now()}).then(async n => {
        if (!n) await db.settings.put({id:'settings',lastBackupAt:Date.now()})
      })
      setStatus('Файл подготовлен. Проверь, что он сохранился в «Файлах» или загрузках.')
    } catch {setError('Не удалось подготовить копию. Данные не изменены.')} finally {setBusy(false)}
  }
  async function read(file?:File) {
    setBackup(undefined);setError('');setStatus('')
    if (!file) return
    setBusy(true)
    try{
      if(file.size > MAX_BACKUP_BYTES) throw new Error('Файл больше 50 МБ.')
      setBackup(parseBackup(await file.text()))
    }catch(e){setError(e instanceof Error?e.message:'Не удалось прочитать файл.')}
    finally{setBusy(false)}
  }
  async function replace() {
    if(!backup || busy) return
    setBusy(true);setError('')
    try {await restoreBackup(backup);setBackup(undefined);setStatus('Данные восстановлены. Предыдущая версия доступна ниже.')}
    catch {setError('Не удалось выполнить импорт. Текущие записи не заменены.')}
    finally {setBusy(false)}
  }
  async function askStorage() {
    try {
      if(!navigator.storage?.persist){setPersist('Этот браузер не поддерживает запрос постоянного хранилища.');return}
      const ok = await navigator.storage.persist()
      setPersist(ok ? 'Браузер разрешил постоянное хранилище. Резервные копии всё равно полезны.' : 'Браузер не предоставил это разрешение. Резервные копии остаются доступными.')
    } catch {setPersist('Не удалось проверить разрешение.')}
  }
  return <section className="card stack backup-panel">
    <div className="row spread"><h2>Резервные копии</h2><button type="button" className="primary" onClick={()=>void exportFile()} disabled={busy}><Download size={16}/> Экспорт JSON</button></div>
    <p className="small muted">iOS может очистить локальные данные. Храни JSON отдельно.</p>
    {reminder && <p className="small muted">Нет свежей копии.</p>}
    <details className="backup-more"><summary>Импорт и хранилище</summary><div className="stack">
    <div className="backup-actions">
      <label className="backup-input"><Upload size={17}/> Проверить файл для импорта
        <input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';void read(f)}}/>
      </label>
    </div>
    {backup && <div className="backup-confirm" role="group" aria-label="Подтверждение замены данных">
      <p>Копия от {new Date(backup.createdAt).toLocaleString('ru-RU')}. Записей в файле: {Object.values(backup.tables).reduce((n,r)=>n+r.length,0)}.</p>
      <p>Импорт заменит текущие данные. Перед заменой FORM сохранит отдельный снимок, а при ошибке не изменит базу.</p>
      <div className="backup-actions"><button type="button" onClick={()=>void replace()} disabled={busy}>Заменить данные</button><button type="button" onClick={()=>setBackup(undefined)} disabled={busy}>Отмена</button></div>
    </div>}
    {previous && <button type="button" onClick={()=>download(previous.json,'-до-импорта')}>Скачать копию до последнего импорта</button>}
    <button type="button" onClick={()=>void askStorage()}>Запросить постоянное хранилище</button>
    {persist && <p className="muted" role="status">{persist}</p>}</div></details>
    {status && <p role="status">{status}</p>}{error && <p role="alert">{error}</p>}
    <style>{'.backup-actions{display:flex;flex-wrap:wrap;gap:.6rem}.backup-input{position:relative;display:flex;align-items:center;gap:.5rem;padding:10px 12px;border:1px solid #3c4439;border-radius:8px;min-height:44px;cursor:pointer}.backup-input:focus-within{outline:2px solid #B7D99A}.backup-input input{opacity:0;position:absolute;inset:0;width:100%;height:100%;cursor:pointer}.backup-confirm{margin:4px 0;padding:8px;border:1px solid #3c4439;border-radius:12px}.backup-panel>button{margin-top:8px}.backup-panel button{display:inline-flex;align-items:center;gap:7px}.backup-panel p{white-space:normal}'}</style>
  </section>
}
