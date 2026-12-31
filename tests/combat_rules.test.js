"use strict";
const assert = require("assert");
const attachCombatRules = require("../combat_rules.js");
const attachTactical = require("../tactical_combat.js").attach;

let emitted = [];
const HC = { bus: { emit: (name,payload) => emitted.push({name,payload}) } };
const rules = attachCombatRules(HC, {});

function makeState(at, underground) {
  return {
    name: "Test Hero",
    at: at,
    st: [10,14,10,10,10,10],
    hp: 20,
    max: 20,
    core: { delve: { active: !!underground } },
    fight: { key: "wolf", n: "Wolf", hp: 11, maxHp: 11 }
  };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("  PASS:", name);
}

console.log("Running shared combat rules tests...");

test("Initiative includes each active companion in the shared order",()=>{
  const s=makeState("Emberford",false);s.party=[{name:"Ari"},{name:"Bram"}];
  const rolls=[10,15,12,8],c=rules.start(s,{enemyKey:"wolf",roll:()=>rolls.shift()});
  assert.deepStrictEqual(c.order.map(a=>a.id),["companion:0","companion:1","hero","enemy:0"]);
});
test("Each enemy receives a distinct initiative slot and turn resource set",()=>{
  const s=makeState("Emberford",false);
  s.fight.enemies=[
    {id:"enemy:0",key:"wolf",n:"Wolf",hp:12,max:12,ac:13},
    {id:"enemy:1",key:"goblin",n:"Goblin",hp:7,max:7,ac:15},
    {id:"enemy:2",key:"bandit",n:"Bandit",hp:11,max:11,ac:12}
  ];
  const rolls=[20,5,15,10];const c=rules.start(s,{roll:()=>rolls.shift()});
  assert.deepStrictEqual(c.order.map(a=>a.id),["hero","enemy:1","enemy:2","enemy:0"]);
  c.order.filter(a=>a.id.startsWith("enemy:")).forEach(a=>assert.ok(c.actorResources[a.id]));
});

test("Selecting a target routes damage to that enemy only",()=>{
  const s=makeState("Emberford",false);
  s.fight.enemies=[
    {id:"enemy:0",key:"wolf",n:"Wolf",hp:12,max:12,ac:13},
    {id:"enemy:1",key:"goblin",n:"Goblin",hp:7,max:7,ac:15}
  ];
  const c=rules.start(s,{roll:()=>20});
  assert.strictEqual(rules.selectTarget(s,"enemy:1").n,"Goblin");
  const result=rules.attack(s,"enemy:1",{roll:()=>20,attackBonus:5,damage:4});
  assert.strictEqual(result.hit,true);
  const list=rules.enemies(s);
  assert.strictEqual(list.find(e=>e.id==="enemy:1").hp,3);
  assert.strictEqual(list.find(e=>e.id==="enemy:0").hp,12);
  assert.strictEqual(c.targetEnemyId,"enemy:1");
});

test("Defeating one enemy removes only its turn and selects a surviving target",()=>{
  const s=makeState("Emberford",false);
  s.fight.enemies=[
    {id:"enemy:0",key:"wolf",n:"Wolf",hp:12,max:12,ac:13},
    {id:"enemy:1",key:"goblin",n:"Goblin",hp:7,max:7,ac:15}
  ];
  const c=rules.start(s,{roll:()=>20});
  rules.attack(s,"enemy:1",{roll:()=>20,attackBonus:10,damage:20});
  assert.strictEqual(rules.enemies(s).find(e=>e.id==="enemy:1").defeated,true);
  assert.strictEqual(c.order.some(a=>a.id==="enemy:1"),false);
  assert.strictEqual(c.order.some(a=>a.id==="enemy:0"),true);
  assert.strictEqual(c.targetEnemyId,"enemy:0");
  assert.ok(s.fight);
});

test("Combat ends only after every enemy is defeated",()=>{
  const s=makeState("Emberford",false);let victories=0;
  s.fight.enemies=[
    {id:"enemy:0",key:"wolf",n:"Wolf",hp:4,max:4,ac:13},
    {id:"enemy:1",key:"goblin",n:"Goblin",hp:4,max:4,ac:15}
  ];
  s.fight.win="c:next";const c=rules.start(s,{roll:()=>20});
  rules.attack(s,"enemy:0",{roll:()=>20,attackBonus:10,damage:10});
  assert.ok(s.fight);assert.strictEqual(c.order.filter(a=>a.id.startsWith("enemy:")).length,1);
  rules.attack(s,"enemy:1",{roll:()=>20,attackBonus:10,damage:10});
  assert.strictEqual(s.fight,null);
});

test("Multi-enemy encounters preserve surface and dungeon location context",()=>{
  for(const underground of [false,true]){
    const s=makeState("Emberford",underground);
    s.fight.enemies=[
      {id:"enemy:0",key:"wolf",n:"Wolf",hp:12,max:12},
      {id:"enemy:1",key:"goblin",n:"Goblin",hp:7,max:7}
    ];
    const c=rules.start(s,{roll:()=>20});
    assert.strictEqual(c.location.type,underground?"dungeon":"surface");
    assert.strictEqual(c.order.filter(x=>x.id.startsWith("enemy:")).length,2);
  }
});

test("Every surviving enemy gets one turn in initiative order",()=>{
  const s=makeState("Emberford",false);
  s.fight.enemies=[
    {id:"enemy:0",key:"wolf",n:"Wolf",hp:12,max:12,ac:13},
    {id:"enemy:1",key:"goblin",n:"Goblin",hp:7,max:7,ac:15}
  ];
  const c=rules.start(s,{roll:()=>20});const turns=[];
  assert.strictEqual(rules.endTurn(s,()=>turns.push(c.currentActor)),true);
  assert.deepStrictEqual(turns,["enemy:0","enemy:1"]);
  assert.strictEqual(c.currentActor,"hero");
});

test("Initiative is rolled for both sides and uses Dexterity modifiers", () => {
  const s = makeState("Emberford", false);
  const rolls = [10,12];
  const c = rules.start(s, { enemyKey: "wolf", roll: () => rolls.shift() });
  assert.strictEqual(c.order[0].id, "enemy:0");
  assert.strictEqual(c.order[0].initiative, 14);
  assert.strictEqual(c.order[1].initiative, 12);
  assert.strictEqual(c.round, 1);
  assert.strictEqual(c.currentActor, "enemy:0");
});

test("The same combat state works on the surface and underground", () => {
  const surface = makeState("Emberford", false);
  const dungeon = makeState("Mirewood", true);
  rules.start(surface, { roll: () => 10 });
  rules.start(dungeon, { roll: () => 10 });
  assert.deepStrictEqual(surface.fight.combat.location, { type: "surface", place: "Emberford" });
  assert.deepStrictEqual(dungeon.fight.combat.location, { type: "dungeon", place: "Dungeon" });
  assert.strictEqual(surface.fight.combat.order.length, dungeon.fight.combat.order.length);
});

test("Action, bonus action, and reaction are independent once-per-turn resources", () => {
  const s = makeState("Emberford", false);
  rules.start(s, { roll: () => 20 });
  s.fight.combat.currentActor = "hero";
  assert.strictEqual(rules.consume(s, "action"), true);
  assert.strictEqual(rules.consume(s, "action"), false);
  assert.strictEqual(rules.consume(s, "bonusAction"), true);
  assert.strictEqual(rules.useReaction(s, "brace"), true);
  assert.strictEqual(rules.useReaction(s, "brace"), false);
  assert.strictEqual(s.fight.combat.reactionQueued, "brace");
});

test("Hero and companion turns have independent action resources",()=>{
  const s=makeState("Emberford",false);s.party=[{name:"Ari"}];const c=rules.start(s,{roll:()=>10});
  assert.ok(c.actorResources.hero);assert.ok(c.actorResources["companion:0"]);
  assert.notStrictEqual(c.actorResources.hero,c.actorResources["companion:0"]);
});
test("Ending the turn runs the enemy callback and resets resources for the next round", () => {
  const s = makeState("Emberford", false);
  const rolls = [20,1]; // hero wins initiative
  rules.start(s, { roll: () => rolls.shift() });
  assert.strictEqual(s.fight.combat.currentActor, "hero");
  rules.consume(s, "action");
  let enemyTurns = 0;
  assert.strictEqual(rules.endTurn(s, () => { enemyTurns++; }), true);
  assert.strictEqual(enemyTurns, 1);
  assert.strictEqual(s.fight.combat.round, 2);
  assert.strictEqual(s.fight.combat.currentActor, "hero");
  assert.strictEqual(s.fight.combat.resources.action, true);
  assert.strictEqual(s.fight.combat.resources.bonusAction, true);
  assert.strictEqual(s.fight.combat.resources.reaction, true);
});

test("Movement and object interaction have independent per-turn limits", () => {
  const s = makeState("Emberford", false);
  rules.start(s, { roll: () => 20 });
  s.fight.combat.currentActor = "hero";
  assert.strictEqual(rules.move(s, 20), true);
  assert.strictEqual(s.fight.combat.resources.movement, 10);
  assert.strictEqual(rules.move(s, 15), false);
  assert.strictEqual(rules.interact(s), true);
  assert.strictEqual(rules.interact(s), false);
  assert.strictEqual(rules.canUse(s, "action"), true);
});

test("Conditions persist for their duration and expire cleanly", () => {
  const s = makeState("Emberford", false);
  rules.start(s, { roll: () => 10 });
  assert.strictEqual(rules.applyCondition(s, "enemy", "grappled", 2), true);
  assert.deepStrictEqual(rules.tickConditions(s, "enemy"), []);
  assert.strictEqual(rules.removeCondition(s, "enemy", "grappled"), true);
  assert.strictEqual(rules.applyCondition(s, "enemy", "grappled", 2), true);
  assert.deepStrictEqual(rules.tickConditions(s, "enemy"), []);
  assert.deepStrictEqual(rules.tickConditions(s, "enemy"), ["grappled"]);
  assert.strictEqual(rules.removeCondition(s, "enemy", "grappled"), false);
});

test("Attack and saving-throw helpers enforce natural 1 and natural 20 rules", () => {
  const s = makeState("Emberford", false);
  rules.start(s, { roll: () => 10 });
  const critical = rules.attack(s, "enemy", { roll: () => 20, attackBonus: 0, ac: 30, damage: 5 });
  assert.strictEqual(critical.hit, true);
  assert.strictEqual(critical.critical, true);
  assert.strictEqual(s.fight.hp, 6);
  const failure = rules.savingThrow(s, 0, 20, { roll: () => 1, proficiency: 0 });
  assert.strictEqual(failure.success, false);
  const naturalTwentyStillNeedsTheDC = rules.savingThrow(s, 0, 30, { roll: () => 20 });
  assert.strictEqual(naturalTwentyStillNeedsTheDC.success, false);
  const success = rules.savingThrow(s, 0, 10, { roll: () => 10, proficiency: 0 });
  assert.strictEqual(success.success, true);
});


function makeRuntime(rolls, heroHp, enemyAttack) {
  const state = {
    name: "Test Hero", at: "Emberford", cls: "Fighter",
    st: [10,14,10,10,10,10], hp: heroHp, max: 20,
    fight: { key: "test-foe", n: "Test Foe", hp: 50, atk: enemyAttack, damageDice: 1, damageSides: 6 }
  };
  const env = {
    document: {}, S: state, d: () => rolls.shift() ?? 10,
    ac: () => 10, roll: () => 20, say: () => {}, save: () => {}, draw: () => {},
    enemy: () => {}
  };
  const localHC = { bus: { emit: () => {} } };
  const localRules = attachCombatRules(localHC, env);
  localRules.beginEncounter(state, { enemyKey: "test-foe", roll: () => 20 });
  return { state, env, rules: localRules };
}

function makeDodgeRuntime(rolls, useSurfaceFoe) {
  const state = {
    name: "Test Hero", at: "Emberford", cls: "Fighter",
    st: [10,14,10,10,10,10], hp: 20, max: 20,
    fight: { key: "test-foe", n: "Test Foe", hp: 50, atk: 4, damageDice: 1, damageSides: 6 }
  };
  const data = useSurfaceFoe ? { FOES: { "test-foe": ["Test Foe",50,12,4,1,6,2,50] } } : {};
  const rollQueue = [];
  const env = {
    document: {}, S: state, HC_COMBAT_DATA: data,
    d: () => rollQueue.shift() ?? 10, ac: () => 10,
    roll: () => 5, say: () => {}, save: () => {}, draw: () => {},
    enemy: () => { throw new Error("legacy enemy resolver should not be called"); }
  };
  const emitted = [];
  const localRules = attachCombatRules({bus:{emit:(name,payload)=>emitted.push({name,payload})}}, env);
  localRules.beginEncounter(state, {enemyKey:"test-foe",enemyDex:-20,roll:()=>20});
  rollQueue.push(...rolls);
  return {state,env,rules:localRules,emitted};
}

test("Dodge imposes disadvantage on the next surface-foe attack", () => {
  const {state,env,rules,emitted} = makeDodgeRuntime([15,2], true);
  assert.strictEqual(env.doAction("dodge"), true);
  assert.strictEqual(state.fight.dodging, true);
  assert.strictEqual(state.fight.combat.dodgeDisadvantage, true);
  assert.strictEqual(state.fight.combat.resources.action, false);
  assert.strictEqual(rules.endPlayerTurn(state), true);
  assert.strictEqual(state.fight.combat.round, 2);
  assert.strictEqual(state.fight.combat.resources.action, true);
  const attack = emitted.find(e=>e.name==="combat:enemy_attack");
  assert.deepStrictEqual(
    Object.fromEntries(Object.entries(attack.payload).filter(([key])=>["rolls","disadvantage","natural","attackBonus","heroAC","hit"].includes(key))),
    {rolls:[15,2],disadvantage:true,natural:2,attackBonus:4,heroAC:10,hit:false}
  );
  assert.strictEqual(state.hp, 20);
  assert.strictEqual(state.fight.dodging, false);
  assert.strictEqual(state.fight.combat.dodgeDisadvantage, false);
});

test("Dodge imposes disadvantage on the next dungeon-foe attack", () => {
  const {state,env,rules,emitted} = makeDodgeRuntime([15,2], false);
  assert.strictEqual(env.doAction("dodge"), true);
  assert.strictEqual(state.fight.dodging, true);
  assert.strictEqual(rules.endPlayerTurn(state), true);
  assert.strictEqual(state.fight.combat.round, 2);
  const attack = emitted.find(e=>e.name==="combat:enemy_attack");
  assert.deepStrictEqual(
    Object.fromEntries(Object.entries(attack.payload).filter(([key])=>["rolls","disadvantage","natural","attackBonus","heroAC","hit"].includes(key))),
    {rolls:[15,2],disadvantage:true,natural:2,attackBonus:4,heroAC:10,hit:false}
  );
  assert.strictEqual(state.hp, 20);
  assert.strictEqual(state.fight.dodging, false);
});

test("A downed hero receives only one death save during a player turn", () => {
  const { state, rules } = makeRuntime([10,10], 0, -100);
  state.deathSaves = { successes: 0, failures: 0, stable: false };
  assert.strictEqual(rules.endPlayerTurn(state), true);
  assert.deepStrictEqual(state.deathSaves, { successes: 1, failures: 0, stable: false });
  assert.strictEqual(state.fight.combat.deathSaveRolled, false);
});

test("An enemy knocking the hero unconscious does not trigger an immediate death save", () => {
  const { state, rules } = makeRuntime([10,10], 20, 10);
  assert.strictEqual(rules.endPlayerTurn(state), true);
  assert.strictEqual(state.hp, 0);
  assert.strictEqual(state.deathSaves.successes, 0);
  assert.strictEqual(state.deathSaves.failures, 0);
  assert.strictEqual(state.fight.combat.deathSaveRolled, false);
});


function makeSpellRuntime(slotCounts) {
  const state = makeState("Emberford", false);
  state.cls = "Wizard";
  state.lv = 5;
  state.used = [0,0,0,0,0];
  const data = {
    SP: { "Magic Missile":[1,"auto",1,4], "Fire Bolt":[0,"auto",1,10] },
    LIST: { Wizard:"Magic Missile,Fire Bolt" },
    C: { Wizard:[0,0,0,0,0,0,0,3] },
    FOES: {}
  };
  const env = {
    document: {}, S:state, HC_COMBAT_DATA:data,
    roll:() => 4, sm:() => 3, prof:() => 2,
    say:() => {}, save:() => {}, draw:() => {}
  };
  const localHC = {
    bus:{emit:() => {}},
    spells:{slotsFor:() => slotCounts.slice()}
  };
  const localRules = attachCombatRules(localHC,env);
  localRules.beginEncounter(state,{enemyKey:"wolf",roll:() => 20});
  return {state,env,rules:localRules};
}

test("Direct spell casting consumes exactly one action and one spell slot", () => {
  const {state,env} = makeSpellRuntime([2,0,0]);
  assert.strictEqual(env.cast("Magic Missile"),true);
  assert.strictEqual(state.fight.combat.resources.action,false);
  assert.strictEqual(state.used[0],1);
  assert.strictEqual(state.fight.hp,6);
  assert.strictEqual(env.cast("Magic Missile"),false);
  assert.strictEqual(state.used[0],1);
  assert.strictEqual(state.fight.hp,6);
});

test("A spell with no available slot spends neither action nor slot", () => {
  const {state,env} = makeSpellRuntime([0,0,0]);
  assert.strictEqual(env.cast("Magic Missile"),false);
  assert.strictEqual(state.fight.combat.resources.action,true);
  assert.deepStrictEqual(state.used,[0,0,0,0,0]);
});

test("Direct cantrip casting consumes an action but no spell slot", () => {
  const {state,env} = makeSpellRuntime([0,0,0]);
  assert.strictEqual(env.cast("Fire Bolt"),true);
  assert.strictEqual(state.fight.combat.resources.action,false);
  assert.deepStrictEqual(state.used,[0,0,0,0,0]);
});


function makeManeuverRuntime(rolls) {
  const state = {
    name:"Test Hero",at:"Emberford",cls:"Fighter",st:[16,14,10,10,10,10],
    hp:20,max:20,skills:["Athletics"],
    fight:{key:"wolf",n:"Wolf",hp:50,atk:4,damageDice:1,damageSides:6}
  };
  const queue=rolls.slice(), emitted=[];
  const data={FOES:{wolf:["Wolf",11,13,4,2,4,2,50]}};
  const env={
    document:{},S:state,HC_COMBAT_DATA:data,d:()=>queue.shift()??10,
    ac:()=>10,roll:()=>4,prof:()=>2,say:()=>{},save:()=>{},draw:()=>{},
    enemy:()=>{throw new Error("legacy enemy resolver should not run");}
  };
  const localRules=attachCombatRules({bus:{emit:(name,payload)=>emitted.push({name,payload})}},env);
  localRules.beginEncounter(state,{enemyKey:"wolf",enemyDex:-20,roll:()=>20});
  // Isolate maneuver rolls from any initialization or opening-turn rolls.
  queue.length=0;
  queue.push(...rolls);
  return {state,env,rules:localRules,emitted};
}

function makeSpellActionRuntime() {
  const state={name:"Test Mage",at:"Emberford",cls:"Sorcerer",st:[10,14,10,10,10,16],hp:10,max:20,lv:5,used:[0,0,0,0,0],
    fight:{key:"wolf",n:"Wolf",hp:50,ac:13}};
  const data={
    SP:{"Healing Word":[1,"heal",1,4],"Fireball":[3,"hit",8,6],"Fire Bolt":[0,"hit",1,10]},
    LIST:{Sorcerer:"Healing Word,Fireball,Fire Bolt"},
    C:{Sorcerer:[6,5,4,10,9,[2,5],[],5]},
    FOES:{wolf:["Wolf",11,13,4,2,4,2,50]}
  };
  const env={document:{},S:state,HC_COMBAT_DATA:data,d:()=>15,roll:()=>4,prof:()=>2,sm:()=>3,gear:()=>0,
    slots:()=>[2,2,0],turn:action=>env.cast(action),say:()=>{},save:()=>{},draw:()=>{},enemy:()=>{}};
  const localRules=attachCombatRules({bus:{emit:()=>{}},spells:{slotsFor:()=>[2,2,2]}},env);
  localRules.beginEncounter(state,{enemyKey:"wolf",enemyDex:-20,roll:()=>20});
  return {state,env,rules:localRules};
}

function makeAreaSpellRuntime(rolls=[15,5],enemyHp=50) {
  const state={name:"Test Mage",at:"Emberford",cls:"Sorcerer",st:[10,14,10,10,10,16],hp:20,max:20,lv:5,used:[0,0,0,0,0],
    fight:{key:"wolf",n:"Wolf",hp:enemyHp,max:enemyHp,ac:13,win:"area:test",enemies:[
      {id:"enemy:0",key:"wolf",n:"Wolf",hp:enemyHp,max:enemyHp,ac:13,saveMods:{1:0}},
      {id:"enemy:1",key:"goblin",n:"Goblin",hp:enemyHp,max:enemyHp,ac:15,saveMods:{1:0}}
    ]}};
  const data={SP:{"Fireball":[3,"save",8,6],"Shatter":[2,"save",3,8],"Lightning Bolt":[3,"save",8,6],"Moonbeam":[2,"save",2,10],"Inflict Wounds":[1,"hit",3,10]},
    LIST:{Sorcerer:"Fireball,Shatter,Lightning Bolt,Moonbeam,Inflict Wounds"},C:{Sorcerer:[6,5,4,10,9,[2,5],[],5]},
    FOES:{wolf:["Wolf",enemyHp,13,4,1,6,0,50],goblin:["Goblin",enemyHp,15,2,1,6,0,50]}};
  const queue=[],events=[];let damageRolls=0,xp=0,after=0;
  const env={document:{},S:state,HC_COMBAT_DATA:data,d:()=>queue.shift()??10,roll:n=>{damageRolls++;return n*3;},
    prof:()=>2,sm:()=>3,gear:()=>0,slots:()=>[2,2,2],turn:action=>env.cast(action),say:()=>{},save:()=>{},draw:()=>{},
    enemy:()=>{},xp:()=>{xp++;},after:()=>{after++;}};
  const local=attachCombatRules({bus:{emit:(name,payload)=>events.push({name,payload})},spells:{slotsFor:()=>[2,2,2]}},env);
  local.beginEncounter(state,{enemyKey:"wolf",enemyDex:-20,roll:()=>20});
  queue.push(...rolls);
  return {state,env,rules:local,events,queue,get damageRolls(){return damageRolls;},get xp(){return xp;},get after(){return after;}};
}

function makeConcentrationRuntime(rolls=[15,5],classSaves=[2]) {
  const state=makeState("Emberford",false);state.cls="Wizard";state.lv=5;state.used=[0,0,0,0,0];
  const data={SP:{"Moonbeam":[2,"save",2,10],"Spirit Guardians":[3,"save",3,8],"Fire Bolt":[0,"hit",1,10]},
    LIST:{Wizard:"Moonbeam,Spirit Guardians,Fire Bolt"},C:{Wizard:[0,0,0,0,0,classSaves,[],5]},
    FOES:{wolf:["Wolf",11,13,4,1,6,0,50]}};
  const queue=rolls.slice(),events=[],env={document:{},S:state,HC_COMBAT_DATA:data,d:()=>queue.shift()??10,
    roll:()=>4,sm:()=>3,prof:()=>2,ac:()=>10,say:()=>{},save:()=>{},draw:()=>{},turn:action=>env.cast(action),enemy:()=>{}};
  const local=attachCombatRules({bus:{emit:(name,payload)=>events.push({name,payload})},spells:{slotsFor:()=>[2,2,2]}},env);
  local.beginEncounter(state,{enemyKey:"wolf",enemyDex:-20,roll:()=>20});
  return {state,env,rules:local,events,queue};
}

test("Area spells make independent saves for every living enemy and share one damage roll",()=>{
  const runtime=makeAreaSpellRuntime([15,5],50),{state,env,events}=runtime;
  assert.strictEqual(env.turn("Fireball"),true);
  const foes=state.fight.enemies;
  const resolved=events.filter(e=>e.name==="combat:spell_target_resolved");
  assert.deepStrictEqual(resolved.map(e=>e.payload.natural),[15,5],JSON.stringify(resolved));
  assert.strictEqual(foes[0].hp,38,"successful save should halve the shared damage roll");
  assert.strictEqual(foes[1].hp,26,"failed save should take full damage");
  assert.strictEqual(runtime.damageRolls,1,"spell damage should be rolled once and reused across targets");
  assert.deepStrictEqual(resolved.map(e=>e.payload.target),["enemy:0","enemy:1"]);
  assert.deepStrictEqual(resolved.map(e=>e.payload.success),[true,false]);
  assert.strictEqual(state.fight.combat.targetEnemyId,"enemy:0","living original target should remain selected");
});

test("Area spell targeting reconciles legacy selected-enemy HP before snapshotting foes",()=>{
  const {state,env}=makeAreaSpellRuntime([15,5],50);
  state.fight.hp=100;
  env.turn("Fireball");
  assert.strictEqual(state.fight.enemies[0].hp,88);
  assert.strictEqual(state.fight.enemies[1].hp,26);
});

test("An area spell can defeat multiple enemies and finish the encounter exactly once",()=>{
  const runtime=makeAreaSpellRuntime([1,1],8),{state,env}=runtime;
  assert.strictEqual(env.turn("Shatter"),true);
  assert.strictEqual(state.fight,null);
  assert.strictEqual(runtime.xp,2,"each defeated enemy should award XP once");
  assert.strictEqual(runtime.after,1,"encounter victory should resolve once after the final enemy falls");
});

test("Non-area saving-throw spells remain single-target",()=>{
  const {state,env}=makeAreaSpellRuntime([5,5],50);
  env.turn("Moonbeam");
  assert.strictEqual(state.fight.enemies[0].hp,44);
  assert.strictEqual(state.fight.enemies[1].hp,50);
});

test("Casting a concentration spell starts concentration and replaces the previous spell",()=>{
  const {state,env,events}=makeConcentrationRuntime();
  assert.strictEqual(env.turn("Moonbeam"),true);assert.strictEqual(state.fight.combat.concentration,"Moonbeam");
  assert.strictEqual(rules.beginHeroTurn(state),true);
  assert.strictEqual(env.turn("Spirit Guardians"),true);assert.strictEqual(state.fight.combat.concentration,"Spirit Guardians");
  assert.ok(events.some(e=>e.name==="combat:concentration_ended"&&e.payload.spell==="Moonbeam"&&e.payload.reason==="replaced"));
  assert.ok(events.some(e=>e.name==="combat:concentration_started"&&e.payload.spell==="Spirit Guardians"));
});

test("Concentration saves use Constitution and DC 10 or half damage, whichever is higher",()=>{
  const {state,rules,events}=makeConcentrationRuntime([20,20]);
  rules.startConcentration(state,"Moonbeam");
  const small=rules.checkConcentration(state,8,{roll:()=>20});assert.strictEqual(small.dc,10);assert.strictEqual(small.success,true);
  const large=rules.checkConcentration(state,26,{roll:()=>20});assert.strictEqual(large.dc,13);assert.strictEqual(large.success,true);
  assert.strictEqual(events.filter(e=>e.name==="combat:concentration_save").length,2);
});

test("A failed concentration save ends the spell and reports the failed check",()=>{
  const {state,rules,events}=makeConcentrationRuntime([5]);
  rules.startConcentration(state,"Moonbeam");
  const result=rules.checkConcentration(state,24,{roll:()=>1});
  assert.strictEqual(result.dc,12);assert.strictEqual(result.success,false);assert.strictEqual(state.fight.combat.concentration,null);
  assert.ok(events.some(e=>e.name==="combat:concentration_ended"&&e.payload.reason==="failed_save"));
});

test("Taking damage automatically triggers exactly one concentration save",()=>{
  const {state,rules,events}=makeConcentrationRuntime([15]);
  rules.startConcentration(state,"Moonbeam");
  assert.strictEqual(rules.takeDamage(state,14,"test"),14);
  assert.strictEqual(state.hp,6);
  assert.strictEqual(events.filter(e=>e.name==="combat:concentration_save").length,1);
});

test("Incapacitation and unconsciousness end concentration without a save",()=>{
  const {state,rules,events}=makeConcentrationRuntime();
  rules.startConcentration(state,"Moonbeam");
  rules.applyCondition(state,"hero","stunned",1);
  assert.strictEqual(state.fight.combat.concentration,null);
  rules.startConcentration(state,"Moonbeam");state.hp=0;
  const result=rules.checkConcentration(state,1);
  assert.strictEqual(result.checked,false);assert.strictEqual(state.fight.combat.concentration,null);
  assert.strictEqual(events.filter(e=>e.name==="combat:concentration_save").length,0);
});

test("A failed concentration save does not consume another actor's action or spell slot",()=>{
  const {state,rules}=makeConcentrationRuntime([1]);
  rules.startConcentration(state,"Moonbeam");
  const before=state.used.slice();rules.checkConcentration(state,30);
  assert.deepStrictEqual(state.used,before);
});

test("Bonus-action leveled spell blocks another leveled spell but permits an action cantrip", () => {
  const {state,env}=makeSpellActionRuntime();
  assert.strictEqual(env.turn("Healing Word"),true);
  assert.strictEqual(state.fight.combat.resources.bonusAction,false);
  assert.strictEqual(state.fight.combat.resources.action,true);
  const usedAfterBonus=state.used.reduce((a,b)=>a+b,0);
  assert.strictEqual(env.turn("Fireball"),false);
  assert.strictEqual(state.used.reduce((a,b)=>a+b,0),usedAfterBonus);
  assert.strictEqual(state.fight.combat.resources.action,true);
  assert.strictEqual(env.turn("Fire Bolt"),true);
  assert.strictEqual(state.fight.combat.resources.action,false);
});

test("A leveled action spell blocks a bonus-action leveled spell without consuming its slot", () => {
  const {state,env}=makeSpellActionRuntime();
  assert.strictEqual(env.turn("Fireball"),true);
  const usedAfterAction=state.used.reduce((a,b)=>a+b,0);
  assert.strictEqual(env.turn("Healing Word"),false);
  assert.strictEqual(state.used.reduce((a,b)=>a+b,0),usedAfterAction);
  assert.strictEqual(state.fight.combat.resources.bonusAction,true);
});

test("Grapple uses an opposed Athletics contest and applies a persistent condition", () => {
  const {state,env,emitted}=makeManeuverRuntime([20,1]);
  assert.strictEqual(env.doAction("grapple"),true);
  assert.strictEqual(state.fight.combat.resources.action,false);
  assert.ok(state.fight.combat.conditions.enemy.grappled);
  assert.strictEqual(state.fight.combat.conditions.enemy.grappled.data.escapeDC,13);
  assert.strictEqual(emitted.some(e=>e.name==="combat:contest"&&e.payload.kind==="grapple"),true);
});

test("A failed grapple still spends the action but does not apply a condition", () => {
  const {state,env,emitted}=makeManeuverRuntime([1,20]);
  assert.strictEqual(env.doAction("grapple"),true);
  assert.strictEqual(state.fight.combat.resources.action,false);
  assert.strictEqual(state.fight.combat.conditions.enemy.grappled,undefined);
});

test("A grappled foe spends its action to escape and does not also attack", () => {
  const {state,env,rules,emitted}=makeManeuverRuntime([20,1,20]);
  assert.strictEqual(env.doAction("grapple"),true);
  assert.ok(state.fight.combat.conditions.enemy.grappled);
  assert.strictEqual(rules.endPlayerTurn(state),true);
  assert.strictEqual(state.fight.combat.conditions.enemy.grappled,undefined);
  assert.strictEqual(emitted.some(e=>e.name==="combat:enemy_attack"),false);
  assert.strictEqual(emitted.some(e=>e.name==="combat:enemy_action"&&e.payload.success),true);
});

test("A failed grapple escape also consumes the foe's action", () => {
  const {state,env,rules,emitted}=makeManeuverRuntime([20,1,1]);
  assert.strictEqual(env.doAction("grapple"),true);
  assert.strictEqual(rules.endPlayerTurn(state),true);
  assert.ok(state.fight.combat.conditions.enemy.grappled);
  assert.strictEqual(emitted.some(e=>e.name==="combat:enemy_attack"),false);
});

test("Shove uses Athletics versus Acrobatics and imposes prone disadvantage", () => {
  const {state,env,rules,emitted}=makeManeuverRuntime([20,1,15,2]);
  assert.strictEqual(env.doAction("shove"),true);
  assert.ok(state.fight.combat.conditions.enemy.prone);
  assert.strictEqual(state.fight.combat.resources.action,false);
  assert.strictEqual(rules.endPlayerTurn(state),true);
  const attack=emitted.find(e=>e.name==="combat:enemy_attack");
  assert.strictEqual(attack.payload.disadvantage,true);
  assert.deepStrictEqual(attack.payload.rolls,[15,2]);
  assert.strictEqual(state.fight.combat.conditions.enemy.prone,undefined);
});


function makeHelpHideRuntime(rolls,cls="Rogue",enemyKey="wolf") {
  const state={name:"Test Hero",at:"Emberford",cls,st:[12,16,10,10,10,10],hp:20,max:20,skills:["Stealth"],
    fight:{key:enemyKey,n:"Test Foe",hp:50,atk:4,damageDice:1,damageSides:6}};
  const queue=rolls.slice(),emitted=[];
  const env={document:{},S:state,d:sides=>queue.shift()??10,roll:()=>4,prof:()=>2,gear:()=>0,
    ac:()=>10,say:()=>{},save:()=>{},draw:()=>{},hit:(die,bonus,label)=>{
      const r=env.d(20); state.fight.lastAttackRoll=r; return r;
    },enemy:()=>{throw new Error("legacy enemy resolver should not run");}};
  const localRules=attachCombatRules({bus:{emit:(name,payload)=>emitted.push({name,payload})}},env);
  localRules.beginEncounter(state,{enemyKey,enemyDex:-20,roll:()=>20});
  queue.length=0; queue.push(...rolls);
  return {state,env,rules:localRules,emitted,queue};
}

test("Help requires a distinct active ally and grants that companion advantage",()=>{
  const s=makeState("Emberford",false);s.party=[{name:"Ari"}];const c=rules.start(s,{roll:()=>20});
  c.currentActor="hero";c.actorResources.hero={action:true};c.actorResources["companion:0"]={action:true};
  assert.strictEqual(rules.help(s,"hero","hero"),false);assert.strictEqual(rules.help(s,"hero","companion:0"),true);
  assert.strictEqual(c.actorResources.hero.action,false);assert.strictEqual(c.helpAdvantageFor["companion:0"],true);
});
test("Help cannot target yourself",()=>{
  const {state,env}=makeHelpHideRuntime([3,17]);
  assert.strictEqual(env.doAction("help"),false);
  assert.strictEqual(state.fight.combat.resources.action,true);
});

function makeCompanionRuntime(hp=50,underground=false,rolls=[18,10,10]) {
  const state={name:"Test Hero",at:"Emberford",cls:"Fighter",st:[12,16,10,10,10,10],hp:20,max:20,
    party:[{name:"Ari",attackBonus:3,damageDice:1,damageSides:6,damageBonus:3}],
    core:{delve:{active:underground}},fight:{key:"wolf",n:"Wolf",hp,ac:13}};
  const emitted=[];let i=0;
  const env={document:{},S:state,HC_COMBAT_DATA:{FOES:{wolf:["Wolf",11,13,4,1,4,2,50]}},
    d:()=>rolls[i++]??10,roll:()=>4,ac:()=>10,prof:()=>2,say:()=>{},save:()=>{},draw:()=>{},
    turn:action=>action==="atk",xp:()=>{},note:()=>{},after:()=>{},enemy:()=>{}};
  const r=attachCombatRules({bus:{emit:(name,payload)=>emitted.push({name,payload})}},env);
  r.beginEncounter(state,{enemyKey:"wolf",enemyDex:-20,roll:()=>20});
  return {state,env,rules:r,emitted};
}

test("Companion takes its own initiative turn and attacks after the hero ends their turn",()=>{
  const {state,env,rules,emitted}=makeCompanionRuntime();
  assert.strictEqual(state.fight.combat.order.some(a=>a.id==="companion:0"),true);
  assert.strictEqual(env.doAction("attack"),true);
  assert.strictEqual(rules.endPlayerTurn(state),true);
  const attack=emitted.find(e=>e.name==="combat:companion_attack");
  assert.ok(attack);
  assert.strictEqual(attack.payload.actor,"companion:0");
  assert.strictEqual(attack.payload.hit,true);
});

test("A companion attack receives advantage from a valid Help action",()=>{
  const {state,env,rules,emitted}=makeCompanionRuntime(50,false,[4,18,10,10]);
  assert.strictEqual(env.doAction("help Ari"),true);
  assert.strictEqual(rules.endPlayerTurn(state),true);
  const attack=emitted.find(e=>e.name==="combat:companion_attack");
  assert.strictEqual(attack.payload.advantage,true);
  assert.strictEqual(attack.payload.source,"help");
  assert.strictEqual(attack.payload.rolls.length,2);
});

test("A companion attack receives advantage against a prone target",()=>{
  const {state,env,rules,emitted}=makeCompanionRuntime(50,false,[4,18,10,10]);
  assert.strictEqual(rules.applyCondition(state,"enemy","prone",1),true);
  assert.strictEqual(rules.endPlayerTurn(state),true);
  const attack=emitted.find(e=>e.name==="combat:companion_attack");
  assert.strictEqual(attack.payload.advantage,true);
  assert.strictEqual(attack.payload.source,"prone_target");
});

test("A companion defeating the enemy ends combat and awards victory once",()=>{
  const {state,rules,emitted}=makeCompanionRuntime(1);
  let awards=0;const original=state.fight.combat;
  // The companion's guaranteed hit deals enough damage to finish this encounter.
  const envXp=()=>{awards++};
  // Replace the fixture callback through its captured environment.
  const runtime=makeCompanionRuntime(1);
  runtime.env.xp=envXp;
  assert.strictEqual(runtime.rules.endPlayerTurn(runtime.state),true);
  assert.strictEqual(runtime.state.fight,null);
  assert.strictEqual(awards,1);
});

test("Companion turns use the same scheduler in surface and dungeon encounters",()=>{
  for(const underground of [false,true]) {
    const runtime=makeCompanionRuntime(50,underground);
    assert.strictEqual(runtime.state.fight.combat.location.type,underground?"dungeon":"surface");
    assert.strictEqual(runtime.rules.endPlayerTurn(runtime.state),true);
    assert.ok(runtime.emitted.some(e=>e.name==="combat:companion_attack"));
  }
});

test("Hide compares Stealth against foe passive Perception and grants hidden condition",()=>{
  const {state,env,emitted}=makeHelpHideRuntime([14]);
  assert.strictEqual(env.doAction("hide"),true);
  assert.ok(state.fight.combat.conditions.hero.hidden);
  assert.strictEqual(state.fight.combat.resources.action,false);
  assert.strictEqual(emitted.some(e=>e.name==="combat:hide_check"&&e.payload.success),true);
});

test("Failed Hide does not grant hidden status",()=>{
  const {state,env}=makeHelpHideRuntime([1],"Fighter","wolf");
  assert.strictEqual(env.doAction("hide"),true);
  assert.strictEqual(state.fight.combat.conditions.hero.hidden,undefined);
});

test("Hidden hero imposes disadvantage on the next enemy attack",()=>{
  const {state,env,rules,emitted}=makeHelpHideRuntime([14,18,2]);
  assert.strictEqual(env.doAction("hide"),true);
  assert.strictEqual(rules.endPlayerTurn(state),true);
  const attack=emitted.find(e=>e.name==="combat:enemy_attack");
  assert.strictEqual(attack.payload.disadvantage,true);
  assert.deepStrictEqual(attack.payload.rolls,[18,2]);
});

test("Attacking a prone enemy grants advantage and does not consume Help",()=>{
  const {state,env,emitted}=makeHelpHideRuntime([4,18]);
  state.fight.combat.conditions.enemy.prone={rounds:1,data:null};
  env.hit(8,2,"Test attack");
  assert.strictEqual(state.fight.lastAttackRoll,18);
  assert.ok(!state.fight.combat.helpAdvantage);
  assert.strictEqual(emitted.some(e=>e.name==="combat:advantage_used"&&e.payload.source==="prone_target"),true);
});

test("A successful Hide grants advantage on the next weapon attack and breaks stealth",()=>{
  const {state,env}=makeHelpHideRuntime([14,4,19]);
  assert.strictEqual(env.doAction("hide"),true);
  env.hit(8,2,"Test attack");
  assert.strictEqual(state.fight.lastAttackRoll,19);
  assert.strictEqual(state.fight.combat.conditions.hero.hidden,undefined);
});


function makeSpatialRuntime(party) {
  const state={name:"Test Mage",at:"Emberford",cls:"Sorcerer",st:[10,14,10,10,10,16],hp:20,max:20,lv:5,used:[0,0,0,0,0],party:party||[],
    fight:{key:"wolf",n:"Wolf",hp:20,max:20,ac:13,enemies:[
      {id:"enemy:0",key:"wolf",n:"Wolf",hp:20,max:20,ac:13},
      {id:"enemy:1",key:"goblin",n:"Goblin",hp:20,max:20,ac:15}
    ]}};
  const events=[],data={SP:{"Inflict Wounds":[1,"hit",3,10],"Fire Bolt":[0,"hit",1,10],"Fireball":[3,"save",8,6]},
    LIST:{Sorcerer:"Inflict Wounds,Fire Bolt,Fireball"},C:{Sorcerer:[6,5,4,10,9,[2,5],[],5]},
    FOES:{wolf:["Wolf",20,13,4,1,6,0,50],goblin:["Goblin",20,15,2,1,6,0,50]}};
  const env={document:{},S:state,HC_COMBAT_DATA:data,d:()=>15,roll:()=>4,prof:()=>2,sm:()=>3,gear:()=>0,slots:()=>[2,2,2],
    turn:action=>env.cast(action),say:()=>{},save:()=>{},draw:()=>{},enemy:()=>{}};
  const HC={bus:{emit:(name,payload)=>events.push({name,payload})},spells:{slotsFor:()=>[2,2,2]}};
  attachTactical(HC,env);
  const rules=attachCombatRules(HC,env);
  rules.beginEncounter(state,{enemyKey:"wolf",enemyDex:-20,roll:()=>20});
  return {state,env,rules,events,HC};
}

test("Melee attacks reject targets outside five-foot reach without rolling damage",()=>{
  const {state,rules,events}=makeSpatialRuntime();
  const result=rules.attack(state,"enemy:0",{roll:()=>20,attackBonus:10,damage:8});
  assert.strictEqual(result.ok,false);
  assert.strictEqual(state.fight.enemies[0].hp,20);
  assert.strictEqual(state.fight.combat.actorResources.hero.action,true);
  assert.ok(events.some(e=>e.name==="combat:attack_rejected"));
});

test("Melee and ranged attacks succeed within their respective reach",()=>{
  const {state,rules}=makeSpatialRuntime();
  const enemy=state.fight.combat.tacticalMap.units["enemy:0"];
  enemy.x=2;enemy.y=4;
  const melee=rules.attack(state,"enemy:0",{roll:()=>20,attackBonus:10,damage:4});
  assert.strictEqual(melee.ok,true);assert.strictEqual(melee.distance,5);
  state.fight.combat.tacticalMap.units.hero.x=1;state.fight.combat.tacticalMap.units.hero.y=4;
  state.fight.combat.tacticalMap.units["enemy:0"].x=10;
  state.fight.combat.tacticalMap.units["enemy:0"].y=4;
  const ranged=rules.attack(state,"enemy:0",{type:"ranged",roll:()=>20,attackBonus:10,damage:4});
  assert.strictEqual(ranged.ok,true);assert.strictEqual(ranged.range,60);assert.strictEqual(ranged.distance,45);
});

test("Weapon attacks cannot pass through a wall even when within ranged distance",()=>{
  const {state,rules}=makeSpatialRuntime(),m=state.fight.combat.tacticalMap;
  m.units.hero.x=3;m.units.hero.y=0;m.units["enemy:0"].x=7;m.units["enemy:0"].y=0;
  const result=rules.attack(state,"enemy:0",{type:"ranged",range:60,roll:()=>20,attackBonus:10,damage:4});
  assert.strictEqual(result.ok,false);assert.match(result.reason,/blocked/);
});

test("Touch spell range is checked before consuming the action or spell slot",()=>{
  const {state,env}=makeSpatialRuntime();
  assert.strictEqual(env.turn("Inflict Wounds"),false);
  assert.strictEqual(state.fight.combat.actorResources.hero.action,true);
  assert.strictEqual(state.used[0],0);
  state.fight.combat.tacticalMap.units["enemy:0"].x=2;
  state.fight.combat.tacticalMap.units["enemy:0"].y=4;
  assert.strictEqual(env.turn("Inflict Wounds"),true);
  assert.strictEqual(state.used[0],1);
});

test("Area spells resolve only against enemies with valid range and line of sight",()=>{
  const {state,env}=makeSpatialRuntime(),m=state.fight.combat.tacticalMap;
  m.units.hero.x=3;m.units.hero.y=0;
  m.units["enemy:0"].x=4;m.units["enemy:0"].y=0;
  m.units["enemy:1"].x=7;m.units["enemy:1"].y=0;
  assert.strictEqual(env.turn("Fireball"),true);
  assert.ok(state.fight.enemies[0].hp<20);
  assert.strictEqual(state.fight.enemies[1].hp,20);
});


test("Half cover adds two AC to weapon attacks",()=>{
  const {state,rules}=makeSpatialRuntime(),m=state.fight.combat.tacticalMap;
  m.units.hero.x=6;m.units.hero.y=2;m.units["enemy:0"].x=8;m.units["enemy:0"].y=2;
  m.cover=[{x:7,y:2}];m.walls=[];
  const result=rules.attack(state,"enemy:0",{type:"ranged",range:60,roll:()=>12,attackBonus:0,damage:4});
  assert.strictEqual(result.cover,"half");assert.strictEqual(result.coverBonus,2);assert.strictEqual(result.ac,15);assert.strictEqual(result.hit,false);
});
test("Three-quarters cover adds five AC to weapon attacks",()=>{
  const {state,rules}=makeSpatialRuntime(),m=state.fight.combat.tacticalMap;
  m.units.hero.x=6;m.units.hero.y=2;m.units["enemy:0"].x=10;m.units["enemy:0"].y=2;
  m.cover=[{x:7,y:2},{x:8,y:2}];m.walls=[];
  const result=rules.attack(state,"enemy:0",{type:"ranged",range:60,roll:()=>14,attackBonus:0,damage:4});
  assert.strictEqual(result.cover,"three-quarters");assert.strictEqual(result.coverBonus,5);assert.strictEqual(result.ac,18);assert.strictEqual(result.hit,false);
});
test("Total cover blocks attacks and targeted spells before resource consumption",()=>{
  const {state,rules,env}=makeSpatialRuntime(),m=state.fight.combat.tacticalMap;
  m.units.hero.x=3;m.units.hero.y=0;m.units["enemy:0"].x=7;m.units["enemy:0"].y=0;
  const attack=rules.attack(state,"enemy:0",{type:"ranged",range:60,roll:()=>20,attackBonus:20,damage:10});
  assert.strictEqual(attack.ok,false);assert.strictEqual(attack.reason,"The target is blocked by terrain.");
  assert.strictEqual(env.turn("Fire Bolt"),false);assert.strictEqual(state.fight.combat.actorResources.hero.action,true);
  assert.strictEqual(state.used[0],0);
});
test("Cover classification distinguishes clear, half, and three-quarters lines",()=>{
  const {state,HC}=makeSpatialRuntime(),m=state.fight.combat.tacticalMap;
  m.units.hero.x=6;m.units.hero.y=2;m.units["enemy:0"].x=10;m.units["enemy:0"].y=2;m.walls=[];
  m.cover=[];assert.strictEqual(HC.tactics.coverTo(state,"hero","enemy:0"),"none");
  m.cover=[{x:7,y:2}];assert.strictEqual(HC.tactics.coverTo(state,"hero","enemy:0"),"half");
  m.cover=[{x:7,y:2},{x:8,y:2}];assert.strictEqual(HC.tactics.coverTo(state,"hero","enemy:0"),"three-quarters");
});


function makeOpportunityRuntime() {
  const state={name:"Test Hero",at:"Emberford",cls:"Fighter",st:[12,14,10,10,10,10],hp:24,max:24,
    fight:{key:"wolf",n:"Wolf",hp:18,max:18,ac:13}};
  const events=[],env={document:{},S:state,HC_COMBAT_DATA:{FOES:{wolf:["Wolf",11,13,4,1,6,0,50]},C:{Fighter:[1,2,8,10,10,[0,1],[],5]}},
    d:()=>15,roll:()=>4,sm:()=>2,prof:()=>2,ac:()=>13,say:()=>{},save:()=>{},draw:()=>{},
    hit:()=>{const enemy=localHC.tactics.unit(state,"enemy:0");assert.ok(enemy);assert.strictEqual(localHC.tactics.distance(state,"hero","enemy:0"),5);return true;}};
  const localHC={bus:{emit:(name,payload)=>events.push({name,payload})}};
  attachTactical(localHC,env);const localRules=attachCombatRules(localHC,env);
  localRules.beginEncounter(state,{enemyKey:"wolf",enemyDex:-20,roll:()=>20});
  const map=state.fight.combat.tacticalMap;map.units.hero.x=1;map.units.hero.y=4;map.units["enemy:0"].x=2;map.units["enemy:0"].y=4;
  state.fight.combat.currentActor="enemy:0";state.fight.combat.resources=state.fight.combat.actorResources["enemy:0"];
  state.fight.combat.actorResources["enemy:0"].movement=30;
  return {state,env,rules:localRules,HC:localHC,events};
}
test("Leaving a threatened square opens a player opportunity-attack decision",()=>{
  const r=makeOpportunityRuntime(),c=r.state.fight.combat;
  const moved=r.HC.tactics.moveTo(r.state,4,4,"enemy:0");
  assert.strictEqual(moved.ok,true);assert.ok(c.pendingOpportunityAttack);
  assert.strictEqual(c.pendingOpportunityAttack.moverId,"enemy:0");
  assert.strictEqual(c.actorResources.hero.reaction,true);
  assert.ok(r.HC.tactics.renderHtml(r.state).includes("data-hc-opportunity-prompt"));
  assert.ok(r.events.some(e=>e.name==="combat:opportunity_attack_pending"));
  assert.strictEqual(r.HC.tactics.moveTo(r.state,5,4,"enemy:0").ok,false);
});
test("Accepting an opportunity attack consumes exactly one reaction and attacks before the enemy escapes reach",()=>{
  const r=makeOpportunityRuntime(),c=r.state.fight.combat;
  r.HC.tactics.moveTo(r.state,4,4,"enemy:0");
  const result=r.rules.resolveOpportunityAttack(r.state,true);
  assert.strictEqual(result.ok,true);assert.strictEqual(result.hit,true);
  assert.strictEqual(c.actorResources.hero.reaction,false);
  assert.strictEqual(c.pendingOpportunityAttack,null);
  assert.strictEqual(r.HC.tactics.distance(r.state,"hero","enemy:0"),15);
  assert.strictEqual(r.events.filter(e=>e.name==="combat:opportunity_attack").length,1);
});
test("Declining an opportunity attack preserves the unused reaction",()=>{
  const r=makeOpportunityRuntime(),c=r.state.fight.combat;
  r.HC.tactics.moveTo(r.state,4,4,"enemy:0");
  const result=r.rules.resolveOpportunityAttack(r.state,false);
  assert.strictEqual(result.declined,true);assert.strictEqual(c.actorResources.hero.reaction,true);
  assert.strictEqual(c.pendingOpportunityAttack,null);
});
test("Disengage spends the action and prevents opportunity attacks for that movement",()=>{
  const r=makeOpportunityRuntime(),c=r.state.fight.combat;
  assert.strictEqual(r.rules.disengage(r.state,"enemy:0"),true);
  assert.strictEqual(c.actorResources["enemy:0"].action,false);
  r.HC.tactics.moveTo(r.state,4,4,"enemy:0");
  assert.strictEqual(c.pendingOpportunityAttack,null);
  assert.ok(r.events.some(e=>e.name==="combat:disengage"));
});
test("A hero reaction refreshes at the start of the hero's next turn",()=>{
  const r=makeOpportunityRuntime(),c=r.state.fight.combat;
  c.actorResources.hero.reaction=false;
  assert.strictEqual(r.rules.beginHeroTurn(r.state),true);
  assert.strictEqual(c.actorResources.hero.reaction,true);
});

test("Hostile creature spends its reaction when the hero leaves its reach",()=>{
  const r=makeOpportunityRuntime(),c=r.state.fight.combat;
  c.currentActor="hero";c.resources=c.actorResources.hero;
  const hp=r.state.hp;
  const moved=r.HC.tactics.moveTo(r.state,1,6,"hero");
  assert.strictEqual(moved.ok,true);
  assert.strictEqual(c.actorResources["enemy:0"].reaction,false);
  assert.strictEqual(r.state.hp,hp-4);
  assert.ok(r.events.some(e=>e.name==="combat:enemy_opportunity_attack"&&e.payload.hit));
});
test("Hero Disengage prevents hostile opportunity attacks",()=>{
  const r=makeOpportunityRuntime(),c=r.state.fight.combat;
  c.currentActor="hero";c.resources=c.actorResources.hero;
  assert.strictEqual(r.rules.disengage(r.state,"hero"),true);
  const hp=r.state.hp;
  r.HC.tactics.moveTo(r.state,4,4,"hero");
  assert.strictEqual(c.actorResources["enemy:0"].reaction,true);
  assert.strictEqual(r.state.hp,hp);
  assert.strictEqual(r.events.some(e=>e.name==="combat:enemy_opportunity_attack"),false);
});

test("Dash spends the action and adds one full speed allowance to remaining movement",()=>{
  const r=makeOpportunityRuntime(),c=r.state.fight.combat,resource=c.actorResources.hero;
  c.currentActor="hero";c.resources=resource;resource.movement=10;
  const result=r.rules.dash(r.state);
  assert.strictEqual(result.ok,true);assert.strictEqual(result.extraMovement,30);
  assert.strictEqual(resource.movement,40);assert.strictEqual(resource.action,false);
  assert.ok(r.events.some(e=>e.name==="combat:dash"&&e.payload.extraMovement===30));
  assert.ok(r.HC.tactics.renderHtml(r.state).includes('data-hc-dash="1"'));
  assert.strictEqual(r.rules.dash(r.state),false);
});
test("Dash respects a character's configured speed and rejects use outside the actor's turn",()=>{
  const r=makeOpportunityRuntime(),c=r.state.fight.combat;
  c.currentActor="hero";c.resources=c.actorResources.hero;r.state.speed=35;
  const result=r.rules.dash(r.state);
  assert.strictEqual(result.extraMovement,35);assert.strictEqual(c.actorResources.hero.movement,65);
  c.currentActor="enemy:0";
  assert.strictEqual(r.rules.dash(r.state),false);
});
test("Dash cannot be used while an opportunity attack decision is pending",()=>{
  const r=makeOpportunityRuntime(),c=r.state.fight.combat;
  r.HC.tactics.moveTo(r.state,4,4,"enemy:0");
  assert.ok(c.pendingOpportunityAttack);
  assert.strictEqual(r.rules.dash(r.state),false);
  assert.strictEqual(c.actorResources.hero.action,true);
});

test("Enemy tactical approach uses pathfinding and stops within five-foot melee reach",()=>{
  const r=makeSpatialRuntime(),c=r.state.fight.combat,m=c.tacticalMap;
  c.turnIndex=c.order.findIndex(a=>a.id==="enemy:0");c.currentActor="enemy:0";c.resources=c.actorResources["enemy:0"];
  m.units.hero.x=1;m.units.hero.y=4;m.units["enemy:0"].x=4;m.units["enemy:0"].y=4;
  const result=r.HC.tactics.approach(r.state,"enemy:0","hero",5);
  assert.strictEqual(result.ok,true);assert.strictEqual(result.moved,true);
  assert.strictEqual(r.HC.tactics.distance(r.state,"enemy:0","hero"),5);
  assert.strictEqual(r.state.fight.combat.actorResources["enemy:0"].movement,20);
  assert.ok(r.events.some(e=>e.name==="combat:position_changed"&&e.payload.actor==="enemy:0"));
});
test("Enemy tactical approach routes around obstacles rather than moving through them",()=>{
  const r=makeSpatialRuntime(),c=r.state.fight.combat,m=c.tacticalMap;
  c.turnIndex=c.order.findIndex(a=>a.id==="enemy:0");c.currentActor="enemy:0";c.resources=c.actorResources["enemy:0"];
  m.units.hero.x=2;m.units.hero.y=4;m.units["enemy:0"].x=8;m.units["enemy:0"].y=4;
  m.walls=Array.from({length:8},(_,y)=>({x:6,y}));
  const result=r.HC.tactics.approach(r.state,"enemy:0","hero",5);
  assert.strictEqual(result.ok,true);assert.strictEqual(result.moved,true);
  assert.strictEqual(m.units["enemy:0"].x,7);assert.strictEqual(m.units["enemy:0"].y,4);
  assert.strictEqual(r.HC.tactics.lineOfSight(r.state,"enemy:0","hero"),false);
});
test("Enemy turn moves into melee reach before attacking instead of striking from range",()=>{
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];
  m.units.hero.x=1;m.units.hero.y=4;m.units["enemy:0"].x=4;m.units["enemy:0"].y=4;
  const hp=s.hp;
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.strictEqual(r.HC.tactics.distance(s,"enemy:0","hero"),5);
  assert.strictEqual(s.hp,hp-4);
  assert.ok(r.events.some(e=>e.name==="combat:enemy_tactical_move"&&e.payload.moved));
  assert.ok(r.events.some(e=>e.name==="combat:enemy_attack"&&e.payload.hit));
});
test("Enemy cannot make a melee attack through a complete wall barrier",()=>{
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];
  m.units.hero.x=2;m.units.hero.y=4;m.units["enemy:0"].x=8;m.units["enemy:0"].y=4;
  m.walls=Array.from({length:8},(_,y)=>({x:6,y}));
  const hp=s.hp;
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.strictEqual(s.hp,hp);
  assert.strictEqual(m.units["enemy:0"].x,7);
  assert.ok(r.events.some(e=>e.name==="combat:enemy_tactical_move"&&e.payload.moved===true));
  assert.strictEqual(r.HC.tactics.lineOfSight(s,"enemy:0","hero"),false);
  assert.strictEqual(r.events.some(e=>e.name==="combat:enemy_attack"),false);
});

test("Brute archetypes telegraph a heavy blow and deliver the enhanced attack next turn",()=>{
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];
  m.units.hero.x=1;m.units.hero.y=4;m.units["enemy:0"].x=4;m.units["enemy:0"].y=4;
  r.HC.combat={evaluateAI:enc=>enc.round===3?{action:"heavy_blow",text:"The foe winds up a crushing blow."}:{action:"attack"}};
  c.round=3;
  const hp=s.hp;
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.strictEqual(s.hp,hp);
  assert.ok(r.events.some(e=>e.name==="combat:enemy_intent"&&e.payload.action==="heavy_blow"));
  c.round=4;r.env.roll=count=>count*2;
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  const attack=r.events.filter(e=>e.name==="combat:enemy_attack").pop();
  assert.strictEqual(attack.payload.heavyBlow,true);
  assert.strictEqual(attack.payload.damageDice,2);
  assert.strictEqual(s.hp,hp-4);
  assert.strictEqual(c.enemyHeavyBlowReady["enemy:0"],undefined);
});

test("Tactician archetypes enter phase two once and retain the phase combat bonus",()=>{
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];
  m.units.hero.x=1;m.units.hero.y=4;m.units["enemy:0"].x=4;m.units["enemy:0"].y=4;
  s.fight.enemies[0].hp=10;r.rules.selectTarget(s,"enemy:0");
  r.HC.combat={evaluateAI:enc=>enc.hp<=enc.maxHp/2?{action:"phase_two",text:"The foe changes tactics."}:{action:"attack"}};
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  let attack=r.events.filter(e=>e.name==="combat:enemy_attack").pop();
  assert.strictEqual(attack.payload.phase,2);
  assert.strictEqual(attack.payload.attackBonus,6);
  assert.strictEqual(r.events.filter(e=>e.name==="combat:enemy_phase_changed").length,1);
  c.round=2;
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  attack=r.events.filter(e=>e.name==="combat:enemy_attack").pop();
  assert.strictEqual(attack.payload.attackBonus,6);
  assert.strictEqual(r.events.filter(e=>e.name==="combat:enemy_phase_changed").length,1);
});

test("Coward archetypes flee at critical health without awarding a kill",()=>{
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];s.fight.enemies=s.fight.enemies.filter(e=>e.id!=="enemy:1");
  s.fight.enemies[0].hp=4;r.rules.selectTarget(s,"enemy:0");
  r.HC.combat={evaluateAI:enc=>enc.hp/enc.maxHp<=0.25?{action:"flee"}:{action:"attack"}};
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.strictEqual(s.fight,null);
  assert.ok(r.events.some(e=>e.name==="combat:enemy_fled"&&e.payload.id==="enemy:0"));
  assert.ok(r.events.some(e=>e.name==="combat:ended"&&e.payload.outcome==="enemies_escaped"));
  assert.strictEqual(r.events.some(e=>e.name==="combat:enemy_attack"),false);
});

test("Raider offers terms, rejection spends its turn, and later turns resume combat",()=>{
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];s.fight.enemies=s.fight.enemies.filter(e=>e.id!=="enemy:1");
  m.units.hero.x=1;m.units.hero.y=4;m.units["enemy:0"].x=4;m.units["enemy:0"].y=4;
  s.fight.enemies[0].hp=8;r.rules.selectTarget(s,"enemy:0");
  r.HC.combat={evaluateAI:enc=>enc.hp/enc.maxHp<=0.4?{action:"offer_terms",text:"The bandit offers to talk terms."}:{action:"attack"}};
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.ok(c.pendingEnemyOffer);
  assert.strictEqual(s.hp,20);
  assert.strictEqual(r.events.some(e=>e.name==="combat:enemy_attack"),false);
  assert.ok(r.env.story().includes('data-hc-enemy-offer="1"'));
  const rejected=r.rules.resolveEnemyOffer(s,false);
  assert.strictEqual(rejected.ok,true);assert.strictEqual(rejected.accepted,false);
  assert.strictEqual(c.pendingEnemyOffer,null);
  assert.strictEqual(c.enemyOffersDeclined["enemy:0"],true);
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.ok(r.events.some(e=>e.name==="combat:enemy_attack"));
});

test("Accepting raider terms removes the enemy without XP or a victory reward",()=>{
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];s.fight.enemies=s.fight.enemies.filter(e=>e.id!=="enemy:1");
  s.fight.enemies[0].hp=8;r.rules.selectTarget(s,"enemy:0");
  r.HC.combat={evaluateAI:()=>({action:"offer_terms",text:"The bandit yields."})};
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  const result=r.rules.resolveEnemyOffer(s,true);
  assert.strictEqual(result.ok,true);assert.strictEqual(result.accepted,true);
  assert.strictEqual(s.fight,null);
  assert.deepStrictEqual(s.spared,["Wolf"]);
  assert.ok(r.events.some(e=>e.name==="combat:enemy_surrendered"));
  assert.ok(r.events.some(e=>e.name==="combat:ended"&&e.payload.outcome==="enemies_surrendered"));
});

test("Companions receive persistent level-scaled HP, AC, speed, and combat stats",()=>{
  const r=makeSpatialRuntime([{name:"Brannoc"}]),p=r.state.party[0],c=r.state.fight.combat;
  assert.strictEqual(p.maxHp,25);assert.strictEqual(p.hp,25);assert.strictEqual(p.ac,12);
  assert.strictEqual(p.speed,30);assert.strictEqual(p.attackBonus,4);
  assert.strictEqual(p.damageDice,1);assert.strictEqual(p.damageSides,6);
  assert.ok(c.order.some(a=>a.id==="companion:0"));
  assert.ok(c.tacticalMap.units["companion:0"]);
});

test("Enemy selects the closest active companion and applies damage to companion HP",()=>{
  const r=makeSpatialRuntime([{name:"Brannoc"}]),s=r.state,c=s.fight.combat,m=c.tacticalMap,p=s.party[0];
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];
  s.fight.enemies=s.fight.enemies.filter(e=>e.id!=="enemy:1");
  m.units.hero.x=1;m.units.hero.y=6;m.units["companion:0"].x=1;m.units["companion:0"].y=3;
  m.units["enemy:0"].x=2;m.units["enemy:0"].y=3;
  const heroHp=s.hp,companionHp=p.hp;
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.strictEqual(s.hp,heroHp);
  assert.strictEqual(p.hp,companionHp-4);
  const attack=r.events.filter(e=>e.name==="combat:enemy_attack").pop();
  assert.strictEqual(attack.payload.targetId,"companion:0");
  assert.strictEqual(attack.payload.targetName,"Brannoc");
  assert.ok(r.events.some(e=>e.name==="combat:companion_damaged"&&e.payload.actor==="companion:0"));
});

test("A companion at zero HP remains in initiative as downed and recovers on long rest",()=>{
  const r=makeSpatialRuntime([{name:"Brannoc",hp:3}]),s=r.state,c=s.fight.combat,m=c.tacticalMap,p=s.party[0];
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];
  s.fight.enemies=s.fight.enemies.filter(e=>e.id!=="enemy:1");
  m.units.hero.x=1;m.units.hero.y=6;m.units["companion:0"].x=1;m.units["companion:0"].y=3;
  m.units["enemy:0"].x=2;m.units["enemy:0"].y=3;
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.strictEqual(p.hp,0);assert.strictEqual(p.combatStatus,"unconscious");
  assert.strictEqual(c.order.some(a=>a.id==="companion:0"),true);
  assert.strictEqual(m.units["companion:0"].kind,"downed");
  s.fight=null;
  const restored=r.rules.restoreCompanions(s);
  assert.strictEqual(restored.ok,true);assert.strictEqual(restored.count,1);
  assert.strictEqual(p.hp,p.maxHp);assert.strictEqual(p.combatStatus,"active");
});

test("Departed party slots do not shift active companion combatant IDs",()=>{
  const r=makeSpatialRuntime([{name:"Former",status:"departed"},{name:"Brannoc"}]),c=r.state.fight.combat,m=c.tacticalMap;
  assert.ok(c.order.some(a=>a.id==="companion:1"));
  assert.strictEqual(c.order.some(a=>a.id==="companion:0"),false);
  assert.ok(m.units["companion:1"]);
  assert.strictEqual(m.units["companion:0"],undefined);
});


function rangedEnemyRuntime(normalRange,longRange,enemyX){
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];
  s.fight.enemies=s.fight.enemies.filter(e=>e.id!=="enemy:1");
  s.fight.enemies[0].key="goblin";r.rules.selectTarget(s,"enemy:0");
  r.env.HC_COMBAT_DATA.FOES.goblin=["Goblin",7,15,4,1,6,2,50,normalRange,longRange,"ranged"];
  m.units.hero.x=1;m.units.hero.y=4;m.units["enemy:0"].x=enemyX;m.units["enemy:0"].y=4;
  return r;
}

test("Ranged enemy attacks within normal weapon range without closing to melee",()=>{
  const r=rangedEnemyRuntime(30,60,7),hp=r.state.hp;
  assert.strictEqual(r.rules.endPlayerTurn(r.state),true);
  const attack=r.events.filter(e=>e.name==="combat:enemy_attack").pop();
  assert.strictEqual(attack.payload.attackType,"ranged");
  assert.strictEqual(attack.payload.range,30);assert.strictEqual(attack.payload.distance,30);
  assert.strictEqual(attack.payload.disadvantage,false);
  assert.strictEqual(r.state.hp,hp-6);
  assert.strictEqual(r.events.some(e=>e.name==="combat:enemy_tactical_move"),false);
});

test("Ranged enemy attacks at long range with disadvantage",()=>{
  const r=rangedEnemyRuntime(30,60,10),hp=r.state.hp;
  assert.strictEqual(r.rules.endPlayerTurn(r.state),true);
  const attack=r.events.filter(e=>e.name==="combat:enemy_attack").pop();
  assert.strictEqual(attack.payload.attackType,"ranged");
  assert.strictEqual(attack.payload.distance,45);
  assert.strictEqual(attack.payload.disadvantage,true);
  assert.deepStrictEqual(attack.payload.rolls,[15,15]);
  assert.strictEqual(r.state.hp,hp-6);
});

test("Ranged enemy advances into normal range when target is beyond long range",()=>{
  const r=rangedEnemyRuntime(20,30,10),hp=r.state.hp;
  assert.strictEqual(r.rules.endPlayerTurn(r.state),true);
  const move=r.events.find(e=>e.name==="combat:enemy_tactical_move");
  const attack=r.events.filter(e=>e.name==="combat:enemy_attack").pop();
  assert.ok(move&&move.payload.moved);
  assert.strictEqual(attack.payload.attackType,"ranged");
  assert.ok(attack.payload.distance<=20);
  assert.strictEqual(attack.payload.disadvantage,false);
  assert.strictEqual(r.state.hp,hp-6);
});

test("Ranged enemy cannot fire through a complete wall barrier",()=>{
  const r=rangedEnemyRuntime(30,60,8),s=r.state,m=s.fight.combat.tacticalMap,hp=s.hp;
  m.units.hero.x=2;m.walls=Array.from({length:8},(_,y)=>({x:6,y}));
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.strictEqual(s.hp,hp);
  assert.strictEqual(r.events.some(e=>e.name==="combat:enemy_attack"),false);
  assert.strictEqual(r.HC.tactics.lineOfSight(s,"enemy:0","hero"),false);
});

test("Hero can spend an action and potion to revive an unconscious companion",()=>{
  const r=makeSpatialRuntime([{name:"Brannoc"}]),s=r.state,c=s.fight.combat,m=c.tacticalMap,p=s.party[0];
  s.potions=1;
  r.rules.takeCompanionDamage(s,"companion:0",p.hp,"test");
  assert.strictEqual(p.hp,0);assert.strictEqual(p.combatStatus,"unconscious");
  assert.strictEqual(m.units["companion:0"].kind,"downed");
  const html=r.env.story();
  assert.ok(html.includes('data-hc-potion-controls="1"'));
  assert.ok(html.includes('data-hc-potion-target="companion:0"'));
  const result=r.rules.useHealingPotion(s,"companion:0");
  assert.strictEqual(result.ok,true);assert.strictEqual(result.amount,6);
  assert.strictEqual(p.hp,6);assert.strictEqual(p.combatStatus,"active");
  assert.strictEqual(m.units["companion:0"].kind,"companion");
  assert.strictEqual(s.potions,0);assert.strictEqual(c.resources.action,false);
  assert.ok(r.events.some(e=>e.name==="combat:healing_potion_used"&&e.payload.target==="companion:0"));
});

test("An unconscious companion skips its turn until healed",()=>{
  const r=makeSpatialRuntime([{name:"Brannoc"}]),s=r.state,c=s.fight.combat,m=c.tacticalMap,p=s.party[0];
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete m.units["enemy:1"];
  s.fight.enemies=s.fight.enemies.filter(e=>e.id!=="enemy:1");
  r.rules.takeCompanionDamage(s,"companion:0",p.hp,"test");
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.ok(r.events.some(e=>e.name==="combat:companion_turn_skipped"&&e.payload.actor==="companion:0"));
  assert.strictEqual(r.events.some(e=>e.name==="combat:companion_attack"),false);
});

test("Healing potion rejects unavailable actions and does not consume inventory",()=>{
  const r=makeSpatialRuntime([{name:"Brannoc"}]),s=r.state,c=s.fight.combat,p=s.party[0];
  s.potions=1;c.resources.action=false;
  const result=r.rules.useHealingPotion(s,"companion:0");
  assert.strictEqual(result.ok,false);assert.strictEqual(s.potions,1);
  assert.strictEqual(p.hp,p.maxHp);
});

function configureHealingSpellRuntime(r){
  r.state.cls="Cleric";
  r.env.HC_COMBAT_DATA.SP["Cure Wounds"]=[1,"heal",1,8];
  r.env.HC_COMBAT_DATA.SP["Healing Word"]=[1,"heal",1,4];
  r.env.HC_COMBAT_DATA.LIST.Cleric="Cure Wounds,Healing Word";
  r.env.HC_COMBAT_DATA.C.Cleric=[8,0,8,16,2,[4,5],[],4];
  return r;
}

test("Cure Wounds can revive a downed companion at touch range and costs an action",()=>{
  const r=configureHealingSpellRuntime(makeSpatialRuntime([{name:"Brannoc"}])),s=r.state,c=s.fight.combat,p=s.party[0];
  r.rules.takeCompanionDamage(s,"companion:0",p.hp,"test");
  const result=r.rules.castHealingSpell(s,"Cure Wounds","companion:0");
  assert.strictEqual(result,true);assert.strictEqual(p.hp,7);assert.strictEqual(p.combatStatus,"active");
  assert.strictEqual(c.resources.action,false);assert.strictEqual(c.resources.bonusAction,true);
  assert.strictEqual(s.used[0],1);assert.strictEqual(c.tacticalMap.units["companion:0"].kind,"companion");
  assert.ok(r.events.some(e=>e.name==="combat:healing_spell_target_resolved"&&e.payload.target==="companion:0"));
});

test("Healing Word heals a companion as a bonus action and preserves the action",()=>{
  const r=configureHealingSpellRuntime(makeSpatialRuntime([{name:"Brannoc"}])),s=r.state,c=s.fight.combat,p=s.party[0];
  r.rules.takeCompanionDamage(s,"companion:0",p.hp,"test");
  const result=r.rules.castHealingSpell(s,"Healing Word","companion:0");
  assert.strictEqual(result,true);assert.strictEqual(p.hp,7);assert.strictEqual(p.combatStatus,"active");
  assert.strictEqual(c.resources.action,true);assert.strictEqual(c.resources.bonusAction,false);
  assert.strictEqual(c.bonusActionSpellCast,true);assert.strictEqual(s.used[0],1);
});

test("Healing spells reject out-of-range targets before spending actions or slots",()=>{
  const r=configureHealingSpellRuntime(makeSpatialRuntime([{name:"Brannoc"}])),s=r.state,c=s.fight.combat,p=s.party[0];
  p.hp=1;p.combatStatus="active";c.tacticalMap.units["companion:0"].x=4;c.tacticalMap.units["companion:0"].y=4;
  const result=r.rules.castHealingSpell(s,"Cure Wounds","companion:0");
  assert.strictEqual(result,false);assert.strictEqual(p.hp,1);
  assert.strictEqual(c.resources.action,true);assert.strictEqual(s.used[0],0);
});

test("Combat panel exposes only known, in-range companion healing spells",()=>{
  const r=configureHealingSpellRuntime(makeSpatialRuntime([{name:"Brannoc"}])),s=r.state,p=s.party[0];
  p.hp=1;p.combatStatus="active";
  const html=r.env.story();
  assert.ok(html.includes('data-hc-healing-spells="1"'));
  assert.ok(html.includes('data-hc-heal-spell="Cure Wounds"'));
  assert.ok(html.includes('data-hc-heal-spell="Healing Word"'));
  assert.ok(html.includes('data-hc-heal-target="companion:0"'));
});

test("Stunned hero cannot act, react, dash, or move and the condition expires after its turn",()=>{
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  m.units["enemy:0"].x=2;m.units["enemy:0"].y=4;
  assert.strictEqual(r.rules.applyCondition(s,"hero","stunned",1),true);
  assert.strictEqual(r.rules.canUse(s,"action"),false);
  assert.strictEqual(r.rules.move(s,5),false);
  assert.strictEqual(r.rules.dash(s,"hero"),false);
  assert.strictEqual(r.rules.useReaction(s,"brace"),false);
  assert.strictEqual(r.HC.tactics.moveTo(s,2,4,"hero").ok,false);
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  const enemyAttack=r.events.find(e=>e.name==="combat:enemy_attack");
  assert.ok(enemyAttack);assert.strictEqual(enemyAttack.payload.advantage,true);
  assert.strictEqual(c.conditions.hero.stunned,undefined);
});

test("Poisoned attacker rolls with disadvantage while blinded target grants advantage",()=>{
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  m.units["enemy:0"].x=2;m.units["enemy:0"].y=4;
  r.rules.applyCondition(s,"hero","poisoned",2);
  let rolls=[15,5],result=r.rules.attack(s,"enemy:0",{actorId:"hero",range:5,attackBonus:10,ac:13,damage:5,roll:()=>rolls.shift()});
  assert.strictEqual(result.disadvantage,true);assert.strictEqual(result.natural,5);
  r.rules.removeCondition(s,"hero","poisoned");r.rules.applyCondition(s,"enemy:0","blinded",2);
  rolls=[5,15];result=r.rules.attack(s,"enemy:0",{actorId:"hero",range:5,attackBonus:10,ac:13,damage:5,roll:()=>rolls.shift()});
  assert.strictEqual(result.advantage,true);assert.strictEqual(result.natural,15);
});

test("Melee attacks against paralyzed targets have advantage and critical status",()=>{
  const r=makeSpatialRuntime(),s=r.state,m=s.fight.combat.tacticalMap;
  m.units["enemy:0"].x=2;m.units["enemy:0"].y=4;
  r.rules.applyCondition(s,"enemy:0","paralyzed",2);
  const rolls=[12,8],result=r.rules.attack(s,"enemy:0",{actorId:"hero",range:5,attackBonus:10,ac:13,damage:5,roll:()=>rolls.shift()});
  assert.strictEqual(result.advantage,true);assert.strictEqual(result.critical,true);
  assert.strictEqual(result.damage,5);
});

test("Restrained and grappled combatants cannot move",()=>{
  const r=makeSpatialRuntime(),s=r.state;
  r.rules.applyCondition(s,"hero","restrained",2);
  assert.strictEqual(r.rules.move(s,5),false);
  assert.strictEqual(r.HC.tactics.moveTo(s,2,4,"hero").ok,false);
  r.rules.removeCondition(s,"hero","restrained");
  r.rules.applyCondition(s,"hero","grappled",2);
  assert.strictEqual(r.rules.move(s,5),false);
});

test("Conditions can affect companions, impose disadvantage, and expire after their turn",()=>{
  const r=makeSpatialRuntime([{name:"Brannoc"}]),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  m.units["enemy:0"].x=2;m.units["enemy:0"].y=3;
  r.rules.applyCondition(s,"companion:0","poisoned",2);
  const rolls=[15,5,15,15];let i=0;r.env.d=()=>rolls[i++]||15;
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  const attack=r.events.find(e=>e.name==="combat:companion_attack");
  assert.ok(attack);assert.strictEqual(attack.payload.disadvantage,true);
  assert.strictEqual(c.conditions["companion:0"].poisoned.rounds,1);
});

test("Incapacitated enemies skip their turns and tick condition duration",()=>{
  const r=makeSpatialRuntime(),s=r.state,c=s.fight.combat;
  c.order=c.order.filter(a=>a.id!=="enemy:1");delete c.actorResources["enemy:1"];delete c.tacticalMap.units["enemy:1"];
  s.fight.enemies=s.fight.enemies.filter(e=>e.id!=="enemy:1");
  r.rules.applyCondition(s,"enemy:0","stunned",1);
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  assert.ok(r.events.some(e=>e.name==="combat:enemy_turn_skipped"&&e.payload.actor==="enemy:0"));
  assert.strictEqual(c.conditions["enemy:0"].stunned,undefined);
});

test("Companion critical hits double damage dice against paralyzed enemies",()=>{
  const r=makeSpatialRuntime([{name:"Brannoc"}]),s=r.state,c=s.fight.combat,m=c.tacticalMap;
  m.units["enemy:0"].x=2;m.units["enemy:0"].y=3;
  r.rules.applyCondition(s,"enemy:0","paralyzed",2);
  const rolledDice=[];r.env.d=()=>15;r.env.roll=(dice)=>{rolledDice.push(dice);return dice*2;};
  assert.strictEqual(r.rules.endPlayerTurn(s),true);
  const attack=r.events.find(e=>e.name==="combat:companion_attack");
  assert.ok(attack);assert.strictEqual(attack.payload.critical,true);
  assert.strictEqual(rolledDice[0],2);
});
console.log("\nAll " + passed + " shared combat rules test(s) passed.");
