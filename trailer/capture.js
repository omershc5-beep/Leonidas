const {chromium}=require('playwright');const fs=require('fs');
const only=process.argv[2];
// game.html: עותק של המשחק עם גישה לפנים (window.T) ובלי HUD, כדי לביים סצנות ולצלם רק את ה-canvas
{let s=fs.readFileSync(__dirname+'/../index.html','utf8');const at='newGame();resize();\n';if(!s.includes(at))throw new Error('hook point not found in index.html: '+at);
 s=s.replace(at,"window.T={get G(){return G},spawn,newGame,runWheel,keys,set st(v){state=v},get st(){return state},set wk(v){wantKick=v},set wa(v){wantAmit=v},set wj(v){wantJump=v},set wt(v){wantThrow=v},TIERS,W};"+at);
 s=s.replace('</style>','#hud,.overlay,#touch{display:none!important}#wrap{padding:0!important}#stage{border-radius:0!important;box-shadow:none!important}</style>');
 fs.writeFileSync(__dirname+'/game.html',s);}
(async()=>{
const b=await chromium.launch();
const c=await b.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1.25});
await c.addInitScript(()=>{
  let s=12345;window.__seed=v=>{s=v;};Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  let now=0;const q=[];performance.now=()=>now;window.requestAnimationFrame=f=>{q.push(f);return q.length;};
  window.__step=ms=>{now+=ms;const cb=q.splice(0);for(const f of cb)f(now);};
  try{localStorage.setItem('leo_muted','true');localStorage.setItem('leo_dev','false');}catch(e){}
});
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
// כל סצנה נטענת בדף חדש: בלי מצב שנשאר מהסצנה הקודמת, כך שהתוצאה זהה בכל הרצה
async function load(){
await p.goto('file://'+__dirname+'/game.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{
  window.R={
    keep(){const G=T.G;G.banner=null;G.player.hp=G.player.maxHp;if(G.granary.hp<60)G.granary.hp=100;},
    step(){__step(1000/30);R.keep();},
    adv(sec){for(let i=0;i<Math.round(sec*30);i++)R.step();},
    reset(o){T.newGame();const G=T.G;G.wave=o.wave||1;T.st='play';G.waveActive=true;G.spawnQ=['mouse'];G.spawnT=1e9;
      const p=G.player,t=o.tier||0;G.tier=t;const TT=T.TIERS[t];p.maxHp=100+TT.hp;p.hp=p.maxHp;p.dmg=12*TT.dmg;p.speed=230*TT.speed;p.reach=85+TT.reach;
      p.x=o.x||300;p.facing=1;for(const k in T.keys)T.keys[k]=false;R.adv(.1);},
    add(type,x){T.spawn(type);const e=T.G.enemies[T.G.enemies.length-1];e.x=x;return e;},
    grab(){return document.getElementById('cv').toDataURL('image/jpeg',.9);}
  };
});
}
async function rec(name,n,setup,per){
  if(only&&only!==name)return;
  const dir=__dirname+'/frames/'+name;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
  await load();
  // זרע קבוע לכל סצנה: הסצנה יוצאת זהה גם כשמצלמים רק אותה
  await p.evaluate(n=>{let h=7;for(const ch of n)h=(h*31+ch.charCodeAt(0))|0;__seed(h);},name);
  await p.evaluate(setup);
  for(let i=0;i<n;i++){
    const d=await p.evaluate(([i,per])=>{if(per)(new Function('i',per))(i);R.step();return R.grab();},[i,per||'']);
    fs.writeFileSync(`${dir}/${String(i).padStart(4,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64'));
  }
  console.log(name,n);
}
// 1-2: the army marches on the deodorant
await rec('army',150,()=>{R.reset({wave:7,x:150});T.keys.ShiftLeft=true;
  const L=['mouse','rat','mouse','rat','ferret','mouse','rat','archer','rat','mouse','ferret','rat','mouse','archer','rat','rat','mouse','ferret'];
  L.forEach((t,i)=>R.add(t,520+i*48+Math.random()*30));R.adv(.4);});
// 3: one hamster
await rec('hero',90,()=>{R.reset({wave:1,x:400});T.keys.KeyD=true;},"if(i===14)T.keys.KeyD=false;");
// 4: spear, then shield vs arrows
await rec('fight',90,()=>{R.reset({wave:6,x:430,tier:1});['rat','mouse','rat','ferret','mouse','rat'].forEach((t,i)=>R.add(t,480+i*40));R.add('archer',760);R.add('archer',800);R.adv(.5);T.keys.Space=true;},
  "if(i===45){T.keys.Space=false;T.keys.ShiftLeft=true;}");
// 5: Amit fishes the deep fish
await rec('amit',90,()=>{R.reset({wave:6,x:330,tier:1});R.add('fish',470);R.add('rat',540);R.add('mouse',600);R.adv(.4);},"if(i===6)T.wa=true;");
// 6: THIS IS SPARTA
await rec('sparta',90,()=>{R.reset({wave:8,x:430,tier:1});['rat','mouse','rat','ferret','rat','mouse','rat','ferret','mouse','rat','archer'].forEach((t,i)=>R.add(t,470+i*34));R.add('rat',380);R.add('mouse',350);R.adv(.6);T.keys.Space=true;},"if(i===30){T.keys.Space=false;T.wk=true;}");
// 7: the Kraken rises, an arm bursts from the ground and Leonidas jumps it
await rec('kraken',120,()=>{R.reset({wave:15,x:360,tier:1});T.G.intro={t:0};R.adv(1.9);},
  "if(i===58)T.G.slams.push({x:T.G.player.x+8,t:0,dmg:0});if(i===76)T.wj=true;");
// 8: the hamster wheel, tier up to legendary
await rec('wheel',138,()=>{R.reset({wave:9,x:400,tier:1});T.G.seeds=5000;T.runWheel();});
// 9: legendary Leonidas, CTA background
await rec('legend',110,()=>{R.reset({wave:9,x:330,tier:2});['rat','mouse','rat','ferret','rat','mouse'].forEach((t,i)=>R.add(t,600+i*60));R.adv(.6);},
  "if(i===10)T.wt=true;if(i===50)T.keys.Space=true;");
console.log(errs.length?errs:'no errors');await b.close();})();
