import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
/* Transform the existing artwork without rewriting its header or animation. */
export function prepareJardinQA(source){
 const one=(input,old,next)=>{
  if(input.split(old).length!==2)throw Error('Theme marker drifted; inspect current section before modifying');
  return input.replace(old,next);
 };
 let s=source;
 s=one(s,"  case ep_locale","  assign ep_reward_qa = false\n  if shop.permanent_domain == 'euro-perfume-jardin-qa.myshopify.com' and section.settings.enable_reward\n    assign ep_reward_qa = true\n  endif\n  case ep_locale");
 s=one(s,'data-jardin-visual data-paused="true"','data-jardin-visual {% if ep_reward_qa %}data-ep-promo data-locale="{{ ep_locale | escape }}" data-signed-in="{% if customer %}true{% else %}false{% endif %}"{% endif %} data-paused="true"');
 s=one(s,'<div class="ep-jardin__fly{% if asset_index != 2 %}', '<{% if ep_reward_qa and scene_depth != 3 %}button type="button" disabled tabindex="-1" data-promo-trigger aria-label="{% case ep_locale %}{% when \'ru\' %}Поймать бабочку{% when \'en\' %}Catch a butterfly{% else %}Schmetterling fangen{% endcase %}"{% else %}div{% endif %} class="ep-jardin__fly{% if asset_index != 2 %}');
 s=one(s,'</span>\n      </div>\n    {%- endfor -%}','</span>\n      </{% if ep_reward_qa and scene_depth != 3 %}button{% else %}div{% endif %}>\n    {%- endfor -%}');
 s=one(s,'>Jardin des Parfums</h2></div>','>Jardin des Parfums</h2>{% if ep_reward_qa %}{% render \'ep-promo-qa\', enable_reward: ep_reward_qa %}{% endif %}</div>');
 s=one(s,"toggle=el.querySelector('button')","toggle=el.querySelector('.ep-jardin__pause')");
 s=one(s,'"settings":[]','"settings":[{"type":"checkbox","id":"enable_reward","label":"Enable isolated QA reward controls","default":false}]');
 return s;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,output]=process.argv.slice(2);
 if(!input||!output||input===output)throw Error('Input and output paths must be different');
 await fs.writeFile(output,prepareJardinQA(await fs.readFile(input,'utf8')),{flag:'wx'});
}
