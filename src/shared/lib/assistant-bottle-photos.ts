type BottlePhoto={image:string;credit:string;source:string};
const photo=(name:string,credit:string,source:string):BottlePhoto=>({
 image:'/assistant-bottle-photos/'+name+'.webp',credit,source,
});
// Keep keys exact to each edition: this is not a family-level gallery.
const photos:Record<string,BottlePhoto>={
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
