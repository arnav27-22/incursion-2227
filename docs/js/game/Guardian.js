/**
 * Multi-phase boss health pools.
 * ATLAS-9 (chapters 3) and NEXUS PRIME (chapter 12) use five individual
 * component pools: left/right before the next pair, core last. Every hit is
 * only accepted on an exposed component.
 */
export const PARTS=[
  [-1.88,1,1.06],[1.88,1,1.06],[-1.42,-.55,1.2],[1.42,-.55,1.2],[0,.31,1.35],
];
export const PHASE_NAMES=['Armour nodes','Power generators','Exposed core'];
export const NEXUS_PHASE_NAMES=['Firewall shields','Armour lattice','NEXUS core'];
export const NEXUS_HP=[110,110,130,130,260];

export class Guardian {
  constructor({hp=[60,60,70,70,130],name='ATLAS-9',phases=PHASE_NAMES,hpScale=1}={}){
    const scale=Math.max(.25,Number(hpScale)||1);
    this.hp=hp.map(value=>Math.max(1,Math.round(value*scale)));
    this.name=name;
    this.phases=phases;
    this.total=this.hp.reduce((a,b)=>a+b,0);
  }
  get phase(){return this.hp[0]+this.hp[1]?0:this.hp[2]+this.hp[3]?1:2;}
  get phaseName(){return this.phases[this.phase]||PHASE_NAMES[this.phase];}
  get remaining(){return this.hp.reduce((a,b)=>a+b,0);}
  exposed(i){return this.hp[i]>0 && Math.floor(i/2)===this.phase;}
  hit(i,damage){
    if(!this.exposed(i))return 0;
    const amount=Math.min(damage,this.hp[i]);
    this.hp[i]-=amount;
    return amount;
  }
}
