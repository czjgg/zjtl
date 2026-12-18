const $=id=>document.getElementById(id), R=Reef
const icons={fish:'◆',giant:'◢◣',map:'▤',box:'◈',bolt:'李',wave:'秦',erase:'×'}
const names={fish:'邪祟',giant:'大型邪祟',map:'追远密卷',box:'血瓷瓶',bolt:'李追远',wave:'秦璃',erase:'擦除'}
let s=R.start(),sel=null,editing=false,tool='fish',history=[],lines=[],drag=null
document.addEventListener('pointercancel',()=>drag=null)
document.addEventListener('pointerup',e=>{
  const src=drag
  drag=null
  if(src===null)return
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('#deck button')
  if(!target)return
  const j=Number(target.dataset.index)
  if(R.action(s,src,j))run({i:src,j})
})
function save(){
  history.push([structuredClone(s),lines])
  if(history.length>200)history.shift()
}
function run(a){
  try{
    const r=R.step(s,a)
    save()
    s=r.state
    lines=['第 '+s.turn+' 回合 · '+r.log.join('，'),...lines].slice(0,3)
    sel=null
    render()
  }catch(e){render(e.message)}
}
function num(id,min=0,max=99999999){
  return Math.min(max,Math.max(min,Math.floor(Number($(id).value)||0)))
}
function paint(x,y,e){
  if(!editing)return
  if(['bolt','wave'].includes(tool))return render('请选择上阵或休息区格')
  const next=structuredClone(s)
  if(e)next.foes.splice(s.foes.indexOf(e),1)
  const hp=num('hp',1)
  if(tool!=='erase'&&!R.add(next,tool,x,y,hp,Math.max(hp,num('maxhp',1))))return render('大型邪祟以左下格定位，需要两列及上方对应格空闲')
  save()
  s=next
  render()
}
function slot(i){
  if(!R.open(s,i)||s.over)return
  if(editing){
    if(!['bolt','wave','erase'].includes(tool))return render('请选择邪祟区格')
    save()
    s.slots[i]=tool==='erase'?null:R.unit(tool,num('lv',1,10))
    return render()
  }
  if(sel!==null&&R.action(s,sel,i))return run({i:sel,j:i})
  sel=sel!==i&&s.slots[i]?i:null
  render()
}
function cell(parent,type='',info=''){
  const b=document.createElement('button')
  b.className='cell '+type
  if(type)b.innerHTML='<i>'+icons[type]+'</i><b>'+info+'</b>'
  $(parent).append(b)
  return b
}
function render(note=''){
  $('atk').textContent=R.firepower(s)
  $('load').textContent=s.foes.reduce((n,e)=>n+(R.item(e)?0:e.hp),0)
  for(const k of ['turn','score','energy'])$(k).textContent=s[k]
  for(const k of Object.keys(s.rules)){
    if(!$(k))continue
    if(typeof s.rules[k]==='boolean')$(k).checked=s.rules[k]
    else $(k).value=s.rules[k]
  }
  $('undo').disabled=!history.length
  $('editor').hidden=!editing
  $('play').hidden=editing
  $('edit').textContent=editing?'完成编辑':'编辑棋盘'
  $('fire').textContent='火焰符 × '+s.fire
  $('fire').classList.toggle('on',sel==='fire')
  $('ice').textContent=s.frozen?'已冻结':'冰冻符 × '+s.ice
  $('fire').disabled=!s.fire||s.over
  $('ice').disabled=!s.ice||s.frozen||s.over
  $('history').innerHTML=lines.join('<br>')
  $('msg').textContent=note||(s.over?'防线失守 · 最终 '+s.score+' 分':editing?'选择画笔，再点目标格。修改立即生效。':!s.energy?'饮料已用完，可编辑补充':sel==='fire'?'点击邪祟区中的目标列':sel!==null?'点击虚线格操作，再点原格取消':'选择伙伴，再点目标格开始推演')
  for(const k of ['sea','bench','deck'])$(k).replaceChildren()
  for(let y=0;y<6;y++)for(let x=0;x<5;x++){
    const e=s.foes.find(f=>R.occupies(f,x,y))
    if(e&&(e.x!==x||R.topRow(e)!==y))continue
    const b=cell('sea',e?.type,e?.hp)
    b.style.gridColumn=(x+1)+' / span '+(e?.w||1)
    b.style.gridRow=(y+1)+' / span '+(e?Math.min(5,e.y)-y+1:1)
    b.title='第 '+(x+1)+' 列 '+(e?names[e.type]+' '+e.hp+'/'+e.max:'')
    b.onclick=ev=>{
      const rect=b.getBoundingClientRect()
      const col=x+Number(e?.w===2&&ev.clientX>rect.left+rect.width/2)
      if(sel==='fire')run({spell:'fire',col})
      else paint(x,y,e)
    }
  }
  for(let i=0;i<13;i++){
    const p=s.slots[i],b=cell(i<10?'deck':'bench',p?.type,'Lv.'+p?.level)
    if(!R.open(s,i)){
      b.classList.add('locked')
      b.textContent='未开启'
      continue
    }
    if(p)b.title=names[p.type]+' · 攻击 '+R.power(s,p)
    if(sel===i)b.classList.add('selected')
    if(sel!==null&&R.action(s,sel,i))b.classList.add('legal')
    b.onclick=()=>slot(i)
    b.dataset.index=i
    if(p&&!editing&&!s.over){
      b.style.touchAction='none'
      b.onpointerdown=e=>{if(e.button===0)drag=i}
    }
  }
  for(const b of $('tools').children)b.classList.toggle('on',b.value===tool)
  for(const k of ['turn','energy','score','fire','ice'])$('v'+k).value=s[k]
  updateHint()
}
let hintKey='',result=null,timer
const locationName=i=>i>=10?'休息区第'+(i-9)+'格':(i<5?'前排':'后排')+(i%5+1)+'列'
function updateHint(){
  clearTimeout(timer)
  const tip=$('tip')
  tip.replaceChildren()
  for(const el of document.querySelectorAll('.hint')){
    el.classList.remove('hint','to')
    delete el.dataset.tag
  }
  if(editing||s.over||!s.energy||!$('assist').checked)return
  const key=JSON.stringify(s)
  function show(a){
    if(!a){tip.textContent='暂无可操作的伙伴';return}
    if(a.spell){
      if(sel!==null&&sel!=='fire')return
      $(a.spell).classList.add('hint')
      tip.textContent='普通操作都会漏怪，先用'+(a.spell==='ice'?'冰冻符':'火焰符清第 '+(a.col+1)+' 列')
      return
    }
    if(sel!==null&&sel!==a.i)return
    const kind=R.action(s,a.i,a.j)
    for(const [index,tag] of [[a.i,'起'],[a.j,'放']]){
      const el=document.querySelector('[data-index="'+index+'"]')
      el.classList.add('hint')
      if(tag==='放')el.classList.add('to')
      el.dataset.tag=tag
    }
    tip.textContent=kind+' · '+locationName(a.i)+' → '+locationName(a.j)
    const note=document.createElement('small')
    note.textContent=a.failed?(a.safeTurns?'搜索到第 '+(a.safeTurns+1)+' 回合有漏怪风险':'当前无可保命的普通操作'):'仅按可见目标推演，可守住 '+a.safeTurns+' 回合'
    tip.append(note)
  }
  if(hintKey===key)return show(result)
  tip.textContent='正在推演…'
  const search=recommend(s,R)
  function advance(){
    const next=search.next()
    if(!next.done){timer=setTimeout(advance,0);return}
    hintKey=key
    result=next.value
    show(result)
  }
  timer=setTimeout(advance,0)
}
$('assist').onchange=updateHint
for(const k in icons){
  const b=document.createElement('button')
  b.value=k
  b.textContent=icons[k]+' '+names[k]
  b.onclick=()=>{tool=k;render()}
  $('tools').append(b)
}
for(const [k,title] of Object.entries({turn:'回合',energy:'饮料',score:'积分',fire:'火焰符',ice:'冰冻符'})){
  const label=document.createElement('label')
  label.innerHTML=title+' <input type="number" min="0" id="v'+k+'"> '
  $('values').append(label)
  $('v'+k).onchange=()=>{
    const v=num('v'+k)
    save();s[k]=v;render()
  }
}
for(const k of ['spawn','capacity'])$(k).onchange=()=>{
  if(k==='capacity'&&s.slots.slice(10+Number($(k).value)).some(Boolean))return render('请先移走即将关闭的格子里的伙伴')
  save()
  s.rules[k]=k==='spawn'?$(k).checked:Number($(k).value)
  sel=null;render()
}
$('fire').onclick=()=>{sel=sel==='fire'?null:'fire';render()}
$('ice').onclick=()=>run({spell:'ice'})
$('undo').onclick=()=>{
  if(history.length)[s,lines]=history.pop()
  sel=null
  if(s.over)editing=false
  render()
}
$('restart').onclick=()=>{
  save()
  s={...R.start(num('seed')) ,rules:{...s.rules}}
  lines=[];sel=null;editing=false;render()
}
$('edit').onclick=()=>{
  if(s.over)return render('请先撤销或重新开局')
  editing=!editing;sel=null;render()
}
$('clear').onclick=()=>{save();s.slots.fill(null);s.foes=[];render()}
const guide=$('guide')
$('helpButton').onclick=()=>{
  guide.showModal()
  guide.scrollTop=0
}
$('guideDone').onclick=$('guideClose').onclick=()=>guide.close()
guide.onclose=()=>{
  try{localStorage.setItem('zjtl.guide.v1','seen')}catch{}
}
let seenGuide=false
try{seenGuide=localStorage.getItem('zjtl.guide.v1')==='seen'}catch{}
if(!seenGuide)guide.showModal()
render()
