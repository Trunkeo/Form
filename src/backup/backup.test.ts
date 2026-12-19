import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { FormDatabase } from '../storage'
import { exportBackup, parseBackup, restoreBackup } from './backup'
const databases: FormDatabase[] = []
function fresh(){ const db = new FormDatabase('test-form-'+crypto.randomUUID()); databases.push(db);return db }
afterEach(async()=>{ await Promise.all(databases.splice(0).map(db=>db.delete())) })
describe('Резервные копии FORM',()=>{
 it('экспортирует и восстанавливает все записи, сохраняет предыдущую базу',async()=>{
   const src=fresh(),dst=fresh()
   await src.profiles.put({id:'me',name:'Локальный профиль',goal:'muscle'})
   await src.table('bodyMeasurements').put({id:'b',date:'2026-12-19',weightKg:64.5})
   await dst.profiles.put({id:'me',name:'Старая запись'})
   const file=JSON.stringify(await exportBackup(src))
   await restoreBackup(parseBackup(file),dst)
   expect((await exportBackup(dst)).tables).toEqual((await exportBackup(src)).tables)
   expect(parseBackup((await dst.importSafeguards.get('previous'))!.json).tables.profiles).toEqual([{id:'me',name:'Старая запись'}])
 })
 it('импортирует прежний профиль без цели и отклоняет неизвестную цель',async()=>{
   const db=fresh()
   const b=await exportBackup(db)
   b.tables.profiles=[{id:'me',name:'Прежний профиль',onboardingDone:true}]
   await restoreBackup(b,db)
   expect((await db.profiles.get('me'))?.goal).toBeUndefined()
   b.tables.profiles=[{id:'me',name:'Другой профиль',goal:'invented'}]
   await expect(restoreBackup(b,db)).rejects.toThrow('Некорректная запись')
   expect((await db.profiles.get('me'))?.name).toBe('Прежний профиль')
 })
 it('отклоняет повторы и недействительную дату, не меняет существующие записи',async()=>{
   const db=fresh()
   await db.profiles.put({id:'me',name:'Существующий профиль'})
   const b=await exportBackup(db)
   b.tables.bodyMeasurements=[{id:'b',date:'2026-02-31',weightKg:64.5}]
   await expect(restoreBackup(b,db)).rejects.toThrow('Некорректная запись')
   b.tables.bodyMeasurements=[]
   b.tables.profiles.push(b.tables.profiles[0])
   expect(()=>parseBackup(JSON.stringify(b))).toThrow('Некорректная запись')
   expect((await db.profiles.get('me'))?.name).toBe('Существующий профиль')
   expect(await db.importSafeguards.get('previous')).toBeUndefined()
 })
 it('отклоняет осиротевшие ингредиенты',async()=>{
   const db=fresh()
   const b=await exportBackup(db)
   b.tables.recipeIngredients=[{id:'i',recipeId:'missing',productId:'old',amount:100,unit:'g',snapshot:{name:'Тест',base:'g',per100:{kcal:10,protein:0,fat:0,carbs:0},sourceLabel:'Тест'}}]
   expect(()=>parseBackup(JSON.stringify(b))).toThrow('Нарушена связь')
 })
})
