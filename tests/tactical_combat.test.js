"use strict";
const assert=require("assert");
const tactical=require("../tactical_combat.js");
let events=[];
const HC={bus:{emit:(name,payload)=>events.push({name,payload})}};
const tactics=tactical.attach(HC,{save:()=>{},draw:()=>{}});
function state(){const s={name:"Hero",party:[{name:"Companion"}],fight:{enemies:[{id:"enemy:0",n:"Goblin",hp:7,max:7},{id:"enemy:1",n:"Wolf",hp:11,max:11}]}};s.fight.combat={currentActor:"hero",actorResources:{hero:{movement:30},"companion:0":{movement:30}},order:[{id:"hero"},{id:"companion:0"},{id:"enemy:0"},{id:"enemy:1"}]};return s}
let passed=0;function test(name,fn){try{fn();passed++;console.log("PASS "+name)}catch(e){console.error("FAIL "+name);throw e}}
test("initializes persistent positions for hero, companions, and enemies",()=>{const s=state(),m=tactics.initialize(s);assert.deepStrictEqual([m.units.hero.x,m.units.hero.y],[1,4]);assert.strictEqual(m.units["companion:0"].kind,"companion");assert.strictEqual(m.units["enemy:0"].kind,"enemy");assert.strictEqual(tactics.initialize(s),m)});
test("moves along a clear path and spends movement at five feet per square",()=>{const s=state();tactics.initialize(s);const r=tactics.moveTo(s,3,4);assert.strictEqual(r.ok,true);assert.strictEqual(r.feet,10);assert.deepStrictEqual([tactics.unit(s,"hero").x,tactics.unit(s,"hero").y],[3,4]);assert.strictEqual(s.fight.combat.actorResources.hero.movement,20);assert.ok(events.some(e=>e.name==="combat:position_changed"))});
test("rejects walls, occupied spaces, and paths beyond remaining movement",()=>{const s=state();tactics.initialize(s);assert.strictEqual(tactics.moveTo(s,5,3).ok,false);const e=tactics.unit(s,"enemy:0");assert.strictEqual(tactics.moveTo(s,e.x,e.y).ok,false);s.fight.combat.actorResources.hero.movement=5;assert.strictEqual(tactics.moveTo(s,3,4).ok,false)});
test("movement requires the acting creature's turn",()=>{const s=state();tactics.initialize(s);s.fight.combat.currentActor="enemy:0";assert.strictEqual(tactics.moveTo(s,2,4).ok,false)});
test("computes distance, line of sight, and cover",()=>{const s=state();tactics.initialize(s);assert.strictEqual(tactics.distance(s,"hero","enemy:0"),45);assert.strictEqual(tactics.lineOfSight(s,"hero","enemy:0"),true);assert.strictEqual(tactics.canTarget(s,"hero","enemy:0",60),true);assert.strictEqual(tactics.canTarget(s,"hero","enemy:0",30),false);assert.strictEqual(tactics.coverTo(s,"hero","enemy:0"),"half");assert.strictEqual(tactics.lineOfSight(s,{x:3,y:3},{x:7,y:3}),false)});
test("renders a mobile-friendly interactive tactical grid",()=>{const s=state();tactics.initialize(s);const html=tactics.renderHtml(s);assert.ok(html.includes('data-hc-tactical-map="1"'));assert.ok(html.includes("grid-template-columns:repeat(12"));assert.ok(html.includes("moveTo(S,"));assert.ok(html.includes("5 ft per square"))});
console.log("\nAll "+passed+" tactical combat tests passed.");
