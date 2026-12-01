import {reply} from '../../../lib/market.js';

export async function onRequestGet(){
  return reply({available:false,message:'Платные услуги отключены. Teravyn Visuals доступен бесплатно.'},410);
}
