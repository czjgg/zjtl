// 只使用已显示的目标。每层返回控制权，允许界面中断过期搜索。
function* recommend(input,R,width=24){
  const root={...input,rules:{...input.rules,spawn:false}}
  if(root.over||!root.energy||!R.actions(root).length)return null
  const depth=Math.min(6,root.energy)
  function value(s){
    let v=s.score
    const cols=new Set()
    s.slots.forEach((p,i)=>{
      if(!p)return
      v+=R.power(s,p)*(p.type==='wave'?20:16)
      if(i<10){cols.add(i%5);v+=2}
    })
    for(const e of s.foes){
      if(R.item(e))continue
      const left=6-e.y
      v-=Math.min(100,e.hp)*3/left+12/(left*left)
    }
    return v+cols.size*2
  }
  function key(s){
    // 同一层的回合、饮料和符咒相同。保留格子顺序以免改变攻击顺序。
    return s.score+'|'+s.slots.map(p=>p?p.type[0]+p.level:'').join(',')+'|'+
      s.foes.map(e=>[e.type,e.x,e.y,e.hp,e.max].join(':')).join(',')
  }
  let beam=[{s:root,bonus:0}]
  for(let d=1;d<=depth;d++){
    const next=new Map()
    let loss=null
    for(const node of beam){
      for(const a of R.actions(node.s)){
        const s=R.step(node.s,a).state
        const first=node.first||a
        if(s.over){
          if(!loss||loss.score<s.score)loss={first,score:s.score}
          continue
        }
        // 分数及阵容相同时，优先早击杀、早拿伙伴。
        const rank=value(s),bonus=node.bonus+rank*.02
        const k=key(s)
        if(!next.has(k)||next.get(k).bonus<bonus)next.set(k,{s,first,bonus,rank:rank+bonus})
      }
    }
    if(!next.size){
      if(d===1){
        // 只有所有普通操作都会立即失败时才动用符咒。
        let fire=null
        if(root.fire)for(let col=0;col<5;col++){
          if(!root.foes.some(e=>!R.item(e)&&R.covers(e,col)))continue
          const spell={spell:'fire',col}, after=R.step(root,spell).state
          const safe=R.actions(after).some(a=>!R.step(after,a).state.over)
          const rank=value(after)
          if(!fire||Number(safe)>Number(fire.safe)||(safe===fire.safe&&rank>fire.rank))
            fire={...spell,safe,rank}
        }
        if(fire?.safe)return fire
        if(root.ice&&!root.frozen)return {spell:'ice'}
        if(fire&&root.fire>1)return fire
      }
      return loss?{...loss.first,safeTurns:d-1,failed:true}:null
    }
    beam=[...next.values()].sort((a,b)=>b.rank-a.rank).slice(0,width)
    yield d
  }
  return {...beam[0].first,safeTurns:depth}
}
if(typeof module!=='undefined')module.exports=recommend
