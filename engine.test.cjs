const R=require('./engine.js'),test=require('node:test'),a=require('node:assert/strict')
function board(){
 const s=R.start()
 s.foes=[]
 s.slots.fill(null)
 s.slots[5]=R.unit('bolt')
 s.rules.spawn=false
 return s
}
const go=(s,i=5,j=0)=>R.step(s,{i,j}).state
test('开局优先出道具，休息区不增加刷怪压力',()=>{
 const s=R.start()
 s.slots[10]=R.unit('wave',10)
 const t=go(s,1,6)
 a.equal(R.firepower(t),1)
 a.ok(t.foes.some(e=>R.item(e)&&e.y===0))
 a.ok(!t.foes.some(e=>!R.item(e)&&e.y===0))
})
test('火力限制新增血量，回合数不再抬高难度',()=>{
 for(const level of [1,2,3,5,10])for(let seed=1;seed<=100;seed++){
   const s=board()
   s.seed=seed*12345
   s.turn=2 // 跳过首回合保底道具
   s.slots[5]=R.unit('bolt',level)
   s.rules.spawn=true
   const atk=R.firepower(s)
   R.add(s,'fish',4,1,2*atk-1)
   const t=go(s)
   a.ok(t.foes.reduce((n,e)=>n+(R.item(e)?0:e.hp),0)<=2*atk)
   a.deepEqual(t.foes,go({...s,turn:80}).foes)
   s.foes=[]
   const enemies=go(s).foes.filter(e=>!R.item(e))
   a.ok(enemies.length>=1)
   if(level===1)a.deepEqual(enemies.map(e=>e.hp),[1])
   if(level===10)a.ok(enemies.reduce((n,e)=>n+e.hp,0)>200)
 }
})
const recommend=require('./solver.js')
function best(s){
 const search=recommend(s,R)
 let r
 do{r=search.next()}while(!r.done)
 return r.value
}
test('推荐跨列救场，不改变局面或偷看随机种子',()=>{
 const s=board()
 s.rules.spawn=true
 R.add(s,'fish',3,5)
 const original=structuredClone(s)
 const move=best(s)
 a.deepEqual(s,original)
 a.equal(move.j%5,3)
 a.equal(move.i,5)
 a.deepEqual(best({...s,seed:123456}),move)
})
test('推荐保留下一回合所需的攻击机会',()=>{
 const s=board()
 R.add(s,'fish',2,4,2)
 R.add(s,'box',1,5)
 a.equal(best(s).j%5,2)
})
test('推荐上阵腾空休息区获取秦璃',()=>{
 const s=board()
 s.slots[10]=R.unit('bolt')
 R.add(s,'box',0,5)
 const move=best(s)
 a.equal(move.i,10)
 a.equal(R.step(s,move).state.slots[10].type,'wave')
})
test('普通操作无法保命时提示用符，停局不提示',()=>{
 const s=board()
 R.add(s,'fish',3,5,10)
 a.equal(best(s).spell,'fire')
 a.equal(best(s).col,3)
 s.fire=0
 a.equal(best(s).spell,'ice')
 s.ice=0
 a.equal(best(s).safeTurns,0)
 s.energy=0
 a.equal(best(s),null)
})
test('开局只有一名一级李追远，两类伙伴攻击逐级翻倍',()=>{
 const s=R.start()
 a.deepEqual(s.slots.filter(Boolean),[R.unit('bolt')])
 for(const type of ['bolt','wave']){
   a.deepEqual(Array.from({length:10},(_,i)=>R.power(s,R.unit(type,i+1))),[1,2,4,8,16,32,64,128,256,512])
 }
})
test('后排秦璃先击杀近处邪祟，前排李追远随后打碎血瓷瓶',()=>{
 const s=board()
 s.slots[5]=R.unit('wave')
 s.slots[1]=R.unit('bolt')
 R.add(s,'fish',0,4)
 R.add(s,'box',0,3)
 const t=go(s,1,0)
 a.equal(t.foes.length,0)
 a.deepEqual(t.slots[10],R.unit('wave'))
})
test('开局仅首行，大型邪祟走两步后才释放首行',()=>{
 const start=R.start()
 a.ok(start.foes.every(e=>e.y===0))
 for(let seed=0;seed<100;seed++){
   const first=go(R.start(seed),1,6)
   const giant=first.foes.find(e=>e.type==='giant'&&e.y===1)
   for(const x of [1,2]){
     a.ok(R.occupies(giant,x,0)&&R.occupies(giant,x,1))
     a.ok(!first.foes.some(e=>e!==giant&&R.occupies(e,x,0)))
     for(const t of ['fish','map','box','giant'])a.equal(R.add(first,t,x,0),false)
   }
 }
 start.rules.spawn=false
 const second=go(go(start,1,6),6,1)
 a.ok(R.add(second,'map',1,0))
 a.ok(R.add(second,'fish',2,0))
})
test('冻结时道具不能进入大型邪祟上半身，编辑也不能重叠',()=>{
 const s=board()
 R.add(s,'map',2,0)
 a.equal(R.add(s,'giant',1,1),false)
 a.ok(R.add(s,'giant',1,2,4))
 const t=go(R.step(s,{spell:'ice'}).state)
 a.equal(t.foes.find(R.item).y,0)
})
test('击杀按初始血量，攻击先于前进',()=>{
 const s=board()
 R.add(s,'fish',0,5,1,8)
 const t=go(s)
 a.equal(t.score,18)
 a.equal(t.over,false)
 a.equal(t.energy,90)
 a.equal(s.foes.length,1)
 a.equal(go(s,5,1).over,true)
})
test('大型邪祟两列共用血量，前排击杀后后排重新选目标',()=>{
 const s=board()
 s.slots[1]=R.unit('bolt')
 s.slots[6]=R.unit('bolt')
 R.add(s,'giant',0,5,2)
 a.ok(R.add(s,'fish',1,3))
 a.equal(go(s).score,13)
})
test('贯穿跳过道具',()=>{
 const s=board()
 s.slots[5]=R.unit('wave')
 R.add(s,'box',0,3)
 R.add(s,'fish',0,2)
 R.add(s,'fish',0,1)
 a.deepEqual(go(s).foes.map(e=>e.type),['box'])
})
test('休息区手动选择，积分不影响容量',()=>{
 const s=board()
 s.slots[10]=R.unit('wave')
 R.add(s,'box',0,2)
 a.equal(go(s).slots[11],null)
 s.score=990
 a.equal(go(s).slots[11],null)
 s.score=0
 s.rules.capacity=2
 a.equal(go(s).slots[11].type,'wave')
})
test('合成后立即攻击，10级封顶',()=>{
 const s=board()
 s.slots[0]=R.unit('bolt')
 R.add(s,'fish',0,5,2)
 a.equal(go(s).score,12)
 s.slots[0].level=s.slots[5].level=10
 a.equal(go(s).slots[0].level,10)
})
test('冰冻符暂停一回合，火焰符清除跨列怪，均不耗饮料',()=>{
 const s=board()
 R.add(s,'giant',0,5,4)
 const t=R.step(s,{spell:'ice'}).state
 a.equal(t.turn,0)
 a.equal(t.energy,s.energy)
 const u=go(t)
 a.equal(u.over,false)
 a.equal(go(u,0,5).over,true)
 const v=R.step(u,{spell:'fire',col:1}).state
 a.equal(v.score,14)
 a.equal(v.energy,u.energy)
})
test('相同种子和动作可复现',()=>{
 const s=R.start()
 a.deepEqual(go(s,1,4),go(R.start(),1,4))
 for(const action of R.actions(s))a.equal(R.step(s,action).state.turn,1)
})
