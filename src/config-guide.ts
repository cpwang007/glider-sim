import type { Lang } from './i18n';
import type { InfoId } from './info';

const labels: Record<Exclude<InfoId, 'ceiling'>, [string,string,string,string]> = {
 cg:['Forward balance','Aft balance','重心靠前','重心靠后'],
 decalage:['Less pitch-up trim','More pitch-up trim','较少抬头','较多抬头'],
 tail:['Tail below wing','Tail above wing','尾翼较低','尾翼较高'],
 rudder:['Left rudder','Right rudder','方向舵偏左','方向舵偏右'],
 dihedral:['Flatter wings','Higher wingtips','机翼更平','翼尖更高'],
 stab:['Left side lower','Right side lower','左侧较低','右侧较低'],
 warp:['Left wing steeper','Right wing steeper','左翼安装角较大','右翼安装角较大'],
 wingInc:['Wing flatter to body','Wing steeper to body','机翼相对机身更平','机翼相对机身更翘'],
 ballast:['Less nose weight','More nose weight','配重较少','配重较多'],
 tailArm:['Shorter tail arm','Longer tail arm','尾力臂较短','尾力臂较长'],
 tailArea:['Smaller stabilizer','Larger stabilizer','平尾较小','平尾较大'],
 launch:['Shallow launch','Steep launch','较平发射','较陡发射'],
 stretch:['Shorter pull','Longer pull','拉伸较短','拉伸较长'],
 bank:['Left wing lower','Right wing lower','左翼较低','右翼较低'],
};
export function controlEnds(id: Exclude<InfoId,'ceiling'>, lang:Lang): [string,string] {
 const e=labels[id]; return lang==='zh'?[e[2],e[3]]:[e[0],e[1]];
}
const a='#087d86', ink='#253b50', muted='#64798c', pale='#e0eaf0';
const line=(x:number,y:number,u:number,v:number,color=ink,w=3)=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const ref=(x:number,y:number,u:number,v:number)=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${muted}" stroke-width="2" stroke-dasharray="6 5"/>`;
const rect=(x:number,y:number,w:number,h:number,fill=pale,stroke=ink)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
const dot=(x:number,y:number,r=7,color=a)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="white" stroke-width="2"/>`;
const text=(x:number,y:number,s:string,color=ink,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-size="14" font-weight="650" font-family="inherit">${s}</text>`;
const tilt=(x:number,y:number,h:number,d:number,color=a)=>{const r=d*Math.PI/180;return line(x-h*Math.cos(r),y-h*Math.sin(r),x+h*Math.cos(r),y+h*Math.sin(r),color,8)};
const arrow=(x:number,y:number,u:number,v:number)=>{const r=Math.atan2(v-y,u-x);return line(x,y,u,v,a,3)+line(u,v,u-10*Math.cos(r-.5),v-10*Math.sin(r-.5),a,3)+line(u,v,u-10*Math.cos(r+.5),v-10*Math.sin(r+.5),a,3)};
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const arc=(x:number,y:number,r:number,start:number,end:number)=>{
 if(Math.abs(start-end)<.01)return '';
 const p=(d:number)=>[x+r*Math.cos(d*Math.PI/180),y+r*Math.sin(d*Math.PI/180)];
 const [sx,sy]=p(start),[ex,ey]=p(end);
 return `<path d="M${sx} ${sy} A${r} ${r} 0 0 ${end>start?1:0} ${ex} ${ey}" fill="none" stroke="${a}" stroke-width="2.5"/>`;
};
const dimension=(x:number,y:number,u:number,v:number)=>{
 const d=Math.atan2(v-y,u-x);
 return line(x,y,u,v,a,2)+line(x,y,x+7*Math.cos(d-.5),y+7*Math.sin(d-.5),a,2)+line(x,y,x+7*Math.cos(d+.5),y+7*Math.sin(d+.5),a,2)+line(u,v,u-7*Math.cos(d-.5),v-7*Math.sin(d-.5),a,2)+line(u,v,u-7*Math.cos(d+.5),v-7*Math.sin(d+.5),a,2);
};

type Translation = [string,string];
const measurements: Record<InfoId,Translation> = {
 cg:['Distance from leading edge ÷ wing chord × 100%','前缘到重心的距离 ÷ 翼弦长度 × 100%'],
 decalage:['Wing angle − horizontal tail angle','机翼安装角 − 水平尾翼安装角'],
 wingInc:['Wing angle relative to the fuselage centerline','机翼弦线相对机身轴线的角度'],
 tail:['Tail height − wing height','水平尾翼高度 − 机翼高度'],
 rudder:['Fin angle relative to the aircraft centerline','垂直尾翼相对机身轴线的偏角'],
 dihedral:['One wing panel’s angle above horizontal (not the whole V)','单侧机翼相对水平线的上反角（不是整个 V 的夹角）'],
 stab:['Horizontal tail angle relative to level wings','水平尾翼相对机翼水平基准的倾角'],
 warp:['Right wing incidence − left wing incidence','右翼安装角 − 左翼安装角'],
 ballast:['Added mass at the nose, in grams','机头额外配重，单位为克'],
 tailArm:['Wing-to-tail aerodynamic-center distance ÷ 16 cm × 100%','机翼与尾翼气动中心间距 ÷ 16 厘米 × 100%'],
 tailArea:['Horizontal tail area ÷ default tail area × 100%','水平尾翼面积 ÷ 默认面积 × 100%'],
 launch:['Fuselage angle above the horizontal at release','松手时机身轴线与水平线的夹角'],
 stretch:['Pulled rubber length − resting length','拉长后的皮筋长度 − 自然长度'],
 bank:['Whole aircraft roll angle at release, measured from level','松手时整架飞机相对水平的滚转角'],
 ceiling:['Vertical distance from floor to roof','地板到屋顶的垂直距离'],
};
export function measurementText(id:InfoId,lang:Lang):string {return measurements[id][lang==='zh'?1:0];}

// Small comparison views teach the sign convention independently of the live value.
export function comparisonVisual(id:InfoId,lang:Lang):string {
 const l=(en:string,zh:string)=>lang==='zh'?zh:en;
 let cases: Array<{label:string;body:string}> = [];
 const sample=(label:string,body:string)=>({label,body});
 const roll=(d:number)=>ref(9,34,111,34)+tilt(60,34,42,d)+dot(60,34,4,ink);
 const vShape=(d:number)=>ref(9,41,111,41)+line(60,41,16,41-d,a,5)+line(60,41,104,41-d,a,5)+dot(60,41,4,ink);
 const pair=(d:number)=>ref(15,37,105,37)+tilt(60,37,40,d);
 if(id==='bank'||id==='stab'){
  const picture=(d:number)=>id==='bank'?roll(d):line(12,17,108,17,muted,5)+ref(15,46,105,46)+tilt(60,46,28,d)+dot(60,46,4,ink);
  cases=[sample(l('− Left side down','− 左侧低'),picture(-22)),sample(l('0 Level','0 水平'),picture(0)),sample(l('+ Right side down','+ 右侧低'),picture(22))];
 }else if(id==='dihedral'){
  cases=[sample(l('0° Flat','0° 平直'),vShape(0)),sample(l('Small V','小 V 形'),vShape(10)),sample(l('Larger V','大 V 形'),vShape(22))];
 }else if(id==='decalage'||id==='wingInc'){
  cases=[sample(l('− Front lower','− 前缘较低'),pair(-20)),sample(l('0 Parallel','0 平行'),pair(0)),sample(l('+ Front higher','+ 前缘较高'),pair(20))];
 }else if(id==='rudder'){
  const fin=(d:number)=>ref(60,9,60,65)+line(60,8,60,33,muted,5)+line(60,33,60+d,63,a,6)+dot(60,33,4,ink);
  cases=[sample(l('− Left','− 左偏'),fin(-24)),sample(l('0 Straight','0 对正'),fin(0)),sample(l('+ Right','+ 右偏'),fin(24))];
 }else if(id==='tail'){
  const tail=(d:number)=>line(10,35,49,35,muted,6)+ref(49,35,112,35)+line(72,35+d,108,35+d,a,6);
  cases=[sample(l('− Below','− 较低'),tail(20)),sample(l('0 Same height','0 等高'),tail(0)),sample(l('+ Above','+ 较高'),tail(-20))];
 }else if(id==='warp'){
  const wings=(d:number)=>ref(12,20,108,20)+tilt(60,20,31,-d/2,muted)+ref(12,51,108,51)+tilt(60,51,31,d/2);
  cases=[sample(l('− Left steeper','− 左翼更翘'),wings(-26)),sample(l('0 Equal','0 相同'),wings(0)),sample(l('+ Right steeper','+ 右翼更翘'),wings(26))];
 }
 if(!cases.length)return '';
 return `<div class="sign-guide"><div class="sign-heading">${l('Compare the shapes','对照形状')}</div><div class="sign-cases">${cases.map(c=>`<div><svg viewBox="0 0 120 76" aria-hidden="true" focusable="false">${c.body}</svg><span>${c.label}</span></div>`).join('')}</div></div>`;
}

export function configVisual(id:InfoId,value:number,lang:Lang):string{
 const l=(en:string,zh:string)=>lang==='zh'?zh:en;
 let view='',note='',b='';
 const angle=(d:number)=> (d>0?'+':'')+d.toFixed(1)+'°';
 if(id==='cg'){
  view=l('Wing section · side view','机翼剖面 · 侧视');note=l('The dot is the airframe balance point, measured from the wing’s front edge.','圆点表示空机重心，从机翼前缘量起。');
  const x=48+264*value/100;
  b=`<path d="M48 92 Q120 63 312 90 Q180 104 48 92Z" fill="${pale}" stroke="${ink}" stroke-width="2"/>`+ref(48,118,312,118)+line(x,92,x,118,a,2)+dot(x,92,9)+text(x,43,l('Balance point','重心'),a)+text(x,61,value.toFixed(1)+'%',a)+dimension(48,118,x,118)+text(48,140,l('Front edge','前缘'),ink,'start')+text(312,140,l('Rear edge','后缘'),ink,'end')+dimension(48,153,312,153)+text(180,174,l('Wing chord = 100%','翼弦长度 = 100%'),muted);
 }else if(id==='decalage'||id==='wingInc'){
  view=l('Side view · nose left','侧视 · 机头向左');note=id==='decalage'?l('Wing chord compared with tail chord. Small angles exaggerated.','比较机翼与尾翼弦线。小角度已放大。'):l('Wing chord compared with the fuselage axis. Small angles exaggerated.','比较机翼弦线与机身基准。小角度已放大。');
  const d=clamp(value*4,-32,36),r=d*Math.PI/180;
  b=line(35,104,325,104,muted,3)+rect(249,99,65,8,pale,muted)+ref(73,77,325,77)+tilt(150,77,77,d)+arc(150,77,43,0,d)+text(150,24,l('Wing chord','机翼弦线'),a)+text(35,125,l('Nose','机头'),ink,'start')+text(277,65,id==='decalage'?l('Tail chord','尾翼弦线'):l('Body axis','机身轴线'),muted)+text(150,151,angle(value),a)+text(150,171,l('Angle between the lines','两条线之间的夹角'),muted);
  if(id==='wingInc') b+=line(210,104,325,104,muted,4);
  void r;
 }else if(id==='tail'){
  view=l('Side view · nose left','侧视 · 机头向左');note=l('Positive means the horizontal tail is above the wing.','正值表示水平尾翼高于机翼。');
  const y=90-value*1.25;
  b=line(35,90,315,90,muted,3)+rect(65,83,110,12)+ref(175,90,315,90)+line(270,90,270,y,muted,2)+rect(234,y-5,76,10,'#b9e5e5',a)+dot(270,y)+text(120,117,l('Wing','机翼'))+text(270,y<90?y-12:y+21,l('Tail','尾翼'),a)+text(180,171,(value>0?'+':'')+value.toFixed(0)+' mm',a);
 }else if(id==='rudder'){
  view=l('Top view · nose up','俯视 · 机头朝上');note=l('Positive: the fin trailing edge points toward the aircraft’s right.','正值表示垂直尾翼后缘偏向飞机右侧。');
  const x=180+value*15;
  b=rect(75,53,210,30)+line(180,25,180,145,ink,6)+rect(130,115,100,17)+ref(180,102,180,160)+line(180,113,x,151,a,8)+dot(x,151)+text(180,17,l('Nose','机头'))+text(60,149,l('Left','左'))+text(300,149,l('Right','右'))+text(180,179,angle(value),a);
 }else if(id==='bank'||id==='dihedral'||id==='stab'){
  view=l('Rear view · aircraft right is your right','后视 · 右侧即飞机右侧');
  note=id==='dihedral'?l('Both tips rise above the root. The V is exaggerated.','翼尖高于翼根。V 形已放大。'):id==='stab'?l('Only the horizontal tail tilts. Small angles exaggerated.','仅水平尾翼倾斜。小角度已放大。'):l('The whole airplane tilts at release; positive lowers the right wing.','发射时整架飞机倾斜，正值表示右翼较低。');
  b=ref(36,91,324,91);
  if(id==='dihedral'){const y=91-value*4.5;b+=line(180,91,56,y,a,9)+line(180,91,304,y,a,9)+dot(180,91,7,ink)+arc(180,91,53,0,Math.atan2(y-91,124)*180/Math.PI)+text(56,y-13,l('Tip','翼尖'))+text(304,y-13,l('Tip','翼尖'))+text(238,120,l('Horizontal','水平线'),muted);}
  else if(id==='stab'){b+=line(52,59,308,59,muted,8)+line(180,59,180,102,ink,4)+tilt(180,102,74,clamp(value*6,-30,30))+dot(180,102,6,ink)+text(180,38,l('Wing stays level','机翼保持水平'));}
  else b+=tilt(180,91,100,value)+dot(180,91,9,ink)+arc(180,91,53,0,value);
  b+=text(40,177,l('Left','左'),ink,'start')+text(320,177,l('Right','右'),ink,'end')+text(180,177,id==='dihedral'?value.toFixed(1)+'°':angle(value),a);
 }else if(id==='warp'){
  view=l('Wing sections · nose left','左右翼剖面 · 机头向左');note=l('Right wing incidence minus left wing incidence. Angles exaggerated.','右翼安装角减去左翼安装角。角度已放大。');
  const d=clamp(value*10,-25,25);
  b=ref(55,62,305,62)+tilt(180,62,95,-d/2,ink)+ref(55,126,305,126)+tilt(180,126,95,d/2)+text(55,31,l('Left wing','左翼'),ink,'start')+text(55,95,l('Right wing','右翼'),a,'start')+text(180,177,angle(value),a);
 }else if(id==='ballast'){
  view=l('Side view · nose left','侧视 · 机头向左');note=l('Added nose weight moves the actual CG forward and increases mass.','增加机头配重使实际重心前移，并增加质量。');
  b=line(56,91,310,91,ink,5)+rect(106,80,112,12)+rect(251,83,59,8)+(value>0?dot(61,91,7+value*6):`<circle cx="61" cy="91" r="9" fill="none" stroke="${muted}" stroke-dasharray="3 3"/>`)+text(61,51,value.toFixed(1)+' g',a)+text(61,133,l('Nose weight','机头配重'))+arrow(155,150,72,150);
 }else if(id==='tailArm'||id==='tailArea'){
  view=l('Top view · nose left','俯视 · 机头向左');note=id==='tailArm'?l('Arm length is relative to the default 16 cm.','尾力臂以默认 16 厘米为基准。'):l('Stabilizer area is relative to its default size.','平尾面积以默认面积为基准。');
  const x=id==='tailArm'?126+1.35*value:270, scale=id==='tailArea'?Math.sqrt(value/100):1;
  b=line(38,90,x+27,90,ink,5)+rect(85,24,57,132)+rect(x-20*scale,90-38*scale,40*scale,76*scale,'#b9e5e5',a)+text(113,18,l('Wing','机翼'))+text(x,37,l('Tail','尾翼'),a);
  if(id==='tailArm')b+=dot(110,90,5,ink)+dot(x-10,90,5)+ref(110,90,110,145)+ref(x-10,90,x-10,145)+dimension(110,145,x-10,145);
  b+=text(215,176,id==='tailArm'?value.toFixed(0)+'% · '+(16*value/100).toFixed(1)+' cm':value.toFixed(0)+'%',a);
 }else if(id==='launch'){
  view=l('Side view · nose right','侧视 · 机头向右');note=l('Measured above horizontal at release, not along the later flight path.','从发射时的水平线量起，不是之后的飞行轨迹。');
  const d=value*Math.PI/180,x=75+112*Math.cos(d),y=145-112*Math.sin(d);
  b=ref(45,145,315,145)+arrow(75,145,x,y)+dot(75,145,6,ink)+`<g transform="translate(${x-12*Math.cos(d)} ${y+12*Math.sin(d)}) rotate(${-value})"><path d="M-30 -4 L20 -4 L32 0 L20 4 L-30 4 Z" fill="${a}"/><path d="M-7 -5 L12 -17 L18 -15 L8 -5 Z" fill="${ink}"/></g>`+arc(75,145,45,0,-value)+text(275,134,l('Horizontal','水平线'))+text(270,49,value.toFixed(0)+'°',a);
 }else if(id==='stretch'){
  view=l('Rubber band · side view','皮筋 · 侧视');note=l('Stretch measures only the extra length beyond the resting band.','拉伸值仅指超过皮筋自然长度的部分。');
  const x=122+value*6.1;
  b=rect(41,43,14,92)+line(55,72,122,72,muted,5)+text(89,57,l('Rest','原长'))+line(55,105,x,105,a,5)+dot(x,105)+ref(122,78,122,139)+dimension(122,139,x,139)+line(x,132,x,146,a,2)+text((122+x)/2,163,value.toFixed(1)+' cm',a);
 }else{
  view=l('Gym · side view','体育馆 · 侧视');note=l('Indoors, hitting roof or walls costs speed. Outdoors has no boundaries.','室内撞屋顶或墙壁会损失速度。室外没有边界。');
  const y=145-value*9;b=line(35,145,325,145)+text(180,171,l('Ground','地面'));
  if(value>0)b+=line(60,145,60,y,muted,2)+line(300,145,300,y,muted,2)+line(60,y,300,y,a,5)+line(283,y,283,145,a,2)+text(232,y+22,value+' m',a)+text(180,y-9,l('Roof','屋顶'));
  else b+=text(180,67,l('Open sky','露天空域'),a);
 }
 return `<figure class="config-figure"><figcaption>${view}</figcaption><svg viewBox="0 0 360 188" aria-hidden="true" focusable="false">${b}</svg><div class="measure-definition"><span>${l('What is measured','测量的是什么')}</span><strong>${measurementText(id,lang)}</strong></div><p>${note}</p>${comparisonVisual(id,lang)}</figure>`;
}
