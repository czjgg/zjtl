const Reef = (() => {
  const item = e => e.type === 'box' || e.type === 'map'
  const covers = (e,c) => e.x <= c && c < e.x + e.w
  // y 是下沿，大型邪祟刚入场时上半身在棋盘外。
  const topRow = e => Math.max(0,e.y-(e.type==='giant'?1:0))
  const occupies = (e,x,y) => covers(e,x) && topRow(e)<=y && y<=e.y
  const unit = (type,level=1) => ({type,level})
  function add(s,type,x,y,hp=1,max=hp) {
    const w = type==='giant'?2:1
    if(x<0 || x+w>5 || y<0 || y>5 || hp<1 || max<hp) return false
    const next={type,x,y,w,hp,max}
    if(s.foes.some(e=>topRow(e)<=y && topRow(next)<=e.y && x<e.x+e.w && e.x<x+w)) return false
    s.foes.push(next)
    return true
  }
  function start(seed=42) {
    const s={turn:0,score:0,energy:91,fire:1,ice:1,frozen:false,over:false,
      slots:Array(13).fill(null),foes:[],seed,
      rules:{pass:false,spawn:true}}
    s.slots[1]=unit('bolt')
    add(s,'giant',1,0,4)
    add(s,'fish',4,0)
    return s
  }
  const open=(s,i)=> Number.isInteger(i) && i>=0 && (i<=10 || (i===11 && s.score>=1000) || (i===12 && s.rules.pass))
  function action(s,i,j) {
    if(s.over || !s.energy || !open(s,i) || !open(s,j) || j>=10 || i===j) return ''
    const a=s.slots[i], b=s.slots[j]
    if(!a) return ''
    if(!b) return i>=10?'上阵':'移动'
    if(a.type===b.type && a.level===b.level && a.level<10) return '合成'
    return i<10?'交换':''
  }
  function actions(s) {
    const list=[]
    for(let i=0;i<13;i++) for(let j=0;j<10;j++)
      if(action(s,i,j)) list.push({i,j})
    return list
  }
  function kill(s,e,log) {
    s.foes.splice(s.foes.indexOf(e),1)
    if(!item(e)) {
      s.score+=e.max
      log.push('击破 +'+e.max)
      return
    }
    const k=[10,11,12].find(i=>open(s,i)&&!s.slots[i])
    if(k===undefined) return log.push('休息区已满，掉落丢失')
    s.slots[k]=unit(e.type==='box'?'wave':'bolt')
    log.push(e.type==='box'?'获得秦璃':'获得李追远')
  }
  const power=(s,p)=>2**(p.level-1)
  function attack(s,log) {
    const ids=Array.from({length:10},(_,i)=>i).filter(i=>s.slots[i])
    ids.sort((a,b)=>Number(s.slots[b].type==='wave')-Number(s.slots[a].type==='wave'))
    for(const i of ids) {
      const p=s.slots[i], wave=p.type==='wave'
      const targets=s.foes.filter(e=>covers(e,i%5)&&(!wave||!item(e))).sort((a,b)=>b.y-a.y)
      for(const e of targets) {
        e.hp-=power(s,p)
        if(e.hp<=0) kill(s,e,log)
        if(!wave) break
      }
    }
  }
  // 只计算上阵伙伴的面板攻击，不预支贯穿命中或休息区的输出。
  function firepower(s){
    return s.slots.slice(0,10).reduce((sum,p)=>sum+(p?power(s,p):0),0)
  }
  function spawn(s) {
    function rand() {
      s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0
      return s.seed/4294967296
    }
    function place(type,hp){
      const x=Math.floor(rand()*5)
      for(let k=0;k<5;k++)
        if(add(s,type,(x+k)%5,0,hp))return true
      return false
    }
    const atk=firepower(s)
    const live=s.foes.filter(e=>!item(e))
    const load=live.reduce((n,e)=>n+e.hp,0)
    // 开局优先给补给，压力高时仍可拿到新伙伴。
    if((s.turn===1||rand()<.38)&&s.foes.filter(item).length<2)
      place(rand()<.5?'box':'map',1)
    const room=2*atk-load
    if(room<=0||live.length>=5)return
    if(live.length&&rand()>=Math.min(.95,.5+.1*atk))return
    const count=atk>=4&&live.length<4&&rand()<.4?2:1
    // 大怪独占一波。普通怪共享当轮血量额度，避免双刷时压力翻倍。
    if(atk>=3&&room>=atk&&!live.some(e=>e.w===2)&&rand()<.15){
      if(place('giant',Math.min(room,Math.ceil(atk*1.2))))return
    }
    const hp=Math.min(room,Math.max(1,Math.round(atk*(.45+.35*rand()))))
    if(count===2&&hp>=2){
      place('fish',Math.floor(hp/2))
      place('fish',Math.ceil(hp/2))
    }else{
      place('fish',hp)
    }
  }
  function step(input,a) {
    const s=structuredClone(input), log=[]
    if(s.over) throw Error('本局已结束')
    if(a.spell==='fire') {
      const victims=s.foes.filter(e=>!item(e)&&covers(e,a.col))
      if(!s.fire||!victims.length) throw Error('该列无目标或火焰符已用完')
      s.fire--
      log.push('清除第 '+(a.col+1)+' 列')
      victims.forEach(e=>kill(s,e,log))
    } else if(a.spell==='ice') {
      if(!s.ice||s.frozen) throw Error('无法冻结')
      s.ice--
      s.frozen=true
      log.push('下次结算时邪祟停留一回合')
    } else {
      const {i,j}=a,kind=action(s,i,j)
      if(!kind) throw Error('无效操作')
      const p=s.slots[i],q=s.slots[j]
      s.slots[j]=kind==='合成'?unit(p.type,p.level+1):p
      s.slots[i]=kind==='交换'?q:null
      s.energy--
      s.turn++
      s.score+=10
      log.push(kind+' +10')
      attack(s,log)
      for(const e of s.foes.sort((a,b)=>b.y-a.y)) {
        if(!s.frozen) e.y++
        else if(item(e)&&!s.foes.some(f=>occupies(f,e.x,e.y+1))) e.y++
      }
      s.frozen=false
      s.foes=s.foes.filter(e=>!item(e)||e.y<6)
      s.over=s.foes.some(e=>e.y>=6)
      if(s.over) log.push('邪祟突破防线')
      else if(s.rules.spawn) spawn(s)
    }
    return {state:s,log}
  }
  return {start,add,open,unit,power,firepower,action,actions,step,item,covers,topRow,occupies}
})()
if(typeof module!=='undefined') module.exports=Reef
