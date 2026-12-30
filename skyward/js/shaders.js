'use strict';
/* Skyward shaders (WebGL2). Every material has a number and a few lines of code; surfFS() puts
   together a surface shader from the ones it is asked for, so rooms, people, street and skyline share the same light
   but no graphics card has to prepare all forty at once (that took half a minute on some PCs). */

const GLSL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
const GLSL_COMMON = `
uniform vec3 uEye; uniform float uTime, uNight, uLate, uCloud, uWet, uSnow, uExp;
uniform vec3 uSun, uSunC, uSunV, uSunG, uSkyZ, uSkyH, uFogC; uniform sampler2D uNoise;
float h11(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec4 nz(vec2 p){ return texture(uNoise,p); }
vec3 sky(vec3 d){
  float y=max(d.y,0.), sd=max(dot(d,uSunV),0.);
  vec3 c=mix(uSkyH,uSkyZ,1.-exp(-y*3.4));
  return c+uSunG*(pow(sd,5.)*.22+pow(sd,40.)*.5);
}
`;

const VS_SURF = GLSL_HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in uvec4 aM;
layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec4 iC; layout(location=7) in vec4 iD; layout(location=8) in vec4 iE; layout(location=9) in vec4 iF;
uniform mat4 uVP; uniform float uTime; UMODE
out vec3 vW, vL, vN; out vec4 vC; out float vF; flat out ivec2 vM; flat out vec4 vI; flat out vec4 vOv;
vec3 lin(vec3 c){ return c*(c*(c*.305306+.682171)+.012523); }
void rx(inout vec3 p, inout vec3 n, vec2 pv, float a){ float c=cos(a), s=sin(a); vec2 q=p.yz-pv; p.yz=pv+vec2(q.x*c-q.y*s,q.x*s+q.y*c); n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c); }
void main(){
  vec3 p=aP, n=aN; int mat=int(aM.x), tint=int(aM.y), bone=int(aM.z); vec3 col=lin(aC.rgb); float seed=iB.w;
  if(uMode==2){
    float ph=iB.y, sc=iB.x; int pose=int(iB.z+.5), fl=int(iD.a*255.+.5); bool sitP=pose==2||pose==3; bool jive=pose==7;
    if((bone==10&&(fl&1)==0)||(bone==11&&((fl&2)==0||sitP||pose==4))||(bone==12&&((fl&4)==0||pose!=1))||(bone==13&&((fl&8)==0||pose==7))||(bone==14&&pose!=5)||(bone==15&&(fl&16)==0)) { gl_Position=vec4(2.,2.,2.,1.); return; }
    float s=sin(ph), c=cos(ph), sway=sin(uTime*1.3+seed*40.);
    float tl=0.,tr=0.,kl=0.,kr=0.,al=.04,ar=-.04,el=-.12,er=-.12,hd=.03*sway;
    if(pose==1){ tl=-.55*s; tr=.55*s; kl=.9*max(0.,cos(ph-.5)); kr=.9*max(0.,-cos(ph-.5)); al=.5*s; ar=-.5*s; el=-.35-.2*max(0.,-s); er=-.35-.2*max(0.,s); if((fl&4)!=0){ar=.12;er=0.;} }
    else if(sitP){ tl=tr=-1.52; kl=kr=1.5; al=ar=-.35; el=er=-.75; if(pose==3){ al=-.8+.04*sin(uTime*9.+seed*50.); ar=-.8+.04*cos(uTime*8.+seed*30.); el=er=-.75; hd=.12; } else hd+=.05; }
    else if(pose==5){ ar=-.4; er=-1.75; hd=.38; al=.05; }
    else if(pose==6){ tl=-.8*max(0.,s); tr=-.8*max(0.,-s); kl=1.1*max(0.,s); kr=1.1*max(0.,-s); al=.4*s; ar=-.4*s; el=er=-.4; }
    if(jive){ float b1=uTime*7.+seed*40., q1=sin(b1), q2=sin(b1*.5+seed*9.); tl=-.28*max(0.,q1); tr=-.28*max(0.,-q1); kl=.5*max(0.,q1); kr=.5*max(0.,-q1); al=-1.1-.9*q2; ar=-1.1+.9*q2; el=er=-1.1; hd=.12*q1; }
    if(bone==3) rx(p,n,vec2(.49,0.),kl); if(bone==5) rx(p,n,vec2(.49,0.),kr);
    if(bone==2||bone==3) rx(p,n,vec2(.92,0.),tl); if(bone==4||bone==5) rx(p,n,vec2(.92,0.),tr);
    if(bone==7) rx(p,n,vec2(1.11,0.),el); if(bone==9||bone==14) rx(p,n,vec2(1.11,0.),er);
    if(bone==6||bone==7) rx(p,n,vec2(1.4,0.),al); if(bone==8||bone==9||bone==14) rx(p,n,vec2(1.4,0.),ar);
    if((fl&32)!=0){ if(bone==1||bone==10) p=vec3(p.x*1.4,1.48+(p.y-1.48)*1.36,p.z*1.36); else p.x*=1.08; } // children: a bigger head for their height
    if(bone==1||bone==10) rx(p,n,vec2(1.5,0.),hd);
    if(bone==11&&pose==1) p.z+=.05*s*(1.-smoothstep(.5,1.,aP.y));
    if(jive){ p.y+=.04*abs(sin(uTime*7.+seed*40.)); p.x+=.05*sin(uTime*3.5+seed*20.)*p.y; }
    if(pose==1) p.y+=.028*abs(c)-.02; if(pose==0||pose==5) p.x+=.012*sway*p.y;
    if(sitP) p.y-=.42;
    if(pose==4){ vec3 q=p; p=vec3(q.x, q.z*.7+(bone==1||bone==10?.17:-.13), -q.y); n=vec3(n.x,n.z,-n.y); }
    p*=sc;
    col=tint==1?iC.rgb:tint==2?iD.rgb:tint==3?iE.rgb:tint==4?iF.rgb:aC.rgb; if(tint==1&&bone==12) col=aC.rgb; col=lin(col);
  } else { p*=iB.xyz; n/=max(abs(iB.xyz),vec3(1e-4)); if(tint==1) col*=lin(iC.rgb); else if(tint==2) col*=lin(iD.rgb); }
  vL=p; float c=cos(iA.w), s=sin(iA.w);
  p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz; n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);
  vF=float(aM.w)/255.; if((mat==10||mat==35)&&uMode==0) p.x+=.03*sin(uTime*1.1+p.y*.5+iA.x)*max(0.,vL.y-1.);
  vW=p; vN=n; vC=vec4(col,aC.a); vM=ivec2(mat,tint); vI=vec4(seed,uMode==2?iF.a:iC.a,iD.a,uMode==2?iE.a:0.); vOv=uMode==2?vec4(0.):iE;
  gl_Position=uVP*vec4(p,1.);
}`;

const PEOPLE = `{ if(m==9) col*=.86+.28*nz(uv*3.+seed).g; if(m==0){ rough=.55; wrap=.25; } }
`;
const FS_SURF_A = `
UMODE
uniform float uRoomW, uRoomH, uWin, uShadowOn, uOut, uFar, uGlass; uniform vec3 uLampC; uniform vec4 uGhost; uniform mat4 uSVP; uniform sampler2DShadow uShadow; uniform vec2 uProbe;
in vec3 vW, vL, vN; in vec4 vC; in float vF; flat in ivec2 vM; flat in vec4 vI; flat in vec4 vOv; out vec4 o;
float line(float x,float per,float w){ x/=per; float f=fwidth(x)+1e-4, d=min(fract(x),1.-fract(x)); return (1.-smoothstep(w/per*.5,w/per*.5+f,d))*(1.-smoothstep(.25,.7,f)); }
float shadowAt(vec3 p,vec3 N){
  vec4 q=uSVP*vec4(p+N*.03+uSun*.02,1.); vec3 c=q.xyz*.5+.5; if(c.x<.002||c.x>.998||c.y<.002||c.y>.998||c.z>1.) return 1.;
  c.z-=.0009; float t=1./2048., r=0.; r+=texture(uShadow,c+vec3(-t,-.5*t,0.)); r+=texture(uShadow,c+vec3(t,.5*t,0.)); r+=texture(uShadow,c+vec3(-.5*t,t,0.)); r+=texture(uShadow,c+vec3(.5*t,-t,0.)); return r*.25;
}
float poolAt(vec3 p){ float a=mod(p.x+7.,14.)-7., b=mod(p.x,14.)-7.; float z1=p.z+9.2,z2=p.z+17.4; return (exp(-(a*a+z1*z1)/11.)+exp(-(b*b+z2*z2)/11.))*exp(-max(p.y,0.)*.22); }
void main(){
  int m=vM.x; float seed=vI.x, on=vI.y; bool room=uMode==1||(uMode==2&&vI.w>.5), ext=!room;
  vec3 N=normalize(vN), V=normalize(uEye-vW); if(m==10&&dot(N,V)<0.) N=-N;
  vec3 col=vC.rgb, em=vec3(0.); float ao=vC.a, rough=.75, F0=.035, metal=0., alpha=1., wrap=0.;
  vec3 L=uMode==0?vW:vL; vec2 uv=abs(N.y)>.6?L.xz:abs(N.x)>.6?L.zy:L.xy;
  if(m==34){ float k=1.-vC.r; o=vec4(0.,0.,0.,k*k*.55*vI.x); return; }`;
// what each material looks like: col is its own color, em the light it gives off, rough and F0 how it shines
const MATERIAL = {
  0: `{ col*=.97+.06*nz(uv*.6+seed).r; }`,
  1: `{ // wood
    if(N.y>.6&&vL.y<.05&&vM.y==0){ vec2 q=vec2(uv.x/1.7,uv.y/.15); float r=floor(q.y); q.x+=h11(r)*7.; float id=h21(vec2(floor(q.x),r)+seed); vec4 g=nz(vec2(uv.x*.11+id*5.,uv.y*1.9+id*3.));
      col*=(.72+.42*id)*(.78+.42*g.r); col*=1.-.55*max(line(uv.y,.15,.006),line(q.x,1.,.004)); rough=.3+.2*g.g; }
    else { float g=nz(vec2(uv.x*.16,uv.y*1.7)+seed).r; col*=.78+.42*g; rough=.42; } }`,
  2: `{ float a=nz(uv*2.7).r,b=nz(uv*7.).g; col*=.74+.3*a+.24*b; if(vM.y==1){ vec2 q=abs(fract(uv*1.6)-.5); col*=1.+.22*smoothstep(.02,.06,abs(q.x+q.y-.42)-.02)-.12; } else col*=.94+.12*h21(floor(uv/.6)+seed); rough=1.; F0=.01; }`,
  3: `{ float r=floor(uv.y/.1); vec2 q=vec2(uv.x+mod(r,2.)*.1,uv.y); float e=max(line(q.x,.2,.008),line(q.y,.1,.008)); col*=.93+.1*h21(vec2(floor(q.x/.2),r)); col*=1.-.4*e; rough=.12+.5*e; F0=.06; }`,
  4: `{ float w=nz(uv*.09+seed).r, v=abs(nz(uv*.17+w*.35).g-.5); col*=.9+.12*w; col*=1.-.22*smoothstep(.05,.0,v); if(abs(N.y)>.6&&vL.y<.05) col*=1.-.3*max(line(uv.x,.9,.007),line(uv.y,.9,.007)); rough=.14+.1*w; F0=.055; }`,
  5: `{ metal=.85; rough=.32+.2*nz(vec2(uv.x*.3,uv.y*6.)).r; col*=.9+.15*nz(uv*.7).g; }`,
  6: `{ rough=.03; F0=.05; alpha=.10; col=vec3(.03,.05,.06); }`,
  7: `{ em=uLampC*(uMode==2?1.:on)*3.4; col*=.9; }`,
  8: `{ vec2 q=vec2(vL.x*9.,vL.y*26.); float r=floor(q.y), h=h21(vec2(floor(q.x*1.7)+floor(vL.x)*7.,r+floor(uTime*.25+h11(floor(vL.x*2.)+seed)*9.))); vec3 bg=mix(vec3(.05,.08,.13),vec3(.62,.72,.86),step(.45,h11(floor(vL.x*1.3)+seed*7.))); float txt=step(.42,h)*step(.35,fract(q.y)); vec3 ink=mix(vec3(.3,.75,.95),vec3(.95,.6,.3),step(.8,h)); em=mix(bg,mix(ink,vec3(.1,.14,.22),step(.3,bg.r)),txt*.75)*.95*max(on,.02); col=vec3(.02); rough=.2; }`,
  9: `{ float a=nz(uv*4.).r,b=nz(uv*1.1).b; col*=.76+.3*a+.18*b; rough=.95; F0=.02; wrap=.15; }`,
  10: `{ vec2 lq=vL.xy*.62+vL.z*vec2(.41,.23)+seed; float a=nz(lq*.6).r,b=nz(lq*2.1).g,c1=nz(lq*4.3).b; if(vM.y==1){
#ifdef LEAF
    if(b*.62+c1*.62>abs(dot(N,V))*1.35+.34) discard;
#endif
    vec3 g=nz(lq*3.1).rgb-.5; N=normalize(N+g*1.3); col*=.42+.5*a+.75*b*c1; col=mix(col,col*vec3(1.25,1.12,.7),smoothstep(.5,.8,c1)*.5); } else col*=.6+.5*a+.4*b; rough=.75; wrap=.45; if(ext) col=mix(col,vec3(.85,.88,.92),uSnow*smoothstep(.1,.6,N.y+b*.4)); }`,
  35: `{ vec2 q=vL.xy+vL.z*vec2(.37,.61); float a=nz(q*2.3+seed).g,b=nz(q.yx*5.1+seed).b,c1=nz(q*.35+seed).r;
#ifdef LEAF
    if(vF*.95+(a-.5)*1.15+(b-.5)*1.1>.62) discard;
#endif
    col*=(.55+.75*b)*(.72+.5*c1); col=mix(col,col*vec3(1.35,1.2,.62),smoothstep(.5,.75,a)*.45); rough=.8; wrap=.55; F0=.02; if(ext) col=mix(col,vec3(.85,.88,.92),uSnow*smoothstep(.2,.7,N.y+b*.4)); }`,
  11: `{ float a=nz(uv*.13).r,b=nz(uv*1.3).g; col*=.8+.24*a+.14*b; if(ext) col*=1.-.12*max(line(uv.x,3.,.03),0.); rough=.9; }`,
  12: `{ float t=uTime*.16+seed*5., k=floor(t), f=fract(t); vec2 q=uv*vec2(.16,.3)+k*.37; vec3 a=.5+.5*cos(vec3(0.,1.,2.2)+k*2.4), b=.5+.5*cos(vec3(2.1,.6,.2)+k*1.7); float w=nz(q+vec2(f*.12,0.)).r; float hz=smoothstep(-.05,.05,uv.y-1.25-.35*nz(vec2(uv.x*.05+k*.3+f*.03,.3)).g-step(3.,uRoomH)*1.6); em=mix(b*.35*(.4+w),mix(a,vec3(1.),.25)*(.5+w*.6),hz)*smoothstep(0.,.06,f)*smoothstep(1.,.94,f)*max(on,.0)*1.5; col=vec3(.03); rough=.6; }`,
  13: `{ float id=floor(vL.x*.8)+seed*17.; vec3 a=.45+.4*cos(vec3(0.,.7,1.6)+id*2.1), b=.5+.4*cos(vec3(.2,1.5,2.6)+id*3.7); float n=nz(uv*.42+id*.13).r, n2=nz(uv*.27+id*.31).g; col=mix(vec3(.86,.82,.74),a,smoothstep(.5,.52,n)); col=mix(col,b,smoothstep(.57,.585,n2)); col=mix(col,vec3(.08),smoothstep(.62,.63,n)*.8); rough=.5; }`,
  14: `{ rough=.2; F0=.05; }`,
  15: `{ float r=floor(uv.y/.078); vec2 q=vec2(uv.x+mod(r,2.)*.12,uv.y); float id=h21(vec2(floor(q.x/.24),r)); float e=max(line(q.x,.24,.014),line(q.y,.078,.014)); vec3 br=mix(vec3(.36,.14,.09),vec3(.52,.25,.17),id)*(.7+.5*nz(uv*1.7).r); if(seed>.5) br=mix(vec3(.72,.70,.66),vec3(.84,.82,.78),id)*(.8+.25*nz(uv*1.7).r); col*=mix(br,vec3(.5,.47,.43),e*.8); rough=.95; }`,
  16: `{ float id=floor(L.x/.042), h=h21(vec2(id,floor(vL.y*2.4))+seed); col=.32+.26*cos(vec3(0.,.9,1.9)+h*21.); col*=.7+.5*step(.12,fract(L.x/.042)); col=mix(col,vec3(.75,.7,.6),line(uv.y+h*.1,.17,.02)); rough=.7; }`,
  17: `{ float a=nz(uv*.35).r,b=nz(uv*2.6).g; col=mix(vec3(.09,.19,.045),vec3(.17,.30,.08),a)*(.6+.7*b); rough=.95; }`,
  18: `{ vec2 q=uv*.35; vec3 a=nz(q+uTime*.02).rgb+nz(q*1.7-uTime*.017).gbr-1.; N=normalize(vec3(a.x*.25,1.,a.y*.25)); rough=.04; F0=.05; em=col*.35*(.3+on); }`,
  19: `{ em=col*(uMode==1?max(on,.25):1.)*2.2; }`,
  20: `{ float x=(abs(N.x)>.6?L.z:L.x)/.075, f=fract(x), g=nz(vec2(floor(x)*.17,uv.y*.35)).r; float sh=mix(1.,smoothstep(0.,.18,f)*smoothstep(1.,.82,f),1.-smoothstep(.25,.7,fwidth(x))); col*=(.72+.4*g)*(.45+.6*sh); rough=.5; }`,
  21: `{ float a=nz(uv*2.1).r,b=nz(uv*.12).g; col*=.75+.2*a+.25*b; rough=.85; }`,
  23: `{ rough=.16; F0=.07; metal=.15; }`,
  24: `{ vec2 q=floor(uv/.42); float k=mod(q.x+q.y,2.); col=mix(vec3(.80,.76,.68),vec3(.10,.20,.17),k)*(.92+.12*nz(uv*.5).r); rough=.16; F0=.05; }`,
  25: `{ float a=nz(uv*3.3).r, st=smoothstep(.35,.65,fract(uv.y*3.1+.1*nz(uv*.8).g)); col=mix(col*.62,col*1.05,st)*(.75+.45*a); rough=1.; F0=.01; }`,
  26: `{ /* flames */ float n=nz(vec2(L.x*1.3,L.y*.9-uTime*.55)).r; float f=smoothstep(.35,.75,n*1.25-(vM.y==1?vL.y*.5-.1:vL.y-.32)*1.3+.12);
#ifdef LEAF
    if(f<.3) discard;
#endif
    em=mix(vec3(1.2,.16,.01),vec3(2.6,1.3,.3),f)*f*2.; col=vec3(.01);
#ifdef LEAF
    em=mix(vec3(.75,.07,.01),vec3(1.5,.62,.10),smoothstep(.35,1.,f))*(.55+.45*f);
#endif
  }`,
  37: `{ vec2 q=floor(vL.xz/.62); float k=floor(uTime*1.6), h=h21(q+k*3.7+seed*9.), g=h21(q+(k+1.)*3.7+seed*9.); h=mix(h,g,smoothstep(.6,1.,fract(uTime*1.6))); vec2 e=abs(fract(vL.xz/.62)-.5); em=(.5+.5*cos(h*6.283+vec3(0.,2.1,4.2)))*(.18+1.5*h*h)*smoothstep(.49,.44,max(e.x,e.y))*max(on,.03); col=vec3(.03); rough=.12; }`,
  38: `{ float y=(vL.y-.4)/(uRoomH-.52); vec2 q=vL.xy*.21; float c1=nz(q+vec2(uTime*.02,-uTime*.012)).r, c2=nz(q*1.7-vec2(uTime*.017,uTime*.01)).g, ca=pow(1.-abs(c1-c2),9.); vec3 w=mix(vec3(.004,.055,.13),vec3(.03,.36,.52),y*y+.12); float ray=nz(vec2(vL.x*.16+vL.y*.05+uTime*.008,.3)).b; em=(w*(.55+.8*ray*y)+vec3(.12,.42,.46)*ca*(.15+.6*y))*(.3+1.2*on); col=vec3(.01); rough=.4; }`,
  39: `{ vec2 q=uv*3.2, id=floor(q); float h=h21(id+7.), tw=.6+.4*sin(uTime*(1.+3.*h)+h*40.); vec2 c=vec2(h21(id+1.3),h21(id+5.1))*.7+.15; float d=length(fract(q)-c); float mw=nz(uv*.13+.2).r*nz(uv*.31).g; em=(vec3(.010,.016,.045)+vec3(.045,.036,.10)*smoothstep(.25,.6,mw)+mix(vec3(1.,.85,.65),vec3(.7,.85,1.),h)*step(.45,h)*smoothstep(.085*h,.0,d)*2.6*tw)*(.35+.9*on); col=vec3(.012,.016,.03); rough=.8; }`,
  40: `{ float id=floor(vL.x*1.07)+seed*9.; vec2 q=floor(vec2(vL.x,vL.y)*22.); float k=floor(uTime*4.+id*3.), r=h21(vec2(q.x+id*13.,q.y-k)), s=h21(vec2(q.x*3.+id,floor(uTime*1.3)+q.y)); vec3 pal=.5+.5*cos(id*1.9+vec3(0.,1.7,3.6)); em=(vec3(.02,.02,.07)+pal*step(.86,r)*1.5+pal.gbr*step(.93,s)*1.8+vec3(.1,.35,.5)*step(q.y-floor(q.y/9.)*9.,.5)*.5)*max(on,.04); col=vec3(.02); rough=.2; }`,
  36: `{ em=col*(.55+uNight*1.5); col*=.6; }`,
  27: `{ em=col*(.15+uNight*7.); }`,
  28: `{ em=col*(.1+uNight*(col.g>.3?1.5-.8*uLate:3.)); }`,
  29: `{ float r=floor(uv.y/.14), id=h21(vec2(r,floor(uv.x/2.4+h11(r)))); col*=(.7+.4*id)*(.8+.35*nz(vec2(uv.x*.15,uv.y*2.)+id).r)*(1.-.6*line(uv.y,.14,.012)); rough=.7; }`,
  22: `{ // distant and neighbouring buildings
    float st=fract(seed*7.31), bay=mix(1.15,2.1,fract(st*3.7)), fh=3.4; vec2 q=vec2((abs(N.x)>.6?vW.z:vW.x)/bay+seed*50.,(vW.y+3.)/fh), id=floor(q), f=fract(q), fw=fwidth(q); float far=smoothstep(.3,1.2,max(fw.x,fw.y));
    float ribbon=step(.72,st), curt=step(.42,st)*(1.-ribbon); float gw=ribbon>.5?1.05:curt>.5?.9:.52, gh=ribbon>.5?.5:curt>.5?.86:.56; vec2 a=abs(f-.5)-vec2(gw,gh)*.5; vec2 e=1.-smoothstep(-fw,fw,a); float win=mix(e.x*e.y,gw*gh,far); if(abs(N.y)>.6) win=0.;
    vec3 R=reflect(-V,N); vec3 gl=mix(vec3(.03,.045,.06),sky(vec3(R.x,abs(R.y)+.06,R.z)),.42)*(.93+.14*h21(id)); float grp=h21(vec2(floor(id.x/4.),id.y)+floor(seed*91.)), h=h21(id+floor(seed*91.)), keep=1.-.62*uLate, lit=step(1.-(.08+.50*grp*grp)*keep*uOut,h)*uNight; vec3 warm=mix(vec3(1.,.72,.42),vec3(.78,.88,1.),step(.72,h21(id*1.7)))*(.22+.55*h21(id*2.3))*(.75+.45*f.y)*mix(.8,.42,smoothstep(-20.,-120.,vW.z)); warm=mix(warm,vec3(dot(warm,vec3(.35)))*vec3(.8,.95,1.35),.55); lit=mix(lit,.22*keep*uOut*uNight,far);
    col*=.85+.25*nz(vW.xy*.02).r; col=mix(col,vec3(0.),win); em=win*mix(gl,warm,lit); col*=1.-.25*step(abs(f.y-.5),.5)*line(vW.y,fh*4.,.4); rough=.7; }`,
  30: `{ // the ground behind the cut
    float z=vW.z,x=vW.x; float a=nz(vW.xz*.31).r,b=nz(vW.xz*1.9).g; rough=.85;
    if(z>-9.&&z>-9.) { col=vec3(.42,.40,.37)*(.82+.2*a+.12*b); vec2 c2=floor(vW.xz/.6); col*=.94+.1*h21(c2); col*=1.-.32*max(line(x,.6,.018),line(z,.6,.018)); if(z<-8.7) col=vec3(.5,.49,.47); }
    else if(z>-17.){ col=vec3(.085,.088,.095)*(.75+.35*a+.25*b); float d=0.; d=max(d,line(z+13.15,99.,.12)); d=max(d,line(z+12.85,99.,.12)); vec3 mk=vec3(.75,.55,.12); if(abs(z+13.)<.6) col=mix(col,mk,d*.85); float da=step(.5,fract(x/6.)); col=mix(col,vec3(.7),da*max(1.-smoothstep(.05,.1,abs(z+11.)),1.-smoothstep(.05,.1,abs(z+15.)))*.8); if(abs(mod(x+3.,60.)-3.)<2.&&fract(z*.9)<.55) col=vec3(.68); rough=.8; }
    else if(z>-21.){ col=vec3(.40,.385,.36)*(.82+.2*a+.12*b)*(1.-.3*max(line(x,.8,.02),line(z,.8,.02))); if(z>-17.3) col=vec3(.5,.49,.47); }
    else if(z>-31.){ float path=1.-smoothstep(1.,1.12,abs(z+25.)); col=mix(mix(vec3(.10,.20,.05),vec3(.18,.30,.085),a)*(.6+.7*b),vec3(.46,.42,.36)*(.8+.3*b),path); rough=.95; }
    else col=mix(vec3(.10,.13,.09),vec3(.16,.17,.16),a);
    float sn=uSnow*smoothstep(.25,.6,a+.35*uSnow)*(z<-9.&&z>-17.?.35:1.); col=mix(col,vec3(.8,.84,.9),sn); float wet=uWet*(z>-31.?1.:0.); col*=1.-.45*wet; float pud=wet*smoothstep(.42,.6,nz(vW.xz*.07).b); rough=mix(rough,.06,max(pud,wet*.35)); F0=mix(F0,.06,pud); }`,
  31: `{ // soil
    float d=-vW.y, w=nz(vec2(vW.x*.013,.2)).r*3.+nz(vec2(vW.x*.05,.6)).g; vec2 g1=vec2(vW.x*.8+vW.y*.6,vW.y*.8-vW.x*.6), g2=vec2(vW.x*.32-vW.y*.95,vW.y*.32+vW.x*.95); float a=nz(g1*.037).r*.55+nz(g2*.083).g*.45,b=nz(g2*.41).g*.5+nz(g1*.73).a*.5,c=nz(vW.xy*.031).b;
    col=mix(vec3(.105,.062,.036),vec3(.20,.125,.07),smoothstep(.6,2.,d+w*.3)); col=mix(col,vec3(.26,.175,.11),smoothstep(5.,6.5,d+w)); col=mix(col,vec3(.17,.155,.145),smoothstep(12.5,14.,d+w)); col=mix(col,vec3(.115,.115,.125),smoothstep(19.,20.5,d+w));
    col*=.62+.5*a+.35*b; float pb=smoothstep(.70,.76,nz(vW.xy*vec2(.21,.33)+3.1).r)*smoothstep(.35,.55,nz(vW.xy*.023).a); col=mix(col,vec3(.27,.235,.20)*(.55+.6*b),pb*smoothstep(1.,3.,d)*.7); float cr=smoothstep(.02,.0,abs(c-.5))*smoothstep(12.,15.,d); col*=1.-.4*cr;
    if(d<.32+.1*b) col=mix(vec3(.1,.19,.045),vec3(.8,.84,.9),uSnow)*(.6+.6*b); col*=.55; ao=mix(1.,.45,smoothstep(0.,22.,d)); em=col*vec3(.10,.12,.17)*uNight*ao*1.6; rough=1.; F0=.0; }`,
  32: `{ // the river
    vec2 q=vW.xz*vec2(.035,.02); vec3 a=nz(q+vec2(uTime*.006,uTime*.004)).rgb+nz(q*3.1-vec2(uTime*.011,-uTime*.007)).gbr-1.; float dist=length(uEye-vW); float k=.16/(1.+dist*.002); N=normalize(vec3(a.x*k,1.,a.y*k)); vec3 R=reflect(-V,N); R.y=abs(R.y)+.01; vec3 s=sky(R);
    float el=R.y/max(length(R.xz),.05), hx=vW.x+R.x/max(-R.z,.05)*220.; float bh=(.10+.34*nz(vec2(floor(hx/26.)*.137,.4)).r); float city=smoothstep(bh+.03,bh-.03,el); float sk=nz(vec2(vW.x*.013+a.x*.02,.37)).g*nz(vec2(vW.x*.047+a.x*.03,.81)).r; float rip=.45+.75*nz(vec2(vW.x*.05,vW.z*.11-uTime*.02)).b; vec3 lights=mix(vec3(1.,.70,.38),vec3(.75,.85,1.),step(.62,nz(vec2(vW.x*.007,.1)).b))*uNight*uOut*(.02+.62*sk*sk*rip); vec3 cc=uFogC*.55+lights; s=mix(s,cc,city*.8);
    float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.); em=mix(vec3(.012,.035,.045)*(.25+dot(uSkyZ,vec3(.6))),s,clamp(fr*1.1,0.,1.)); float gl=pow(max(dot(reflect(-V,N),uSunV),0.),180.); em+=uSunG*gl*2.; col=vec3(0.); F0=0.; rough=1.; }`,
  33: `{ // the tower's glass skin, seen from far away
    vec3 R=reflect(-V,N); float fr=.05+.9*pow(1.-abs(dot(N,V)),4.); vec3 s=sky(vec3(R.x,abs(R.y)*.7+.05,-abs(R.z)));
    float mu=max(line(vW.x,2.,.07),line(vW.y,3.,.12)); o=vec4(mix(s*1.05,vec3(.05,.06,.07)*(dot(uSkyH,vec3(.4))+.05),mu)*uExp,(mix(.03,.26,mu)+fr*.14)*uFar); return; }`,
};
const FS_SURF_B = `
  // --- light ---
  float ndv=max(dot(N,V),.02), lum=0.; vec3 R=reflect(-V,N), li=vec3(0.), sp=vec3(0.);
  float a2=max(rough*rough,.02); a2*=a2;
  float sunL=max((dot(N,uSun)+wrap)/(1.+wrap),0.), sh=1.;
  if(room){
    float fy=uMode==2?vW.y-3.*floor(vW.y/3.+.02):vL.y; vec3 P=vec3(uMode==2?vW.x:vL.x,fy,vW.z); float w=uMode==2?3.:uRoomW, n=max(1.,floor(w/3.+.5)), sx=w/n; if(uMode==2){ P.x=mod(P.x,3.); }
    float gap=uSun.z>.02?fy-P.z*uSun.y/uSun.z:9.; float RHt=uMode==2?2.72:uRoomH, dim=.42*(2.72*2.72)/(RHt*RHt), an=1.-smoothstep(RHt-.1,RHt+.06,gap); sh=uShadowOn>.5?shadowAt(vW,N)*an:an;
    float ou=uOut*(vW.y<-.02?.14:1.); if(vW.y<-.02) sh=0.;
    float ci=floor(clamp(P.x/sx,0.,n-1.)); vec3 lc=uLampC*on;
    for(int i=-1;i<=1;i++){ float k=ci+float(i); if(k<0.||k>n-1.) continue; vec3 D=vec3((k+.5)*sx,RHt-.22,-2.7)-P; float d2=dot(D,D); D/=sqrt(d2); float at=(RHt>3.?1.25:1.65)/(1.+d2*dim); float nd=max((dot(N,D)+wrap+.12)/(1.12+wrap),0.); li+=lc*nd*at; vec3 H=normalize(D+V); float nh=max(dot(N,H),0.); float dn=nh*nh*(a2-1.)+1.; sp+=lc*at*nd*a2/(3.14*dn*dn+1e-3)*.25; }
    { vec3 D=vec3((ci+.5)*sx,RHt-.12,-.58)-P; float d2=dot(D,D); D/=sqrt(d2); li+=lc*max(dot(N,D)*.9+.1,0.)*.6/(1.+d2*dim*1.2); }
    li+=lc*.34*ao; // bounce
    vec3 am=uSkyZ*.55+uSkyH*.75; am=mix(vec3(dot(am,vec3(.3,.5,.2)))*vec3(1.05,1.,.94),am,.4)*1.42; float open=clamp(1.+P.z/10.5,0.3,1.); li+=am*open*(.52+.48*N.z+.12*N.y)*ao*ou; if(uWin>.5) li+=am*.35*ao*(1.-open*.6)*(.7-.5*N.z)*ou;
    li+=(vec3(.012,.014,.02)+vec3(.030,.042,.075)*uNight)*ao;
    // what a polished surface sees: windows, ceiling lights, the open front
    if(rough<.6){ vec3 e=(lc*.16+am*.10*ou); if(R.z<-.02&&uWin>.5){ float t=(-5.2-P.z)/R.z, hy=P.y+R.y*t; e=mix(e,(uSkyH*.9+uSkyZ*.2)*ou,smoothstep(.5,.8,hy)*smoothstep(RHt-.17,RHt-.42,hy)*.8); } if(R.z>.02) e+=uSkyH*.45*ou*smoothstep(0.,.7,R.z)*smoothstep(-.2,.3,R.y); if(R.y>.03){ float t=(RHt-.02-P.y)/R.y; vec3 h=P+R*t; float dx=abs(mod(h.x,sx)-sx*.5), dz=abs(h.z+2.7); e+=lc*2.2*smoothstep(.75,.45,dx)*smoothstep(.5,.2,dz)*step(h.z,0.)*step(-5.2,h.z); }
      sp+=e*(1.-rough)*1.3*ao; }
  } else {
    if(uShadowOn>.5&&vW.z>-7.) sh=shadowAt(vW,N);
    vec3 am=mix(uSkyH*.42+vec3(.02),uSkyZ*.75+uSkyH*.45,N.y*.5+.5); am=mix(vec3(dot(am,vec3(.3,.5,.2)))*vec3(1.04,1.,.95),am,.5); li+=am*ao; li+=vec3(1.,.66,.36)*uNight*(poolAt(vW)*2.2*(vW.y>-.1&&vW.z>-24.?1.:0.)+.012)*ao;
    if(rough<.75&&m!=22){ vec3 s=sky(vec3(R.x,abs(R.y),R.z)); if(R.y<0.&&m!=30) s*=.3; sp+=s*(1.-rough)*ao; if(m==30) sp+=vec3(1.,.62,.32)*uNight*poolAt(vW+vec3(0.,0.,-1.5))*.6; }
  }
  if(room&&uShadowOn>.5) sunL*=.86; if(m==32) sunL=0.;
  li+=uSunC*sunL*sh; { vec3 H=normalize(uSun+V); float nh=max(dot(N,H),0.), dn=nh*nh*(a2-1.)+1.; sp+=uSunC*sunL*sh*min(a2/(3.14*dn*dn+1e-4),24.)*.25; }
  if(m==10||m==35) li+=uSunC*sh*max(-dot(N,uSun),0.)*.25;
  float fr=F0+(max(1.-rough,F0)-F0)*pow(1.-ndv,5.); vec3 sc=mix(vec3(fr),col*1.1+.04,metal);
  vec3 c=col*(1.-metal*.85)*li+sp*sc*(metal>.5?1.4:1.)+em;
  if(m==6){ vec3 s=sky(vec3(R.x,abs(R.y),abs(R.z))); float f2=.04+.5*pow(1.-ndv,4.); c=s*f2*.6*uOut+uLampC*on*.03; alpha=.08+f2*.5; }
  else if(uGlass>.5&&uGhost.a==0.){ float f2=.05+.6*pow(1.-ndv,4.); c=mix(c*.35,sp*1.5+uLampC*on*.05,.6); alpha=.10+f2*.5; }
  if(ext){ float fz=max(0.,-vW.z-22.)+max(0.,abs(vW.x-60.)-90.)*.35; float fg=1.-exp(-fz*mix(m==22?.0026:.0011,.0040,uCloud)); if(m==22) fg=max(fg,smoothstep(-20.,-125.,vW.z)*mix(.42,.30,uNight)); if(m!=31) c=mix(c,uFogC,fg*.92); }
  if(vOv.a>.004) c=mix(c,vOv.rgb*vOv.rgb*(.22+dot(c,vec3(.6))),vOv.a);
  if(uGhost.a>0.){ float sc2=.72+.28*sin(vW.y*26.-uTime*5.); c=mix(c,uGhost.rgb*(.35+dot(c,vec3(.45))),.62)+uGhost.rgb*.1*sc2; alpha=uGhost.a*(.75+.25*sc2); }
  if(uProbe.x>0.) { o=vec4(sqrt(clamp(c*uProbe.y,0.,1.)),alpha<1.?0.:1.); return; }
  o=vec4(c*uExp,alpha);
}`;
/** One surface shader for one kind of thing (mode 0: street and city, 1: rooms, 2: people) and the materials it needs. */
const surfHead = (mode, leaf) => GLSL_HEAD.replace('#version 300 es\n', `#version 300 es\n${leaf ? '#define LEAF\n' : ''}`), modeLine = mode => mode == null ? 'uniform int uMode;' : `const int uMode=${mode};`;
const surfVS = mode => VS_SURF.replace('UMODE', modeLine(mode));
const surfFS = (mode, ids, leaf, extra = '') => surfHead(mode, leaf) + GLSL_COMMON + FS_SURF_A.replace('UMODE', modeLine(mode)) + '\n  ' + (mode === 2 ? PEOPLE : extra + ids.map((k, i) => (i ? 'else ' : '') + `if(m==${k})${MATERIAL[k][0] === '{' ? '' : ' '}${MATERIAL[k]}`).join('\n  ')) + FS_SURF_B;
// a plain stand-in for the first seconds, while the graphics card prepares the real ones
const PLAIN = `if(m==30) col=vec3(.22,.22,.21); else if(m==31) col=vec3(.10,.07,.05)*.6; else if(m==32) col=vec3(.05,.09,.12); else if(m==22) col*=.8; else if(m==6) { alpha=.1; col=vec3(.03,.05,.06); } else if(m==7) em=uLampC*on*3.4; else if(m==19||m==27||m==28||m==36) em=col*(.4+uNight*1.6); else if(m==10||m==35||m==17) col*=.7;\n  `;

// glass meshes without the window material (display cases, lift doors, meeting rooms)
const FS_DEPTH = GLSL_HEAD + `out vec4 o; flat in ivec2 vM; in vec3 vW,vL,vN; in vec4 vC; in float vF; flat in vec4 vI; flat in vec4 vOv; void main(){ o=vec4(1.); }`;

const VS_FULL = GLSL_HEAD + `out vec2 vUv; uniform float uZ; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,uZ,1.); }`;
const FS_SKY = GLSL_HEAD + GLSL_COMMON + `
in vec2 vUv; out vec4 o; uniform vec4 uRect; uniform float uDist, uMoon; uniform vec3 uMoonV;
void main(){
  vec3 d=normalize(vec3(mix(uRect.x,uRect.z,vUv.x),mix(uRect.y,uRect.w,vUv.y),0.)-vec3(uEye.xy,uDist)); vec3 c=sky(d);
  if(uNight>.05&&d.y>0.){ vec2 g=vec2(atan(d.x,-d.z),d.y)*230.; vec2 id=floor(g); float h=h21(id); vec2 q=fract(g)-.5-(vec2(h21(id+7.),h21(id+13.))-.5)*.7; float tw=.7+.3*sin(uTime*(1.+h*3.)+h*40.); c+=vec3(.9,.95,1.)*step(.93,h)*smoothstep(.14,.02,length(q))*uNight*uNight*tw*.9*smoothstep(.02,.2,d.y)*(1.-uCloud); }
  float sd=dot(d,uSunV); c+=uSunG*smoothstep(.99972,.99982,sd)*12.*(1.-uCloud*.8);
  float md=dot(d,uMoonV); if(uMoon>.01){ float disc=smoothstep(.99983,.99988,md); vec2 q=(d.xy-uMoonV.xy)*46.; c+=(vec3(.95,.93,.86)*disc*(.75+.4*nz(q*.35+.3).r)*1.15+vec3(.35,.42,.6)*pow(max(md,0.),1400.)*.28)*uMoon*(1.-uCloud*.9); }
  if(d.y>.004){ // two cloud layers, lit from the sun side
    for(int i=0;i<2;i++){ float hgt=i==0?.09:.2; vec2 p=d.xz/(d.y+hgt)*(i==0?.055:.028)+vec2(uTime*(i==0?.0016:.0007)+float(i)*.37,0.); float a=nz(p).r*.5+nz(p*2.3+.2).g*.28+nz(p*5.1).b*.14+nz(p*11.).r*.08; float cov=mix(i==0?.60:.57,.34,uCloud); float den=smoothstep(cov,cov+.16,a); if(den>0.){ vec2 sl=normalize(uSunV.xz+vec2(.001))*.02; float b=nz(p+sl).r*.5+nz((p+sl)*2.3+.2).g*.28+.11; float lit=clamp(.55+(a-b)*3.2,0.,1.); vec3 cl=mix(uSkyH*.55+uSkyZ*.5,uSkyH*.75+uSunC*.30+uSunG*.35,lit); cl=mix(cl,uSkyH*.62+uSkyZ*.12,uCloud*.6); c=mix(c,cl,den*(i==0?.85:.5)*smoothstep(.0,.09,d.y)); } } }
  c=mix(c,uFogC,exp(-max(d.y,0.)*26.)*.7);
  o=vec4(c*uExp,1.);
}`;

const VS_RAIN = GLSL_HEAD + `uniform mat4 uVP; uniform vec4 uBox; uniform float uTime, uSnow, uWild; uniform vec3 uEye; out float vA; out vec2 vQ;
float h(float n){ return fract(sin(n*91.7+1.3)*43758.5453); }
void main(){ float id=float(gl_InstanceID); vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); float z=h(id+.7)<uWild*.3?1.+h(id)*7.:-5.7-h(id)*42.; float k=1.+max(0.,-z)*.01; vec2 sz=uBox.zw*k*1.3; float sp=mix(15.,1.7,uSnow)*(.8+.4*h(id+.3));
  vec2 p=vec2(h(id+.1)*sz.x+uTime*mix(-1.5,.6,uSnow)*(1.+3.*uWild)+uSnow*sin(uTime+id)*.4,h(id+.2)*sz.y-uTime*sp); p=mod(p-uBox.xy,sz)-sz*.5+uBox.xy; if(p.y<0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec2 s=mix(vec2(.016,.75),vec2(.10,.10),uSnow)*(.6+.8*h(id+.6)); s=max(s,vec2(uBox.w*.0009*(1.+.7*uWild))); s.y*=1.+uWild; p+=(q-.5)*s+vec2(q.y*mix(.07+.16*uWild,0.,uSnow),0.); vA=.75+.55*uWild; vQ=q*2.-1.; gl_Position=uVP*vec4(p,z,1.); }`;
const FS_RAIN = GLSL_HEAD + `in float vA; in vec2 vQ; uniform float uSnow, uExp, uWild; uniform vec3 uFogC; out vec4 o; void main(){ float a=mix((.28+.14*uWild)*(1.-abs(vQ.x)),smoothstep(1.,.2,length(vQ)),uSnow); o=vec4((uFogC*(1.25+1.3*uWild)+.05+.12*uWild)*uExp,a*vA); }`;

// far-zoom room pictures: two baked images per room (daylight only, lamps only), mixed live
const VS_CARD = GLSL_HEAD + `layout(location=0) in vec4 aR; layout(location=1) in vec4 aU; layout(location=2) in vec4 aK; layout(location=3) in vec4 aO; uniform mat4 uVP; out vec2 vUv; out vec2 vP; flat out vec4 vK, vO;
void main(){ vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); vUv=mix(aU.xy,aU.zw,q); vP=q; vK=aK; vO=aO; gl_Position=uVP*vec4(aR.x+aR.z*q.x,aR.y+aR.w*q.y,-.02,1.); }`;
const FS_CARD = GLSL_HEAD + `in vec2 vUv, vP; flat in vec4 vK, vO; uniform sampler2D uDay, uLit; uniform vec3 uAmb, uSunC, uSun, uFill; uniform float uExp; out vec4 o;
void main(){ vec4 a=texture(uDay,vUv), b=texture(uLit,vUv); if(a.a<.02&&b.a<.02) discard; vec3 lamp=mix(vec3(1.,.95,.88),vec3(1.,.80,.56),vK.y); a.rgb*=a.rgb*2.; b.rgb*=b.rgb*4.; float s=uSun.z>.02?smoothstep(uSun.y/uSun.z*.35+.12,0.,vP.y)*max(uSun.y,.1):0.;
  vec3 c=a.rgb*(uAmb+uFill)+b.rgb*lamp*vK.x+a.rgb*uSunC*s*.32; if(vO.a>.004) c=mix(c,vO.rgb*vO.rgb*(.22+dot(c,vec3(.6))),vO.a); float al=max(a.a,b.a); o=vec4(c*uExp,al); }`;

// flat shapes of light in the scene: the neon name on the roof, searchlights, the drone's beam
const VS_GLOW = GLSL_HEAD + `uniform mat4 uVP; uniform vec3 uO, uU, uV; uniform vec2 uT; out vec2 vQ, vE; void main(){ vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); vQ=q; vE=vec2(q.x-.5,1.)*mix(uT.x,uT.y,q.y); gl_Position=uVP*vec4(uO+uU*(q.x-.5)*mix(uT.x,uT.y,q.y)+uV*q.y,1.); }`;
const FS_GLOW = GLSL_HEAD + `in vec2 vQ, vE; uniform sampler2D uTx; uniform float uText, uFade; uniform vec3 uCol; out vec4 o; void main(){ float a; if(uText>1.5){ vec4 t=texture(uTx,vec2(vQ.x,1.-vQ.y)); if(uText>2.5){ o=vec4(0.,0.,0.,step(.01,t.a)*uFade); return; } vec2 k=fract(vQ*vec2(textureSize(uTx,0))); o=vec4(pow(t.rgb,vec3(1.9))*uCol,t.a*smoothstep(.02,.12,k.y)*smoothstep(.98,.72,k.y)*smoothstep(0.,.2,k.x)*smoothstep(1.,.8,k.x)); return; } if(uText>.5) a=texture(uTx,vec2(vQ.x,1.-vQ.y)).a; else { float e=max(0.,1.-2.*abs(vE.x/vE.y)); a=e*e*pow(clamp(1.-vQ.y,0.,1.),uFade); } o=vec4(uCol,a); }`;

const FS_DOWN = GLSL_HEAD + `in vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst; out vec4 o;
vec3 g(vec2 d){ vec3 c=texture(uT,vUv+d*uPx).rgb; c=min(c,vec3(20.)); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.85,2.2,l); } return c; }
void main(){ vec3 c=g(vec2(0.))*4.+g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)); o=vec4(c/8.,1.); }`;
const FS_UP = GLSL_HEAD + `in vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; out vec4 o;
void main(){ vec3 c=vec3(0.); c+=texture(uT,vUv+vec2(-2.,0.)*uPx).rgb+texture(uT,vUv+vec2(2.,0.)*uPx).rgb+texture(uT,vUv+vec2(0.,-2.)*uPx).rgb+texture(uT,vUv+vec2(0.,2.)*uPx).rgb; c+=2.*(texture(uT,vUv+vec2(-1.,1.)*uPx).rgb+texture(uT,vUv+vec2(1.,1.)*uPx).rgb+texture(uT,vUv+vec2(-1.,-1.)*uPx).rgb+texture(uT,vUv+vec2(1.,-1.)*uPx).rgb); o=vec4(c/12.,1.); }`;
const FS_POST = GLSL_HEAD + `in vec2 vUv; uniform sampler2D uT, uB; uniform float uBloom, uTime, uNight, uDim; out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec3 c=texture(uT,vUv).rgb; if(uBloom>0.) c+=texture(uB,vUv).rgb*uBloom; vec2 q=vUv-.5; c*=1.-dot(q,q)*.42; c=aces(c*.82); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.08); c=mix(c,c*vec3(.95,.98,1.06),uNight*.5); c=mix(c,vec3(l)*.55,uDim); c=pow(c,vec3(1./2.2)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.; o=vec4(c,1.); }`;
