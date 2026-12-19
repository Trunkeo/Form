import {describe,expect,it} from 'vitest';
import {calculate} from './logic';
import {dishRows} from './referenceDishData';
import {referenceProduct,searchReferenceDishes} from './referenceDishes';
import {readOff} from './off';
import {nutritionValidators} from './schema';

describe('USDA prepared-dish references',()=>{
 it('has a unique source and a complete per-100 g snapshot for each row',()=>{
   const all=dishRows.map(referenceProduct);
   expect(new Set(all.map(x=>x.id)).size).toBe(all.length);
   for(const p of all){
     expect(nutritionValidators.foodProducts(p)).toBe(true);
     expect(p.sourceUrl).toContain(p.id.slice('fndds-'.length));
     expect(p.portion).toBeUndefined();
   }
 });
 it('offers recipe variants separately with Russian inflections and never invents results',async()=>{
   const rows=await searchReferenceDishes('лазаньи');
   expect(rows).toHaveLength(3);
   expect(new Set(rows.map(r=>r.per100.kcal)).size).toBe(3);
   expect(await searchReferenceDishes('рецепт с неизвестным составом')).toEqual([]);
 });
 it('scales an explicitly selected reference by mass, never an unknown serving',async()=>{
   const [borscht]=await searchReferenceDishes('борща');
   expect(borscht.id).toBe('fndds-2710105');
   expect(calculate(borscht,200,'g')).toEqual({kcal:40,protein:1.04,fat:.74,carbs:7.8});
   expect(calculate(borscht,1,'piece')).toBeNull();
 });
});

it('renders encoded package names without treating missing OFF data as zero',()=>{
 const found=readOff({code:'1234567890128',product_name_ru:'Пельмени &quot;Ретро&quot;',nutriments:{'energy-kcal_100g':245,proteins_100g:10,fat_100g:0}});
 expect(found?.name).toBe('Пельмени "Ретро"');
 expect(found?.base).toBeUndefined();
 expect(found?.per100).toEqual({kcal:245,protein:10,fat:0,carbs:undefined});
});
