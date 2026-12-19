export type Unit = 'g' | 'ml' | 'piece';
export type BaseUnit = Exclude<Unit, 'piece'>;
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type Nutrients = { kcal: number; protein: number; fat: number; carbs: number };
export type FoodProduct = { id: string; name: string; aliases: string[]; category: string; base: BaseUnit; per100: Nutrients; sourceLabel: string; sourceUrl?: string; portion?: number; barcode?: string; favorite: 0 | 1; updatedAt: number; origin: 'seed' | 'custom' | 'off' };
export type FoodSnapshot = { name: string; base: BaseUnit; per100: Nutrients; portion?: number; sourceLabel: string; sourceUrl?: string };
export type FoodEntry = { id: string; date: string; meal: Meal; productId: string; amount: number; unit: Unit; snapshot: FoodSnapshot; createdAt: number };
export type Recipe = { id: string; name: string; yieldGrams: number; portions: number };
export type RecipeIngredient = { id: string; recipeId: string; productId: string; amount: number; unit: Unit; snapshot: FoodSnapshot };
export const nutritionSchema = { foodProducts: 'id,name,barcode,favorite,updatedAt', foodEntries: 'id,date,meal,productId,[date+meal],createdAt', recipes: 'id,name', recipeIngredients: 'id,recipeId,productId' };
export const MEALS: Record<Meal, string> = { breakfast: 'Завтрак', lunch: 'Обед', dinner: 'Ужин', snack: 'Перекусы' };
export const UNITS: Record<Unit, string> = { g:'г', ml:'мл', piece:'шт. / порц.' };
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= 2048;
const number = (x: unknown, min = 0, max = 1e15): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
const amount = (x: unknown) => number(x, 0.0001, 100000);
const optional = (x: unknown, pred: (value:unknown)=>boolean) => x === undefined || pred(x);
const url = (x: unknown) => str(x) && /^https:\/\//i.test(x);
const nutrients = (x: unknown) => obj(x) && number(x.kcal,0,1000) && ['protein','fat','carbs'].every(k=>number(x[k],0,100));
const snapshot = (x: unknown) => obj(x) && str(x.name) && (x.base === 'g' || x.base === 'ml') && nutrients(x.per100) && str(x.sourceLabel) && optional(x.sourceUrl,url) && optional(x.portion,amount);
const item = (x: Record<string, unknown>) => {
  const s = x.snapshot;
  return str(x.id) && str(x.productId) && amount(x.amount) && snapshot(s) && obj(s) && (x.unit === s.base || (x.unit === 'piece' && number(s.portion,0.0001,100000)));
};
const date = (x: unknown) => {
  if (!str(x) || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const d = new Date(x+'T00:00:00Z'); return Number.isFinite(+d) && d.toISOString().slice(0,10) === x;
};
export const nutritionValidators: Record<keyof typeof nutritionSchema,(x:unknown)=>boolean> = {
  foodProducts: x => obj(x) && snapshot(x) && str(x.id) && str(x.category) && Array.isArray(x.aliases) && x.aliases.length <=40 && x.aliases.every(str) && optional(x.barcode,v=>typeof v==='string' && /^\d{8,14}$/.test(v)) && (x.favorite===0 || x.favorite===1) && number(x.updatedAt) && ['seed','custom','off'].includes(String(x.origin)),
  foodEntries: x => obj(x) && item(x) && date(x.date) && typeof x.meal === 'string' && Object.hasOwn(MEALS,x.meal) && number(x.createdAt),
  recipes: x => obj(x) && str(x.id) && str(x.name) && amount(x.yieldGrams) && number(x.portions,1,10000) && Number.isInteger(x.portions),
  recipeIngredients: x => obj(x) && item(x) && str(x.recipeId),
};
