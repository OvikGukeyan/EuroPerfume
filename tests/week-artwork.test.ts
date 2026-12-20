import assert from "node:assert/strict";
import {test} from "node:test";
import {findWeekArtwork,normalizeWeekArtwork,weekEpisodeKey,type WeekArtwork} from "../src/shared/lib/week-artwork";

const episode={id:287,startsAt:"2026-12-14T08:03:00.000Z",endsAt:"2026-12-20T23:00:00.000Z"};
const art:WeekArtwork={desktop:"/assets/day-offers/fixture-desktop.webp",mobile:"/assets/day-offers/fixture-mobile.webp",copyRu:"Тёплый шлейф ириса.",copyDe:"Ein warmer Hauch von Iris."};
const manifest={[weekEpisodeKey(episode)]:art};

test("uses both assets and both locales only on the exact selected weekly episode",()=>{
 assert.deepEqual(findWeekArtwork(episode,manifest),art);
 for(const other of [{...episode,id:999},{...episode,startsAt:"2026-12-14T08:03:00.001Z"},{...episode,endsAt:"2026-12-21T23:00:00.000Z"}]){
  assert.equal(findWeekArtwork(other,manifest),undefined);
 }
 assert.equal(findWeekArtwork(episode,{}),undefined);
});

test("rejects incomplete or nonlocal artwork and copy that cannot fit",()=>{
 for(const bad of [null,[],false,"text",{...art,mobile:art.desktop},{...art,mobile:""},{...art,mobile:"/assets/day-offers/../private.webp"},
   {...art,desktop:"https://cdn.invalid/scene.webp"},{...art,copyDe:""},{...art,copyRu:"a".repeat(101)}]){
  assert.equal(normalizeWeekArtwork(bad),null);
  assert.equal(findWeekArtwork(episode,{[weekEpisodeKey(episode)]:bad}),undefined);
 }
});
