import {describe,expect,it} from 'vitest';
import {catalog} from './catalog';
import {calculate,dayShift,parseFood,searchLocal,sum} from './logic';
import {readOff} from './off';
import {nutritionValidators} from './schema';
const find=(id:number)=>catalog.find(p=>p.id==='usda-'+id)!;
describe('локальное питание',()=>{
 it('пересчитывает КБЖУ, не смешивая граммы и миллилитры',()=>{
  const b=find(170686),eggs=find(171287);expect(calculate(b,200,'g')).toEqual({kcal:184,protein:6.76,fat:1.24,carbs:39.88});
  expect(calculate(b,200,'ml')).toBeNull();expect(calculate(b,0,'g')).toBeNull();expect(calculate(eggs,2,'piece')?.kcal).toBe(143);
  expect(sum([{kcal:1,protein:2,fat:3,carbs:4},{kcal:1,protein:2,fat:3,carbs:4}]).carbs).toBe(8);
 });
 it('разделяет русский список и требует уточнения для неоднозначных продуктов',()=>{
  const rows=parseFood('200 г гречки, 150 г курицы, 2 яйца',catalog);
  expect(rows.map(x=>[x.name,x.amount,x.unit])).toEqual([['гречки',200,'g'],['курицы',150,'g'],['яйца',2,'piece']]);
  expect(rows[0]?.candidates).toHaveLength(2); expect(rows[0]?.confirmedId).toBeUndefined();
  expect(parseFood('2 бутерброда',catalog)[0]?.candidates).toHaveLength(0);
  expect(parseFood('банан 120',catalog)[0]?.unit).toBeUndefined();
 });
 it('распознаёт готовый продукт, формы слов, мл и десятичную запятую',()=>{
  const rows=parseFood('банан 120 грамм и 0,25 л молока; 80 г варёной гречки',catalog);
  expect(rows.map(x=>[x.amount,x.unit,x.confirmedId])).toEqual([[120,'g','usda-173944'],[250,'ml','usda-171265'],[80,'g','usda-170686']]);
  expect(parseFood('овсянка 80 г и молоко 200 мл',catalog).map(x=>x.amount)).toEqual([80,200]);
  expect(searchLocal('яйца',catalog)).toHaveLength(2);
 });
 it('не считает пропущенное поле нулём и не угадывает единицы',()=>{
  const off=readOff({code:'1234567890123',product_name:'Продукт',nutriments:{'energy-kcal_100g':null,proteins_100g:0,fat_100g:'1',carbohydrates_100g:2}});
  expect(off?.base).toBeUndefined();expect(off?.per100.kcal).toBeUndefined();expect(off?.per100.protein).toBe(0);
 });
 it('валидирует даты и проверяет встроенные карточки',()=>{
  expect(catalog.every(nutritionValidators.foodProducts)).toBe(true);
  const row={id:'a',date:'2025-02-29',meal:'snack',productId:'banana',snapshot:find(173944),amount:120,unit:'g',createdAt:100};
  expect(nutritionValidators.foodEntries(row)).toBe(false);expect(nutritionValidators.foodEntries({...row,date:'2024-02-29'})).toBe(true);
  expect(dayShift('2026-12-31',1)).toBe('2027-01-01');
 });
});
