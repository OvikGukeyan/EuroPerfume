import type {Label} from './store-assistant';

export type Reference = {name:string; aliases:string[]; variant:string; notes:Label[]; families:Label[]; source:string};
const label=(ru:string,de:string):Label=>({ru,de});
const labels=(...pairs:[string,string][])=>pairs.map(([ru,de])=>label(ru,de));
const amberWood=labels(['Древесные','Holzig'],['Амбровые','Ambrig']);
const vanilla: [string,string]=['Ваниль','Vanille'];
const bergamot: [string,string]=['Бергамот','Bergamotte'];
const sandal: [string,string]=['Сандал','Sandelholz'];
const jasmine: [string,string]=['Жасмин','Jasmin'];
const rose: [string,string]=['Роза','Rose'];
const patchouli: [string,string]=['Пачули','Patchouli'];
const iris: [string,string]=['Ирис','Iris'];
// Explicit brand descriptions, not INCI or retailer copy. Never use these rows as products.
export const externalReferences:Reference[]=[
 {name:'Dior Sauvage',aliases:['sauvage','диор соваж','соваж','диор саваж','саваж'],variant:'Eau de Toilette',notes:labels(bergamot,['Амброксан','Ambroxan'],['Элеми','Elemi']),families:amberWood,source:'https://www.dior.com/en_us/beauty/products/sauvage-eau-de-toilette-Y0685240.html'},
 {name:'Dior Sauvage',aliases:['sauvage','диор соваж','соваж','диор саваж','саваж'],variant:'Eau de Parfum',notes:labels(bergamot,vanilla),families:labels(['Цитрусовые','Zitrisch']),source:'https://www.dior.com/en_us/beauty/products/sauvage-eau-de-parfum-Y0785220.html'},
 {name:'Dior Sauvage',aliases:['sauvage','диор соваж','соваж','диор саваж','саваж'],variant:'Parfum',notes:labels(['Мандарин','Mandarine'],['Бобы тонка','Tonkabohnen'],sandal),families:amberWood,source:'https://www.dior.com/en_us/beauty/products/sauvage-parfum-Y0998004.html'},
 {name:'Bleu de Chanel',aliases:['bleu chanel','блю де шанель','блю шанель'],variant:'Eau de Parfum',notes:labels(['Кедр','Zeder'],sandal,['Мускус','Moschus']),families:amberWood,source:'https://www.chanel.com/us/fragrance/p/107360/bleu-de-chanel-eau-de-parfum-spray/'},
 {name:'Chanel Coco Mademoiselle',aliases:['coco mademoiselle','коко мадемуазель'],variant:'Eau de Parfum',notes:labels(['Апельсин','Orange'],jasmine,rose,patchouli,['Ветивер','Vetiver']),families:amberWood,source:'https://www.chanel.com/us/fragrance/p/116420/coco-mademoiselle-eau-de-parfum-spray/'},
 {name:'Chanel Chance Eau Tendre',aliases:['chance eau tendre','шанс о тандре','шанс тендр'],variant:'Eau de Parfum',notes:labels(rose,jasmine),families:labels(['Цветочные','Blumig']),source:'https://www.chanel.com/fr/parfums/p/126260/chance-eau-tendre-eau-de-parfum-vaporisateur/'},
 {name:'YSL Libre',aliases:['libre','либре','ив сен лоран либре'],variant:'Eau de Parfum',notes:labels(['Лаванда','Lavendel'],['Флёрдоранж','Orangenblüte']),families:labels(['Цветочные','Blumig']),source:'https://www.yslbeauty.com/int/libre-lp.html'},
 {name:'YSL Black Opium',aliases:['black opium','блэк опиум','блек опиум'],variant:'Eau de Parfum',notes:labels(['Кофе','Kaffee'],vanilla,['Белые цветы','Weiße Blüten']),families:labels(['Гурманские','Gourmand']),source:'https://www.yslbeautyus.com/fragrance/womens-fragrances/black-opium/black-opium-eau-de-parfum/252YSL.html'},
 {name:'Lancôme La Vie Est Belle',aliases:['la vie est belle','ла ви э бель','лави э бель'],variant:'Eau de Parfum',notes:labels(iris,patchouli,vanilla),families:labels(['Гурманские','Gourmand']),source:'https://www.lancome-usa.com/fragrance/fragrance-by-collection/la-vie-est-belle/la-vie-est-belle-eau-de-parfum/100606.html'},
 {name:'Guerlain Shalimar',aliases:['shalimar','шалимар'],variant:'Eau de Parfum',notes:labels(bergamot,iris,vanilla),families:labels(['Амбровые','Ambrig']),source:'https://www.guerlain.com/int/en-int/p/shalimar-eau-de-parfum-G011353.html'},
 // Append to keep reference keys in saved preview conversations stable.
 {name:'Bleu de Chanel',aliases:['bleu chanel','блю де шанель','блю шанель'],variant:'Eau de Toilette',notes:labels(['Цитрусы','Zitrusfrüchte'],['Кедр','Zeder'],sandal),families:labels(['Древесные','Holzig'],['Цитрусовые','Zitrisch']),source:'https://www.chanel.com/de/parfum/p/107460/bleu-de-chanel-eau-de-toilette-zerstaeuber/'},
 {name:'Bleu de Chanel',aliases:['bleu chanel','блю де шанель','блю шанель'],variant:'Parfum',notes:labels(sandal),families:labels(['Древесные','Holzig'],['Ароматические','Aromatisch']),source:'https://www.chanel.com/de/parfum/p/107180/bleu-de-chanel-parfum-zerstaeuber/'},
 {name:'Bleu de Chanel',aliases:['bleu chanel','блю де шанель','блю шанель'],variant:'L’Exclusif',notes:labels(sandal,['Кожа','Leder'],['Лабданум','Labdanum']),families:amberWood,source:'https://www.chanel.com/de/parfum/p/107220/bleu-de-chanel-lexclusif/'},
];
