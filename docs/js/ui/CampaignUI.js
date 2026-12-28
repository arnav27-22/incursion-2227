import { CHAPTERS, LOADOUT } from '../game/Campaign.js';
import { PHASE_NAMES } from '../game/Guardian.js';

export class CampaignUI {
  constructor(doc,h){
    const get=id=>doc.getElementById(id);
    this.doc=doc;
    this.handlers=h;
    this.chapters=CHAPTERS.map((name,i)=>{
      const b=doc.createElement('button');b.type='button';b.className='menu-item';
      b.addEventListener('click',()=>h.onSelect(i));get('chapter-list').append(b);
      return b;
    });
    get('reset-run').addEventListener('click',()=>h.onReset());
    get('btn-aircraft').addEventListener('click',()=>h.onAircraft());
    this.title=doc.querySelector('.hud-objective .hud-kicker');
    this.weapon=doc.querySelector('.weapon-name');
    this.ability=doc.querySelector('.ability-name');
    this.hud=get('hud');
    this.touchShock=get('btn-shockwave');
    this.jumpButton=get('btn-jump');
    this.power=get('power-status');this.boss=get('boss-status');this.wheel=get('weapon-wheel');
    this.strip=get('flight-strip');this.target=get('air-target');this.horizon=get('attitude');
    this.pad=get('command-pad');
    LOADOUT.forEach((name,i)=>{
      const button=this.command(this.wheel,'Digit'+(i+1),i+1+' '+name);
      button.style.setProperty('--angle',i*72+'deg');
    });
  }
  command(parent,key,label){
    const button=this.doc.createElement('button');
    button.type='button';button.textContent=label;
    button.addEventListener('pointerdown',event=>{
      event.preventDefault();event.stopPropagation();button.setPointerCapture(event.pointerId);
      this.handlers.onCommand(key,true);
    });
    button.addEventListener('lostpointercapture',()=>this.handlers.onCommand(key,false));
    parent.append(button);return button;
  }
  refresh(state){
    this.chapters.forEach((b,i)=>{
      b.disabled=i>state.unlocked;
      b.textContent=String(i+1).padStart(2,'0')+'   '+CHAPTERS[i]+(b.disabled?'   / LOCKED':state.scores[i]?'   / '+state.scores[i]:'');
    });
  }
  inspection(air,avatar='aegis'){
    const cyborg=!air&&avatar==='cyborg';
    const panel=this.doc.querySelector('#character-panel');
    panel.querySelector('h2').textContent=air?'STRATOS-X1':cyborg?'SECURITY CYBORG':'AEGIS-7';
    panel.querySelector('.hud-kicker').textContent=air?'Aircraft inspection':cyborg?'Avatar inspection':'Armour inspection';
    const focusWeapon=panel.querySelector('[data-focus="weapon"]');
    if(focusWeapon)focusWeapon.textContent=cyborg?'Sidearm':'VK-7';
    for(const el of panel.querySelectorAll('[data-view=top],[data-view=bottom],[data-view=engine],[data-view=cockpit]'))el.hidden=!air;
    for(const el of panel.querySelectorAll('[aria-label="Animation pose"],[aria-label="Surface"],[data-focus]'))el.hidden=air;
    panel.querySelector('[aria-label="Focus"] .character-label').textContent=air?'Distance':'Focus';
    panel.querySelector('#inspection-distance').value='4.85';
  }
  update(hud){
    const f=hud.flight;
    const kind=hud.kind||(f?(hud.chapter===5?'orbital':'flight'):'ground');
    this.hud.dataset.kind=kind;
    if(this.current!==hud.chapter){
      this.current=hud.chapter;
      this.title.textContent=String(hud.chapter+1).padStart(2,'0')+' / '+CHAPTERS[hud.chapter];
      this.pad.replaceChildren();
      const commands=kind==='flight'?[['KeyT','Start'],['KeyW','Thr +'],['KeyS','Brake'],['KeyB','Boost'],['KeyH','Auto'],['KeyZ','View']]:
        kind==='orbital'?[['KeyT','Start'],['KeyW','Thr +'],['KeyS','Brake'],['KeyB','Boost'],['KeyH','Auto'],['KeyZ','View']]:
        kind==='space'?[['Digit1','Pulse'],['Digit2','Rail'],['Digit3','Arc'],['KeyQ','Missile'],['KeyZ','View'],['KeyH','Mode'],['KeyW','Thrust'],['KeyS','Reverse'],['KeyG','Impulse']]:
        kind==='stabilise'?[['KeyG','Reverse'],['KeyV','Dilate'],['KeyE','Shield'],['KeyW','Thr +'],['KeyS','Brake'],['KeyH','Auto'],['KeyZ','View']]:
        [['KeyT','Use'],['Tab','Arms'],['KeyF','Dash'],['KeyC','Low'],['KeyB','Boost'],['KeyG','Field'],['KeyV','Drive']];
      for(const [key,label] of commands)this.command(this.pad,key,label);
      this.ability.textContent=kind==='space'?'Missile':kind==='stabilise'?'Stabiliser':f?'Guided':'Shockwave';
      if(this.touchShock){
        this.touchShock.querySelector('.touch-btn-label').textContent=f?'Missile':'Shock';
        this.touchShock.hidden=kind==='stabilise';
      }
      this.jumpButton.querySelector('.touch-btn-label').textContent=f?'View':'Jump';
      this.jumpButton.querySelector('.touch-btn-sub').textContent=f?'Z':'Space';
      this.hud.classList.toggle('airborne',!!f);
    }
    if(this.weapon.textContent!==hud.weapon)this.weapon.textContent=hud.weapon;
    this.boss.hidden=!hud.boss;
    this.hud.classList.toggle('boss-active',!!hud.boss);
    if(hud.boss){
      const b=hud.boss;
      const phase=b.phaseName||PHASE_NAMES[b.phase]||'';
      const max=b.total||b.maxHp||0;
      this.boss.textContent=(b.name||'BOSS')+'  /  '+phase+'  '+Math.ceil(b.remaining)+' / '+max;
    }
    this.wheel.hidden=!hud.wheel;
    this.strip.hidden=this.horizon.hidden=!f;
    this.target.hidden=!hud.target;
    if(f){
      this.strip.textContent=Math.round(f.speed)+' M/S  ·  '+Math.round(f.altitude)+' M  ·  '+Math.round(f.throttle*100)+'% THR  ·  '+(f.auto?'AUTO':'MAN');
      this.horizon.style.transform='translate(-50%,-50%) rotate('+f.bank+'rad)';
      if(kind==='stabilise'&&hud.stabilise){
        const st=hud.stabilise;
        this.power.textContent=st.outcome
          ? (st.outcome==='collapse'?'RIFT STABILISATION COLLAPSED':st.outcome==='stabilised'?'RIFT STABILISED':'HULL LOST')
          : hud.warning?'RIFT SURGE · HOLD E SHIELD'
          : 'RIFT '+Math.max(0,st.timeLeft).toFixed(1)+'s · ANCHORS '+st.anchors+'/'+st.total+(' · '+st.task);
      }else{
        this.power.textContent=hud.warning?'INCOMING · BANK OR SHIELD':hud.target?(hud.kind==='space'?'TGT / ':'INT / ')+Math.round(hud.range)+' m · LOCK '+Math.floor(100*hud.lock)+'%':f.boost?'BOOST':'X1 / '+Math.round(f.ignition/3*100)+'% RPM';
      }
      if(hud.target){
        this.target.style.left=(hud.target.x+1)*50+'%';
        this.target.style.top=(1-hud.target.y)*50+'%';
        this.target.classList.toggle('locked',hud.lock===1||(kind==='stabilise'&&Boolean(hud.stabilise?.aligned)));
      }
    }else if(hud.counter?.left) this.power.textContent=hud.counter.jam+' JAMMED · '+Math.ceil(hud.counter.left)+'s';
    else this.power.textContent='G FIELD '+(hud.field?Math.ceil(hud.field)+'s':'READY')+'   /   V DRIVE '+(hud.drive?Math.ceil(hud.drive)+'s':hud.meter+'%');
  }
}
