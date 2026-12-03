import {copyFile, mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);
const destination=fileURLToPath(new URL('../public/assistant-ocr/v7.0.0/',import.meta.url));
const root=(name)=>dirname(require.resolve(`${name}/package.json`));
const tesseract=root('tesseract.js');
const core=root('tesseract.js-core');

// Generated at build time from integrity-checked, pinned dependencies. No
// third-party browser requests and no image uploads. Revisit names/worker
// protocol in assistant-photo-ocr.ts when upgrading the Tesseract version.
const copies=[
  [join(tesseract,'dist/worker.min.js'),'worker.min.js'],
  [join(tesseract,'dist/worker.min.js.LICENSE.txt'),'worker.min.js.LICENSE.txt'],
  [join(tesseract,'LICENSE.md'),'tesseract-js.LICENSE.md'],
  [join(core,'tesseract-core-lstm.wasm.js'),'tesseract-core-lstm.wasm.js'],
  [join(core,'LICENSE'),'tesseract-core.LICENSE.txt'],
  [join(root('@tesseract.js-data/eng'),'4.0.0_best_int/eng.traineddata.gz'),'eng.traineddata.gz'],
  [join(root('@tesseract.js-data/rus'),'4.0.0_best_int/rus.traineddata.gz'),'rus.traineddata.gz'],
];
await mkdir(destination,{recursive:true});
await Promise.all(copies.map(([from,to])=>copyFile(from,join(destination,to))));
console.log('Staged self-hosted assistant photo recognition assets');
