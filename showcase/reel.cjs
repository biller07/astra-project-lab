const {createCanvas}=require('@napi-rs/canvas')
const {Porcelain}=require('./flower.js')
const {spawn}=require('node:child_process')
const {writeFileSync}=require('node:fs')
const {once}=require('node:events')
const W=1280,H=720,fps=24,n=4*7*fps
const c=createCanvas(W,H),ctx=c.getContext('2d'),flower=createCanvas(650,650),f=flower.getContext('2d')
const ink='#102e2b',paper='#f9f5ea',jade='#126e60',mint='#bdead0',pink='#ed997b'
function label(txt,x,y,size,fill=ink,bold=500,mono=false) {
 ctx.font=bold+' '+size+'px '+(/[一-鿿]/.test(txt)?'"Heiti TC"':mono?'"Menlo"':'"Helvetica Neue"')
 ctx.fillStyle=fill;ctx.fillText(txt,x,y)
}
function box(x,y,w,h,r,color){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=color;ctx.fill()}
const clamp=v=>Math.max(0,Math.min(1,v))
function ease(v){v=clamp(v);return v*v*(3-2*v)}
function dot(x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
function frame(i){
 const s=Math.floor(i/(fps*7)),t=(i%(7*fps))/fps,dark=s%2===0,bg=dark?ink:paper,fg=dark?paper:ink,accent=dark?mint:jade
 box(0,0,W,H,0,bg)
 const meta=['POCKET PEONY','CLIPLOOM','DEADLINE LAB','QUEUE CLINIC']
 const titles=['一朵花，分六层看','重跑一次，会存几份？','哪一天才是截止日？','确认丢了，别写两次']
 label('ASTRA 6.3    /    BUILD NOTES',70,65,18,accent,500,true)
 label('0'+(s+1)+'   '+meta[s],922,65,19,fg,600,true)
 box(70,95,1140,1,0,dark?'#5d726a':'#c2cbbf')
 ctx.save();ctx.globalAlpha=ease(t/.42);ctx.translate(0,14*(1-ease(t/.6)))
 label(titles[s],70,205,55,fg,700)
 if(s===0){
  const split=ease((t-2.2)/2.1)*(1-ease((t-5.35)/1.5)),ang=1.06-.79*ease((t-1)/2)+.79*ease((t-5)/1.9)
  const m=Porcelain.model(.35+.6*ease(t/2.6),split,6)
  const raster=Porcelain.renderer(m),image=f.createImageData(650,650)
  raster(image,.5+t*.53,ang,[254,185,178],650*(.144-.063*split),.8+.19*split)
  f.putImageData(image,0,0)
  ctx.drawImage(flower,610,68,625,625)
  label('转动模型，再沿花轴拆开。',72,275,29,mint)
  label('换一个视角，观察花瓣如何遮住花蕊。',72,321,25,paper)
  label('50',69,477,102,paper,600)
  label('片花瓣',202,469,26,mint)
  for(let j=0;j<6;j++)box(76+j*66,525,54,10,5,j<t*1.65?pink:'#4c6e65')
  label('原创参数曲面  ·  艺术示意',72,612,21,mint)
 }else if(s===1){
  label('同一批两项模拟文件，依次运行四次。',72,269,27,jade)
  const stages=['首次归档','原样重跑','少一项再跑','遇到验证页'],counts=[2,0,1,0]
  for(let j=0;j<4;j++){
   const k=ease((t-.6-1.12*j)/.7),x=72+j*287
   box(x,332,261,205,18,j%2?'#e6eade':'#e9ebe3')
   label('0'+(j+1)+'  '+stages[j],x+18,382,23,ink,600)
   if(k>0){ctx.globalAlpha=k;label('+'+counts[j],x+18,488,74,jade,700,true);ctx.globalAlpha=1}
   for(let l=0;l<counts[j];l++)box(x+161+l*29,496-64*k,22,64*k,4,pink)
  }
  label('数值为新增媒体请求数。隔离 Chrome 测试，使用模拟响应。',72,611,22,jade)
 }else if(s===2){
  label('把评审日当成交稿日，会把已经关闭的比赛留在清单里。',72,270,26,mint)
  for(let j=0;j<2;j++){
   const y=365+114*j, v=[6,16][j],k=ease((t-.6-j*1.95)/1.55)
   label(['取最末日期','按阶段和时区'][j],72,y+28,26,paper,600)
   for(let u=0;u<16;u++)box(306+u*45,y-8,36,48,7,u+1<=Math.round(v*k)?(j?mint:pink):'#36554e')
   label(Math.round(v*k)+' / 16',1055,y+29,31,paper,600,true)
  }
  label('固定回归集  ·  4 条公开日程与 12 条合成案例，仅限本组规则实验。',72,611,22,mint)
 }else{
  label('同一笔操作，业务写入成功，但第一次确认丢失。',72,270,27,jade)
  for(let j=0;j<2;j++){
   const y=373+120*j
   label(['直接重试','检查幂等键'][j],72,y+9,27,ink,600)
   box(295,y-2,742,4,2,'#c8d3c9')
   const k=ease((t-.5)/4.2)
   box(295,y-2,742*k,4,2,j?jade:'#b85033')
   ;['首次写入','超时','重新投递',j?'跳过重复':'再次写入'].forEach((txt,u)=>{
    const x=295+u*247
    dot(x,y,k+.001>=u/3?13:8,k+.001>=u/3?(j?jade:'#b85033'):'#adc2b3')
    label(txt,x-35,y+48,21,ink)
   })
   if(k>.98)label(j?'1 次':'2 次',1120,y+10,29,j?jade:'#b85033',700)
  }
  label('同一故障的两种处理方式  ·  本地离散事件模拟，横轴为事件顺序。',72,611,22,jade)
 }
 ctx.restore()
 for(let j=0;j<4;j++){let x=72+j*288;box(x,664,270,4,2,dark?'#48635e':'#ccd3c9');let d=clamp(i/(fps*7)-j);if(d>0)box(x,664,270*d,4,2,accent)}
}
async function main(){
 const ff=spawn(process.argv[2],['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',W+'x'+H,'-r',''+fps,'-i','-','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','-an','-map_metadata','-1','showcase/build-notes.mp4'],{stdio:['pipe','ignore','inherit']})
 const done=once(ff,'exit')
 for(let i=0;i<n;i++){
  frame(i)
  if([76,312,473,659].includes(i))writeFileSync('showcase/still-'+i+'.png',c.toBuffer('image/png'))
  if(!ff.stdin.write(Buffer.from(ctx.getImageData(0,0,W,H).data.buffer)))await once(ff.stdin,'drain')
 }
 ff.stdin.end()
 const [status]=await done
 if(status!==0)throw Error('Encoder exited '+status)
 console.log(n+' frames verified by encoder')
}
main().catch(e=>{console.error(e);process.exitCode=1})
