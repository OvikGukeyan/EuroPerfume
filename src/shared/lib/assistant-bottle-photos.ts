type BottlePhoto={image:string;credit:string;source:string};
const photo=(name:string,credit:string,source:string):BottlePhoto=>({
 image:'/assistant-bottle-photos/'+name+'.webp',credit,source,
});
// Keep keys exact to each edition: this is not a family-level gallery.
const photos:Record<string,BottlePhoto>={
 'orto-seminalis':photo('orto-parisi-seminalis','EURO PERFUME','https://euro-perfume-inky.vercel.app/ru/product/456'),
 'dg-italian-love':{image:'/assistant-bottle-photos/dolce-gabbana-italian-love-pour-homme.jpg',
  credit:'Absin · Pexels',source:'https://www.pexels.com/photo/close-up-of-a-bottle-19644205/'},
 'sauvage-edp':photo('dior-sauvage-edp','Farhan Chohan · Unsplash',
  'https://unsplash.com/photos/a-dior-sauvage-eau-de-parfum-bottle-is-shown-OtzhtSV8UEU'),
 'bleu-edp':photo('bleu-de-chanel-edp','Jeroen den Otter · Unsplash',
  'https://unsplash.com/photos/bleu-de-chanel-perfume-bottle-2b0JeJTEclQ'),
 'eros-edt':photo('versace-eros-edt','Ojus Jaiswal · Unsplash',
  'https://unsplash.com/photos/a-bottle-of-perfume-sitting-on-top-of-a-white-pedestal-7_yGs3wx6B4'),
 fraiche:photo('versace-man-eau-fraiche-edt','Alen Kajtezovic · Unsplash',
  'https://unsplash.com/photos/a-bottle-of-perfume-sitting-on-top-of-a-black-box-asGxqJjD8Bg'),
 'dg-vt01jm':photo('dolce-gabbana-light-blue-edt','Bruno Mattos · Pexels',
  'https://www.pexels.com/photo/dolce-gabbana-light-blue-perfume-bottle-30233103/'),
};
export function bottlePicture(key:string):BottlePhoto|undefined{
 return Object.hasOwn(photos,key)?photos[key]:undefined;
}

// Presentation-only masks traced against the exact self-hosted photographs.
// They hide the shoot background, not the label, cap, glass, or original pixels.
const templates:Record<string,{width:number;height:number; outline:number[][]; transform?:string}> = {
 '/assistant-bottle-photos/orto-parisi-seminalis.webp':{width:500,height:500,outline:[[0,0],[500,0],[500,500],[0,500]]},
 '/assistant-bottle-photos/dolce-gabbana-italian-love-pour-homme.jpg':{width:540,height:540,transform:'rotate(-30deg) scale(1.13)',outline:[[340,102],[379,112],[401,124],[412,144],[397,184],[375,208],[371,220],[382,240],[389,267],[389,286],[381,311],[359,352],[325,403],[306,433],[296,453],[288,461],[276,463],[255,456],[213,435],[175,410],[135,382],[110,354],[110,345],[115,329],[139,287],[154,254],[169,225],[190,204],[213,186],[236,177],[259,175],[286,181],[292,169],[301,156],[312,136],[327,108]]},
 '/assistant-bottle-photos/bleu-de-chanel-edp.webp':{width:400,height:391,outline:[[160,29],[165,24],[184,21],[224,21],[238,25],[243,29],[244,115],[312,120],[316,125],[315,332],[311,336],[112,348],[102,347],[89,341],[86,334],[87,125],[92,119],[108,113],[160,115]]},
 '/assistant-bottle-photos/dior-sauvage-edp.webp':{width:264,height:400,outline:[[84,16],[91,10],[112,7],[156,7],[173,12],[184,21],[184,106],[178,116],[201,119],[207,124],[209,371],[205,384],[194,391],[168,398],[88,399],[61,393],[49,384],[48,369],[49,128],[52,122],[76,119],[85,113]]},
 '/assistant-bottle-photos/dolce-gabbana-light-blue-edt.webp':{width:176,height:176,outline:[[36,13],[49,11],[97,11],[103,14],[102,165],[98,168],[45,173],[39,172],[35,167],[35,62]]},
 '/assistant-bottle-photos/versace-eros-edt.webp':{width:176,height:176,outline:[[66,15],[70,13],[79,13],[83,16],[86,21],[86,45],[125,45],[131,46],[133,153],[128,155],[22,154],[20,151],[20,47],[23,45],[65,45]]},
 '/assistant-bottle-photos/versace-man-eau-fraiche-edt.webp':{width:156,height:176,outline:[[66,13],[71,9],[84,9],[92,15],[96,22],[96,31],[135,36],[140,42],[142,155],[139,167],[135,171],[14,154],[13,151],[21,33],[27,27],[64,29]]},
};
export function bottlePackshot(path:string|undefined){
 if(!path||!Object.hasOwn(templates,path))return undefined;
 const {width,height,outline,transform}=templates[path];
 const clipPath='polygon('+outline.map(([x,y])=>`${(100*x/width).toFixed(2)}% ${(100*y/height).toFixed(2)}%`).join(',')+')';
 return {width,height,clipPath,transform};
}
