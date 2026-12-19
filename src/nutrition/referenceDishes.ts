import {normalize,searchLocal} from './logic';
import {nutritionValidators,type FoodProduct} from './schema';

export type DishRow = readonly [fdcId:number, name:string, aliases:readonly string[], kcal:number, protein:number, fat:number, carbs:number];

export function referenceProduct(row:DishRow): FoodProduct {
 const [fdcId,name,aliases,kcal,protein,fat,carbs]=row;
 return {id:'fndds-'+fdcId,name,aliases:[...aliases],category:'Справочные блюда',base:'g',
   per100:{kcal,protein,fat,carbs},sourceLabel:'USDA FNDDS · справочный пример',
   sourceUrl:'https://fdc.nal.usda.gov/food-details/'+fdcId+'/nutrients',
   favorite:0,updatedAt:0,origin:'custom'};
}

export async function searchReferenceDishes(query:string):Promise<FoodProduct[]> {
 const q=normalize(query);
 if(q.length<2 || q.length>80)return [];
 const {dishRows}=await import('./referenceDishData');
 return searchLocal(q,dishRows.map(referenceProduct).filter(nutritionValidators.foodProducts)).slice(0,12);
}
