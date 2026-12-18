;(() => {
  const dialog=$('capture'), canvas=$('preview'), ctx=canvas.getContext('2d')
  const board=document.createElement('canvas')
  board.width=500
  board.height=820
  const raw=board.getContext('2d',{willReadFrequently:true})
  const note=text=>$('shotNote').textContent=text
  const prompts=['邪祟区左上角','邪祟区右下角','黄色上阵区左上角','黄色上阵区右下角']
  let photo,points=[],last,draft,brush='fish',serial=0
  const partner=()=>brush==='bolt'||brush==='wave'
  const number=()=>num('shotNum',1,partner()?10:99999999)
  function reset(){
    points=[]
    draft=null
    $('review').hidden=true
    $('cropShot').disabled=!photo
    $('reuseShot').hidden=!(photo&&last&&Math.abs(photo.width/photo.height/last.aspect-1)<.02)
    if(!photo){
      canvas.width=400
      canvas.height=120
      note('请粘贴截图（Ctrl+V）或选择图片，包含完整邪祟区和上阵区。图片不会上传。')
      return
    }
    const scale=Math.min(1,2000/Math.max(photo.width,photo.height))
    canvas.width=Math.round(photo.width*scale)
    canvas.height=Math.round(photo.height*scale)
    ctx.drawImage(photo,0,0,canvas.width,canvas.height)
    note('1 / 4 · 点击'+prompts[0]+'，以格子外边界为准。')
  }
  function open(){
    if(!dialog.open){reset();dialog.showModal()}
  }
  async function load(file){
    if(!file)return
    open()
    const id=++serial
    const url=URL.createObjectURL(file)
    try{
      const img=new Image()
      img.src=url
      await img.decode()
      if(id!==serial)return
      photo=img
      reset()
      const detected=locateBoard(ctx.getImageData(0,0,canvas.width,canvas.height))
      if(detected){
        points=detected
        prepare()
        guess()
      }
    }catch{
      if(id===serial)note('图片读取失败，请使用 PNG 或 JPEG 截图。')
    }finally{URL.revokeObjectURL(url)}
  }
  $('importShot').onclick=open
  $('cancelShot').onclick=()=>dialog.close()
  dialog.onclose=()=>{serial++;photo=null;reset();raw.clearRect(0,0,500,820)}
  $('chooseShot').onclick=()=>$('shotFile').click()
  $('shotFile').onchange=e=>{load(e.target.files[0]);e.target.value=''}
  document.addEventListener('paste',e=>{
    const file=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'))
    if(file){e.preventDefault();load(file)}
  })
  $('cropShot').onclick=reset
  $('reuseShot').onclick=()=>{points=last.points.slice();prepare()}
  function prepare(){
    // 每个区域独立归一化，忽略窗口大小、留白和两区间距。
    for(const [i,y,h] of [[0,0,600],[2,620,200]]){
      const a=points[i],b=points[i+1]
      raw.drawImage(photo,a.x*photo.width,a.y*photo.height,
        (b.x-a.x)*photo.width,(b.y-a.y)*photo.height,0,y,500,h)
    }
    canvas.width=500
    canvas.height=820
    draft=structuredClone(s)
    draft.foes=[]
    draft.slots.fill(null)
    draft.rules.spawn=false
    draft.over=false
    draft.frozen=false
    $('shotScore').value=draft.score
    $('shotCapacity').value=draft.rules.capacity
    $('shotNum').value=1
    $('shotMax').value=''
    $('review').hidden=false
    $('reuseShot').hidden=true
    note('核对网格位置，选画笔点格子。也可以先试填。')
    draw()
  }
  function locate(p){
    const n=points.length
    if(n%2){
      const a=points[n-1]
      if((p.x-a.x)*photo.width<25||(p.y-a.y)*photo.height<10)
        return note('请点击区域右下角。如需重选，点“重新定位”。')
    }
    if(n===2&&p.y<points[1].y-.01)return note('请点邪祟区下方的黄色上阵区左上角。')
    points.push(p)
    if(points.length===4)return prepare()
    ctx.fillStyle='#ffda76'
    ctx.lineWidth=Math.max(2,canvas.width/300)
    ctx.strokeStyle='#ffda76'
    if(n===1)ctx.strokeRect(points[0].x*canvas.width,points[0].y*canvas.height,(p.x-points[0].x)*canvas.width,(p.y-points[0].y)*canvas.height)
    ctx.beginPath()
    ctx.arc(p.x*canvas.width,p.y*canvas.height,canvas.width/100,0,Math.PI*2)
    ctx.fill()
    note((n+2)+' / 4 · 点击'+prompts[n+1])
  }
  function draw(){
    ctx.clearRect(0,0,500,820)
    ctx.drawImage(board,0,0)
    ctx.font='bold 18px system-ui'
    for(let i=0;i<40;i++){
      const x=i%5,y=Math.floor(i/5),l=x*100,t=y*100+(i>=30?20:0)
      const e=i<30?draft.foes.find(f=>R.occupies(f,x,y)):draft.slots[i-30]
      ctx.strokeStyle=e?'#ffde80':'#ffffff88'
      ctx.lineWidth=e?4:1
      ctx.strokeRect(l+2,t+2,96,96)
      if(!e||e.type==='giant'&&(x!==e.x||y!==e.y))continue
      const tag={giant:'大',fish:'邪',map:'卷',box:'瓶',bolt:'李',wave:'秦'}[e.type]+(e.level||e.hp)
      ctx.fillStyle='#10272fee'
      ctx.fillRect(l+3,t+3,Math.min(94,ctx.measureText(tag).width+12),26)
      ctx.fillStyle='#ffde80'
      ctx.fillText(tag,l+8,t+23,85)
    }
    for(const [k,b] of Array.from($('shotBench').children).entries()){
      const u=draft.slots[k+10]
      b.disabled=!R.open(draft,k+10)
      b.textContent=u?icons[u.type]+u.level:b.disabled?'未开启':'空位 '+(k+1)
    }
  }
  function put(i){
    if(brush!=='erase'&&!partner())return note('请先选择李追远、秦璃或擦除。')
    draft.slots[i]=brush==='erase'?null:R.unit(brush,number())
    draw()
  }
  canvas.onclick=e=>{
    if(!photo)return
    const rect=canvas.getBoundingClientRect()
    const p={x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height}
    if(!draft)return locate(p)
    const x=Math.floor(p.x*5),py=p.y*820
    if(x<0||x>=5||py>=820||py<0||(py>=600&&py<620))return
    if(py>=620)return put(Math.floor((py-620)/100)*5+x)
    if(partner())return note('伙伴只能放在黄色上阵区或休息区。')
    const y=Math.floor(py/100)
    const prev=draft.foes
    draft.foes=prev.filter(f=>!R.occupies(f,x,y))
    const hp=number()
    if(brush!=='erase'&&!R.add(draft,brush,x,y,hp,Math.max(hp,num('shotMax')))){
      draft.foes=prev
      return note('大型邪祟需要相邻两列，不能与其他标记重叠。')
    }
    draw()
  }
  for(const [key,name] of Object.entries(names)){
    const b=document.createElement('button')
    b.textContent=name
    b.classList.toggle('on',key===brush)
    b.onclick=()=>{
      brush=key
      for(const el of $('brushes').children)el.classList.toggle('on',el===b)
      $('shotNum').max=partner()?10:99999999
      $('shotNum').value=1
      $('shotMax').value=''
      note(name+' · '+(partner()?'输入等级，点击伙伴所在格。':'在截图上点击对应格。'))
    }
    $('brushes').append(b)
  }
  for(let k=10;k<13;k++){
    const b=document.createElement('button')
    b.onclick=()=>put(k)
    $('shotBench').append(b)
  }
  function sync(){
    draft.score=num('shotScore')
    const n=Number($('shotCapacity').value)
    if(draft.slots.slice(10+n).some(Boolean)){
      $('shotCapacity').value=draft.rules.capacity
      note('请先擦除即将关闭的休息区伙伴。')
    }else draft.rules.capacity=n
    draw()
  }
  $('shotCapacity').onchange=$('shotScore').onchange=sync
  function locateBoard({data,width:w,height:h}){
    // 先找连续两排黄色格，再用上方七条横线验证灰色棋盘。
    const bands=[]
    for(let y=0;y<h;y++){
      let left=w,right=0,n=0
      for(let x=0;x<w;x++){
        const i=4*(y*w+x),r=data[i],g=data[i+1],b=data[i+2]
        if(r>150&&g>125&&r-g>8&&r-g<60&&g-b>19&&g-b<80){
          left=Math.min(left,x);right=x;n++
        }
      }
      if(n<w*.12)continue
      let band=bands.at(-1)
      if(!band||band.end<y-1){band={start:y,left:[],right:[]};bands.push(band)}
      band.end=y;band.left.push(left);band.right.push(right)
    }
    const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]
    for(let i=1;i<bands.length;i++){
      const a=bands[i-1],b=bands[i],pitch=(b.end-a.start)/1.94
      if(pitch<20||Math.min(a.left.length,b.left.length)<pitch*.7||b.start-a.end>pitch*.18)continue
      const l=median(a.left.concat(b.left)),r=median(a.right.concat(b.right))
      if((r-l)/pitch<4.5||(r-l)/pitch>6.4)continue
      const lines=[]
      for(let k=0;k<=6;k++){
        let best=0,row=0
        const center=a.start-(6.43-k)*pitch
        for(let y=Math.max(0,Math.round(center-.2*pitch));y<center+.2*pitch;y++){
          let dark=0
          for(let x=l;x<r;x++)if(data[4*(y*w+x)+1]<55)dark++
          if(dark>best){best=dark;row=y}
        }
        if(best>(r-l)*.49)lines.push(row)
      }
      if(lines.length!==7)continue
      const x1=Math.max(0,(l-.035*pitch)/w),x2=Math.min(1,(r+.04*pitch)/w)
      return [{x:x1,y:lines[0]/h},{x:x2,y:lines[6]/h},
        {x:x1,y:(a.start-.025*pitch)/h},{x:x2,y:(b.end+.03*pitch)/h}]
    }
  }
  // 4×5 分区的白色笔画密度，仅为旧截图中的 1～4 建立样本。
  const digits=['27200330055003303993','34910044004301704996','36930044039100174694',
    '00950593365566960055','29500330055003307995','26930033008302505996']
  function digit(x,y){
    const d=raw.getImageData(x-10,y-10,20,20).data
    let l=20,r=0,t=20,b=0
    const dots=[]
    for(let j=0;j<400;j++){
      if(Math.min(d[4*j],d[4*j+1],d[4*j+2])<175)continue
      const u=j%20,v=Math.floor(j/20)
      l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v)
      dots.push([u,v])
    }
    const w=r-l+1,h=b-t+1
    if(w<4||w>13||h<9||h>18)return 1
    const bins=Array(20).fill(0)
    for(const [u,v] of dots)bins[4*Math.floor((v-t+.5)*5/h)+Math.floor((u-l+.5)*4/w)]++
    const stem=dots.filter(([u,v])=>v>t+h*.23&&v<t+h*.78)
    if(stem.length&&Math.max(...stem.map(p=>p[0]))-Math.min(...stem.map(p=>p[0]))<=3)return 1
    const diff=digits.map(ref=>bins.reduce((sum,n,i)=>sum+(Math.min(9,n*180/w/h)-Number(ref[i]))**2,0))
    return diff.indexOf(Math.min(...diff))%4+1
  }
  $('guessShot').onclick=guess
  function guess(){
    // 血条位于格子底部，跨列血条中心位于两格之间。
    for(let y=0;y<6;y++){
      const bars=[]
      for(let cx=50;cx<=450;cx+=50){
        const d=raw.getImageData(cx-43,y*100+59,86,38).data
        let n=0
        for(let i=0;i<d.length;i+=4)if(d[i+1]>d[i]+50&&d[i+1]>140&&d[i+2]>d[i]+30)n++
        bars.push({cx,n})
      }
      for(const {cx,n} of bars){
        if(n<400||bars.some(a=>Math.abs(a.cx-cx)===50&&a.n>=n))continue
        const big=cx%100===0
        R.add(draft,big?'giant':'fish',Math.floor((cx-50)/100),y,digit(cx+12,y*100+80))
      }
    }
    for(let i=0;i<40;i++){
      const x=i%5,y=Math.floor(i/5)
      const data=raw.getImageData(x*100,y*100+(i>=30?20:0),100,100).data
      let red=0,purple=0,ink=0,blue=0,pink=0,orange=0
      for(let j=0;j<data.length;j+=4){
        const r=data[j],g=data[j+1],b=data[j+2],bottom=j>=26000
        if(r>120&&r>g*1.55&&r>b*1.3)red++
        if(b>95&&b>g*1.5&&r>g*1.3)purple++
        const col=(j/4)%100
        if(j>6000&&!bottom&&col>15&&col<85&&Math.max(r,g,b)<55)ink++
        if(!bottom&&b>r+28&&b>g+15)blue++
        if(bottom&&r>130&&b>g*1.3&&r>g*1.7)pink++
        if(bottom&&r>150&&g<160&&g>b*1.65)orange++
      }
      if(i<30){
        if(red>350)R.add(draft,purple>75?'map':'box',x,y)
        else if(ink>420&&red===0&&blue===0)R.add(draft,'fish',x,y)
      }else if(!draft.slots[i-30]&&blue>220&&(pink>35||orange>60))
        draft.slots[i-30]=R.unit(pink>35?'wave':'bolt',digit(x*100+62,620+(y-6)*100+79))
    }
    note('已试填。仅支持单个数字 1～4，其他数字可能误读。请核对血量、等级、积分和休息区。')
    draw()
  }
  $('applyShot').onclick=()=>{
    sync()
    last={aspect:photo.width/photo.height,points:points.slice()}
    save()
    s=draft
    sel=null
    lines=[]
    editing=true
    dialog.close()
    render('已导入。请核对积分、饮料、回合和符咒，再点“完成编辑”。')
  }
  // 屏幕共享由用户发起。选区确认后只采样框内像素。
  const region=$('region'),view=$('regionCanvas'),pen=view.getContext('2d')
  const video=document.createElement('video')
  video.muted=true
  video.playsInline=true
  const still=document.createElement('canvas'),sample=document.createElement('canvas')
  sample.width=150
  sample.height=240
  const pixels=sample.getContext('2d',{willReadFrequently:true})
  const status=msg=>$('watchNote').textContent=msg
  let stream,tick,area,anchor,baseline,processed,since,sourceW,sourceH,previousBoard,updates=0
  function stop(msg){
    clearInterval(tick)
    if(stream)stream.getTracks().forEach(track=>track.stop())
    stream=null
    video.srcObject=null
    if(region.open)region.close()
    $('watch').disabled=false
    $('refreshNow').disabled=true
    $('reframe').hidden=$('stopWatch').hidden=true
    view.width=still.width=1
    baseline=processed=area=anchor=null
    status(msg)
  }
  $('stopWatch').onclick=$('abortRegion').onclick=()=>stop('已停止监看和共享。')
  region.oncancel=()=>stop('已取消共享。')
  window.addEventListener('pagehide',()=>stop('已停止监看。'))
  $('watch').onclick=async()=>{
    if(!window.isSecureContext||!navigator.mediaDevices?.getDisplayMedia){
      status('当前环境无法共享屏幕。请用桌面浏览器打开 HTTPS 站点或本地单文件版，也可直接导入截图。')
      $('offline').hidden=location.protocol!=='http:'||!window.ReefBundled
      return
    }
    $('watch').disabled=true
    status('请选择游戏窗口。共享期间浏览器可读取所选窗口，画面不会上传。')
    try{
      stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:10}},audio:false})
      const track=stream.getVideoTracks()[0]
      track.onended=()=>{if(stream?.getVideoTracks()[0]===track)stop('浏览器已结束共享。')}
      video.srcObject=stream
      await video.play()
      if(video.srcObject!==stream||!stream)return
      updates=0
      frame()
    }catch(e){
      stop(e.name==='NotAllowedError'?'共享已取消或未获授权。':'无法读取共享画面，请重新选择游戏窗口。')
    }
  }
  function frame(){
    clearInterval(tick)
    sourceW=video.videoWidth
    sourceH=video.videoHeight
    if(!sourceW||!sourceH)return stop('共享窗口没有画面，请重新选择。')
    const scale=Math.min(1,1800/sourceW,1400/sourceH)
    view.width=still.width=Math.round(sourceW*scale)
    view.height=still.height=Math.round(sourceH*scale)
    still.getContext('2d').drawImage(video,0,0,view.width,view.height)
    pen.drawImage(still,0,0)
    area=anchor=baseline=processed=previousBoard=null
    $('startRegion').disabled=true
    region.showModal()
  }
  $('reframe').onclick=frame
  function coords(e){
    const r=view.getBoundingClientRect()
    const clamp=n=>Math.max(0,Math.min(1,n))
    return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)]
  }
  view.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    anchor=coords(e)
    view.setPointerCapture(e.pointerId)
    $('startRegion').disabled=true
  }
  view.onpointermove=e=>{
    if(!anchor||!e.isPrimary)return
    const [x,y]=coords(e),[u,v]=anchor
    area=[Math.min(x,u),Math.min(y,v),Math.abs(x-u),Math.abs(y-v)]
    const rect=area.map((n,i)=>n*(i%2?view.height:view.width))
    pen.drawImage(still,0,0)
    pen.fillStyle='#04141cb0'
    pen.fillRect(0,0,view.width,view.height)
    if(rect[2]&&rect[3])pen.drawImage(still,...rect,...rect)
    pen.strokeStyle='#7dffcf'
    pen.lineWidth=3
    pen.strokeRect(...rect)
    $('startRegion').disabled=area[2]*sourceW<120||area[3]*sourceH<180
  }
  view.onpointerup=e=>{view.onpointermove(e);anchor=null}
  view.onpointercancel=()=>{anchor=null;area=null;$('startRegion').disabled=true}
  // 对比稳定期首帧，避免缓慢移动被当作静止。局部变化也要能触发，例如血量数字。
  function changed(a,b){
    if(!b)return true
    let count=0
    for(let i=0;i<a.length;i+=4){
      const delta=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
      if(delta>100&&++count>=6)return true
    }
    return false
  }
  function scan(manual){
    if(!stream||!area||region.open)return
    if(dialog.open||editing||drag!==null||(!manual&&sel!==null)){
      baseline=null
      return status(manual?'请先完成编辑或拖动，再点立即更新。':'正在编辑或操作，监看暂停。结束操作后自动恢复。')
    }
    if(video.readyState<2||stream.getVideoTracks()[0].muted){
      baseline=null
      return status(manual?'共享画面暂不可用，请稍后再点立即更新。':'等待共享画面恢复…')
    }
    if(video.videoWidth!==sourceW||video.videoHeight!==sourceH){
      clearInterval(tick)
      return status('共享窗口尺寸已变化，请重新框选。')
    }
    const rect=area.map((n,i)=>n*(i%2?sourceH:sourceW))
    if(!manual){
      pixels.drawImage(video,...rect,0,0,150,240)
      const data=pixels.getImageData(0,0,150,240).data
      if(changed(data,baseline)){
        baseline=data
        since=performance.now()
        return status('监看中 · 等待画面稳定 1 秒…')
      }
      if(performance.now()-since<1000)return
      if(!changed(data,processed))return status(lastMessage)
      processed=data
    }
    const image=document.createElement('canvas')
    const scale=Math.min(1,1800/Math.max(rect[2],rect[3]))
    image.width=Math.round(rect[2]*scale)
    image.height=Math.round(rect[3]*scale)
    const context=image.getContext('2d')
    context.drawImage(video,...rect,0,0,image.width,image.height)
    const detected=locateBoard(context.getImageData(0,0,image.width,image.height))
    if(!detected){
      lastMessage='未找到完整棋盘，保留原局面。请检查选区或重新框选。'
      return status(lastMessage)
    }
    photo=image
    points=detected
    prepare()
    guess()
    const next=draft
    photo=null
    reset()
    if(!next.slots.some(Boolean)){
      lastMessage='未识别到上阵伙伴，保留原局面。请重新框选或手动导入。'
      return status(lastMessage)
    }
    const signature=JSON.stringify([next.foes,next.slots.slice(0,10)])
    if(manual||signature!==previousBoard){
      previousBoard=signature
      next.slots.splice(10,3,...s.slots.slice(10))
      next.frozen=s.frozen
      save()
      s=next
      sel=null
      lines=[]
      updates++
      render()
    }
    lastMessage=(manual?'手动更新完成':'监看中')+' · 已同步 '+updates+' 次。请核对血量、等级和休息区，数字仅试识别 1～4。'
    status(lastMessage)
  }
  let lastMessage=''
  function readFrame(manual){
    try{scan(manual)}catch{stop('画面读取失败，已停止共享。请重新选择窗口。')}
  }
  function setMode(){
    clearInterval(tick)
    baseline=processed=previousBoard=null
    const manual=$('manualMode').checked
    $('refreshNow').hidden=!manual
    $('refreshNow').disabled=!stream||!area
    if(!stream||!area)return status(manual?'请先点击监看区域并框选棋盘，再点立即更新。':'')
    if(manual)return status('手动模式 · 共享仍在进行，仅在点击立即更新时识别。')
    tick=setInterval(()=>readFrame(false),150)
    status('监看中 · 等待画面稳定 1 秒…')
  }
  $('manualMode').onchange=$('autoMode').onchange=setMode
  $('refreshNow').onclick=()=>readFrame(true)
  setMode()
  $('startRegion').onclick=()=>{
    if(!area||!stream)return
    region.close()
    view.width=still.width=1
    $('reframe').hidden=$('stopWatch').hidden=false
    setMode()
  }
})()
