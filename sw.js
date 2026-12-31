const CACHE="hollow-crown-v55";
const FILES=["./","./index.html","./hollow-crown2.html","./core_engine.js","./phase2_world.js","./phase3_gameplay.js","./phase4_polish.js","./names.js","./phase5_unify.js","./phase6_progression.js","./phase7_narrative.js","./phase8_ux_audio.js","./content_engine.js","./aaa_dialogue.js","./aaa_world_sim.js","./aaa_presentation.js","./aaa_live_bridge.js","./dungeon_delve.js","./crafting_affixes.js","./companion_arcs.js","./atmosphere_fx.js","./stat_integration.js","./trade_economy.js","./content/pack_vault.js","./world_expansion.js","./world_chronicles.js","./living_world.js","./world_systems.js","./manifest.webmanifest","./icon.svg","./icon.png","./ui.js","./economy.js","./combat_rules.js","./tactical_combat.js","./scene_ui.js","./dm.js","./actions.js","./talk.js","./party.js","./maps.js","./faces.js","./quests.js","./app.js"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const u=new URL(event.request.url);
 if(u.origin!==self.location.origin||event.request.method!=="GET")return;
 event.respondWith(caches.match(event.request).then(hit=>hit||fetch(event.request).then(response=>{
  if(response&&response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy))}
  return response;
 }).catch(error=>{if(event.request.mode==="navigate")return caches.match("./hollow-crown2.html");throw error;})));
});