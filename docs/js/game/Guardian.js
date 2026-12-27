/** ATLAS uses five individual component health pools, left/right before core. */
export const PARTS=[
  [-1.88,1,1.06],[1.88,1,1.06],[-1.42,-.55,1.2],[1.42,-.55,1.2],[0,.31,1.35],
];
export const PHASE_NAMES=['Armour nodes','Power generators','Exposed core'];
export class Guardian {
  constructor(){this.hp=[60,60,70,70,130];}
  get phase(){return this.hp[0]+this.hp[1]?0:this.hp[2]+this.hp[3]?1:2;}
  get remaining(){return this.hp.reduce((a,b)=>a+b,0);}
  exposed(i){return this.hp[i]>0 && Math.floor(i/2)===this.phase;}
  hit(i,damage){
    if(!this.exposed(i))return 0;
    const amount=Math.min(damage,this.hp[i]);
    this.hp[i]-=amount;
    return amount;
  }
}
