import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {findPhotoLabelMatches, photoDimensionsAllowed, photoRenderSize, readPhotoDimensions} from '../src/app/[locale]/assistant-preview/assistant-photo-model';
import type {CatalogName} from '../src/shared/lib/assistant-name-search';

const sample:CatalogName[]=[
  {id:450,name:'Fleur Narcotique',brand:'Ex Nihilo',concentration:'EAU_DE_PARFUM'},
  {id:452,name:'Fleur Narcotique',brand:'Maison Test',concentration:'EAU_DE_PARFUM'},
  {id:709,name:'Fleur du Mal',brand:'Dries Van Noten',concentration:'EAU_DE_PARFUM'},
  {id:510,name:'Contralto',brand:'Sospiro Perfumes',concentration:'EAU_DE_PARFUM'},
  {id:760,name:'Blue Talisman',brand:'Ex Nihilo',concentration:'EAU_DE_PARFUM'},
];
const ids=(label:string)=>findPhotoLabelMatches(label,sample).map(x=>x.id);
test('label OCR groups split titles and uses visible brand to disambiguate',()=>{
  a.deepEqual(ids('EX NIHILO\n\nFLEUR\nNARCOTIQUE\nEAU DE PARFUM\n100 ML'),[450]);
  a.deepEqual(ids('FLEUR NARCOTIQUE\n100 ml'),[450,452]);
  a.deepEqual(ids('SOSPIRO\nCONTRALTO\nEAU DE PARFUM'),[510]);
  a.deepEqual(ids('EX NIHILO | BLUE TALISMAN | 50 ml'),[760]);
});
test('handles plausible OCR errors without a generic packaging match',()=>{
  a.deepEqual(ids('EX NIHILO\nFLUER NARCOT1QUE\nEAU DE PARFUM | 100 ML'),[450]);
  a.deepEqual(ids('EAU DE PARFUM\nVAPORISATEUR 100 ML 3.4 FL. OZ.\nMADE IN FRANCE'),[]);
  a.deepEqual(ids('ConTrALY'),[510]);
  a.deepEqual(ids('CONTRA'),[510]);
  a.deepEqual(ids('XYZRT AA... / ###\n100 ML'),[]);
  a.deepEqual(ids('EX NIHILO\nN5 HH LLL'),[]);
});
test('PNG header and resized download limits',()=>{
  const header=new Uint8Array(33);
  header.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);
  const view=new DataView(header.buffer);
  view.setUint32(16,4032);
  view.setUint32(20,3024);
  a.deepEqual(readPhotoDimensions(header),{width:4032,height:3024,type:'image/png'});
  a.equal(photoDimensionsAllowed(4032,3024),true);
  a.equal(photoDimensionsAllowed(100_000,20),false);
  a.equal(photoDimensionsAllowed(8000,8000),false);
  a.deepEqual(photoRenderSize(4032,3024),{width:1788,height:1341});
  a.deepEqual(photoRenderSize(100,50),{width:100,height:50});
});
test('JPEG application segments are skipped and WebP animation is denied',()=>{
  const jpeg=new Uint8Array(33);
  jpeg.set([0xff,0xd8,0xff,0xe0,0,4,0,0,0xff,0xc0,0,8,8,0,100,1,44,1]);
  a.deepEqual(readPhotoDimensions(jpeg),{width:300,height:100,type:'image/jpeg'});
  jpeg[5]=90;
  a.equal(readPhotoDimensions(jpeg),null);
  const webp=new Uint8Array(34);
  webp.set(Buffer.from('RIFF0000WEBPVP8X'));
  webp[24]=39;webp[27]=59;
  a.deepEqual(readPhotoDimensions(webp),{width:40,height:60,type:'image/webp'});
  webp[20]=2;
  a.equal(readPhotoDimensions(webp),null);
});

test('the concentration printed on the label prioritizes the matching edition, not a different house',async()=>{
  const {inspectPhotoLabel}=await import('../src/app/[locale]/assistant-preview/assistant-photo-model');
  const editions:CatalogName[]=[
    {id:91,name:'Santal Austral',brand:'Matière Première',concentration:'EAU_DE_PARFUM'},
    {id:92,name:'Santal Austral',brand:'Matière Première',concentration:'EXTRAIT'},
    {id:93,name:'Santal Austral',brand:'Maison Test',concentration:'EXTRAIT'},
  ];
  const by=(label:string)=>inspectPhotoLabel('MATIÈRE PREMIÈRE\nSANTAL AUSTRAL\n'+label,editions);
  a.deepEqual(by('EXTRAIT DE PARFUM').matches.map(c=>c.id),[92,91]);
  a.deepEqual(by('EAU DE PARFUM\nEDP').matches.map(c=>c.id),[91,92]);
  a.deepEqual(by('EXTRAIT\nDE\nPARFUM').matches.map(c=>c.id),[92,91]);
  a.equal(by('').editionHint,'ambiguous');
  a.equal(by('EAU DE PARFUM\nEXTRAIT DE PARFUM').editionHint,'conflicting');
  a.deepEqual(by('EAU DE TOILETTE'),{matches:editions.slice(0,2),editionHint:'unavailable'});
  a.equal(inspectPhotoLabel('MATIÈRE PREMIÈRE\nSANTAL AUSTRAL\nEXTRAIT DE PARFUM',editions.slice(0,1)).editionHint,'unavailable');
});
