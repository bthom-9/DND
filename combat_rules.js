/* THE HOLLOW CROWN — SHARED 5E-STYLE COMBAT RULES
 * Location-independent combat lifecycle, action economy, spell resolution and death saves.
 * Loaded after the legacy UI so every encounter source uses the same rules.
 */
(function (root, factory) {
  const attach = factory();
  if (typeof module === "object" && module.exports) module.exports = attach;
  if (root && root.HC && root.document) attach(root.HC, root);
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const ENEMY_DEX = { goblin:2, wolf:2, skeleton:0, bandit:1, orc:1, ogre:-1, golem:-1, king:2 };
  const BONUS_ACTIONS = new Set(["rage", "wind", "Healing Word"]);
  const INCAPACITATING_CONDITIONS = new Set(["incapacitated","paralyzed","petrified","stunned","unconscious"]);
  const MOVEMENT_BLOCKING_CONDITIONS = new Set(["grappled","restrained","paralyzed","petrified","stunned","unconscious"]);
  const ATTACK_DISADVANTAGE_CONDITIONS = new Set(["blinded","poisoned","restrained","frightened"]);
  const ATTACK_ADVANTAGE_CONDITIONS = new Set(["blinded","restrained","paralyzed","stunned","unconscious","petrified"]);
  const REACTION_SPELLS = new Set(["Shield"]);
  const SAVE_ABILITIES = {
    "Burning Hands":1, "Thunderwave":2, "Sacred Flame":1, "Vicious Mockery":5,
    "Poison Spray":2, "Shatter":2, "Moonbeam":2, "Fireball":1,
    "Lightning Bolt":1, "Call Lightning":1, "Spirit Guardians":4
  };
  const CONCENTRATION_SPELLS = new Set(["Shield of Faith", "Moonbeam", "Call Lightning", "Spirit Guardians", "Vampiric Touch"]);
  // These instantaneous spells affect every living foe in the encounter.
  // Spatial placement is not yet represented by the current combat model.
  const AREA_SAVE_SPELLS = new Set(["Shatter", "Fireball", "Lightning Bolt"]);
  const SPELL_RANGES = Object.freeze({"Burning Hands":15,"Cure Wounds":5,"Healing Word":60,"Prayer of Healing":30,"Guiding Bolt":120,"Inflict Wounds":5,"Magic Missile":120,"Fire Bolt":120,"Eldritch Blast":120,"Produce Flame":30,"Sacred Flame":60,"Vicious Mockery":60,"Poison Spray":10,"Shatter":60,"Moonbeam":120,"Fireball":150,"Lightning Bolt":100,"Call Lightning":120,"Spirit Guardians":15,"Vampiric Touch":5});
  const mod = n => Math.floor(((Number(n) || 10) - 10) / 2);

  function attach(HC, env) {
    env = env || (typeof window !== "undefined" ? window : globalThis);
    if (!HC) return null;
    const data = env.HC_COMBAT_DATA || {};
    ["d","roll","say","save","prof","sm","check"].forEach(k => { if (typeof env[k] !== "function" && typeof data[k] === "function") env[k] = data[k]; });
    if (HC.combatRules && HC.combatRules.__sharedRules) return HC.combatRules;
    const say = t => { if (typeof env.say === "function") env.say(t); };
    const emit = (n,p) => { if (HC.bus && HC.bus.emit) HC.bus.emit(n,p); };
    const roll20 = fn => typeof fn === "function" ? fn() : (typeof env.d === "function" ? env.d(20) : Math.floor(Math.random()*20)+1);
    const state = () => env.S || null;
    const active = s => s && s.fight && s.fight.combat ? s.fight.combat : null;
    function conditionsFor(s,actorId) {
      const c=active(s);return c&&c.conditions&&(c.conditions[actorId]||(actorId==="enemy"?c.conditions.enemy:null))||{};
    }
    function hasCondition(s,actorId,names) {
      const conditions=conditionsFor(s,actorId);
      return (Array.isArray(names)?names:[names]).some(name=>!!conditions[name]);
    }
    function isIncapacitated(s,actorId) {
      if(actorId==="hero"&&Number(s&&s.hp)<=0)return true;
      if(String(actorId).startsWith("companion:")){const p=s&&s.party&&s.party[Number(String(actorId).split(":")[1])];if(!p||Number(p.hp)<=0)return true;}
      return hasCondition(s,actorId,Array.from(INCAPACITATING_CONDITIONS));
    }
    function isMovementBlocked(s,actorId) { return isIncapacitated(s,actorId)||hasCondition(s,actorId,Array.from(MOVEMENT_BLOCKING_CONDITIONS)); }
    function conditionAttackMode(s,attackerId,targetId,opts) {
      opts=opts||{};
      const attacker=conditionsFor(s,attackerId),target=conditionsFor(s,targetId),distance=Number(opts.distance)||0,ranged=!!opts.ranged;
      let advantage=Array.from(ATTACK_ADVANTAGE_CONDITIONS).some(name=>!!target[name]);
      let disadvantage=Array.from(ATTACK_DISADVANTAGE_CONDITIONS).some(name=>!!attacker[name])||!!attacker.prone;
      if(ranged&&distance<=5)disadvantage=true;
      if(target.prone){if(ranged&&distance>5)disadvantage=true;else if(!ranged&&distance<=5)advantage=true;}
      if(opts.advantage)advantage=true;if(opts.disadvantage)disadvantage=true;
      const critical=!!(!ranged&&distance<=5&&(target.paralyzed||target.unconscious));
      return {advantage:advantage&&!disadvantage,disadvantage:disadvantage&&!advantage,critical};
    }
    function targetCheck(s,targetId,range,actorId) {
      if(!HC.tactics||typeof HC.tactics.canTarget!=="function")return {ok:true,range:Number(range)||5,distance:null,cover:"none"};
      const actor=actorId||"hero",from=HC.tactics.unit(s,actor),to=HC.tactics.unit(s,targetId);
      if(!from||!to)return {ok:false,reason:"A combatant has no tactical position.",range:Number(range)||5,distance:Infinity,cover:"blocked"};
      const distance=HC.tactics.distance(s,actor,targetId),cover=HC.tactics.coverTo(s,actor,targetId),max=Number(range)||5,visible=HC.tactics.lineOfSight(s,actor,targetId);
      return {ok:distance<=max&&visible,range:max,distance,cover,reason:!visible?"The target is blocked by terrain.":distance>max?"The target is out of range.":null};
    }
    function spellTargetCheck(s,name) {
      const sp=data.SP&&data.SP[name];
      if(!sp)return {ok:true,targets:null};
      const range=SPELL_RANGES[name]||120,c=active(s);
      if(sp[1]==="heal"){
        const target=c&&c.healingTargetId||"hero";
        if(target==="hero"){
          const hp=Number(s.hp)||0,max=Number(s.max)||hp;
          return {ok:hp<max,targets:hp<max?["hero"]:[],range,reason:hp>=max?"You are already at full HP.":null};
        }
        const idx=Number(String(target).split(":")[1]),member=s.party&&s.party[idx];
        if(!member||!c||!c.order.some(a=>a.id===target)||member.status==="departed")return {ok:false,targets:[],range,reason:"That companion cannot be reached in this combat."};
        ensureCompanionVitals(s,member);
        if(Number(member.hp)>=Number(member.maxHp))return {ok:false,targets:[],range,reason:member.name+" is already at full HP."};
        const check=targetCheck(s,target,range,"hero");
        return Object.assign({targets:check.ok?[target]:[],range},check);
      }
      if(!["auto","hit","save"].includes(sp[1])||!HC.tactics)return {ok:true,targets:null};
      const area=AREA_SAVE_SPELLS.has(name);
      if(area){const targets=enemyList(s).filter(e=>!e.defeated&&Number(e.hp)>0&&targetCheck(s,e.id,range,"hero").ok);return {ok:targets.length>0,targets,range,reason:"No living enemy is within range and line of sight."};}
      const target=c&&c.targetEnemyId||s.fight&&s.fight.targetEnemyId,check=targetCheck(s,target,range,"hero");
      return Object.assign({targets:check.ok?[target]:[],range},check);
    }
    const dex = s => mod(s && s.st && s.st[1]);
    function resetResources(c,actor) {
      actor=actor||c.currentActor||"hero";const r={action:true,bonusAction:true,reaction:true,movement:30,objectInteraction:true};
      c.actorResources=c.actorResources||{};c.actorResources[actor]=r;c.resources=r;
      if(actor==="hero"){c.reactionQueued=null;c.leveledSpellCast=false;c.bonusActionSpellCast=false;}
      if(c.disengagedActors)delete c.disengagedActors[actor];
      c.turnNumber=(c.turnNumber||0)+1;return r;
    }
    function ensureCompanionVitals(s,p) {
      if(!s||!p)return p;
      const level=Math.max(1,Math.min(12,Math.floor(Number(s.lv)||1)));
      const proficiency=typeof env.prof==="function"?(Number(env.prof())||2):Math.min(4,2+Math.floor((level-1)/4));
      if(!Number.isFinite(Number(p.maxHp))||Number(p.maxHp)<=0){
        p.maxHp=10+3*level;
        if(!Number.isFinite(Number(p.hp)))p.hp=p.maxHp;
        p.combatLevel=level;
      }else{
        const prior=Math.max(1,Math.floor(Number(p.combatLevel)||level)),gain=Math.max(0,level-prior)*3;
        if(gain){p.maxHp+=gain;if(Number(p.hp)>0)p.hp+=gain;}
        p.combatLevel=level;
      }
      if(!Number.isFinite(Number(p.hp)))p.hp=p.maxHp;
      p.hp=Math.max(0,Math.min(Number(p.maxHp),Number(p.hp)));
      if(!Number.isFinite(Number(p.ac))||Number(p.ac)<=0)p.ac=12;
      if(!Number.isFinite(Number(p.speed))||Number(p.speed)<=0)p.speed=30;
      if(!Number.isFinite(Number(p.dexterity)))p.dexterity=12;
      if(!Number.isFinite(Number(p.attackBonus)))p.attackBonus=2+proficiency;
      if(!Number.isFinite(Number(p.damageDice)))p.damageDice=1;
      if(!Number.isFinite(Number(p.damageSides)))p.damageSides=6;
      if(!Number.isFinite(Number(p.damageBonus)))p.damageBonus=2;
      p.combatStatus=Number(p.hp)>0?"active":"unconscious";
      return p;
    }
    function companionActors(s,opts) {
      if(!Array.isArray(s.party)||!s.party.length)s.party=s.pal?[{name:s.pal,ok:1}]:[];
      const party=s.party;
      return party.map((p,i)=>({p,i})).filter(v=>{const p=ensureCompanionVitals(s,v.p);return p&&p.name&&p.status!=="departed"&&p.active!==false&&p.combatStatus!=="unconscious"&&Number(p.hp)>0;})
        .map(({p,i})=>({id:"companion:"+i,name:p.name,companionName:p.name,companionIndex:i,
          initiative:roll20(opts.roll)+(Number.isFinite(p.dexterity)?mod(p.dexterity):1),
          dexterity:Number.isFinite(p.dexterity)?mod(p.dexterity):1}));
    }
    function enemyList(s) {
      const F=s&&s.fight;if(!F)return [];
      if(!Array.isArray(F.enemies)||!F.enemies.length)F.enemies=[{id:"enemy:0",key:F.key,n:F.n,hp:Number(F.hp)||1,max:Number(F.max)||Number(F.hp)||1,ac:F.ac,atk:F.atk,damageDice:F.damageDice,damageSides:F.damageSides,damageBonus:F.damageBonus,win:F.win,defeated:false}];
      return F.enemies;
    }
    function selectEnemy(s,id) {
      const F=s&&s.fight,list=enemyList(s),e=id?list.find(x=>x.id===id&&!x.defeated&&Number(x.hp)>0):list.find(x=>!x.defeated&&Number(x.hp)>0);
      if(!F||!e)return null;
      F.targetEnemyId=e.id;F.key=e.key;F.n=e.n;F.hp=e.hp;F.max=e.max;F.ac=e.ac;F.atk=e.atk;F.damageDice=e.damageDice;F.damageSides=e.damageSides;F.damageBonus=e.damageBonus;
      const c=active(s);if(c){c.targetEnemyId=e.id;c.conditions=c.conditions||{};c.conditions[e.id]=c.conditions[e.id]||{};c.conditions.enemy=c.conditions[e.id];}
      return e;
    }
    function enemyAttackProfile(s,enemyId) {
      const enemy=enemyList(s).find(e=>e.id===enemyId),foe=enemy&&data.FOES&&data.FOES[enemy.key];
      const ranged=!!(foe&&foe[10]==="ranged"),normalRange=Math.max(5,Number(foe&&foe[8])||5);
      const longRange=Math.max(normalRange,Number(foe&&foe[9])||normalRange);
      return {type:ranged?"ranged":"melee",ranged,normalRange:ranged?normalRange:5,longRange:ranged?longRange:5};
    }
    function chooseEnemyTarget(s,enemyId) {
      const party=Array.isArray(s&&s.party)?s.party:[],candidates=[],profile=enemyAttackProfile(s,enemyId);
      const heroAC=typeof env.ac==="function"?(Number(env.ac())||10):10;
      const hasActiveCompanion=party.some(p=>p&&p.name&&p.status!=="departed"&&p.active!==false&&Number(p.hp)>0&&p.combatStatus!=="unconscious");
      if(Number(s.hp)>0||!hasActiveCompanion)candidates.push({id:"hero",name:s.name||"You",hp:Number(s.hp)||0,ac:heroAC,member:null});
      party.forEach((p,i)=>{
        ensureCompanionVitals(s,p);
        if(!p||!p.name||p.status==="departed"||p.active===false||p.combatStatus==="unconscious"||Number(p.hp)<=0)return;
        const id="companion:"+i;
        if(HC.tactics&&typeof HC.tactics.unit==="function"&&!HC.tactics.unit(s,id))return;
        candidates.push({id,name:p.name,hp:Number(p.hp),ac:Number(p.ac)||12,member:p});
      });
      if(HC.tactics&&typeof HC.tactics.unit==="function"&&!HC.tactics.unit(s,enemyId))return candidates[0];
      candidates.forEach(v=>{
        v.distance=HC.tactics&&typeof HC.tactics.distance==="function"?HC.tactics.distance(s,enemyId,v.id):0;
        v.visible=HC.tactics&&typeof HC.tactics.lineOfSight==="function"?HC.tactics.lineOfSight(s,enemyId,v.id):true;
        v.cover=HC.tactics&&typeof HC.tactics.coverTo==="function"?HC.tactics.coverTo(s,enemyId,v.id):"none";
        v.inReach=v.visible&&v.distance<=profile.longRange;
        v.preferredRange=v.visible&&v.distance<=profile.normalRange;
      });
      if(!candidates.length)candidates.push({id:"hero",name:s.name||"You",hp:Number(s.hp)||0,ac:heroAC,member:null,distance:0,visible:true,inReach:true,preferredRange:true});
      candidates.sort((a,b)=>(a.preferredRange?0:1)-(b.preferredRange?0:1)||(a.inReach?0:1)-(b.inReach?0:1)||(a.visible?0:1)-(b.visible?0:1)||a.distance-b.distance||a.ac-b.ac||(a.id==="hero"?-1:(b.id==="hero"?1:a.id.localeCompare(b.id))));
      const chosen=candidates[0]||null;
      if(chosen)emit("combat:enemy_target_selected",{actor:enemyId,target:chosen.id,name:chosen.name,distance:chosen.distance,visible:chosen.visible,ac:chosen.ac,attackType:profile.type,range:profile.normalRange,longRange:profile.longRange});
      return chosen;
    }
    function takeCompanionDamage(s,actorId,amount,source) {
      const idx=Number(String(actorId||"").split(":")[1]),member=s&&s.party&&s.party[idx],c=active(s);
      if(!member||!c||!Number.isFinite(idx))return {ok:false,reason:"Companion is unavailable."};
      ensureCompanionVitals(s,member);
      const damage=Math.max(0,Math.floor(Number(amount)||0)),before=Number(member.hp)||0;
      member.hp=Math.max(0,before-damage);
      member.combatStatus=member.hp>0?"active":"unconscious";
      emit("combat:companion_damaged",{actor:actorId,name:member.name,source,damage,hp:member.hp,maxHp:member.maxHp,unconscious:member.hp<=0});
      if(member.hp<=0){
        say(member.name+" falls unconscious.");
        const unit=c.tacticalMap&&c.tacticalMap.units&&c.tacticalMap.units[actorId];
        if(unit)unit.kind="downed";
      }
      return {ok:true,damage,hp:member.hp,unconscious:member.hp<=0};
    }
    function useHealingPotion(s,targetId,actionAlreadyConsumed) {
      const c=active(s),target=targetId||"hero",potionCount=Math.max(0,Number(s&&s.potions)||0);
      if(!c||c.currentActor!=="hero"||!c.resources)return {ok:false,reason:"A potion requires your action on your turn."};
      if(actionAlreadyConsumed?c.resources.action!==false:c.resources.action!==true)return {ok:false,reason:"A potion requires your action on your turn."};
      if(Number(s.hp)<=0)return {ok:false,reason:"You cannot use an item while unconscious."};
      if(potionCount<=0)return {ok:false,reason:"No healing potions remain."};
      let member=null,before=0,maxHp=0;
      if(target==="hero"){before=Number(s.hp)||0;maxHp=Number(s.max)||before;if(before>=maxHp)return {ok:false,reason:"You are already at full HP."};}
      else{
        const idx=Number(String(target).split(":")[1]);member=s.party&&s.party[idx];
        if(!member||!c.order.some(a=>a.id===target)||member.status==="departed")return {ok:false,reason:"That companion cannot be reached in this combat."};
        ensureCompanionVitals(s,member);before=Number(member.hp)||0;maxHp=Number(member.maxHp)||before;
        if(before>=maxHp)return {ok:false,reason:member.combatStatus==="unconscious"?"That companion cannot be healed.":"That companion is already at full HP."};
      }
      if(!actionAlreadyConsumed&&!consume(s,"action"))return {ok:false,reason:"Your action is unavailable."};
      const rolled=typeof env.roll==="function"?env.roll(2,4):rollDamage(2,4),healing=Math.max(1,Number(rolled)||0)+2;
      const actual=Math.min(maxHp-before,healing);
      s.potions=potionCount-1;
      if(target==="hero"){
        s.hp=Math.min(maxHp,before+healing);if(s.hp>0){s.deathSaves=null;removeCondition(s,"hero","unconscious");}
      }else{
        member.hp=Math.min(maxHp,before+healing);member.combatStatus="active";removeCondition(s,target,"unconscious");
        const unit=c.tacticalMap&&c.tacticalMap.units&&c.tacticalMap.units[target];if(unit)unit.kind="companion";
      }
      emit("combat:healing_potion_used",{actor:"hero",target,amount:actual,rolled:healing,hp:target==="hero"?s.hp:member.hp,maxHp});
      say("Healing potion restores "+actual+" HP to "+(target==="hero"?"you":member.name)+".");
      if(typeof env.save==="function")env.save();if(typeof env.draw==="function")env.draw();
      return {ok:true,target,amount:actual,hp:target==="hero"?s.hp:member.hp,maxHp};
    }
    function restoreCompanions(s) {
      if(!s||!Array.isArray(s.party)||s.fight)return {ok:false,reason:"Companions can only recover during a rest outside combat."};
      let restored=0;
      s.party.forEach(p=>{
        if(!p||!p.name||p.status==="departed")return;
        ensureCompanionVitals(s,p);p.hp=p.maxHp;p.combatStatus="active";restored++;
      });
      emit("combat:companions_restored",{count:restored});
      return {ok:true,count:restored};
    }
    function syncTarget(s) {
      const F=s&&s.fight;if(!F)return null;
      const e=enemyList(s).find(x=>x.id===F.targetEnemyId);if(!e)return null;
      ["hp","ac","atk","damageDice","damageSides","damageBonus"].forEach(k=>{if(F[k]!==undefined)e[k]=F[k];});
      return e;
    }
    function finishDefeated(s) {
      if(!s||!s.fight)return false;
      const F=s.fight,e=syncTarget(s);if(!e||Number(e.hp)>0)return false;
      e.hp=0;e.defeated=true;
      const c=active(s),actorId=e.id,name=e.n,key=e.key;
      if(c){if(c.pendingEnemyOffer&&c.pendingEnemyOffer.enemyId===actorId)c.pendingEnemyOffer=null;const at=c.order.findIndex(a=>a.id===actorId);if(at>=0){c.order.splice(at,1);delete c.actorResources[actorId];if(at<c.turnIndex)c.turnIndex--;if(c.turnIndex>=c.order.length)c.turnIndex=0;}}
      const foe=data.FOES&&data.FOES[key];if(foe&&typeof env.xp==="function")env.xp(foe[7]);
      say(name+" falls.");emit("combat:enemy_defeated",{id:actorId,key,name,remaining:enemyList(s).filter(x=>!x.defeated&&Number(x.hp)>0).length});
      const remaining=enemyList(s).filter(x=>!x.defeated&&Number(x.hp)>0);
      if(remaining.length){selectEnemy(s,remaining[0].id);return true;}
      const win=F.win;
      if(typeof win==="string"&&win.startsWith("delve:")&&HC.combat&&typeof HC.combat.resolveVictory==="function")HC.combat.resolveVictory(name+" falls.");
      else {s.fight=null;if(typeof env.roll==="function")s.gold=(Number(s.gold)||0)+env.roll(3,6);
        if(typeof env.note==="function")env.note("Defeated "+name+".");if(typeof env.d==="function"&&env.d(100)>97&&typeof env.loot==="function")env.loot();
        if(typeof env.after==="function")env.after(win);}
      return true;
    }
    function removeEnemyFromCombat(s,enemyId,outcome) {
      const F=s&&s.fight,c=active(s),enemy=enemyList(s).find(e=>e.id===enemyId&&!e.defeated);
      if(!F||!c||!enemy)return {ok:false,reason:"That enemy is no longer in combat."};
      enemy.defeated=true;enemy[outcome]=true;
      if(outcome==="surrendered"){
        s.spared=Array.isArray(s.spared)?s.spared:[];
        if(!s.spared.includes(enemy.n))s.spared.push(enemy.n);
      }
      if(c.pendingEnemyOffer&&c.pendingEnemyOffer.enemyId===enemyId)c.pendingEnemyOffer=null;
      const at=c.order.findIndex(actor=>actor.id===enemyId);
      if(at>=0){c.order.splice(at,1);if(at<=c.turnIndex)c.turnIndex--;delete c.actorResources[enemyId];}
      if(c.tacticalMap&&c.tacticalMap.units)delete c.tacticalMap.units[enemyId];
      const remaining=enemyList(s).filter(e=>!e.defeated&&Number(e.hp)>0);
      emit(outcome==="fled"?"combat:enemy_fled":"combat:enemy_surrendered",{id:enemyId,key:enemy.key,name:enemy.n,remaining:remaining.length});
      say(outcome==="fled"?enemy.n+" flees from the fight.":enemy.n+" yields and is spared.");
      if(remaining.length){selectEnemy(s,remaining[0].id);return {ok:true,remaining:remaining.length};}
      s.fight=null;
      emit("combat:ended",{key:F.key,outcome:outcome==="fled"?"enemies_escaped":"enemies_surrendered",enemy:enemy.n});
      return {ok:true,remaining:0,ended:true};
    }
    function companionAttack(s,actor) {
      const c=active(s),F=s&&s.fight,member=s&&s.party&&s.party[actor.companionIndex],r=c&&c.actorResources&&c.actorResources[actor.id],target=F&&selectEnemy(s,c.targetEnemyId||F.targetEnemyId);
      if(!c||!F||!target||!member||!r||!r.action||isIncapacitated(s,actor.id))return false;
      if(actor.companionName==="Brannoc"&&Number(s.hp)<(Number(s.max)||1)/2) {
        r.action=false;
        const amount=(typeof env.d==="function"?env.d(8):5)+2;s.hp=Math.min(Number(s.max)||s.hp,s.hp+amount);if(s.hp>0)removeCondition(s,"hero","unconscious");
        say(actor.name+" restores "+amount+" HP.");emit("combat:companion_action",{actor:actor.id,action:"heal",amount});return true;
      }
      const spatial=targetCheck(s,target.id,5,actor.id);
      if(!spatial.ok){say(spatial.reason+" Companion attacks require 5-foot reach.");emit("combat:attack_rejected",{actor:actor.id,target:target.id,reason:spatial.reason,range:5,distance:spatial.distance});return false;}
      r.action=false;
      const helped=!!(c.helpAdvantageFor&&c.helpAdvantageFor[actor.id]),prone=!!conditionsFor(s,target.id).prone;
      const mode=conditionAttackMode(s,actor.id,target.id,{distance:spatial.distance,ranged:false,advantage:helped});
      const a=roll20(),b=mode.advantage||mode.disadvantage?roll20():a,natural=mode.critical?20:mode.advantage?Math.max(a,b):mode.disadvantage?Math.min(a,b):a,bonus=Number(member.attackBonus)||3;
      const baseAC=Number(target.ac)||(data.FOES&&data.FOES[target.key]?Number(data.FOES[target.key][2]):10),coverBonus=spatial.cover==="three-quarters"?5:spatial.cover==="half"?2:0,ac=baseAC+coverBonus;
      const hit=natural===20||(natural!==1&&natural+bonus>=ac),dice=Math.max(1,Number(member.damageDice)||1),sides=Math.max(2,Number(member.damageSides)||6);
      const damage=hit?((typeof env.roll==="function"?env.roll(dice*(natural===20||mode.critical?2:1),sides):dice)+(Number(member.damageBonus)||3)):0;
      if(hit){target.hp=Math.max(0,Number(target.hp)-damage);F.hp=target.hp;}if(helped)delete c.helpAdvantageFor[actor.id];
      say(actor.name+(hit?" hits "+target.n+" for "+damage+" damage.":" misses "+target.n+"."));
      emit("combat:companion_attack",{actor:actor.id,target:target.id,rolls:mode.advantage||mode.disadvantage?[a,b]:[a],advantage:mode.advantage,disadvantage:mode.disadvantage,critical:mode.critical,source:helped?"help":(prone?"prone_target":"condition"),cover:spatial.cover,coverBonus,baseAC,ac,hit,damage});
      finishDefeated(s);return true;
    }
    function advanceActor(c) {
      c.turnIndex=(Number(c.turnIndex)||0)+1;if(c.turnIndex>=c.order.length){c.turnIndex=0;c.round++;}
      c.currentActor=c.order[c.turnIndex].id;resetResources(c,c.currentActor);return c.currentActor;
    }
    function runNonHeroActors(s,enemyTurn) {
      const c=active(s);let guard=0;
      while(c&&s.fight&&c.currentActor!=="hero"&&guard++<c.order.length+1) {
        const actor=c.order[c.turnIndex];
        if(actor.id.indexOf("companion:")===0){
          const member=s.party&&s.party[actor.companionIndex];
          if(member&&Number(member.hp)>0&&member.combatStatus!=="unconscious"&&!isIncapacitated(s,actor.id))companionAttack(s,actor);
          else emit("combat:companion_turn_skipped",{actor:actor.id,reason:!member||Number(member.hp)<=0||member.combatStatus==="unconscious"?"unconscious":"incapacitated"});
          tickConditions(s,actor.id);
        }
        else if(actor.id.indexOf("enemy:")===0&&typeof enemyTurn==="function"){selectEnemy(s,actor.id);enemyTurn(c);syncTarget(s);}
        if(!s.fight)return true;advanceActor(c);
      }
      if(s.fight&&c.currentActor==="hero"){tickConditions(s,"hero");s.fight.round=c.round;emit("combat:turn_started",{actor:"hero",round:c.round,resources:Object.assign({},c.resources)});}
      return true;
    }
    function start(s, opts) {
      if (!s || !s.fight) return null;
      opts = opts || {};
      const key=opts.enemyKey||s.fight.key||"enemy",foes=enemyList(s);
      const hero={id:"hero",name:s.name||"You",initiative:roll20(opts.roll)+dex(s),dexterity:dex(s)},companions=companionActors(s,opts);
      const enemies=foes.map((e,i)=>{e.id=e.id||"enemy:"+i;e.key=e.key||key;e.n=e.n||e.name||key;e.max=Number(e.max)||Number(e.hp)||1;e.defeated=!!e.defeated;const edex=Number.isFinite(opts.enemyDex)?opts.enemyDex:(Number.isFinite(e.dexterity)?mod(e.dexterity):(ENEMY_DEX[e.key]||0));return {id:e.id,name:e.n,initiative:roll20(opts.roll)+edex,dexterity:edex};}).filter((a,i)=>!foes[i].defeated&&Number(foes[i].hp)>0);
      const order=[hero,...companions,...enemies].sort((a,b)=>b.initiative-a.initiative||b.dexterity-a.dexterity||(a.id==="hero"?-1:(b.id==="hero"?1:a.id.localeCompare(b.id))));
      const c = {
        version:2,round:1,turnNumber:0,order:order,turnIndex:0,currentActor:order[0].id,
        resources:null,actorResources:{},helpAdvantageFor:{},reactionQueued:null,pendingOpportunityAttack:null,disengagedActors:{},
        location:(function(){
          const underground=!!(s.core && s.core.delve && s.core.delve.active);
          const detail=underground && HC.delve && HC.delve.currentLocationLabel ? HC.delve.currentLocationLabel(s) : null;
          const resolved=HC.location && typeof HC.location.current==="function"
            ? HC.location.current(s,detail)
            : {type:underground?"dungeon":"surface",label:underground?"Dungeon":(s.at||null)};
          // Keep the established combat-location contract stable for existing consumers.
          return {type:resolved.type,place:resolved.label};
        })(),
        concentration:null,conditions:{hero:{}},targetEnemyId:(foes.find(e=>!e.defeated&&Number(e.hp)>0)||{}).id||null,
        startedAt:Number(s.time && s.time.elapsed) || 0
      };
      s.fight.combat=c;selectEnemy(s,c.targetEnemyId);if(HC.tactics&&typeof HC.tactics.initialize==="function")HC.tactics.initialize(s);
      c.order.forEach(actor=>{c.actorResources[actor.id]={action:true,bonusAction:true,reaction:true,movement:30,objectInteraction:true};});
      c.resources=c.actorResources[c.currentActor];resetResources(c,c.currentActor);
      s.fight.round = 1;
      emit("combat:started",{key:s.fight.key,round:1,initiative:order.map(a=>({id:a.id,initiative:a.initiative})),location:Object.assign({},c.location)});
      return c;
    }
    function canUse(s,r) { const c=active(s); return !!(c && c.currentActor==="hero" && !isIncapacitated(s,"hero") && c.resources && c.resources[r]===true); }
    function consume(s,r) {
      const c=active(s);
      if (!canUse(s,r)) return false;
      c.resources[r]=false;
      emit("combat:resource_used",{resource:r,round:c.round,actor:"hero"});
      return true;
    }
    function move(s,feet) {
      const c=active(s), amount=Math.floor(Number(feet)||0);
      if (!c || c.currentActor!=="hero" || isMovementBlocked(s,"hero") || isIncapacitated(s,"hero") || amount<=0 || amount>c.resources.movement) return false;
      c.resources.movement-=amount;
      emit("combat:movement",{feet:amount,remaining:c.resources.movement,round:c.round});
      return true;
    }
    function movementSpeed(s,actor) {
      if(actor==="hero")return Math.max(5,Math.floor(Number(s&&s.speed)||30));
      if(String(actor).indexOf("companion:")===0){const p=s&&s.party&&s.party[Number(String(actor).split(":")[1])];return Math.max(5,Math.floor(Number(p&&p.speed)||30));}
      const e=enemyList(s).find(v=>v.id===actor);return Math.max(5,Math.floor(Number(e&&e.speed)||30));
    }
    function dash(s,actorId) {
      const c=active(s),actor=actorId||"hero",r=c&&c.actorResources&&c.actorResources[actor];
      if(!c||c.currentActor!==actor||!r||r.action!==true||c.pendingOpportunityAttack||isIncapacitated(s,actor)||isMovementBlocked(s,actor))return false;
      const extra=movementSpeed(s,actor);r.action=false;r.movement=Math.max(0,Number(r.movement)||0)+extra;
      emit("combat:dash",{actor,extraMovement:extra,remainingMovement:r.movement,round:c.round});
      say((actor==="hero"?"You":actor)+" takes the Dash action and gains "+extra+" ft of movement.");
      if(typeof env.save==="function")env.save();if(typeof env.draw==="function")env.draw();
      return {ok:true,extraMovement:extra,remainingMovement:r.movement};
    }
    function interact(s) { return consume(s,"objectInteraction"); }
    function useReaction(s,kind) {
      const c=active(s);
      if (!canUse(s,"reaction") || c.reactionQueued || c.pendingOpportunityAttack) return false;
      c.resources.reaction=false;c.reactionQueued=kind || "brace";
      emit("combat:reaction_readied",{kind:c.reactionQueued,round:c.round});return true;
    }
    function disengage(s,actorId) {
      const c=active(s),actor=actorId||"hero",r=c&&c.actorResources&&c.actorResources[actor];
      if(!c||c.currentActor!==actor||!r||!r.action||c.pendingOpportunityAttack||isIncapacitated(s,actor))return false;
      r.action=false;c.disengagedActors=c.disengagedActors||{};c.disengagedActors[actor]=true;
      emit("combat:disengage",{actor,round:c.round});say((actor==="hero"?"You":actor)+" takes the Disengage action.");return true;
    }
    function resolveOpportunityAttack(s,accept) {
      const c=active(s),pending=c&&c.pendingOpportunityAttack;
      if(!c||!pending||pending.reactorId!=="hero")return false;
      c.pendingOpportunityAttack=null;
      if(!accept){emit("combat:opportunity_attack_declined",{reactor:"hero",mover:pending.moverId,round:c.round});if(typeof env.draw==="function")env.draw();return {ok:true,declined:true};}
      const resource=c.actorResources&&c.actorResources.hero,unit=HC.tactics&&HC.tactics.unit(s,pending.moverId);
      if(!resource||resource.reaction!==true||!unit||typeof env.hit!=="function")return {ok:false,reason:"Your reaction or target is no longer available."};
      const original={x:unit.x,y:unit.y},previous=c.targetEnemyId||s.fight.targetEnemyId;
      resource.reaction=false;c.reactionQueued=null;unit.x=pending.from.x;unit.y=pending.from.y;selectEnemy(s,pending.moverId);
      let result;
      try {const cls=data.C&&data.C[s.cls],die=cls?cls[2]:8,bonus=cls&&typeof env.sm==="function"?env.sm(cls[1]):0;result=env.hit(die,bonus,"Opportunity Attack");}
      finally {
        const current=HC.tactics.unit(s,pending.moverId);if(current){current.x=original.x;current.y=original.y;}
        if(s.fight&&previous)selectEnemy(s,previous);
      }
      emit("combat:opportunity_attack",{reactor:"hero",mover:pending.moverId,hit:result!==false,round:c.round});
      if(typeof env.save==="function")env.save();if(typeof env.draw==="function")env.draw();
      return {ok:true,hit:result!==false};
    }
    function applyCondition(s,target,name,rounds,data) {
      const c=active(s);
      if(!c||!name)return false;
      const key=target==="enemy"?(c.targetEnemyId||"enemy"):target;
      const valid=key==="hero"||String(key).startsWith("enemy:")||(/^companion:\d+$/.test(String(key))&&s.party&&s.party[Number(String(key).split(":")[1])]);
      if(!valid)return false;
      c.conditions[key]=c.conditions[key]||{};
      c.conditions[key][name]={rounds:Math.max(1,Math.floor(Number(rounds)||1)),data:data||null};
      if(String(key).startsWith("enemy:"))c.conditions.enemy=c.conditions[key];
      if(String(key).startsWith("companion:")&&name==="unconscious"){const p=s.party[Number(String(key).split(":")[1])];if(p)p.combatStatus="unconscious";}
      if(key==="hero"&&INCAPACITATING_CONDITIONS.has(name))endConcentration(s,"incapacitated");
      emit("combat:condition_applied",{target:key,condition:name,rounds:c.conditions[key][name].rounds});
      return true;
    }
    function removeCondition(s,target,name) {
      const c=active(s);
      const key=target==="enemy"?(c&&c.targetEnemyId)||"enemy":target;
      if(!c||!c.conditions[key]||!c.conditions[key][name])return false;
      delete c.conditions[key][name];
      if(name==="unconscious"&&String(key).startsWith("companion:")){const p=s.party&&s.party[Number(String(key).split(":")[1])];if(p&&Number(p.hp)>0)p.combatStatus="active";}
      emit("combat:condition_removed",{target:key,condition:name});
      return true;
    }
    function tickConditions(s,target) {
      const c=active(s),expired=[],key=target==="enemy"?(c&&c.targetEnemyId)||"enemy":target;
      if(!c||!c.conditions[key])return expired;
      Object.keys(c.conditions[key]).forEach(name=>{
        c.conditions[key][name].rounds--;
        if(c.conditions[key][name].rounds<=0){delete c.conditions[key][name];expired.push(name);}
      });
      if(String(key).startsWith("enemy:"))c.conditions.enemy=c.conditions[key];
      if(expired.includes("unconscious")&&String(key).startsWith("companion:")){const p=s.party&&s.party[Number(String(key).split(":")[1])];if(p&&Number(p.hp)>0)p.combatStatus="active";}
      expired.forEach(name=>emit("combat:condition_expired",{target:key,condition:name}));
      return expired;
    }
    function endConcentration(s,reason) {
      const c=active(s);if(!c||!c.concentration)return false;
      const spell=c.concentration;c.concentration=null;
      emit("combat:concentration_ended",{spell,reason:reason||"ended"});
      say(spell+" concentration ends"+(reason==="replaced"?" as you begin concentrating on another spell.":"."));
      return true;
    }
    function startConcentration(s,spell) {
      const c=active(s);if(!c||!CONCENTRATION_SPELLS.has(spell))return false;
      if(c.concentration===spell)return true;
      if(c.concentration)endConcentration(s,"replaced");
      c.concentration=spell;emit("combat:concentration_started",{spell});
      say("You begin concentrating on "+spell+".");return true;
    }
    function checkConcentration(s,damage,opts) {
      opts=opts||{};const c=active(s),amount=Math.max(0,Number(damage)||0);
      if(!c||!c.concentration||amount<=0)return {checked:false,success:null,dc:null};
      const incapacitated=c.conditions.hero&&["incapacitated","paralyzed","petrified","stunned","unconscious"].some(n=>!!c.conditions.hero[n]);
      if(Number(s.hp)<=0||incapacitated) {
        const spell=c.concentration;endConcentration(s,Number(s.hp)<=0?"unconscious":"incapacitated");
        return {checked:false,success:false,dc:null,spell,reason:"incapacitated"};
      }
      const dc=Math.max(10,Math.floor(amount/2)),saves=data.C&&data.C[s.cls]&&data.C[s.cls][5];
      const proficient=Array.isArray(saves)&&saves.includes(2);
      const proficiency=proficient&&typeof env.prof==="function"?(Number(env.prof())||0):0;
      const natural=roll20(opts.roll),total=natural+mod(s.st&&s.st[2])+proficiency,success=total>=dc;
      emit("combat:concentration_save",{spell:c.concentration,damage:amount,dc,natural,total,proficiency,success});
      if(!success)endConcentration(s,"failed_save");
      else say("Concentration holds: "+total+" vs DC "+dc+".");
      return {checked:true,success,dc,natural,total,proficiency};
    }
    function takeDamage(s,amount,source) {
      const damage=Math.max(0,Number(amount)||0);if(!s||damage<=0)return 0;
      s.hp=Number(s.hp||0)-damage;checkConcentration(s,damage);
      if(s.hp<=0){const c=active(s);if(c){c.conditions=c.conditions||{};c.conditions.hero=c.conditions.hero||{};c.conditions.hero.unconscious={rounds:999,data:null};}}
      emit("combat:damage_taken",{amount:damage,source:source||"unknown",hp:s.hp});
      return damage;
    }
    function endTurn(s,enemyTurn) {
      const c=active(s);if(!c||c.currentActor!=="hero")return false;advanceActor(c);return runNonHeroActors(s,enemyTurn);
    }
    function enemyOpportunityAttack(s,enemyId) {
      const c=active(s),enemy=enemyList(s).find(e=>e.id===enemyId&&!e.defeated&&Number(e.hp)>0),resource=c&&c.actorResources&&c.actorResources[enemyId];
      if(!c||!enemy||!resource||resource.reaction!==true)return false;
      if(isIncapacitated(s,enemyId))return false;
      resource.reaction=false;
      const foe=data.FOES&&data.FOES[enemy.key],bonus=foe?Number(foe[3])||0:Number(enemy.atk)||0;
      const mode=conditionAttackMode(s,enemyId,"hero",{distance:5,ranged:false,disadvantage:!!c.dodgeDisadvantage});
      const first=roll20(),second=mode.advantage||mode.disadvantage?roll20():first,natural=mode.advantage?Math.max(first,second):mode.disadvantage?Math.min(first,second):first;
      c.dodgeDisadvantage=false;
      const heroAC=typeof env.ac==="function"?(Number(env.ac())||10):10,hit=natural===20||(natural!==1&&natural+bonus>=heroAC);
      let damage=0;
      if(hit){const dice=Math.max(1,foe?Number(foe[4])||1:Number(enemy.damageDice)||1)*(natural===20||mode.critical?2:1),sides=Math.max(2,foe?Number(foe[5])||6:Number(enemy.damageSides)||6),extra=foe?Number(foe[6])||0:Number(enemy.damageBonus)||0;damage=(typeof env.roll==="function"?env.roll(dice,sides):dice)+extra;if(s.rage)damage=Math.floor(damage/2);takeDamage(s,damage,"opportunity:"+enemy.key);if(Number(s.hp)<=0&&typeof env.dying==="function")env.dying();}
      emit("combat:enemy_opportunity_attack",{actor:enemyId,rolls:mode.advantage||mode.disadvantage?[first,second]:[first],advantage:mode.advantage,disadvantage:mode.disadvantage,critical:mode.critical,attackBonus:bonus,heroAC,hit,damage});
      say(enemy.n+(hit?" strikes you as you retreat for "+damage+" damage.":" misses its opportunity attack."));
      return {hit,damage};
    }
    const FOE_ABILITIES = {
      goblin:{str:8,dex:14}, wolf:{str:12,dex:15}, skeleton:{str:10,dex:14},
      bandit:{str:11,dex:12}, orc:{str:16,dex:12}, ogre:{str:19,dex:8},
      golem:{str:18,dex:9}, king:{str:16,dex:14}
    };
    const FOE_PASSIVE_PERCEPTION = {goblin:9,wolf:13,skeleton:9,bandit:10,orc:10,ogre:8,golem:10,king:12};
    const SKILL_PROFICIENCIES = {
      Barbarian:["Athletics"], Bard:["Performance","Persuasion","Deception"],
      Cleric:["Religion","Medicine"], Druid:["Nature","Animal Handling"],
      Fighter:["Athletics","Perception"], Monk:["Acrobatics","Stealth"],
      Paladin:["Persuasion","Religion"], Ranger:["Survival","Perception","Stealth"],
      Rogue:["Stealth","Sleight of Hand","Deception","Investigation"],
      Sorcerer:["Arcana","Intimidation"], Warlock:["Arcana","Deception"],
      Wizard:["Arcana","History"]
    };
    function playerSkillBonus(s, skill) {
      const proficient = Array.isArray(s.skills) ? s.skills.includes(skill)
        : (SKILL_PROFICIENCIES[s.cls] || []).includes(skill);
      const prof = proficient && typeof env.prof === "function" ? Number(env.prof()) || 0 : 0;
      return mod(s.st && s.st[skill === "Athletics" ? 0 : 1]) + prof;
    }
    function foeSkillBonus(s, skill) {
      const key=s.fight && s.fight.key, stats=FOE_ABILITIES[key] || {str:10,dex:10};
      return mod(skill === "Athletics" ? stats.str : stats.dex) + 2;
    }
    function opposedCheck(s, skill, opts) {
      opts=opts||{};
      const defenderSkill=opts.defenderSkill || "Athletics";
      const heroRoll=roll20(opts.roll), foeRoll=roll20(opts.defenderRoll);
      const heroTotal=heroRoll+playerSkillBonus(s,skill);
      const foeTotal=foeRoll+foeSkillBonus(s,defenderSkill);
      return {heroRoll,heroTotal,foeRoll,foeTotal,success:heroTotal>foeTotal,defenderSkill};
    }
    const rules = {
      __sharedRules:true, BONUS_ACTIONS, SAVE_ABILITIES, CONCENTRATION_SPELLS, abilityMod:mod,
      start,current:active,canUse,consume,useReaction,disengage,dash,resolveOpportunityAttack,move,interact,applyCondition,removeCondition,tickConditions,endTurn,
      startConcentration,endConcentration,checkConcentration,takeDamage,takeCompanionDamage,restoreCompanions,useHealingPotion,
      selectTarget(s,id){const e=selectEnemy(s,id);if(!e)return false;emit("combat:target_selected",{target:e.id,name:e.n});return e;},
      castHealingSpell(s,name,targetId){
        const c=active(s),sp=data.SP&&data.SP[name];
        if(!c||!sp||sp[1]!=="heal"||Number(s.hp)<=0)return false;
        const previous=c.healingTargetId;c.healingTargetId=targetId||"hero";
        let result=false;
        try{result=typeof env.cast==="function"?env.cast(name):false;}
        finally{if(previous===undefined)delete c.healingTargetId;else c.healingTargetId=previous;}
        if(result){if(typeof env.save==="function")env.save();if(typeof env.draw==="function")env.draw();}
        return result;
      },
      resolveEnemyOffer(s,accept){
        const c=active(s),offer=c&&c.pendingEnemyOffer;
        if(!c||!offer)return {ok:false,reason:"There is no enemy offer to resolve."};
        const enemy=enemyList(s).find(e=>e.id===offer.enemyId&&!e.defeated&&Number(e.hp)>0);
        c.pendingEnemyOffer=null;
        if(!enemy)return {ok:false,reason:"The enemy is no longer available."};
        if(!accept){
          c.enemyOffersDeclined=c.enemyOffersDeclined||{};c.enemyOffersDeclined[offer.enemyId]=true;
          emit("combat:enemy_offer_declined",{enemy:offer.enemyId,round:c.round});
          say("You reject "+enemy.n+"'s offer. It will continue fighting.");
          if(typeof env.save==="function")env.save();if(typeof env.draw==="function")env.draw();
          return {ok:true,accepted:false};
        }
        const result=removeEnemyFromCombat(s,offer.enemyId,"surrendered");
        if(typeof env.save==="function")env.save();if(typeof env.draw==="function")env.draw();
        return Object.assign({accepted:true},result);
      },
      enemies(s){return enemyList(s).map(e=>Object.assign({},e));},
      beginEncounter(s, opts) {
        opts=opts||{};
        if (opts.enemyStats && data.FOES && opts.enemyKey) data.FOES[opts.enemyKey]=opts.enemyStats;
        const c=start(s,opts);
        if(!c)return null;
        const initialTarget=c.targetEnemyId;
        if(c.currentActor!=="hero")runNonHeroActors(s,()=>{executingEnemy=true;try{if(typeof env.enemy==="function")env.enemy();}finally{executingEnemy=false;}});
        if(s.fight&&initialTarget)selectEnemy(s,initialTarget);
        if(s.fight&&c.currentActor==="hero"){c.deathSaveRolled=false;s.fight.round=c.round;emit("combat:turn_started",{actor:"hero",round:c.round,resources:Object.assign({},c.resources)});}
        if (typeof env.save==="function") env.save();
        if (typeof env.draw==="function") env.draw();
        return c;
      },
      beginHeroTurn(s) {
        const c=active(s);if(!c)return false;const i=c.order.findIndex(a=>a.id==="hero");if(i<0)return false;
        c.turnIndex=i;c.currentActor="hero";resetResources(c,"hero");tickConditions(s,"hero");return true;
      },
      help(s,helperId,targetId) {
        const c=active(s);if(!c||c.currentActor!==helperId||helperId===targetId)return false;
        if(!c.order.some(a=>a.id===helperId)||!c.order.some(a=>a.id===targetId))return false;
        const r=c.actorResources&&c.actorResources[helperId];if(!r||!r.action)return false;
        r.action=false;c.helpAdvantageFor=c.helpAdvantageFor||{};c.helpAdvantageFor[targetId]=true;
        emit("combat:help",{helper:helperId,target:targetId,round:c.round});return true;
      },
      attack(s,target,opts) {
        const c=active(s);if(!c||!(target==="enemy"||String(target).startsWith("enemy:")))return {ok:false,reason:"Invalid target."};
        const e=selectEnemy(s,target==="enemy"?c.targetEnemyId:target);if(!e)return {ok:false,reason:"Target is defeated."};
        opts=opts||{};const range=Number.isFinite(Number(opts.range))?Number(opts.range):(opts.type==="ranged"?60:5);
        const actor=opts.actorId||"hero",spatial=targetCheck(s,e.id,range,actor);
        if(isIncapacitated(s,actor))return {ok:false,reason:"The attacker is incapacitated."};
        if(!spatial.ok){emit("combat:attack_rejected",{actor,target:e.id,range,distance:spatial.distance,reason:spatial.reason});return {ok:false,reason:spatial.reason,range,distance:spatial.distance};}
        const mode=conditionAttackMode(s,actor,e.id,{ranged:opts.type==="ranged",distance:spatial.distance,advantage:!!opts.advantage,disadvantage:!!opts.disadvantage});
        const first=roll20(opts.roll),second=mode.advantage||mode.disadvantage?roll20(opts.roll):first,natural=mode.advantage?Math.max(first,second):mode.disadvantage?Math.min(first,second):first;
        const total=natural+(Number(opts.attackBonus)||0),baseAC=Number(opts.ac)||Number(e.ac)||10,coverBonus=spatial.cover==="three-quarters"?5:spatial.cover==="half"?2:0,ac=baseAC+coverBonus;
        const critical=natural===20||mode.critical,hit=natural===20||(natural!==1&&total>=ac),damage=hit?Math.max(0,Number(opts.damage)||0)*(critical?2:1):0;
        if(hit){e.hp=Math.max(0,e.hp-damage);s.fight.hp=e.hp;finishDefeated(s);}
        return {ok:true,target:e.id,natural,total,hit,critical,advantage:mode.advantage,disadvantage:mode.disadvantage,damage,range,distance:spatial.distance,cover:spatial.cover,coverBonus,baseAC,ac};
      },
      savingThrow(s,index,dc,opts) {
        opts=opts||{}; const natural=roll20(opts.roll);
        const total=natural+mod(s && s.st && s.st[index])+(Number(opts.proficiency)||0);
        return {natural,total,dc:Number(dc)||10,success:total>=(Number(dc)||10)};
      }
    };
    HC.combatRules=rules;
    if(HC.tactics&&typeof HC.tactics.moveTo==="function"&&!HC.tactics.__opportunityWrapped){
      const tacticalMove=HC.tactics.moveTo;
      HC.tactics.moveTo=function(s,x,y,actorId){
        const c=active(s),actor=actorId||"hero";
        if(c&&c.pendingOpportunityAttack)return {ok:false,reason:"Resolve the pending opportunity attack first."};
        if(c&&(isIncapacitated(s,actor)||isMovementBlocked(s,actor)))return {ok:false,reason:isIncapacitated(s,actor)?"This combatant is incapacitated and cannot move.":"This combatant's movement is restricted by a condition."};
        const mover=HC.tactics.unit(s,actor),before=mover?{x:mover.x,y:mover.y}:null;
        const threatened=actor.indexOf("enemy:")===0&&mover&&HC.tactics.unit(s,"hero")&&HC.tactics.distance(s,"hero",actor)<=5;
        const heroThreats=actor==="hero"&&mover?c.order.filter(a=>a.id.indexOf("enemy:")===0&&HC.tactics.unit(s,a.id)&&HC.tactics.distance(s,a.id,"hero")<=5).map(a=>a.id):[];
        const moved=tacticalMove(s,x,y,actorId);
        if(!moved||!moved.ok||!before||!s.fight||!s.fight.combat)return moved;
        const live=active(s),after=HC.tactics.unit(s,actor),hero=HC.tactics.unit(s,"hero");
        if(threatened){
          const leftReach=after&&hero&&HC.tactics.distance(s,"hero",actor)>5;
          const conditions=live.conditions&&live.conditions.hero||{};
          const incapacitated=["incapacitated","paralyzed","petrified","stunned","unconscious"].some(k=>conditions[k]);
          const heroResource=live.actorResources&&live.actorResources.hero;
          if(leftReach&&!(live.disengagedActors&&live.disengagedActors[actor])&&heroResource&&heroResource.reaction===true&&!incapacitated){
            live.pendingOpportunityAttack={reactorId:"hero",moverId:actor,name:(live.order.find(a=>a.id===actor)||{}).name||s.fight.n||"the enemy",from:before,to:{x:after.x,y:after.y}};
            emit("combat:opportunity_attack_pending",{reactor:"hero",mover:actor,name:live.pendingOpportunityAttack.name,round:live.round});
            if(typeof env.draw==="function")env.draw();
          }
        }
        if(actor==="hero"&&!(live.disengagedActors&&live.disengagedActors.hero)){
          heroThreats.forEach(enemyId=>{if(s.fight&&HC.tactics.distance(s,enemyId,"hero")>5)enemyOpportunityAttack(s,enemyId);});
        }
        return moved;
      };
      HC.tactics.moveTo.__opportunityWrapped=true;
    }
    if (!env.document || env.__hcCombatRulesWired) return rules;
    env.__hcCombatRulesWired=true;

    let executingEnemy=false;
    const legacyEnemy=env.enemy;
    env.enemy=function() {
      if (!executingEnemy || !env.S || !env.S.fight) return;
      const s=env.S,c=active(s),F=s.fight;
      if(!c){const result=typeof legacyEnemy==="function"?legacyEnemy():undefined;executingEnemy=false;return result;}
      const actor=c.order[c.turnIndex],target=selectEnemy(s,actor&&actor.id&&actor.id.indexOf("enemy:")===0?actor.id:c.targetEnemyId);
      if(!target){executingEnemy=false;return;}
      const actorId=actor&&actor.id||"enemy:0";
      if(isIncapacitated(s,actorId)){emit("combat:enemy_turn_skipped",{actor:actorId,reason:"incapacitated"});tickConditions(s,actorId);executingEnemy=false;return;}
      const combatTarget=chooseEnemyTarget(s,actorId);
      if(!combatTarget){executingEnemy=false;return;}
      const queued=c.reactionQueued,boost=queued==="shield"?5:(queued==="brace"?2:0);
      const grappledAtTurnStart=!!(c.conditions[actorId]&&c.conditions[actorId].grappled||c.conditions.enemy&&c.conditions.enemy.grappled);
      const boostApplied=!!boost&&!grappledAtTurnStart&&combatTarget.id==="hero";
      let enemyAttacked=false;
      if (boostApplied) s.buff=(Number(s.buff)||0)+boost;
      if (queued==="readied-attack" && F.hp>0 && typeof env.hit==="function" && data.C && data.C[s.cls]) {
        c.reactionQueued=null;
        env.hit(data.C[s.cls][2],env.sm(data.C[s.cls][1]),"Readied attack");
        say("Your readied attack triggers as the enemy acts.");
      }
      const round=c.round; F.round=round-1;
      try {
        // A grappled foe may spend its turn trying to escape the opposed check.
        const grapple=c.conditions.enemy && c.conditions.enemy.grappled;
        if (grapple) {
          const stats=FOE_ABILITIES[F.key] || {str:10,dex:10};
          const escapeBonus=Math.max(mod(stats.str),mod(stats.dex))+2;
          const escapeRoll=roll20(), escapeTotal=escapeRoll+escapeBonus;
          const escaped=escapeTotal>=Number(grapple.data && grapple.data.escapeDC || 10);
          if (escaped) {
            removeCondition(s,"enemy","grappled");
            say(F.n+" breaks free of your grapple.");
          } else say(F.n+" struggles against your hold but remains grappled.");
          emit("combat:enemy_action",{action:"escape_grapple",roll:escapeRoll,total:escapeTotal,dc:Number(grapple.data && grapple.data.escapeDC || 10),success:escaped});
        }
        // A grappled foe spends its action attempting to escape; it cannot also attack.
        if (!grapple) {
        // Melee foes close to five feet. Ranged foes use normal/long weapon ranges,
        // but reposition around blocked lines of sight rather than firing through walls.
        const profile=enemyAttackProfile(s,actorId);
        let canAttackFromHere=true;
        if(HC.tactics&&typeof HC.tactics.unit==="function"&&HC.tactics.unit(s,actorId)&&HC.tactics.unit(s,combatTarget.id)){
          let distance=HC.tactics.distance(s,actorId,combatTarget.id),visible=HC.tactics.lineOfSight(s,actorId,combatTarget.id);
          if(distance>profile.longRange||!visible){
            const approachRange=profile.ranged&&visible?profile.normalRange:5;
            const movement=HC.tactics.approach(s,actorId,combatTarget.id,approachRange);
            distance=HC.tactics.distance(s,actorId,combatTarget.id);visible=HC.tactics.lineOfSight(s,actorId,combatTarget.id);
            canAttackFromHere=distance<=profile.longRange&&visible;
            emit("combat:enemy_tactical_move",{actor:actorId,target:combatTarget.id,targetName:combatTarget.name,moved:!!(movement&&movement.ok&&movement.moved),distance,visible,attackType:profile.type,range:profile.normalRange,longRange:profile.longRange,remainingMovement:c.actorResources&&c.actorResources[actorId]?c.actorResources[actorId].movement:0,reason:movement&&movement.reason||null});
            if(!canAttackFromHere)say(F.n+" repositions toward "+combatTarget.name+" but cannot get a clear attack.");
          }
        }
        const aiState={key:F.key,name:F.n,hp:Number(target.hp)||0,maxHp:Number(target.max)||Number(F.max)||Number(target.hp)||1,round:c.round};
        const decision=HC.combat&&typeof HC.combat.evaluateAI==="function"
          ? HC.combat.evaluateAI(aiState) : {action:"attack"};
        if(decision.action==="flee"){
          removeEnemyFromCombat(s,actorId,"fled");
          return;
        }
        c.enemyOffersDeclined=c.enemyOffersDeclined||{};
        if(decision.action==="offer_terms"&&!c.enemyOffersDeclined[actorId]&&!c.pendingEnemyOffer){
          c.pendingEnemyOffer={enemyId:actorId,name:target.n,key:target.key,round:c.round,text:decision.text||target.n+" offers terms."};
          emit("combat:enemy_offer_terms",Object.assign({},c.pendingEnemyOffer));
          say(c.pendingEnemyOffer.text);
          tickConditions(s,target.id);
          return;
        }
        c.enemyHeavyBlowReady=c.enemyHeavyBlowReady||{};
        c.enemyPhases=c.enemyPhases||{};
        if(decision.action==="heavy_blow"&&!c.enemyHeavyBlowReady[actorId]){
          c.enemyHeavyBlowReady[actorId]=true;
          emit("combat:enemy_intent",{actor:actorId,action:"heavy_blow",round:c.round,text:decision.text||null});
          say(decision.text||F.n+" prepares a crushing blow.");
        }
        if(decision.action==="phase_two"&&c.enemyPhases[actorId]!==2){
          c.enemyPhases[actorId]=2;
          emit("combat:enemy_phase_changed",{actor:actorId,phase:2,round:c.round,hp:aiState.hp,maxHp:aiState.maxHp});
          say(decision.text||F.n+" changes tactics.");
        }
        const phaseTwo=c.enemyPhases[actorId]===2,heavyBlow=!!c.enemyHeavyBlowReady[actorId];
        if(canAttackFromHere&&decision.action!=="heavy_blow"){
          // Resolve both surface and delve foes through the shared attack path.
          // Dodge imposes disadvantage on the next enemy attack (two d20, lower kept).
          const foe=data.FOES && data.FOES[F.key];
          const dodging=!!c.dodgeDisadvantage;
          const enemyConditions=c.conditions[actorId]||c.conditions.enemy||{},targetConditions=c.conditions[combatTarget.id]||{};
          const hiddenTarget=!!targetConditions.hidden;
          const targetDistance=HC.tactics&&typeof HC.tactics.distance==="function"?HC.tactics.distance(s,actorId,combatTarget.id):0;
          const rangeDisadvantage=profile.ranged&&(targetDistance<=5||targetDistance>profile.normalRange);
          const mode=conditionAttackMode(s,actorId,combatTarget.id,{ranged:profile.ranged,distance:targetDistance,disadvantage:dodging||hiddenTarget||rangeDisadvantage});
          const advantage=mode.advantage,disadvantage=mode.disadvantage;
          const first=roll20(), second=advantage||disadvantage?roll20():first, natural=mode.critical? (advantage?Math.max(first,second):disadvantage?Math.min(first,second):first) : advantage?Math.max(first,second):disadvantage?Math.min(first,second):first;
          c.dodgeDisadvantage=false; F.dodging=false;
          const targetBaseAC=combatTarget.id==="hero"?(typeof env.ac==="function"?(Number(env.ac())||10):10):(Number(combatTarget.member&&combatTarget.member.ac)||12);
          const coverType=HC.tactics&&typeof HC.tactics.coverTo==="function"?HC.tactics.coverTo(s,actorId,combatTarget.id):"none";
          const coverBonus=coverType==="three-quarters"?5:coverType==="half"?2:0;
          const heroAC=targetBaseAC+coverBonus;
          const baseAttackBonus=foe?Number(foe[3])||0:Number(F.atk)||0;
          const attackBonus=baseAttackBonus+(phaseTwo?2:0);
          const hit=natural===20 || (natural!==1 && natural+attackBonus>=heroAC);
          const baseDice=Math.max(1,foe?Number(foe[4])||1:Number(F.damageDice)||1);
          const damageDice=baseDice*(heavyBlow?2:1);
          const sides=Math.max(2,foe?Number(foe[5])||6:Number(F.damageSides)||6);
          const baseDamageBonus=foe?Number(foe[6])||0:Number(F.damageBonus)||0;
          const damageBonus=baseDamageBonus+(phaseTwo?2:0);
          emit("combat:enemy_attack",{rolls:advantage||disadvantage?[first,second]:[first],advantage,disadvantage,critical:mode.critical,natural,attackBonus,heroAC,hit,phase:phaseTwo?2:1,heavyBlow,damageDice,sides,damageBonus,targetId:combatTarget.id,targetName:combatTarget.name,cover:coverType,coverBonus,attackType:profile.type,range:profile.normalRange,longRange:profile.longRange,distance:targetDistance});
          if (hit) {
            const dice=damageDice*(natural===20||mode.critical?2:1);
            let damage=(typeof env.roll==="function"?env.roll(dice,sides):dice)+damageBonus;
            if (combatTarget.id==="hero") {
              if (s.rage) damage=Math.floor(damage/2);
              takeDamage(s,damage,"enemy:"+F.key);
              say(F.n+" hits you for "+damage+(heavyBlow?" with a crushing blow.":"."));
              if (Number(s.hp)<=0 && typeof env.dying==="function") env.dying();
            } else {
              takeCompanionDamage(s,combatTarget.id,damage,"enemy:"+F.key);
              say(F.n+" hits "+combatTarget.name+" for "+damage+(heavyBlow?" with a crushing blow.":"."));
            }
          } else say(F.n+" misses.");
          enemyAttacked=true;
          if(heavyBlow)delete c.enemyHeavyBlowReady[actorId];
        }
        } else say(F.n+" spends its action trying to escape your grapple.");
      } finally {
        if (boostApplied) s.buff=Math.max(0,(Number(s.buff)||0)-boost);
        if (s.fight && s.fight.combat) s.fight.round=round;
      }
      if (s.fight && queued && enemyAttacked && (boostApplied||queued==="readied-attack")) { c.reactionQueued=null; say(queued==="shield"?"Shield reaction resolves.":"Your readied reaction is spent."); }
      if(s.fight)tickConditions(s,target.id);

    };

    const legacyFight=env.fight;
    env.fight=function(key,win,boss) {
      const s=env.S,keys=Array.isArray(key)?key:[key];
      if(!s||s.fight||!keys.length)return typeof legacyFight==="function"?legacyFight(key,win,boss):null;
      const enemies=keys.map((k,i)=>{const f=data.FOES&&data.FOES[k];return f?{id:"enemy:"+i,key:k,n:f[0],hp:f[1],max:f[1],ac:f[2],atk:f[3],damageDice:f[4],damageSides:f[5],damageBonus:f[6],win,defeated:false}:null;}).filter(Boolean);
      if(!enemies.length)return typeof legacyFight==="function"?legacyFight(key,win,boss):null;
      const first=enemies[0];s.fight={key:first.key,n:first.n,hp:first.hp,max:first.max,ac:first.ac,atk:first.atk,win,enemies,targetEnemyId:first.id,round:1};
      s.rage=0;s.buff=0;if(env.draft)env.draft.scene=null;
      say(enemies.map(e=>e.n).join(", ")+" approach. Roll initiative.");
      return rules.beginEncounter(s,{enemyKey:first.key});
    };

    rules.rollDeathSave=function(s) {
      if (!s || !s.fight || Number(s.hp)>0 || s.dead) return false;
      if (Array.isArray(s.items) && s.items.includes("Phoenix Feather")) {
        s.items.splice(s.items.indexOf("Phoenix Feather"),1); s.hp=Math.max(1,Number(s.max)||1); s.deathSaves=null;
        say("The Phoenix Feather burns and restores you."); return true;
      }
      s.deathSaves=s.deathSaves || {successes:0,failures:0,stable:false};
      if (s.deathSaves.stable) return false;
      const natural=roll20();
      if (natural===20) { s.hp=1; s.deathSaves=null; say("Natural 20: you regain 1 HP."); return true; }
      if (natural===1) s.deathSaves.failures+=2;
      else if (natural>=10) s.deathSaves.successes++;
      else s.deathSaves.failures++;
      if (s.deathSaves.successes>=3) { s.deathSaves.stable=true; say("Three successes. You are stable but unconscious."); }
      else if(s.deathSaves.failures>=3){endConcentration(s,"death");s.dead=1;s.fight=null;say("Three failed death saves. Your character dies.");}
      else say("Death save: "+s.deathSaves.successes+" successes, "+s.deathSaves.failures+" failures.");
      return true;
    };
    const legacyDying=env.dying;
    env.dying=function() {
      const s=env.S;
      if (s && s.fight) {
        s.hp=0;endConcentration(s,"unconscious");s.deathSaves=s.deathSaves || {successes:0,failures:0,stable:false};
        say("You fall unconscious. Death saves begin on your turn.");
        return false;
      }
      return typeof legacyDying==="function" ? legacyDying() : undefined;
    };

    rules.castReactionSpell=function(s,name) {
      const c=active(s), sp=data.SP && data.SP[name];
      if (!c || !sp || !REACTION_SPELLS.has(name)) return false;
      const known=data.LIST && data.LIST[s.cls] && data.LIST[s.cls].split(",").includes(name);
      if (!known) { say("That reaction spell is not known to this character."); return false; }
      const slot=env.slotFor(name);
      if (!slot) { say("No spell slot remains for "+name+"."); return false; }
      if (!consume(s,"reaction")) { say("Your reaction has already been used this round."); return false; }
      s.used=Array.isArray(s.used)?s.used:[0,0,0,0,0];
      s.used[slot-1]=(s.used[slot-1]||0)+1;
      c.reactionQueued="shield";
      emit("combat:spell_cast",{name:name,level:sp[0],slotLevel:slot,kind:"reaction"});
      say("You cast Shield. +5 AC against the next attack.");
      if (typeof env.save==="function") env.save();
      if (typeof env.draw==="function") env.draw();
      return true;
    };
    const legacyTurn=env.turn;
    // The turn wrapper reserves the action before the legacy handler calls env.cast.
    let spellActionReserved = false;
    env.turn=function(action) {
      const s=env.S,F=s && s.fight;
      if (!F || !active(s)) return typeof legacyTurn==="function" ? legacyTurn(action) : undefined;
      if (Number(s.hp)<=0 || (s.deathSaves && s.deathSaves.stable)) { say("You are unconscious and cannot take actions."); return false; }
      if (action==="Prayer of Healing") { say("Prayer of Healing requires a 10-minute cast and cannot be used in combat."); return false; }
      if (REACTION_SPELLS.has(action)) return rules.castReactionSpell(s,action);
      const resource=BONUS_ACTIONS.has(action)?"bonusAction":"action";
      if (action==="potion" && !(Number(s.potions)>0)) { say("You have no potions."); return false; }
      if (action==="wind" && !(s.cls==="Fighter" && s.wind)) { say("Second Wind is not available."); return false; }
      if (action==="rage" && !(s.cls==="Barbarian" && !s.rage)) { say("Rage is not available."); return false; }
      if (data.SP && data.SP[action]) {
        const known=data.LIST && data.LIST[s.cls] && data.LIST[s.cls].split(",").includes(action);
        if (!known) { say("That spell is not known to this character."); return false; }
        const spatial=spellTargetCheck(s,action);
        if(!spatial.ok){say(spatial.reason+" "+action+" has a range of "+spatial.range+" feet.");emit("combat:spell_rejected",{name:action,reason:spatial.reason,range:spatial.range,distance:spatial.distance});return false;}
        const combat=active(s),level=data.SP[action][0];
        if (level>0 && (combat.bonusActionSpellCast || (BONUS_ACTIONS.has(action) && combat.leveledSpellCast))) {
          say("You cannot cast another leveled spell this turn after casting a bonus-action spell, or cast a bonus-action spell after another leveled spell.");
          return false;
        }
        if (data.SP[action][0]>0 && typeof env.slotFor==="function" && !env.slotFor(action)) { say("No spell slot of the required level remains."); return false; }
      }
      if (!consume(s,resource)) { say(resource==="action"?"Your action has already been used this turn.":"Your bonus action has already been used this turn."); return false; }
      // Preserve companion and enemy-turn processing. A spell's delegated env.cast
      // inherits the action already consumed by this wrapper.
      spellActionReserved=!!(data.SP && data.SP[action]);
      try {
        const result=typeof legacyTurn==="function"?legacyTurn(action):false;
        if(s.fight){syncTarget(s);finishDefeated(s);if(s.fight&&typeof env.save==="function")env.save();if(typeof env.draw==="function")env.draw();}
        return result;
      } finally {spellActionReserved=false;}
    };

    const legacyTactic=env.tactic;
    env.tactic=function(action) {
      const s=env.S;
      if (!s || !s.fight || !active(s)) return typeof legacyTactic==="function" ? legacyTactic(action) : undefined;
      if (Number(s.hp)<=0) return false;
      if (!consume(s,"action")) { say("Your action has already been used this turn."); return false; }
      return typeof legacyTactic==="function" ? legacyTactic(action) : false;
    };

    if (typeof env.slots==="function") {
      env.slots=function() { return HC.spells && HC.spells.slotsFor ? HC.spells.slotsFor(env.S).slice(0,3) : [0,0,0]; };
    }
    env.slotFor=function(name) {
      const sp=data.SP && data.SP[name]; if (!sp || sp[0]<=0) return 0;
      const all=HC.spells && HC.spells.slotsFor ? HC.spells.slotsFor(env.S) : env.slots();
      env.S.used=Array.isArray(env.S.used)?env.S.used:[0,0,0,0,0];
      for (let i=sp[0]-1;i<all.length;i++) if ((env.S.used[i]||0)<(all[i]||0)) return i+1;
      return 0;
    };

    env.cast=function(name) {
      const s=env.S,F=s && s.fight,sp=data.SP && data.SP[name];
      if (!F || !sp) return false;
      if (REACTION_SPELLS.has(name)) return rules.castReactionSpell(s,name);
      const known=data.LIST && data.LIST[s.cls] && data.LIST[s.cls].split(",").includes(name);
      if (!known) { say("That spell is not known to this character."); return false; }
      const spatial=spellTargetCheck(s,name);
      if(!spatial.ok){say(spatial.reason+" "+name+" has a range of "+spatial.range+" feet.");emit("combat:spell_rejected",{name,reason:spatial.reason,range:spatial.range,distance:spatial.distance});return false;}
      const spellResource=BONUS_ACTIONS.has(name)?"bonusAction":"action";
      if (!spellActionReserved && !canUse(s,spellResource)) { say(spellResource==="action"?"Your action has already been used this turn.":"Your bonus action has already been used this turn."); return false; }
      const level=sp[0],kind=sp[1],base=sp[2],sides=sp[3]||0;
      const c=active(s);
      if (level>0 && (c.bonusActionSpellCast || (BONUS_ACTIONS.has(name) && c.leveledSpellCast))) {
        say("You cannot cast another leveled spell this turn after casting a bonus-action spell, or cast a bonus-action spell after another leveled spell.");
        return false;
      }
      s.used=Array.isArray(s.used)?s.used:[0,0,0,0,0];
      let slot=0;
      if (level>0) {
        slot=env.slotFor(name);
        if (!slot) { say("No spell slot of the required level remains."); return false; }
      }
      // Validate all spell prerequisites before spending the action or slot.
      if (!spellActionReserved && !consume(s,spellResource)) return false;
      if (level>0) { s.used[slot-1]=(s.used[slot-1]||0)+1; c.leveledSpellCast=true; }
      if (BONUS_ACTIONS.has(name)) c.bonusActionSpellCast=true;
      const ability=data.C && data.C[s.cls] ? data.C[s.cls][7] : 5;
      const castingMod=typeof env.sm==="function"?env.sm(ability):0;
      const extra=Math.max(0,slot-level);
      const tier=level===0?(s.lv>=11?3:s.lv>=5?2:1):1;
      const dice=base*(level===0?tier:1)+(level>0 && kind!=="buff"?extra:0);
      const rollDamage=(n,d)=>typeof env.roll==="function"?env.roll(n,d):Array.from({length:n},()=>Math.floor(Math.random()*d)+1).reduce((a,b)=>a+b,0);
      const bonus=typeof env.gear==="function"?env.gear("spell"):0;
      if (kind==="heal") {
        const amount=Math.max(0,rollDamage(dice,sides)+castingMod),healingTarget=c.healingTargetId||"hero";
        if(healingTarget==="hero"){
          const before=Number(s.hp)||0;s.hp=Math.min(Number(s.max)||amount,before+amount);
          if(s.hp>0){s.deathSaves=null;removeCondition(s,"hero","unconscious");}
          emit("combat:healing_spell_target_resolved",{spell:name,target:"hero",amount:Math.max(0,s.hp-before),hp:s.hp,maxHp:s.max});
          say(name+" restores "+Math.max(0,s.hp-before)+" HP to you.");
        }else{
          const idx=Number(String(healingTarget).split(":")[1]),member=s.party&&s.party[idx];
          if(!member)return false;
          ensureCompanionVitals(s,member);
          const before=Number(member.hp)||0;member.hp=Math.min(Number(member.maxHp)||amount,before+amount);member.combatStatus="active";removeCondition(s,healingTarget,"unconscious");
          const unit=c.tacticalMap&&c.tacticalMap.units&&c.tacticalMap.units[healingTarget];if(unit)unit.kind="companion";
          emit("combat:healing_spell_target_resolved",{spell:name,target:healingTarget,amount:Math.max(0,member.hp-before),hp:member.hp,maxHp:member.maxHp});
          say(name+" restores "+Math.max(0,member.hp-before)+" HP to "+member.name+".");
        }
      } else if (kind==="buff") {
        s.buff=(Number(s.buff)||0)+2; say(name+" grants +2 AC.");
      } else if (kind==="auto") {
        const amount=rollDamage(dice,sides)+dice+bonus;
        F.hp=Math.max(0,F.hp-amount); say(name+" hits automatically for "+amount+" damage.");
      } else if (kind==="hit") {
        const natural=roll20(), attack=natural+castingMod+(typeof env.prof==="function"?env.prof():2)+bonus;
        const spatial=targetCheck(s,F.targetEnemyId,SPELL_RANGES[name]||120,"hero"),baseAC=Number(F.ac)||(data.FOES && data.FOES[F.key]?data.FOES[F.key][2]:10),coverBonus=spatial.cover==="three-quarters"?5:spatial.cover==="half"?2:0,ac=baseAC+coverBonus;
        if (natural===20 || (natural!==1 && attack>=ac)) {
          const amount=rollDamage(dice*(natural===20?2:1),sides)+bonus;
          F.hp=Math.max(0,F.hp-amount); say(name+" hits for "+amount+" damage"+(natural===20?" (critical).":"."));
          if (name==="Vampiric Touch") s.hp=Math.min(s.max,s.hp+Math.floor(amount/2));
        } else say(name+" misses.");
      } else if (kind==="save") {
        // Legacy callers may still write the selected foe's HP directly to S.fight.
        // Reconcile that alias before taking the multi-target snapshot.
        syncTarget(s);
        const abilityIndex=Object.prototype.hasOwnProperty.call(SAVE_ABILITIES,name)?SAVE_ABILITIES[name]:1;
        const dc=8+(typeof env.prof==="function"?env.prof():2)+castingMod;
        const area=AREA_SAVE_SPELLS.has(name);
        const targets=area?enemyList(s).filter(e=>!e.defeated&&Number(e.hp)>0&&targetCheck(s,e.id,SPELL_RANGES[name]||120,"hero").ok):[selectEnemy(s,F.targetEnemyId)].filter(Boolean);
        const full=rollDamage(dice,sides)+bonus;
        const originalTarget=F.targetEnemyId;
        targets.forEach(target=>{
          if(!s.fight)return;
          const natural=roll20(),saveMod=target.saveMods&&Number(target.saveMods[abilityIndex])||0;
          const total=natural+saveMod,success=total>=dc,amount=success?Math.floor(full/2):full;
          selectEnemy(s,target.id);s.fight.hp=Math.max(0,Number(s.fight.hp)-amount);syncTarget(s);
          emit("combat:spell_target_resolved",{spell:name,target:target.id,saveAbility:abilityIndex,natural,total,dc,success,damage:amount,area});
          say(name+" hits "+target.n+": "+amount+" damage"+(success?" after a successful save.":"."));
          finishDefeated(s);
        });
        if(s.fight){
          const stillSelected=enemyList(s).find(e=>e.id===originalTarget&&!e.defeated&&Number(e.hp)>0);
          if(stillSelected)selectEnemy(s,originalTarget);
        }
      }
      if(CONCENTRATION_SPELLS.has(name))startConcentration(s,name);
      emit("combat:spell_cast",{name:name,level:level,slotLevel:slot,kind:kind});
      return true;
    };

    // Consume Help/Hide advantage on the first weapon attack roll only.
    const legacyHit=env.hit;
    if (typeof legacyHit==="function") env.hit=function(die,bonus,label) {
      const s=env.S,c=active(s);
      if (!c || !s.fight) return legacyHit.apply(this,arguments);
      if(isIncapacitated(s,"hero")){say("You cannot attack while incapacitated.");emit("combat:attack_rejected",{actor:"hero",reason:"incapacitated"});return false;}
      const text=String(label||"").toLowerCase(),ranged=/ranged|bow|crossbow|sling|javelin|thrown/.test(text),range=ranged?60:5;
      const target=c.targetEnemyId||s.fight.targetEnemyId,spatial=targetCheck(s,target,range,"hero");
      if(!spatial.ok){say(spatial.reason+" Weapon reach: "+range+" feet.");emit("combat:attack_rejected",{actor:"hero",target,range,distance:spatial.distance,reason:spatial.reason});return false;}
      const hidden=!!(c.conditions.hero&&c.conditions.hero.hidden),helped=!!c.helpAdvantage;
      const mode=conditionAttackMode(s,"hero",target,{ranged,distance:spatial.distance,advantage:hidden||helped});
      const coverBonus=spatial.cover==="three-quarters"?5:spatial.cover==="half"?2:0,originalAC=env.ac,originalD=env.d,originalRoll=env.roll;
      const runLegacyHit=()=>{
        if(coverBonus&&typeof originalAC==="function")env.ac=function(){return (Number(originalAC.apply(this,arguments))||10)+coverBonus;};
        try{return legacyHit.apply(this,arguments);}finally{if(typeof originalAC==="function")env.ac=originalAC;}
      };
      if(helped)c.helpAdvantage=false;
      if(hidden)removeCondition(s,"hero","hidden");
      if(!mode.advantage&&!mode.disadvantage&&!mode.critical)return runLegacyHit();
      let attackNatural=null,first=true;
      env.d=function(sides){
        if(first&&Number(sides)===20){
          first=false;
          if(mode.advantage||mode.disadvantage){
            const a=typeof originalD==="function"?originalD(20):roll20(),b=typeof originalD==="function"?originalD(20):roll20();
            attackNatural=mode.advantage?Math.max(a,b):Math.min(a,b);return attackNatural;
          }
          const n=typeof originalD==="function"?originalD(20):roll20();attackNatural=n;return n;
        }
        return typeof originalD==="function"?originalD(sides):Math.floor(Math.random()*sides)+1;
      };
      let criticalDamagePending=!!mode.critical;
      if(typeof originalRoll==="function")env.roll=function(count,sides){
        const dice=Math.max(1,Number(count)||1),rolledCount=criticalDamagePending&&attackNatural!==20?dice*2:dice;
        criticalDamagePending=false;return originalRoll(rolledCount,sides);
      };
      try{
        if(mode.advantage)emit("combat:advantage_used",{source:hidden?"hide":(helped?"help":"condition"),attack:"weapon"});
        if(mode.disadvantage)emit("combat:disadvantage_applied",{source:"condition",attack:"weapon"});
        if(mode.critical)emit("combat:critical_condition",{target,condition:conditionsFor(s,target).paralyzed?"paralyzed":"unconscious"});
        return runLegacyHit();
      }finally{
        env.d=originalD;if(typeof originalRoll==="function")env.roll=originalRoll;
        if(typeof originalAC==="function")env.ac=originalAC;
      }
    };

    const legacyStory=env.story;
    env.story=function() {
      const html=typeof legacyStory==="function"?legacyStory():"";
      const s=env.S,c=active(s);
      if (!c || !s.fight) return html;
      const status=n=>c.resources[n]?"Available":"Used";
      const tactical=[];
      if(c.concentration)tactical.push("Concentrating: "+c.concentration);
      if (c.conditions.enemy && c.conditions.enemy.grappled) tactical.push("Enemy grappled");
      if (c.conditions.enemy && c.conditions.enemy.prone) tactical.push("Enemy prone");
      const tacticalStatus=tactical.length?"<p>"+tactical.join(" · ")+"</p>":"";
      const death=Number(s.hp)<=0?"<p><b>Unconscious</b> · Death saves "+(s.deathSaves?s.deathSaves.successes+"/3 successes, "+s.deathSaves.failures+"/3 failures":"pending")+"</p>":"";
      const offer=c.pendingEnemyOffer;
      const safeOffer=offer?String(offer.text||offer.name+" offers terms.").replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch])):"";
      const offerHtml=offer?'<aside data-hc-enemy-offer="1" style="margin:8px 0;padding:10px;border:1px solid var(--accent,#b89a63);border-radius:8px"><strong>'+safeOffer+'</strong><p><button type="button" onclick="HC.combatRules.resolveEnemyOffer(S,true)">Accept terms</button> <button type="button" onclick="HC.combatRules.resolveEnemyOffer(S,false)">Reject</button></p></aside>':"";
      const reaction=c.resources.reaction?"Ready a brace reaction (+2 AC, house rule)":"Reaction used";
      const healingSpellButtons=[],knownSpells=(data.LIST&&data.LIST[s.cls]||"").split(",");
      if(c.currentActor==="hero"&&Number(s.hp)>0){
        ["Cure Wounds","Healing Word"].forEach(spell=>{
          const resource=BONUS_ACTIONS.has(spell)?"bonusAction":"action",sp= data.SP&&data.SP[spell];
          if(!knownSpells.includes(spell)||!sp||!c.resources[resource]||typeof env.slotFor!=="function"||!env.slotFor(spell))return;
          if(sp[0]>0&&(c.bonusActionSpellCast||(BONUS_ACTIONS.has(spell)&&c.leveledSpellCast)))return;
          (Array.isArray(s.party)?s.party:[]).forEach((p,i)=>{
            const id="companion:"+i;
            if(!p||!p.name||p.status==="departed"||!c.order.some(a=>a.id===id)||Number(p.hp)>=Number(p.maxHp))return;
            const check=targetCheck(s,id,SPELL_RANGES[spell]||120,"hero");if(!check.ok)return;
            const name=String(p.name).replace(/[&<>"]/g,"");
            healingSpellButtons.push('<button type="button" data-hc-heal-spell="'+spell+'" data-hc-heal-target="'+id+'" onclick="HC.combatRules.castHealingSpell(S,\''+spell+'\',\''+id+'\')">'+spell+' on '+name+' ('+(Number(p.hp)||0)+'/'+(Number(p.maxHp)||0)+')</button>');
          });
        });
      }
      const healingSpellHtml=healingSpellButtons.length?'<p data-hc-healing-spells="1">Healing spells: '+healingSpellButtons.join(" ")+'</p>':"";
      const potionTargets=[];
      if(c.currentActor==="hero"&&c.resources.action&&Number(s.hp)>0&&Number(s.potions)>0){
        if(Number(s.hp)<Number(s.max))potionTargets.push({id:"hero",name:"you",hp:Number(s.hp),max:Number(s.max)});
        (Array.isArray(s.party)?s.party:[]).forEach((p,i)=>{
          const id="companion:"+i;
          if(p&&p.name&&p.status!=="departed"&&c.order.some(a=>a.id===id)&&Number(p.hp)<Number(p.maxHp))potionTargets.push({id,name:p.name,hp:Number(p.hp)||0,max:Number(p.maxHp)||0});
        });
      }
      const potionHtml=potionTargets.length?'<p data-hc-potion-controls="1">Healing potions: '+Number(s.potions)+' · '+potionTargets.map(t=>'<button type="button" data-hc-potion-target="'+t.id+'" onclick="HC.combatRules.useHealingPotion(S,\''+t.id+'\')">Use on '+String(t.name).replace(/[&<>"]/g,"")+' ('+t.hp+'/'+t.max+')</button>').join(" ")+'</p>':"";

      return html+offerHtml+"<section data-hc-combat-rules=\"1\" class=\"life-panel\"><h3>Combat · Round "+c.round+"</h3><p>Initiative: "+c.order.map(a=>a.name+" "+a.initiative).join(" · ")+"</p><p>Current turn: "+((c.order.find(a=>a.id===c.currentActor)||{}).name||c.currentActor)+"</p><p>Action: "+status("action")+" · Bonus action: "+status("bonusAction")+" · Reaction: "+status("reaction")+" · Movement: "+c.resources.movement+" ft</p>"+death+healingSpellHtml+potionHtml+"<p><button type=\"button\" "+(c.resources.reaction?"":"disabled")+" onclick=\"HC.combatRules.useReaction(S,'brace');if(typeof save==='function')save();if(typeof draw==='function')draw()\">"+reaction+"</button> <button type=\"button\" onclick=\"HC.combatRules.endPlayerTurn(S);if(typeof save==='function')save();if(typeof draw==='function')draw()\">End turn</button></p></section>";
    };

    rules.endPlayerTurn=function(s) {
      if (!s || !s.fight || !active(s)) return false;
      const c=active(s);
      if (Number(s.hp)<=0 && !(c.deathSaveRolled)) {
        c.deathSaveRolled=true; rules.rollDeathSave(s);
        if (!s.fight || s.dead) return true;
      }
      const ok=endTurn(s,()=>{
        executingEnemy=true; try { env.enemy(); } finally { executingEnemy=false; }
      });
      if (s.fight && s.hp<=0) {
        // Do not roll here: an enemy may just have knocked the hero unconscious.
        // The next save is resolved once, when the player ends their next turn.
        const next=active(s); if (next) next.deathSaveRolled=false;
      } else if (s.fight && s.deathSaves && s.hp>0) {
        s.deathSaves=null;
        const next=active(s); if (next) next.deathSaveRolled=false;
      }
      if (typeof env.save==="function") env.save();
      if (typeof env.draw==="function") env.draw();
      return ok;
    };

    const legacyAction=env.doAction;
    env.doAction=function(command,text) {
      const s=env.S,c=active(s),q=String(command||"").trim().toLowerCase();
      if (!c || !s.fight) return typeof legacyAction==="function"?legacyAction(command,text):false;
      if (/^(end turn|end my turn|finish turn)$/.test(q)) return rules.endPlayerTurn(s);
      if (/^(attack|strike|hit|attack with weapon)$/.test(q)) return env.turn("atk");
      if (/^(rage|enter rage)$/.test(q)) return env.turn("rage");
      if (/^(second wind|use second wind)$/.test(q)) return env.turn("wind");
      if (/potion|drink.*healing/.test(q)) return env.turn("potion");
      const spellName=data.SP && Object.keys(data.SP).find(n=>q==="cast "+n.toLowerCase() || q===n.toLowerCase());
      if (spellName) return env.turn(spellName);
      const action=(kind,fn)=>{
        if (!consume(s,"action")) { say("Your action has already been used this turn."); return false; }
        fn(); emit("combat:action",{action:kind,round:c.round});
        if (typeof env.save==="function") env.save(); if (typeof env.draw==="function") env.draw(); return true;
      };
      if (/^(dash|sprint)\b/.test(q)) return action("dash",()=>{c.resources.movement+=30;say("Dash: gain 30 additional feet of movement this turn.");});
      if (/^(disengage|withdraw)\b/.test(q)) return action("disengage",()=>{s.fight.disengaged=true;say("You Disengage; movement does not provoke opportunity attacks this turn.");});
      if (/^dodge\b/.test(q)) return action("dodge",()=>{c.dodgeDisadvantage=true;s.fight.dodging=true;say("You Dodge; incoming attacks have disadvantage until your next turn.");});
      const helpMatch=q.match(/^help(?:\s+(.+))?$/);
      if(helpMatch) {
        const name=(helpMatch[1]||"").trim().toLowerCase(),target=c.order.find(a=>a.id.indexOf("companion:")===0&&a.name.toLowerCase()===name);
        if(!target){say("Help requires a different active ally by name.");return false;}
        if(!rules.help(s,"hero",target.id)){say("You cannot Help that ally now.");return false;}
        say("You Help "+target.name+". Their next attack has advantage.");
        if(typeof env.save==="function")env.save();if(typeof env.draw==="function")env.draw();return true;
      }
      if (/^hide\b/.test(q)) return action("hide",()=>{
        const stealth=roll20()+playerSkillBonus(s,"Stealth")+(typeof env.gear==="function"?Number(env.gear("chk"))||0:0);
        const passive=FOE_PASSIVE_PERCEPTION[s.fight.key]||10;
        const success=stealth>=passive;
        emit("combat:hide_check",{roll:stealth,passivePerception:passive,success});
        if(success) {
          rules.applyCondition(s,"hero","hidden",10,{stealth,passivePerception:passive});
          say("Hide succeeds: Stealth "+stealth+" beats passive Perception "+passive+". Your next weapon attack has advantage; attacks against you have disadvantage until you attack.");
        } else say("Hide fails: Stealth "+stealth+" does not beat passive Perception "+passive+".");
      });
      if (/^search\b/.test(q)) return action("search",()=>{const ok=typeof env.check==="function"?env.check(3,12,"Search"):false;if(ok)s.fight.studied=1;});
      if (/^grapple\b/.test(q)) return action("grapple",()=>{
        if (c.conditions.enemy && c.conditions.enemy.grappled) { say("The enemy is already grappled."); return; }
        const result=opposedCheck(s,"Athletics");
        emit("combat:contest",{kind:"grapple",...result});
        say("Grapple: your Athletics "+result.heroTotal+" vs enemy "+result.defenderSkill+" "+result.foeTotal+".");
        if (result.success) {
          const escapeDC=8+playerSkillBonus(s,"Athletics");
          rules.applyCondition(s,"enemy","grappled",10,{escapeDC});
          say("The enemy is grappled. Its next turn can be spent attempting to escape.");
        } else say("The grapple fails.");
      });
      if (/^shove\b/.test(q)) return action("shove",()=>{
        const result=opposedCheck(s,"Athletics",{defenderSkill:"Acrobatics"});
        emit("combat:contest",{kind:"shove",...result});
        say("Shove: your Athletics "+result.heroTotal+" vs enemy Acrobatics "+result.foeTotal+".");
        if (result.success) {
          rules.applyCondition(s,"enemy","prone",1);
          say("The enemy is knocked prone. Its next attack is made with disadvantage.");
        } else say("The shove fails.");
      });
      if (/^ready\b/.test(q)) {
        if (!canUse(s,"reaction")) { say("Your reaction has already been used this round."); return false; }
        return action("ready",()=>{useReaction(s,"readied-attack");say("You Ready a weapon attack to trigger when the enemy next acts.");});
      }
      const moveMatch=q.match(/^move\s+(\d+)\s*(?:ft|feet)?$/);
      if (moveMatch) {
        const feet=Number(moveMatch[1]);
        if (!move(s,feet)) { say("That movement exceeds the feet remaining this turn."); return false; }
        say("You move "+feet+" feet. "+c.resources.movement+" feet remain.");
        if (typeof env.save==="function") env.save(); if (typeof env.draw==="function") env.draw(); return true;
      }
      if (/^interact\b/.test(q)) {
        if (!interact(s)) { say("Your object interaction has already been used this turn."); return false; }
        say("You use your object interaction.");
        if (typeof env.save==="function") env.save(); if (typeof env.draw==="function") env.draw(); return true;
      }
      if (/^(sprint|dash)\b/.test(q)) return action("dash",()=>{c.resources.movement+=30;say("Dash: gain 30 additional feet of movement this turn.");});
      if (/^(withdraw|disengage)\b/.test(q)) return action("disengage",()=>{s.fight.disengaged=true;say("You Disengage; movement does not provoke opportunity attacks this turn.");});
      if (/^flee|^run\b/.test(q)) return env.turn("run");
      // Never pass unknown commands to the legacy parser: its combat fallback
      // can call enemy() without consuming a shared action.
      say("That combat command is not available. Use a listed combat action or End Turn.");
      return false;
    };

    // Migrate saved fights created before the shared rules layer existed.
    if (env.S && env.S.fight && !active(env.S)) {
      const migrated=start(env.S,{enemyKey:env.S.fight.key});
      if(migrated){migrated.turnIndex=Math.max(0,migrated.order.findIndex(a=>a.id==="hero"));migrated.currentActor="hero";resetResources(migrated,"hero");migrated.deathSaveRolled=Number(env.S.hp)<=0&&!!env.S.deathSaves;env.S.fight.round=migrated.round;}
      if (typeof env.save==="function") env.save();
      if (typeof env.draw==="function") env.draw();
    }
    return rules;
  }
  return attach;
});
