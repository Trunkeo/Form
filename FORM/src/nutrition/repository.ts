import {db} from '../storage';
import {catalog} from './catalog';
import {calculate, scale, sum, zero} from './logic';
import {nutritionValidators, type FoodEntry, type FoodProduct, type FoodSnapshot, type Meal, type Nutrients, type Recipe, type RecipeIngredient, type Unit} from './schema';
export const productsTable = () => db.table<FoodProduct,string>('foodProducts');
export const entriesTable = () => db.table<FoodEntry,string>('foodEntries');
export const recipesTable = () => db.table<Recipe,string>('recipes');
export const ingredientsTable = () => db.table<RecipeIngredient,string>('recipeIngredients');
export const uid = () => crypto.randomUUID();
export async function readProducts() {const rows=await productsTable().toArray();const a=new Map(catalog.map(p=>[p.id,p]));rows.forEach(p=>a.set(p.id,p));return [...a.values()];}
export function snapshot(p: FoodProduct): FoodSnapshot {return {name:p.name,base:p.base,per100:{...p.per100},portion:p.portion,sourceLabel:p.sourceLabel,sourceUrl:p.sourceUrl};}
export const entryTotals = (rows: FoodEntry[]) => sum(rows.map(r=>calculate(r.snapshot,r.amount,r.unit) ?? zero()));
export async function readNutritionDay(date:string): Promise<Nutrients> {return entryTotals(await entriesTable().where('date').equals(date).toArray());}
export async function readNutritionSeries():Promise<({date:string}&Nutrients)[]> {
 const days=new Map<string,FoodEntry[]>();for (const row of await entriesTable().orderBy('date').toArray()){const a=days.get(row.date);if(a)a.push(row);else days.set(row.date,[row]);}
 return [...days].map(([date,rows])=>({date,...entryTotals(rows)}));
}
export type DraftItem = {productId:string;snapshot:FoodSnapshot;amount:number;unit:Unit};
export async function putProduct(p: FoodProduct) {if(!nutritionValidators.foodProducts(p)) throw Error('Проверь название, единицы и КБЖУ.');await productsTable().put(p);return p;}
export async function logItems(date:string,meal:Meal,items:DraftItem[]) {
 if(!items.length) return;
 const rows=items.map(x=>({...x,id:uid(),date,meal,createdAt:Date.now()}));
 if(rows.some(x=>!nutritionValidators.foodEntries(x))) throw Error('Проверь дату, единицы и количество.');
 await db.transaction('rw',entriesTable(),async()=>{await entriesTable().bulkAdd(rows);});
}
export async function updateEntry(entry:FoodEntry) {if(!nutritionValidators.foodEntries(entry))throw Error('Проверь дату, единицы и количество.');await entriesTable().put(entry);}
export async function copyPrevious(date:string,meal:Meal) {
 const prev=(await entriesTable().where('date').below(date).reverse().filter(e=>e.meal===meal).first());
 if(!prev) throw Error('Ранее записей для этого приёма пищи нет.');
 await logItems(date,meal,await entriesTable().where('[date+meal]').equals([prev.date,meal]).toArray());
}
export async function saveRecipe(name:string,yieldGrams:number,portions:number,items:DraftItem[],editId?:string) {
 const r:Recipe={id:editId??uid(),name:name.trim(),yieldGrams,portions};
 const rows=items.map(x=>({productId:x.productId,snapshot:x.snapshot,amount:x.amount,unit:x.unit,id:uid(),recipeId:r.id}));
 if(!items.length || !nutritionValidators.recipes(r) || rows.some(x=>!nutritionValidators.recipeIngredients(x))) throw Error('Нужны название, масса готового блюда, целое число порций и ингредиенты с количеством.');
 await db.transaction('rw',recipesTable(),ingredientsTable(), async()=>{
   if(editId)await ingredientsTable().where('recipeId').equals(editId).delete();
   await recipesTable().put(r);await ingredientsTable().bulkAdd(rows);
 });return r;
}
export async function deleteRecipe(id:string){await db.transaction('rw',recipesTable(),ingredientsTable(),async()=>{await recipesTable().delete(id);await ingredientsTable().where('recipeId').equals(id).delete();});}
export function recipeTotal(items:DraftItem[]) {return sum(items.map(x=>calculate(x.snapshot,x.amount,x.unit)??zero()));}
export function recipeSnapshot(r:Recipe,items:DraftItem[]):FoodSnapshot {return {name:r.name,base:'g',per100:scale(recipeTotal(items),100/r.yieldGrams),portion:r.yieldGrams/r.portions,sourceLabel:'Личный рецепт · расчёт по ингредиентам'};}
export async function recentProducts(products:FoodProduct[]) {
 const recent=await entriesTable().orderBy('createdAt').reverse().limit(60).toArray();const ids=[...new Set(recent.map(x=>x.productId))];
 return ids.map(id=>products.find(p=>p.id===id)).filter((p):p is FoodProduct=>!!p).slice(0,12);
}
