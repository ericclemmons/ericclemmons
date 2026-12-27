// Shaders. One lighting model (GGX sun, image-based ambient, clear coat, blast lights) shared by vehicles and scenery.
const H = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler2DArray;precision highp samplerCube;
`;
const NOISE = `float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
const LIT = `uniform vec3 uEye,uSun,uSunC,uSH[9];uniform float uBlood,uT,uNight,uFog,uLin,uWet,uClip;uniform samplerCube uEnv;uniform sampler2DShadow uShN,uShF;uniform mat4 uSN,uSF;uniform vec4 uL[8];
vec3 irr(vec3 n){vec3 c=uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*n.x*n.z+uSH[8]*(n.x*n.x-n.y*n.y);return max(c,vec3(.01));}
float shadow(vec3 p,vec3 n){vec3 q=p+n*.05;vec3 s=(uSN*vec4(q,1.)).xyz*.5+.5;
 if(s.x>.01&&s.y>.01&&s.x<.99&&s.y<.99&&s.z<1.){float t=1./float(textureSize(uShN,0).x),z=s.z-.0004,a=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.);a+=texture(uShN,vec3(s.xy+o*t*.75,z))+texture(uShN,vec3(s.xy+vec2(o.y,-o.x)*t*1.9*vec2(1.,.35),z));}return a*.125;}
 s=(uSF*vec4(p+n*.25,1.)).xyz*.5+.5;if(s.x<.005||s.y<.005||s.x>.995||s.y>.995||s.z>1.)return 1.;return texture(uShF,vec3(s.xy,s.z-.0012));}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(3.1416*d*d);}
vec3 light(vec3 p,vec3 n,vec3 v,vec3 b,float r,float m,float ao,float coat,vec3 cn){
 r=clamp(r,.045,1.);float nv=max(dot(n,v),.001);vec3 f0=mix(vec3(.04),b,m),d=b*(1.-m);
 float nl=max(dot(n,uSun),0.),sh=nl>0.?shadow(p,n):0.;vec3 h=normalize(uSun+v);float nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);
 vec3 F=f0+(1.-f0)*pow(1.-vh,5.);float k=(r+1.)*(r+1.)*.125;float g=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
 vec3 c=uSunC*sh*nl*(d*.3183+F*min(ggx(nh,r)*g,30.));
 vec3 rf=reflect(-v,n);vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),q=r*c0+c1;float a4=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 ab=vec2(-1.04,1.04)*a4+q.zw;
 vec3 env=textureLod(uEnv,rf,r*6.).rgb;float so=clamp(pow(nv+ao,2.)-1.+ao,0.,1.);
 c+=irr(n)*d*ao+env*(f0*ab.x+ab.y)*so;
 if(coat>0.){float cv=max(dot(cn,v),0.),fr=(.04+.96*pow(1.-cv,5.))*coat;vec3 cr=reflect(-v,cn);c=c*(1.-fr)+textureLod(uEnv,cr,0.).rgb*fr*mix(.6,1.,ao);float ch=max(dot(cn,h),0.);c+=uSunC*sh*max(dot(cn,uSun),0.)*min(ggx(ch,.09)*.25,40.)*fr*2.;}
 for(int i=0;i<8;i++){float w=uL[i].w;if(abs(w)<.05)continue;vec3 lt=vec3(1.,.42,.12);if(w<-100.){w=-w-100.;lt=vec3(.08,.22,1.25);}else if(w<0.){w=-w;lt=vec3(1.3,.05,.03);}vec3 e=uL[i].xyz-p;float l=dot(e,e);vec3 ed=e/sqrt(l);vec3 lc=lt*w/(l*.3+3.);c+=lc*(d*(max(dot(n,ed),0.)*.75+.2)+f0*ggx(max(dot(n,normalize(ed+v)),0.),max(r,.25))*max(dot(n,ed),0.)*.3);}
 return c;}
vec3 fogged(vec3 c,vec3 p){vec3 e=p-uEye;float l=length(e);vec3 d=e/l;float f=1.-exp(-pow(l*uFog,1.4));vec3 fc=textureLod(uEnv,normalize(vec3(d.x,max(d.y,0.)+.06,d.z)),5.).rgb;fc/=1.+max(0.,dot(fc,vec3(.3,.6,.1))-.4)*1.3;float sg=max(dot(d,uSun),0.);fc+=uSunC*(pow(sg,8.)*.022+pow(sg,40.)*.05);return mix(c,fc,f*.92);}
vec4 enc(vec3 c){c=max(c,0.);if(uLin>.5)return vec4(min(c,vec3(13.)),1.);return vec4(c/(1.+max(c.r,max(c.g,c.b))),1.);}
`;
const CARV = `layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNrm;layout(location=2)in vec4 aCol;layout(location=3)in vec2 aUv;layout(location=9)in vec2 aId;layout(location=10)in float aMet;
layout(location=4)in vec4 iP;layout(location=5)in vec4 iQ;layout(location=6)in vec4 iDent;layout(location=7)in vec4 iRgb;layout(location=8)in vec4 iFlag;
uniform int uMode;uniform vec3 uH;uniform mat4 uVP;uniform float uFlip;
` + HILL_GL + `vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec3 place(out float dmg,out vec3 L){vec3 p=aPos*10.;L=p;dmg=0.;int m=int(aId.x+.5);
 if(uMode==1){float z=clamp(p.z/uH.z,-1.15,1.15),x=p.x/uH.x,y=p.y/uH.y,f=smoothstep(.1,1.,-z)*iDent.x,r=smoothstep(.1,1.,z)*iDent.y,l=smoothstep(.05,1.,-x)*iDent.z,s=smoothstep(.05,1.,x)*iDent.w,C=min(uH.z*.42,1.35);
  dmg=min(f+r+l+s+iFlag.z*.35,2.);p.z+=(f-r)*C;p.x+=(l-s)*uH.x*.6;float w=min(dmg,1.4),sd=iRgb.w*37.;
  vec3 k=vec3(sin(L.y*6.1+L.z*4.3+sd)+.5*sin(L.z*13.+L.y*9.+sd*2.),sin(L.z*7.3+L.x*3.7+sd*1.7)+.6*abs(sin(L.z*5.+L.x*6.+sd)),sin(L.x*7.1+L.y*5.3+sd*2.3)+.5*sin(L.x*15.+L.z*8.+sd));
  p+=k*w*vec3(.055,.07,.06)*min(uH.y,1.2);p.y-=smoothstep(-.2,1.,y)*min(dmg,1.2)*.24*uH.y;
  if(iFlag.z>.5&&m==6)p=vec3(p.x*.85,-uH.y+(p.y+uH.y)*.45,p.z);}
 else if(uMode==2)p*=iDent.xyz;
 return iP.xyz+rot(iQ,p);}
`;
// Who is inside. A ray through the glass is tested against simple solid shapes in the vehicle's own space, so seats, drivers and
// passengers shift correctly as you move past. uCab: head height, first row, rows, spacing. uCab2: seat offset, is it a bus.
const CABIN = `uniform vec4 uCab;uniform vec2 uCab2;
float hh(float a,float b){return fract(sin(a*127.1+b*311.7+3.3)*43758.55);}
float ell(vec3 o,vec3 d,vec3 c,vec3 r,out vec3 n){vec3 p=(o-c)/r,q=d/r;float a=dot(q,q),b=dot(p,q),k=b*b-a*(dot(p,p)-1.);n=vec3(0);if(k<0.)return 1e9;float t=(-b-sqrt(k))/a;if(t<0.)return 1e9;n=normalize((p+q*t)/r);return t;}
float slab(vec3 o,vec3 d,vec3 c,vec3 h,out vec3 n){vec3 i=1./(abs(d)+1e-5)*sign(d+1e-7),a=(c-o)*i,k=abs(i)*h,x=a-k,y=a+k;float t=max(x.x,max(x.y,x.z)),e=min(y.x,min(y.y,y.z));n=vec3(0);if(e<t||t<0.)return 1e9;n=-sign(d)*step(x.yzx,x.xyz)*step(x.zxy,x.xyz);return t;}
void sitter(vec3 o,vec3 d,vec3 c,float h,float sz,bool drv,inout float T,inout vec3 C,inout vec3 N){vec3 m=c-vec3(0,.25,0)-o;float b=dot(m,d);if(dot(m,m)-b*b>.42||b<-.6)return;vec3 n;float t;
 vec3 sk=mix(vec3(.55,.34,.23),vec3(.085,.043,.026),hh(h,1.)),ha=mix(vec3(.018,.012,.01),vec3(.2,.11,.05),step(.72,hh(h,2.))*hh(h,3.)),sh=pow(vec3(hh(h,4.),hh(h,5.),hh(h,6.)),vec3(1.5))*.6+.05;sh=mix(vec3(dot(sh,vec3(.33))),sh,.42)*.85;
 vec3 hd=vec3(.08,.118,.1)*sz;t=ell(o,d,c,hd,n);if(t<T){T=t;N=n;vec3 q=(o+d*t-c)/hd;bool cap=hh(h,7.)<.16;bool hr=q.y*.8+q.z*.75>(cap?.22:hh(h,8.)<.45?-.12:.34);C=hr?(cap?sh*.6+.02:ha):sk;if(!hr&&q.z<-.4){float e=length(vec2(abs(q.x)-.36,(q.y-.1)*1.5));C*=.25+.75*smoothstep(.1,.17,e);C=mix(C,vec3(.3,.09,.07)*(.5+C),(1.-smoothstep(.04,.09,abs(q.y+.46)))*(1.-smoothstep(.26,.34,abs(q.x))));if(hh(h,9.)<.25&&abs(q.y-.12)<.14)C=vec3(.01);}}
 if(hh(h,8.)<.3){t=ell(o,d,c+vec3(0,-.09,.045)*sz,vec3(.092,.15,.08)*sz,n);if(t<T){T=t;N=n;C=ha;}}
 t=ell(o,d,c+vec3(0,-.42,.05)*sz,vec3(.185,.29,.13)*sz,n);if(t<T){T=t;N=n;C=sh;}
 t=ell(o,d,c+vec3(0,-.235,.045)*sz,vec3(.225,.085,.095)*sz,n);if(t<T){T=t;N=n;C=sh;}
 if(drv)for(int i=0;i<2;i++){float s=float(i)*2.-1.;t=ell(o,d,c+vec3(s*.17,-.34,-.2),vec3(.05,.055,.21),n);if(t<T){T=t;N=n;C=(o+d*t).z<c.z-.22?sk:sh;}}}
void seat(vec3 o,vec3 d,vec3 c,vec3 up,inout float T,inout vec3 C,inout vec3 N){vec3 n;float b=uCab2.y>.5?.05:.0,t=slab(o,d,c+vec3(0,-.38+b,.2),vec3(.22+b*.6,.3+b*2.,.06),n);if(t<T){T=t;N=n;C=up;}if(b==0.){t=slab(o,d,c+vec3(0,.0,.2),vec3(.12,.085,.045),n);if(t<T){T=t;N=n;C=up*.8;}}}
// Everyone on board: seed s, live 1 with a driver, .6 once the driver has climbed out, 0 for wrecked or parked. bag is how far airbags are out.
float aboard(vec3 o,vec3 d,float s,float live,float bag,bool seats,vec3 up,out vec3 C,out vec3 N){float T=1e9;C=vec3(0);N=vec3(0,1,0);vec3 n;bool drv=live>.9,ppl=live>.5;s=floor(s*997.);
 if(uCab2.y<.5){for(int i=0;i<4;i++){float r=float(i/2),x=float(i&1)*2.-1.;if(r>=uCab.z)break;vec3 c=vec3(x*uCab2.x,uCab.x+(hh(s,float(i))-.5)*.05,uCab.y+r*uCab.w);bool d0=i==0;if(d0?drv:ppl&&hh(s,float(i)+20.)<(i==1?.42:.24))sitter(o,d,c,s+float(i)*13.,1.,d0,T,C,N);if(seats)seat(o,d,c,up,T,C,N);if(bag>0.&&r==0.){float t=ell(o,d,c+vec3(0,-.2,-.3),vec3(.23,.25,.17)*bag,n);if(t<T){T=t;N=n;C=vec3(.62,.6,.56);}}}return T;}
 vec3 dc=vec3(-uCab2.x,uCab.x+.12,uCab.y-1.);if(drv)sitter(o,d,dc,s+77.,1.05,true,T,C,N);
 bool side=abs(d.x)>abs(d.z)*.4;float sx=d.x<0.?-1.:1.,sz=d.z<0.?-1.:1.,r0=(o.z-uCab.y)/uCab.w;r0=d.z<0.?floor(r0):ceil(r0);r0=clamp(r0,0.,uCab.z-1.);
 for(int i=0;i<5;i++){float x,r;if(side){if(i>3)break;x=(float(i)-1.5)*sx;x=(x>0.?1.:-1.)*(abs(x)>1.?uCab2.x+.17:uCab2.x-.27);r=floor((o.z+d.z*(x-o.x)/d.x-uCab.y)/uCab.w+.5);}
  else{r=r0+float(i)*sz;float q=o.x+d.x*(uCab.y+r*uCab.w-o.z)/d.z;x=(q>0.?1.:-1.)*(abs(q)>uCab2.x-.05?uCab2.x+.17:uCab2.x-.27);}
  if(r<0.||r>uCab.z-1.)continue;float h=s+r*7.+x*3.1;vec3 c=vec3(x,uCab.x+(hh(h,30.)-.5)*.14,uCab.y+r*uCab.w);if(ppl&&hh(h,31.)<.62)sitter(o,d,c,h,uCab.w<.8?.9:1.,false,T,C,N);if(seats)seat(o,d,vec3(x,uCab.x-.06,c.z),up,T,C,N);if(T<1e8)break;}
 return T;}
`;
const CAR_VS = H + CARV + `flat out vec3 vE;flat out vec4 vQ;uniform vec3 uEye;out float vY;out vec3 vP;out vec3 vN;out vec3 vL;out vec4 vC;out vec2 vUv;flat out vec2 vId;flat out vec4 vI;flat out vec4 vF;out float vD;out float vM;
void main(){vec3 w=place(vD,vL);vY=w.y;float g=hill(w.xz);vQ=iQ;vE=rot(vec4(-iQ.xyz,iQ.w),uEye-iP.xyz-vec3(0,hill(iP.xz),0));vec2 dg=vec2(hill(iP.xz+vec2(1.,0.)),hill(iP.xz+vec2(0.,1.)))-hill(iP.xz);w.y+=g;vP=w;vN=rot(iQ,aNrm);vN.xz-=dg*vN.y;vC=aCol;vUv=aUv;vId=aId;vI=iRgb;vF=vec4(iP.w,iFlag.x,iFlag.y,iFlag.w);vM=aMet;gl_Position=uVP*vec4(w.x,uFlip>.5?2.*g-w.y:w.y,w.z,1.);}`;
const CAR_FS = H + `in float vY;in vec3 vP;in vec3 vN;in vec3 vL;in vec4 vC;in vec2 vUv;flat in vec2 vId;flat in vec4 vI;flat in vec4 vF;in float vD;in float vM;out vec4 o;
uniform int uMode,uKind,uGlass;uniform vec3 uH;uniform sampler2DArray uTiles;uniform sampler2D uAtlas;flat in vec3 vE;flat in vec4 vQ;
` + NOISE + LIT + CABIN + `vec3 turn(vec3 v){return v+2.*cross(vQ.xyz,cross(vQ.xyz,v)+vQ.w*v);}
// The whole inside of a vehicle seen through its glass: seats, people, lining, and daylight through the far windows.
vec3 inside(vec3 wn,float sh){vec3 o=vL,d=normalize(vL-vE),C,N;bool bus=uCab2.y>.5;float dst=length(uEye-vP);vec3 up=uKind==5?(uCab.w<.8?vec3(.035,.06,.045):vec3(.3,.03,.025)):mix(vec3(.03),vec3(.16,.12,.085),step(.6,fract(vI.w*7.7)));if(uCab.z<.5||dst>130.)return irr(wn)*.02;
 float bag=vF.w<.5?smoothstep(.25,.6,vD+vF.x*.5):0.,T=aboard(o,d,vI.w,vF.w,bag,true,up,C,N);vec3 am=irr(vec3(0,1,0))*.55+irr(wn)*.5,lamp=bus?vec3(1.,.84,.6)*uNight*.55*step(.5,vF.w):vec3(0);
 if(T<1e8){vec3 w=turn(N);return C*(am*(.62+.38*w.y)+uSunC*(max(dot(w,uSun),0.)*.3+.05)*sh+lamp*(.6+.5*N.y));}
 float W=uH.x*.86,y0=uCab.x-.16,y1=uCab.x+(bus?.42:.2),tx=(W*sign(d.x)-o.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=((d.y>0.?y1:uCab.x-(bus?1.15:.85))-o.y)/(abs(d.y)<1e-4?1e-4:d.y);vec3 h=o+d*min(max(tx,0.),max(ty,0.));
 if(tx<ty&&h.y>y0){float pil=bus?step(.16,abs(fract((h.z-uCab.y)/uCab.w+.5)-.5)):smoothstep(.05,.09,abs(h.z-uCab.y-.25));return mix(am*.05,textureLod(uEnv,turn(d),2.5).rgb*.62,pil);}
 return d.y>0.?vec3(.34,.33,.3)*(am*.6+lamp*1.6):vec3(.045)*(am+lamp);}
void main(){if(vY<uClip)discard;int id=int(vId.x+.5),ly=int(vId.y+.5);vec3 n=normalize(vN),v=normalize(uEye-vP),gn=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(gn,v)<0.)gn=-gn;
 vec4 tx=ly>0?texture(uTiles,vec3(vUv,float(ly-1))):vec4(1);vec3 b=pow(vC.rgb,vec3(2.2))*tx.rgb;float r=vC.a,m=vM,coat=0.,ao=1.,burnt=vF.x,live=vF.w;vec3 e=vec3(0);
 if(dot(n,v)<0.)n=dot(n,v)<-.2?-n:normalize(n-v*dot(n,v)*1.05);
 if(vD>.05){n=normalize(mix(n,gn,min(vD*2.2,mix(.85,.45,step(.5,burnt)))));}
 if(id==0){b*=pow(vI.rgb,vec3(2.2));b=mix(vec3(dot(b,vec3(.3,.6,.1))),b,.9)*.8;r=.36;m=.3;coat=1.;if(uKind==8||uKind==9){r=.32;m=.55;coat=.25;}}
 else if(id==15){if(uKind==0){coat=1.;r=min(r,.3);m=max(m,.2);b*=.95;}else if(uKind==5){r=.35;coat=.7;m=0.;}else if(uKind==9){b*=mix(vec3(1),pow(vI.rgb,vec3(2.2)),.55);r=.4;m=.1;
   vec2 q=vec2(vL.z/-8.4*sign(vL.x)+.5,(vL.y-.55)/1.05+.5);if(abs(vL.x)>1.12&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec3 t=texture(uAtlas,vec2(q.x,mix(.5,.375,q.y))).rgb;b=t;}}else coat=.8;}
 else if(id==6){r=max(r,.55);m*=.7;}if(uKind==5&&b.b>b.r*1.5)b=vec3(dot(b,vec3(.33)));
 if(uKind==8&&m>.9&&id==2){b=mix(vec3(.62),pow(vI.rgb,vec3(2.2))*1.1,.55);r=.3;m=.8;}
 else if(id==12){e=b*1.5;}else if(id==11){vec3 t=texture(uAtlas,vUv).rgb;b=t;e=t*.9;}
 bool pane=false;if(uMode==1&&uKind==5&&uCab.w<.8&&id==15){float mx=max(tx.r,max(tx.g,tx.b)),mn=min(tx.r,min(tx.g,tx.b));pane=vL.y>.27&&vL.y<.95&&mn>.3&&mx-mn<.2&&abs(vN.y)<.6;
  // Rub rails and roof ribs, pressed into the sheet metal.
  if(!pane&&mx-mn>.2&&vL.z>-4.3){float a=max(fwidth(vL.y),.002),k=0.,dk=0.;vec2 rl=vec2(.12,-.42);for(int i=0;i<3;i++){float y=(i==0?.16:i==1?-.28:-.62),q=(vL.y-y)/.055;if(abs(q)<1.6){k+=sin(q*1.96)*step(abs(q),1.6)*exp(-a*30.);dk=max(dk,1.-smoothstep(.75,1.1,abs(q)));}}n=normalize(n+vec3(0,k*.55,0));b=mix(b,vec3(.018),dk*step(1.05,abs(vL.x)));float s=abs(fract(vL.z/.73+.5)-.5)*.73;b*=1.-.35*smoothstep(.012,.004,s)*step(vL.y,.25)*step(1.05,abs(vL.x));}}
 float zf=vL.z/uH.z;
 if(uMode==1&&id!=0&&id!=1&&live>.5){float lum=dot(b,vec3(.3,.6,.1));
  if(zf>(uKind==0?.5:.72)&&abs(vL.x)>uH.x*.3&&b.r>.12&&b.g<b.r*.12+.01&&vL.y>-uH.y*.7)e+=vec3(3.2,.1,.05)*(.25+uNight*.9+vF.z*2.6)*smoothstep(.1,.4,b.r);
  if(zf<-.78&&abs(vL.x)>uH.x*.42&&abs(vL.y+uH.y*.12)<uH.y*.4&&lum>.12&&abs(b.r-b.b)<.25)e+=vec3(1.,.92,.75)*(.3+uNight*5.)*smoothstep(.1,.45,lum);}
 // Light bars on the police, fire and ambulance: red one side, blue the other. Mirrors beacon() in gl.js.
 if(uMode==1&&vI.w>=2.&&id!=0&&id!=1&&vL.y>uH.y*.3){float sd=step(0.,vL.x),ph=fract(uT*1.7+vI.w*3.),on=step(abs(sd*.5+.25-ph),.21)*step(.3,fract(ph*8.));bool bar=uKind==1?vL.y>uH.y*.78:uKind==6?b.r>.2&&b.g<b.r*.8&&b.b<b.r*.4:b.r>.1&&b.g<b.r*.4;if(bar){b=mix(b,sd>.5&&uKind==1?vec3(.02,.05,.5):vec3(.5,.02,.01),.7);e=(sd>.5&&uKind!=6?vec3(.25,.7,6.):vec3(6.,.2,.08))*(.06+on)*(1.-burnt);}}
 if(uKind==8&&uMode==1){float bz=min(abs(abs(vL.z)-2.9),abs(vL.z));if(abs(vL.x)>.5&&vL.y>-.6)b*=1.-.5*smoothstep(.05,.0,bz);vec2 q=vec2(abs(vL.z-3.6),abs(vL.y-.5));if(abs(vL.x)>1.&&q.x+q.y<.42){b=q.x+q.y>.36?vec3(.9):vec3(.75,.04,.02);m=0.;r=.5;}}
 if(uMode>0&&uMode<3){float q=vn(vL*3.1+vI.w*9.),q2=vn(vL*11.+vI.w*5.);float c=clamp(burnt*1.5-.45*q-.15*q2,0.,1.);
  if(vD>.12&&id!=1){float fs=vn(vec3(vL.x*9.,vL.y*34.,vL.z*7.)+vI.w*20.);float sc=smoothstep(.74,.84,fs*.55+q*.35+min(vD,1.)*.16)*smoothstep(.2,.7,vD);b=mix(b,vec3(.3,.3,.31),sc*.8);coat*=1.-sc*.8;m=mix(m,.8,sc);r=mix(r,.42,sc);b*=1.-.3*smoothstep(.3,1.2,vD)*q2;ao*=1.-.35*smoothstep(.1,1.,vD)*q;}
  // Blood mode: soaked. Splashes that join up as it takes more hits, running down the sides.
  if(uBlood>.5){float dr=vn(vec3(vL.x*7.,vL.y*1.1,vL.z*7.)+vI.w*11.),sp=burnt*1.25+(q-.5)*.75+(q2-.5)*.4+(dr-.5)*.55*step(n.y,.6)-.42,w=smoothstep(0.,.05,sp)*step(.01,burnt);vec3 bl=mix(vec3(.13,.002,.0025),vec3(.035,.0006,.001),smoothstep(.0,.55,sp));b=mix(b,bl,w*(id==1?.8:.97));r=mix(r,.1,w);m*=1.-w;coat=mix(coat,.9,w);c=0.;}
  // Burnt out: soot, bare scaled steel, rust along the edges, pale ash where it lies flat.
  if(c>0.){float fp=length(fwidth(vL)),q3=fp<.05?vn(vL*31.):.5,ru=smoothstep(.42,.75,q2*.6+q3*.5),as=smoothstep(.35,.95,n.y)*smoothstep(.35,.8,q);vec3 bc=mix(vec3(.022,.021,.021),vec3(.085,.08,.077),smoothstep(.3,.8,q3*.5+q*.5));bc=mix(bc,vec3(.15,.062,.026),ru*.62);bc=mix(bc,vec3(.2,.19,.18),as*.5);if(id==1)bc=vec3(.006);b=mix(b,bc,c);r=mix(r,.62+.25*q3,c);m=mix(m,.25,c);}coat*=1.-c;e*=1.-c;
  if(vF.y>0.&&uBlood<.5){float hz=smoothstep(.5,.85,vn(vL*1.7+vec3(0,-uT*.7,uT*.2)));float f=hz*(pow(vn(vL*19.+vI.w*3.),3.)*1.6+.1*q2);e+=vec3(1.9,.36,.03)*vF.y*f;}}
 if(uMode==1){float hy=vP.y;ao*=mix(.45,1.,smoothstep(-1.,-.25,vL.y/uH.y));}
 if(id==1||pane){float cr=0.,dm=vD+burnt*.6;if(dm>.12){vec3 c=floor(vL*9.+vn(vL*5.)*2.);float s=h1(c+vI.w*7.);cr=smoothstep(.55,.95,s)*min(dm*2.,1.);if(uGlass==1&&s<dm*1.25-.35)discard;}
  float nv=max(dot(n,v),0.),fr=.05+.95*pow(1.-nv,5.);vec3 rf=reflect(-v,n);vec3 s=textureLod(uEnv,rf,0.).rgb*fr;float sh=shadow(vP,n);s+=uSunC*sh*min(ggx(max(dot(n,normalize(uSun+v)),0.),.07)*.02,20.);
  vec3 tint=vec3(.012,.016,.018)*irr(n);if(uGlass==0&&uMode==1&&uCab.z>.5&&uLin<.5)tint+=inside(normalize(vN),sh)*(1.-fr)*mix(vec3(.8,.84,.82),vec3(.3,.32,.32),step(.82,fract(vI.w*13.))*step(float(uKind),4.5))*(1.-.7*burnt);float a=uGlass==1?clamp(.3+fr+cr*.4,0.,1.):1.;vec3 c=s+tint+cr*irr(n)*.5;c=fogged(c,vP);vec4 z=enc(c);o=vec4(z.rgb,a);if(uLin>.5)o.a=1.;return;}
 vec3 c=light(vP,n,v,b,r,m,ao,coat,normalize(mix(normalize(vN),n,step(.05,vD))))+e;o=enc(fogged(c,vP));}`;
// People inside nearby cars, which have real seats: drawn through the glass at their true depth, so the seats hide them properly.
const CREW_FS = H + `in float vY;in vec3 vP;in vec3 vN;in vec3 vL;in vec4 vC;in vec2 vUv;flat in vec2 vId;flat in vec4 vI;flat in vec4 vF;in float vD;in float vM;flat in vec3 vE;flat in vec4 vQ;out vec4 o;uniform mat4 uVP;uniform int uKind;
` + LIT + CABIN + `vec3 turn(vec3 v){return v+2.*cross(vQ.xyz,cross(vQ.xyz,v)+vQ.w*v);}
void main(){if(int(vId.x+.5)!=1)discard;vec3 d=normalize(vL-vE),C,N;float bag=vF.w<.5?smoothstep(.25,.6,vD+vF.x*.5):0.,T=aboard(vL,d,vI.w,vF.w,bag,false,vec3(0),C,N);if(T>9.&&uKind!=5||T>1e8)discard;
 vec3 w=vP+turn(d)*T,n=turn(N);vec4 q=uVP*vec4(w,1.);float z=q.z/q.w*.5+.5;gl_FragDepth=z;float sh=shadow(vP,n);bool bus=uCab2.y>.5;
 vec3 c=C*(1.-.75*vF.x)*(irr(vec3(0,1,0))*.6*(.6+.4*n.y)+irr(normalize(vN))*.6+uSunC*(max(dot(n,uSun),0.)*.32+.05)*sh+(bus?vec3(1.,.84,.6)*uNight*.5:vec3(.0)));o=enc(fogged(c,vP));}`;
const CAR_SH = H + CARV + `void main(){float d;vec3 l;vec3 w=place(d,l);w.y+=hill(w.xz);gl_Position=uVP*vec4(w,1.);}`;
const NONE_FS = `#version 300 es
precision mediump float;void main(){}`;
// ---- Scenery
const WORLD_VS = H + `layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNrm;layout(location=2)in vec4 aCol;layout(location=3)in vec2 aUv;uniform mat4 uVP;uniform float uT,uFlip;invariant gl_Position;
` + HILL_GL + `out float vY;out vec3 vP;out vec3 vN;flat out vec4 vC;out vec2 vUv;void main(){vec3 p=aPos;float g=hill(p.xz);vY=p.y-g;int id=int(aCol.a*255.+.5);if(id==41)p.xz+=vec2(sin(uT*1.1+p.x*.5+p.z*.3),cos(uT*.9+p.x*.3+p.y*.4))*.035;if(id==13)p.xz+=vec2(sin(uT*1.3+p.x*.4+p.z*.3),cos(uT*1.1+p.x*.3))*.09*aUv.x;vP=p;vN=aNrm;vC=aCol;vUv=aUv;gl_Position=uVP*vec4(p.x,uFlip>.5?2.*g-p.y:p.y,p.z,1.);}`;
// What is not drawn at all: leaf cut-outs, burnt awnings, and whatever stands between the camera and its subject.
const CUT = `in float vY;in vec3 vP;in vec3 vN;flat in vec4 vC;in vec2 vUv;uniform sampler2D uAtlas,uArt;uniform vec4 uHero,uScar[12];uniform int uNS;uniform vec3 uEye;uniform float uClip,uDith;
bool cut(int id){if(vY<uClip)return true;float dt=fract(52.9829*fract(dot(gl_FragCoord.xy+uDith*5.588,vec2(.06711,.00584))));
 if(uHero.w>0.){vec3 h=uHero.xyz-uEye,w=vP-uEye;float D=length(h),l=length(w);h/=D;if(vY>.9&&l<2.+1.6*dt)return true;if(vY>1.6){float s=dot(w,h);if(s<(uHero.w>.7?D-1.5:D*.5)&&length(w-h*s)/(2.2+(uHero.w>.7?4.5:1.)*max(s,0.)/D)<.96+.08*dt)return true;}if((id==13||id==41||id==30)&&l<max(5.,D*.55)+7.*dt)return true;}
 if(id==41)return texture(uArt,vUv).a<.38;if(id==13)return texture(uAtlas,vUv).a<.42;if(id==42||id==43)return texture(uArt,vUv).a<.4;
 if(id==37){if(vUv.y<1.5&&vUv.y<.42*(1.-abs(sin(vUv.x*6.2832))))return true;for(int i=0;i<uNS;i++){float d=length(vP-uScar[i].xyz)/uScar[i].w;if(d<1.5&&vn(vP*vec3(3.,1.2,3.))>.25+d*.42)return true;}}
 if(id==40){float a=fwidth(vUv.x);bool bar=fract(vUv.x/.13)<.2||vUv.y>.93||vUv.y<.06;if(a>.06)bar=bar||dt<.2;return !bar;}return false;}
`;
const WORLD_DF = H + NOISE + CUT + `void main(){if(cut(int(vC.a*255.+.5)))discard;}`;
const worldFS = pre => H + NOISE + CUT + `out vec4 o;uniform sampler2DArray uCol,uNrm;uniform sampler2D uMir,uShop,uRoom;uniform vec2 uRes;uniform float uMirOn,uHeat[12];uniform vec4 uPool[12];uniform int uNP;
` + LIT.replace('uniform vec3 uEye,', 'uniform vec3 ').replace(',uClip;', ';') + `
vec3 dx,dy;
// Detail that appears as you get closer: another octave each time the pixels get small enough to show it.
float fine(vec3 p,float fp,float f){float s=0.,a=.5;for(int i=0;i<5;i++){float k=smoothstep(.55,.2,f*fp);if(k<=0.)break;s+=(vn(p*f)-.5)*a*k;f*=2.6;a*=.66;}return s;}
vec3 emboss(vec3 n,float h){vec3 a=cross(dy,n),b=cross(n,dx);float d=dot(dx,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(d)*n-g);}
float ln(float d,float w,float a){return 1.-smoothstep(w-a,w+a,d);}
// Where a ray entering a box (size s, from p on its front face) comes out. w: 0 back, 1 side, 2 floor, 3 ceiling.
vec3 room(vec2 p,vec3 d,vec3 s,out int w){float tx=(d.x>0.?s.x-p.x:-p.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=(d.y>0.?s.y-p.y:-p.y)/(abs(d.y)<1e-4?1e-4:d.y),tz=s.z/max(d.z,.02);w=0;float t=tz;if(tx<t){t=tx;w=1;}if(ty<t){t=ty;w=d.y>0.?3:2;}return vec3(p,0.)+d*t;}
// The furnished inside of room k (see rooms.js) where the ray p + d meets box s. card picks what stands in the middle.
vec3 inside(int k,float card,vec2 p,vec3 d,vec3 s,float px,out float z){int w;vec3 h=room(p,d,s,w);z=h.z;vec2 o=vec2(float(k%4)*.25,float(k/4)/3.),q;vec3 u=clamp(h/s,.012,.988);
 if(w==0)q=vec2(u.x*.5,(1.-u.y)*.5);else if(w==1)q=d.x<0.?vec2(.5+u.z*.5,(1.-u.y)*.5):vec2(.5-u.z*.5,.5+(1.-u.y)*.5);else q=vec2(.5+u.x*.5,(w==2?.5:.75)+u.z*.25);
 float ld=clamp(log2(max(px,1e-4)*256./s.y*(1.+h.z*.25)),0.,4.);vec3 c=textureLod(uRoom,o+q*vec2(.25,1./3.),ld).rgb;
 float zc=s.z*.42;vec2 a=vec2((p.x+d.x/d.z*zc)/s.y+.5-.5*s.x/s.y,(p.y+d.y/d.z*zc)/s.y);if(zc<h.z&&a.x>.01&&a.x<.99&&a.y>.01&&a.y<.99){float i=floor(card*16.);vec4 t=textureLod(uRoom,vec2((mod(i,8.)+a.x)*.125,(4.+floor(i/8.)+1.-a.y)/6.),min(ld,3.));c=mix(c,t.rgb/max(t.a,.3),smoothstep(.25,.7,t.a));z=mix(z,zc,step(.5,t.a));}
 return c;}
vec3 bump(vec3 n,vec3 t){vec3 T,B;if(abs(n.y)>.5){T=vec3(1,0,0);B=vec3(0,0,-1);}else{T=normalize(cross(vec3(0,1,0),n));B=vec3(0,1,0);}return normalize(T*t.x+B*t.y+n*t.z);}
void main(){int id=int(vC.a*255.+.5);${pre?'':'if(cut(id))discard;'}vec3 b=pow(vC.rgb,vec3(2.2)),n=normalize(vN),v=normalize(uEye-vP),e=vec3(0);dx=dFdx(vP);dy=dFdy(vP);float r=.8,m=0.,ao=1.,coat=0.,dist=length(uEye-vP),fp=max(length(dx),length(dy));if(dot(n,v)<0.&&id!=13&&id!=41)n=-n;vec3 gn=normalize(vN)*sign(dot(vN,v));
 vec2 g=abs(n.y)>.5?vP.xz:abs(n.x)>.5?vP.zy:vP.xy,ga=abs(n.y)>.5?dx.xz:abs(n.x)>.5?dx.zy:dx.xy,gb=abs(n.y)>.5?dy.xz:abs(n.x)>.5?dy.zy:dy.xy;
 float mw=0.,pw=0.;
 if(id==8||id==25||id==26||id==27||id==28||id==29||id==45){int l=id==8||id==25||id==45?0:id==28?1:id==29?2:id==26?3:4;float s=l==0?.24:l==1?.32:l==2?.22:l==3?.3:.2;vec3 q=vec3(g*s,float(l));vec4 t=textureGrad(uCol,q,ga*s,gb*s);vec3 nt=textureGrad(uNrm,q,ga*s,gb*s).rgb;
  vec2 g2=mat2(.8,.6,-.6,.8)*g*s*.31;vec3 t2=textureGrad(uCol,vec3(g2,float(l)),ga*s*.31,gb*s*.31).rgb;float mac=vn(vec3(vP.xz*.045,3.))*.6+vn(vec3(vP.xz*.21,8.))*.4;
  vec3 tc=mix(t.rgb,t2,l==1?.0:.45);r=mix(nt.b,1.,.15);nt=vec3(nt.xy*2.-1.,1.);nt.z=sqrt(max(0.,1.-dot(nt.xy,nt.xy)));
  if(id==26){float lum=dot(tc,vec3(.3,.6,.1));tc=mix(vec3(.02,.034,.01),vec3(.105,.12,.045),clamp(lum*3.6-.1,0.,1.))*(.45+.5*mac+.55*vn(vec3(vP.xz*2.1,4.))*vn(vec3(vP.xz*.5,9.)));b=tc;r=.95;}
  else if(id==27)b=mix(vec3(dot(tc,vec3(.33))),tc,.45)*b*2.1*(.8+.4*mac);
  else if(l==0){b=tc*mix(vec3(1.,.93,.84),vec3(.5,.51,.54),smoothstep(.05,.7,uWet))*mix(1.45,1.,smoothstep(0.,.5,uWet))*(.68+.6*mac);
   float seam=abs(fract(vP.x/3.7+.5)-.5);b*=1.-.16*smoothstep(.34,.18,abs(seam-.24));float patchN=vn(vec3(floor(vP.xz*vec2(.27,.11)),5.));if(patchN>.83)b*=.78;
   float ck=vn(vec3(vP.xz*vec2(.7,.7),1.)+vn(vec3(vP.xz*2.3,4.))*.8);b*=1.-.38*smoothstep(.014,.0,abs(ck-.5))*smoothstep(.56,.66,mac);
   b*=1.-.5*smoothstep(.76,.9,vn(vec3(vP.xz*vec2(.9,.4),12.)));
   b*=1.-.2*smoothstep(.5,.85,vn(vec3(vP.xz*vec2(.35,.02),33.)))-.14*smoothstep(.55,.8,vn(vec3(vP.xz*vec2(2.2,.05),34.)));
   if(id==45){int wk=int(vC.g*7.97);vec2 q=vUv;float k=vC.r;if(wk==0){float a=(1.-q.x*q.x)*(1.-smoothstep(.55,1.,abs(q.y)))*k*(.4+.6*vn(vec3(vP.xz*6.,40.)));b*=1.-.78*a;}else if(wk==1){float a=(1.-smoothstep(.5,1.,abs(q.x)))*k;b=mix(b,vec3(.009),.9*a);r=mix(r,.8,a);}else if(wk==2){float d=max(abs(q.x),abs(q.y))+.05*(vn(vec3(vP.xz*4.,41.))-.5);if(d<.98){b*=k<.6?.58:1.28;float a=smoothstep(.93,.96,d);b=mix(b,vec3(.012),a*.7);}}else if(wk==3){float d=length(q);if(d<1.){b=mix(vec3(.05,.045,.04),vec3(.13,.115,.1),step(.5,fract(q.x*5.))*step(.5,fract(q.y*5.))*step(d,.84)+step(.92,d));b=mix(b,vec3(.01),smoothstep(.03,.0,abs(d-.88)));r=.45;m=.4;}}else if(wk==4){float t=vn(vec3(vP.xz*8.,42.))*.6+vn(vec3(vP.xz*29.,43.))*.4,a=smoothstep(.72-.3*q.x,.8-.3*q.x,t)*smoothstep(0.,.3,q.x);b*=1.-.4*q.x*q.x;b=mix(b,mix(vec3(.17,.1,.04),vec3(.09,.075,.03),vn(vec3(vP.xz*17.,44.))),a*.85);}else{float a=(1.-smoothstep(.25,1.,length(q)+(vn(vec3(vP.xz*3.,45.))-.5)*.9))*k;b*=1.-.62*a;r=mix(r,.42,a);}}
   if(id==25){float w=vn(vec3(vP.xz*5.,2.))*.5+vn(vec3(vP.xz*17.,3.))*.5;float k=smoothstep(.2,.42,w+.12);vec3 pc=pow(vC.rgb,vec3(2.2))*.82;b=mix(b,pc,k*.92);r=mix(r,.5,k);}
   if(uWet>0.){float pd=smoothstep(.46,.62,vn(vec3(vP.xz*.16,21.))*.62+vn(vec3(vP.xz*.6,22.))*.28+(1.-r)*.25);float w=uWet*mix(.55,1.,pd);b*=1.-.55*w;r=mix(r,mix(.34,.04,pd),uWet);nt.xy*=1.-.93*pd*uWet;nt.xy*=mix(1.,.55,uWet);mw=w;}
  }else{b=tc*b*1.55*(.72+.5*mac);if(l==2){b*=1.-.3*smoothstep(.55,.8,vn(vec3(g*vec2(1.6,.25),6.)));}if(uWet>0.){b*=1.-.35*uWet;r=mix(r,.35,uWet*.6);}}
  n=bump(n,nt);}
 else if(id>=20&&id<=23){int l=id-20+5;vec4 t=texture(uCol,vec3(vUv,float(l)));vec3 nt=texture(uNrm,vec3(vUv,float(l))).rgb;r=max(nt.b,.06);nt=vec3(nt.xy*2.-1.,1.);nt.z=sqrt(max(0.,1.-dot(nt.xy,nt.xy)));n=bump(n,nt);b=t.rgb*mix(vec3(1),b*1.35,.75);
  if(r<.35){m=id<22?.75:.3;b=max(b,vec3(.05));}int el=id==20?9:id==22?10:id==23?11:-1;if(el>0)e=texture(uCol,vec3(vUv+vec2(vC.r*7.,0.),float(el))).rgb*uNight*sqrt(uNight)*2.8*(id<22?1.:.06+.94*step(.52,h1(vec3(floor(vUv*6.),vC.r*31.+vC.g*17.)))*(.45+.55*h1(vec3(floor(vUv*6.),5.))));
  ao=mix(.6,1.,smoothstep(0.,14.,vY));}
 else if(id==32||id==33){bool br=id==32;float s=br?.3:.25;vec3 q=vec3(g*s,br?12.:13.);vec3 tc=textureGrad(uCol,q,ga*s,gb*s).rgb;q.z=br?9.:10.;vec3 nt=textureGrad(uNrm,q,ga*s,gb*s).rgb;float lm=dot(tc,vec3(.3,.6,.1));
  if(br){float pale=dot(b,vec3(.333));b=mix(b,vec3(.42,.38,.33),smoothstep(.22,.42,lm)*.6)*mix(.5,1.5,smoothstep(.02,.24,lm))*mix(vec3(1),vec3(tc.r*1.9,1.,1.)/(tc.r*.8+.75),.22*(1.-pale));}else b*=clamp(lm/.36,.72,1.18);
  float st=vn(vec3(g.x*1.7,g.y*.13,vC.r*9.)),bl=vn(vec3(g*.23,vC.g*5.));b*=1.-.3*smoothstep(.55,.85,st)*smoothstep(.3,.7,bl);b*=.86+.26*bl;b*=mix(.62,1.,smoothstep(0.,1.1,vY+.5*vn(vec3(g*1.3,2.))));
  r=clamp(nt.b,.5,1.);nt=vec3((nt.xy*2.-1.)*(br?1.1:.8),1.);nt.z=.9;n=bump(n,normalize(nt));if(fp<.02){float q=fine(vP,fp,7.);b*=1.+q*.7;n=emboss(n,q*.006);}ao=mix(.7,1.,smoothstep(0.,3.,vY));}
 else if(id==34){vec2 c=floor(vUv),f=vUv-c;int ty=int(vC.b*7.99);vec3 op=ty==0?vec3(.26,.27,.8):ty==1?vec3(.17,.3,.78):ty==2?vec3(.1,.2,.88):ty==3?vec3(0.,.24,1.):vec3(.08,.03,.84);vec2 cs=ty==0?vec2(2.6,3.3):ty==1?vec2(3.2,3.3):ty==2?vec2(4.,3.8):ty==3?vec2(1.6,3.6):vec2(3.6,3.2),gr=ty==0?vec2(1.,2.):ty==1?vec2(3.,1.):ty==2?vec2(5.,4.):ty==3?vec2(1.):vec2(3.,1.);
  vec2 os=vec2(1.-2.*op.x,op.z-op.y),w=(f-op.xy)/os,sz=os*cs,mm=w*sz,aa=max(fwidth(vUv)*cs,.002);float bh=floor(vC.r*255.+.5),h0=h1(vec3(c,bh)),h2=h1(vec3(c.y,c.x,bh+3.)),h3=h1(vec3(c,bh+7.));vec3 cn0=n;
  if(ty==3&&f.y<op.y){b=mix(vec3(.03,.04,.05),pow(vec3(vC.g),vec3(2.2))*.35,.5);r=.12;coat=1.;}
  else{vec2 e2=(.5-abs(fract(w*gr)-.5))*sz/gr;float lw=ty==2?.028:.045,fr=ty==3?0.:max(ln(e2.x,lw,aa.x),ln(e2.y,lw,aa.y));if(ty==0)fr=max(fr,step(w.y,.5)*ln(e2.x,lw*1.6,aa.x));
   vec3 T=cross(vec3(0,1,0),n),d=-v,rd=vec3(dot(d,T),d.y,max(-dot(d,n),.05));vec3 rs=vec3(cs*(ty==2?vec2(2.,1.):vec2(1.)),4.2);vec2 rp=vec2(ty==2?(mod(c.x,2.)+f.x)*cs.x:f.x*cs.x,f.y*cs.y);
   vec2 rk=vec2(ty==2?floor(c.x*.5):c.x,c.y);float k0=h1(vec3(rk,bh+11.)),k1=h1(vec3(rk.yx,bh+17.));if(h1(vec3(rk,bh+23.))<.5){rp.x=rs.x-rp.x;rd.x=-rd.x;}int ri=ty==1||ty==2?int(k0*7.99):k0<.8?3:7;float hz;
   float lit=step(.6-.12*uNight,h0)*max(uNight,.12);vec3 rc=pow(inside(ri,k1,rp,rd,rs,max(length(dx),length(dy)),hz),vec3(1.15));
   vec3 warm=h3<.75?vec3(1.,.74,.45):vec3(.78,.9,1.),day=irr(n)*(1.-uNight*.75);e=rc*(warm*lit*(1.9-hz*.12)+uNight*.014+day*(.13+.75*exp(-hz*.55)));
   vec3 cc=h3<.4?vec3(.7,.66,.58):h3<.6?vec3(.42,.2,.17):h3<.8?vec3(.3,.4,.42):vec3(.62,.55,.38);float fold=.72+.28*sin(mm.x*46.)*smoothstep(.09,.02,aa.x),k=h2*.52,cu=max(ln(w.x*sz.x,k*sz.x,aa.x),ln((1.-w.x)*sz.x,k*sz.x,aa.x))*step(.55,h2);float bd=step(.84,h3)*step(1.-h2*.95,w.y);vec3 cv=bd>.5?vec3(.62,.6,.54)*(.8+.2*sin(mm.y*88.)*smoothstep(.05,.01,aa.y)):cc*fold;float cm=max(cu,bd);
   e=mix(e,cv*(warm*lit*.55+irr(n)*.16),cm);b=vec3(.012);r=.06;if(ty==3)e*=.55*pow(vec3(vC.g),vec3(.4));
   e*=mix(.5,1.,smoothstep(0.,.5,1.-w.y));coat=1.;n=normalize(n+(T*(h2-.5)+vec3(0,1,0)*(h3-.5))*.035);cn0=n;b=mix(b,mix(vec3(.02),vec3(.72),vC.g*vC.g),fr);e*=1.-fr;coat*=1.-fr;r=mix(r,.5,fr);}
  ao=.8;c=vec2(0);gn=cn0;}
 else if(id==35){int sh=int(vC.r*15.99);float W=max(vC.g*12.75,.5),aa=max(fwidth(vUv.x),.002),ay=max(fwidth(vUv.y),.002);bool dr=vC.b>.25;vec2 p=vUv;float H=dr?3.15:2.65,ms=dr?W:W/max(1.,floor(W/1.9+.5)),ex=(.5-abs(fract(p.x/ms)-.5))*ms;
  float fr=max(ln(ex,dr?.075:.04,aa),max(ln(min(p.y,H-p.y),dr?.09:.05,ay),ln(abs(p.y-(dr?2.2:2.05)),.035,ay)));if(dr)fr=max(fr,step(p.y,.22)*step(-.5,p.y));
  vec3 T=cross(vec3(0,1,0),n),d=-v,rd=vec3(dot(d,T),d.y,max(-dot(d,n),.05));float fl=dr?0.:.5;int wl;vec3 rs=vec3(W+1.4,3.3,4.6);vec2 q0=vec2(p.x+.7,p.y+fl);vec3 hp=room(q0,rd,rs,wl);vec2 tl=vec2(float(sh%4)*.25,float(sh/4));float lod=clamp(log2(max(aa,ay)*512./rs.x*(1.+hp.z*.12)),0.,5.);
  vec3 avg=textureLod(uShop,vec2(tl.x+.125,(tl.y+.5)*.125),6.).rgb,rc=wl==0?textureLod(uShop,vec2(tl.x+.25*clamp(hp.x/rs.x,.01,.99),(tl.y+1.-clamp(hp.y/rs.y,.01,.99))*.125),lod).rgb:wl==1?textureLod(uShop,vec2(tl.x+.25*clamp(hp.z/rs.z*.6+.2,.01,.99),(tl.y+1.-clamp(hp.y/rs.y,.01,.99))*.125),lod).rgb*.8:wl==2?mix(vec3(.3,.26,.21),vec3(.12,.1,.09),step(.5,fract((floor(hp.x*2.)+floor(hp.z*2.))*.5))):vec3(.62)+3.5*step(.7,fract(hp.z*.62))*step(abs(hp.x-rs.x*.5),rs.x*.3);
  rc*=.55+.45*exp(-hp.z*.2);float lv=.3+uNight*1.15;e=rc*lv*mix(vec3(1),vec3(1.,.86,.66),.6);
  // Staff and customers, partway back.
  for(int i=0;i<2;i++){float zc=1.3+float(i)*1.5,q=q0.x+rd.x/rd.z*zc,sl=floor(q/2.4),hh=h1(vec3(sl,float(sh)+W,float(i)));vec2 a=vec2(fract(q/2.4),(q0.y+rd.y/rd.z*zc)/2.4);if(zc<hp.z&&hh>.45&&a.y>0.&&a.y<1.&&q>.2&&q<rs.x-.2){float j=hh<.6?4.:hh<.7?5.:hh<.8?8.:hh<.9?9.:13.;vec4 t=textureLod(uRoom,vec2((mod(j,8.)+a.x)*.125,(4.+floor(j/8.)+1.-a.y)/6.),clamp(lod,0.,3.));e=mix(e,t.rgb/max(t.a,.3)*lv*.62,smoothstep(.3,.7,t.a));}}
  if(!dr){vec2 q=q0+rd.xy/rd.z*.45;vec2 u2=vec2((q.x-.7)/W,(q.y-.5)/1.62);if(u2.x>0.&&u2.x<1.&&u2.y>0.&&u2.y<1.){vec4 t=textureLod(uShop,vec2(tl.x+.25*clamp(u2.x,.01,.99),.5+(tl.y+1.-clamp(u2.y,.02,.98))*.0625),clamp(log2(max(aa,ay)*512./W),0.,4.));e=mix(e,t.rgb/max(t.a,.3)*(lv*.9+irr(n)*.3),smoothstep(.3,.7,t.a));}}
  b=vec3(.012);r=.05;coat=1.-fr;b=mix(b,vec3(.045),fr);e*=1.-fr;r=mix(r,.45,fr);ao=mix(.6,1.,smoothstep(0.,1.5,vY));}
 else if(id==36){vec4 t=texture(uShop,vUv);b=t.rgb;r=.4;e=b*(.03+uNight*1.25);}
 else if(id==37){float k=step(.5,fract(vUv.x)),a=fwidth(vUv.x);k=mix(k,.5,smoothstep(.25,.6,a));b=mix(b,vec3(.78,.74,.66),k)*(.85+.2*vn(vP*3.));r=.9;e=b*uSunC*.016+b*uNight*.05;}
 else if(id==38){float q=abs(n.y)>.5?vP.x:vP.y,a=fwidth(q);n=normalize(n+vec3(0,.55*cos(q*57.)*smoothstep(.06,.015,a),0));b*=.78+.22*sin(q*57.)*smoothstep(.06,.015,a);b*=.8+.35*vn(vP*vec3(1.4,.5,1.4));m=.35;r=.5;}
 else if(id==39){vec2 q=g/.16,a=fwidth(q);float k=max(ln(.5-abs(fract(q.x)-.5),.05,a.x),ln(.5-abs(fract(q.y)-.5),.05,a.y));b*=.85+.3*h1(vec3(floor(q),1.));b=mix(b,vec3(.35),k*.6);r=mix(.16,.8,k);}
 else if(id==40){r=.45;m=.4;}
 else if(id==11){vec4 t=texture(uAtlas,vUv);b=t.rgb;r=.45;e=b*(.04+uNight*.7);}
 else if(id==12)e=b*(1.2+uNight*4.5);
 else if(id==13){vec4 t=texture(uAtlas,vUv);b=t.rgb/max(t.a,.4)*b*1.25;b=mix(vec3(dot(b,vec3(.3,.6,.1))),b,.95);r=.75;float bk=max(dot(-uSun,v),0.);e=b*uSunC*.07*(.3+bk*bk*1.4)*vec3(1.1,1.,.55);ao=.6+.4*smoothstep(-.3,.6,n.y);}
 else if(id==41){vec4 t=texture(uArt,vUv);b=t.rgb/max(t.a,.4)*b;b=mix(vec3(dot(b,vec3(.3,.6,.1))),b,.86)*(.75+.5*vn(vP*.55));n=normalize(n+(t.rgb*2.4-.55)*vec3(.6,.3,-.6));r=.95;b*=vec3(.95,1.04,.72);float bk=max(dot(-uSun,v),0.);e=b*uSunC*.05*(.25+bk*bk*1.6)*vec3(1.1,1.,.5);ao=.62+.38*smoothstep(-.5,.7,n.y);}
 else if(id==42||id==43){vec4 t=texture(uArt,vUv);b=t.rgb/max(t.a,.4);if(id==42){b*=.62*mix(.75,1.,smoothstep(0.,1.4,vY+.6*vn(vec3(g*1.3,2.))))*(.82+.3*vn(vec3(g*.4,7.)));b*=1.-.22*smoothstep(.6,.85,vn(vec3(g.x*1.9,g.y*.15,3.)));r=.85;}else{r=.4;e=b*(.02+uNight*1.5);b*=.8;}}
 else if(id==44){vec2 w=vP.xz;vec3 q=vec3(w*.16,uT*.35),q2=vec3(w*.71+4.,uT*.8);vec2 d=vec2(vn(q+vec3(.6,0,0))-vn(q),vn(q+vec3(0,.6,0))-vn(q))*.5+vec2(vn(q2+vec3(.5,0,0))-vn(q2),vn(q2+vec3(0,.5,0))-vn(q2))*.35;n=normalize(vec3(-d.x,1.6+dist*.012,-d.y));float o=abs(vP.x)-87.,f=smoothstep(.0,.5,vn(vec3(w*.9,uT*.4))-.35-abs(fract(o*.055-uT*.05+vn(vec3(w*.05,1.))*.6)-.1)*4.-o*.012);b=mix(mix(vec3(.05,.17,.16),vec3(.008,.045,.065),smoothstep(0.,60.,o)),vec3(.7),clamp(f,0.,1.));r=mix(.09,.8,clamp(f,0.,1.));}
 else if(id==5){m=.6;r=.5;b*=1.1;}
 else if(id==14){b=mix(b,vec3(.02),step(.5,fract((vP.x+vP.z)*.33)));r=.5;}
 else if(id==30){ // Bark. Pale trunks are palms: old leaf scars ring the stem and fibres run down it. Dark ones are timber.
  float pl=smoothstep(.12,.24,dot(b,vec3(.3,.6,.1))),yy=vY*6.5+vn(vec3(vP.xz*2.,vY*1.7))*.9,f=fract(yy),aa=clamp(fwidth(yy)*1.4,0.,1.),ring=mix(smoothstep(0.,.16,f)*(1.-.45*smoothstep(.55,1.,f)),.72,aa),an=atan(n.z,n.x),fb=vn(vec3(an*9.,vY*1.3,floor(yy)*pl))*.6+(fp<.02?vn(vec3(an*26.,vY*3.1,3.)):.5)*.4,q=fine(vP*vec3(1.,.35,1.),fp,9.);
  b*=mix(1.,mix(.42,1.12,ring),pl)*(.5+.85*fb)*(1.+q*1.1);b=mix(b,b*vec3(.8,.93,.72),smoothstep(.5,.8,vn(vP*vec3(1.3,.5,1.3)))*.7);b*=mix(.55,1.,smoothstep(0.,.8,vY));if(fp<.05)n=emboss(n,(ring*.018*pl+fb*.012+q*.012)*smoothstep(.05,.02,fp));r=.92;}
 else if(id==31){b*=.7+.5*vn(vec3(vP.xz*.8,1.));r=.95;}
 else {b*=.86+.2*vn(vP*1.7);r=.7;}
 if(fp<.03&&(id<8||id==28||id==29||id==31||id==37||id==38||id==5)){float q=fine(vP,fp,id==37?18.:6.);b*=1.+q*(id==5?.35:.8);r=clamp(r-q*.3,.05,1.);n=emboss(n,q*.007*smoothstep(.03,.012,fp));}
 if(id==32||id==33||id==5)b=mix(vec3(dot(b,vec3(.3,.6,.1))),b,.85)*.8;
 // Blast damage: soot spreading out from each hit, plaster knocked off to the brick, windows gone, fires inside.
 if(uNS>0&&id!=8&&id!=25&&id!=26&&id!=45&&id!=44&&id!=41&&id!=13){float k=0.,ht=0.;for(int i=0;i<uNS;i++){float d=length((vP-uScar[i].xyz)*vec3(1.,.8,1.))/uScar[i].w;if(d<1.7){d+=(vn(vP*1.1)-.5)*.75+(vn(vP*4.3)-.5)*.32;float a=1.-smoothstep(.3,1.3,d);if(a>k){k=a;ht=uHeat[i];}}}
  if(k>0.){float t1=vn(vP*2.3),t2=vn(vP*9.);if(id==34||id==35||id==36){float sh=h1(vec3(floor(g*4.5+vec2(t1,t2)*1.6),3.));float gone=step(sh,id==36?k*1.5-.35:k*1.9);if(id==36)e*=1.-.75*smoothstep(.1,.8,k+(t2-.5)*.4);vec3 in_=vec3(.9,.28,.05)*ht*(.25+1.6*t1*t1)*k;b=mix(b,vec3(.008),gone);e=mix(e,e*.06+in_,gone);r=mix(r,.9,gone);coat*=1.-gone;b*=1.-.6*k;}
   else{float hole=smoothstep(.74,.8,k+(t2-.5)*.22),br=smoothstep(.5,.58,k+(t1-.5)*.35)*step(abs(n.y),.6)*(id==37||id==0?0.:1.);if(abs(n.y)>.6)hole*=.6*smoothstep(.2,.7,t2);vec2 bq=vec2(g.x/.24+.5*floor(g.y/.085),g.y/.085),bf=abs(fract(bq)-.5);vec3 bk=mix(vec3(.17,.066,.04)*(.6+.8*h1(vec3(floor(bq),2.))),vec3(.2,.18,.16),step(.44,max(bf.x*.96,bf.y)));b=mix(b,bk,br*(1.-m));b*=mix(1.,.16,smoothstep(.05,.75,k)*(1.-uBlood));b=mix(b,vec3(.007),hole);r=mix(r,.92,k);m*=1.-k;coat*=1.-k;e=e*(1.-k)+vec3(1.,.3,.05)*ht*hole*t1*t1*1.3;n=emboss(n,(br*.05+hole*.09)*step(fp,.12));ao*=1.-.4*hole;}
   if(uBlood>.5){float dr=abs(n.y)<.6?vn(vec3(g.x*5.,vY*.55,3.))-.5:0.,sp=k+(t1-.5)*.7+(t2-.5)*.5+dr*.7-.5,w=smoothstep(0.,.05,sp);b=mix(b,mix(vec3(.14,.0025,.003),vec3(.04,.0008,.0012),smoothstep(0.,.5,sp)),w*.96);r=mix(r,.12,w);m*=1.-w;}}}
 // Blood mode: pools that spread, meet and fill the road, then climb the kerb.
 if(uBlood>.5&&uNP>0&&n.y>.4){float f=0.;for(int i=0;i<uNP;i++){vec3 d=vec3(vP.x,vY,vP.z)-uPool[i].xyz;if(abs(d.y)>.7)continue;float a=max(0.,1.-dot(d.xz,d.xz)/(5.*uPool[i].w*uPool[i].w));f+=a*a;}
  if(f>.02){float n1=vn(vec3(vP.xz*.55,7.)),n2=vn(vec3(vP.xz*2.1,8.)),n3=vn(vec3(vP.xz*8.,9.)),lv=f+(n1-.5)*.55+(n2-.5)*.24+(n3-.5)*.07-.36-.3*smoothstep(.08,.14,vY)*step(vY,1.);float w=smoothstep(0.,.02,lv),dp=smoothstep(0.,.5,lv);
   if(w>0.){vec2 rp=vec2(vn(vec3(vP.xz*1.7,uT*.35))-.5,vn(vec3(vP.zx*1.7,uT*.35+5.))-.5)*.05;b=mix(b,mix(vec3(.2,.003,.003),vec3(.075,.0008,.0015),dp),w);r=mix(r,mix(.16,.045,dp),w);m*=1.-w;coat*=1.-w;ao=mix(ao,.62,w);e*=1.-w;n=normalize(mix(n,normalize(gn+vec3(rp.x,0.,rp.y)+vec3(n2-.5,0.,n3-.5)*.25*(1.-dp)),w*.97));mw=max(mw,w);pw=w;}}}
 vec3 c=light(vP,n,v,b,r,m,ao,coat,gn);
 if(mw>0.&&uMirOn>.5&&n.y>.5&&vY<.3){vec2 su=gl_FragCoord.xy/uRes+n.xz*vec2(.07,.05);vec3 mc=texture(uMir,su).rgb;mc=mc/max(1.-max(mc.r,max(mc.g,mc.b)),.02);float nv=max(dot(vec3(0,1,0),v),0.),fr=.03+.97*pow(1.-nv,5.);float k=clamp(fr*1.25+.05,0.,1.)*smoothstep(.4,.05,r)*max(uWet,uBlood*.6)*(1.-.35*pw);c=mix(c,mc,k);}if(pw>0.)c=mix(c,(c*.45+dot(c,vec3(.3,.6,.1))*.55)*vec3(1.25,.16,.17),pw*.9);
 o=enc(fogged(c+e,vP));}`;
const WORLD_FS = worldFS(0), WORLD_FE = worldFS(1);
const WORLD_SH = H + `layout(location=0)in vec3 aPos;layout(location=2)in vec4 aCol;layout(location=3)in vec2 aUv;uniform mat4 uVP;out vec2 u;flat out float l;void main(){u=aUv;{int i=int(aCol.a*255.+.5);l=i==13?1.:i==41?2.:0.;}gl_Position=uVP*vec4(aPos,1.);}`;
const WORLD_SF = `#version 300 es
precision mediump float;in vec2 u;flat in float l;uniform sampler2D uAtlas,uArt;void main(){if(l>1.5){if(texture(uArt,u).a<.4)discard;}else if(l>.5&&texture(uAtlas,u).a<.4)discard;}`;
// ---- People. Sixteen joint angles per person come from people.js; limbs bend at the elbow and knee with a soft crease.
const PEDV = `layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNrm;layout(location=2)in vec3 aId;layout(location=4)in vec4 iP;layout(location=5)in vec4 iS;layout(location=6)in vec4 j0;layout(location=7)in vec4 j1;layout(location=8)in vec4 j2;layout(location=9)in vec4 j3;
uniform mat4 uVP;uniform float uFlip;
` + HILL_GL + `vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);}
vec3 body(out vec3 n){vec3 p=aPos;n=aNrm;int L=int(aId.y+.5),q=int(aId.z+.5),F=int(iS.w+.5);if((q>0&&(F&q)==0)||(int(aId.x+.5)==1&&q==0&&(F&2)!=0&&p.y>1.752)){n=vec3(0,1,0);return vec3(0,-50,0);}
 // Every head of hair is a little different.
 if(int(aId.x+.5)==1){float k=iS.z*40.,u=sin(p.x*31.+k)+sin(p.z*37.+k*2.3)+sin(p.y*43.+k*1.7+p.x*22.);p+=n*(.0045+.0042*u)*smoothstep(1.56,1.7,p.y);p.y+=.006*sin(k*3.+p.x*30.)*step(p.z,-.02);}
 // Build: heavier round the middle, or narrower shoulders and wider hips.
 float fat=iS.y-1.,y=p.y;if(L!=1){float k=1.+fat*(L==0?1.35*smoothstep(1.45,1.15,y):.6);if(L<2)p.xz*=k;}if((F&128)!=0&&L!=1){if(L==2||L==3)p.x*=.9;else p.x*=mix(1.05,.89,smoothstep(1.,1.3,y));if(L==0&&y>1.2&&y<1.42&&p.z<0.)p.z-=.028*smoothstep(1.2,1.27,y)*smoothstep(1.42,1.33,y)*smoothstep(.17,.07,abs(abs(p.x)-.07));if(L==0)p.xz*=mix(1.,.9,smoothstep(.1,.0,abs(y-1.09)));}
 float U=1.;
 if(L>3){float sx=L==4?-1.:1.,hip=L==4?j0.x:j0.y,kn=L==4?j0.z:j0.w;vec3 K=vec3(sx*.088,.49,0),H=vec3(sx*.088,.92,0);float w=smoothstep(.56,.43,y);p=K+rx(p-K,-kn*w);n=rx(n,-kn*w);w=smoothstep(1.,.84,y);p=H+rx(p-H,hip*w);n=rx(n,hip*w);U=0.;}
 else if(L>1){float sx=L==2?-1.:1.,sh=L==2?j1.x:j1.y,el=L==2?j1.z:j1.w,ro=sx*(L==2?j2.x:j2.y);vec3 E=vec3(sx*.2,1.14,0),S=vec3(sx*.183,1.415,0);float w=smoothstep(1.21,1.08,y);p=E+rx(p-E,el*w);n=rx(n,el*w);w=smoothstep(1.47,1.36,y);p=S+rz(rx(p-S,sh*w),ro*w);n=rz(rx(n,sh*w),ro*w);}
 else if(L==1){vec3 N=vec3(0,1.52,.01);p=N+ry(rx(p-N,j3.y),j3.x);n=ry(rx(n,j3.y),j3.x);}
 else{U=smoothstep(.9,1.16,y);if(q==4){float a=max(abs(j0.x),abs(j0.y)),d=smoothstep(.95,.55,y);p.z*=1.+a*1.1*d;p.y+=a*.1*d;U=0.;}}
 if(U>0.){vec3 W=vec3(0,.95,0);p=W+ry(rx(p-W,-j2.z*U),j2.w*U);n=ry(rx(n,-j2.z*U),j2.w*U);}
 p.y+=j3.w;p=rx(p,-j3.z);n=rx(n,-j3.z);p=ry(p*iS.x,iP.w);n=ry(n,iP.w);return p+iP.xyz;}
`;
const PED_VS = H + PEDV + `layout(location=10)in vec4 iSkin;layout(location=11)in vec4 iTop;layout(location=12)in vec4 iBot;layout(location=13)in uint iPack;out float vY;out vec3 vP;out vec3 vN;out vec3 vL;flat out vec3 vI;flat out vec4 vS;flat out vec3 cS,cT,cB,cH,cG;
void main(){vec3 n,w=body(n);vY=w.y;float g=hill(w.xz);w.y+=g;vP=w;vN=n;vL=aPos;vI=aId;vS=iS;cS=iSkin.rgb;cT=iTop.rgb;cB=iBot.rgb;cH=vec3(iPack&31u,iPack>>5&31u,iPack>>10&31u)/31.;cG=vec3(iPack>>15&31u,iPack>>20&31u,iPack>>25&31u)/31.;gl_Position=uVP*vec4(w.x,uFlip>.5?2.*g-w.y:w.y,w.z,1.);}`;
const PED_SH = H + PEDV + `void main(){vec3 n,w=body(n);w.y+=hill(w.xz);gl_Position=uVP*vec4(w,1.);}`;
const PED_FS = H + `in float vY;in vec3 vP;in vec3 vN;in vec3 vL;flat in vec3 vI;flat in vec4 vS;flat in vec3 cS,cT,cB,cH,cG;out vec4 o;uniform vec4 uHero;
` + NOISE + LIT + `
void main(){if(vY<uClip)discard;vec3 q0=vP-uEye;float D=length(q0);if(D<2.4&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>D*1.2-1.7)discard;
 int s=int(vI.x+.5),l=int(vI.y+.5),F=int(vS.w+.5);vec3 n=normalize(vN),v=normalize(uEye-vP),p=vL,e=vec3(0);if(dot(n,v)<0.)n=normalize(n-v*dot(n,v)*1.05);float r=.8,ao=1.,sd=vS.z,coat=0.,px=length(fwidth(vL));vec3 dx=dFdx(vP),dy=dFdy(vP);
 // Bare forearms and shins, depending on what they put on.
 if(s==2&&l>1&&(F&64)!=0&&p.y<1.225+.02*sd)s=0;if(s==3&&l>3&&((F&32)!=0&&p.y<.52+.1*sd||(F&4)!=0&&p.y<.8))s=0;
 vec3 b=s==0?cS:s==1?cH:s==2?cT:s==3?cB:s==5?cG:vec3(.03);b=pow(b,vec3(2.2));if(s>0)b=mix(vec3(dot(b,vec3(.3,.6,.1))),b,.8);
 float h=0.;
 if(s==0){r=.52;b*=.92+.16*vn(p*22.);b=mix(b,b*vec3(1.15,.82,.78),.35*smoothstep(.62,.8,vn(p*9.+sd*9.)));
  if(l==1){float f=smoothstep(.0,-.03,p.z),x=abs(p.x);vec2 ey=vec2(x-.031,p.y-1.682);float so=1.-smoothstep(.0,.026,length(ey*vec2(.8,1.)));ao*=1.-.45*so*f;b*=1.-.25*so*f;
   if(f>.5&&px<.012){float k=length(ey*vec2(.62,1.25));vec3 w=mix(vec3(.5,.47,.45),vec3(.05,.03,.02),smoothstep(.0072,.0052,length(ey)));b=mix(b,w,smoothstep(.0105,.0085,k));b=mix(b,b*.25,smoothstep(.0035,.0015,abs(k-.0105))*step(0.,ey.y));
    b=mix(b,pow(cH,vec3(2.2))*.7,smoothstep(.0055,.003,abs(p.y-1.7055+x*x*3.))*smoothstep(.052,.046,x)*smoothstep(.01,.016,x));
    float m=smoothstep(.0085,.0045,abs(p.y-1.605+x*x*2.))*smoothstep(.03,.022,x);b=mix(b,b*vec3(.95,.5,.48),m*((F&128)!=0?.95:.55));b*=1.-.5*smoothstep(.0018,.0008,abs(p.y-1.607+x*x*2.))*step(x,.024);}
   if((F&128)==0&&sd>.55)b=mix(b,pow(cH,vec3(2.2))*.8,.72*smoothstep(1.63,1.605,p.y+.02*vn(p*60.))*smoothstep(.05,.0,p.z)*(1.-smoothstep(.0085,.005,abs(p.y-1.607))*smoothstep(.026,.018,abs(p.x))));}
  coat=0.;}
 else if(s==1){r=.42;float st=vn(vec3(atan(p.x,p.z)*24.,p.y*9.,sd*20.));b*=.55+.8*st;h=st*.004;ao*=mix(.75,1.,smoothstep(1.66,1.74,p.y));}
 else if(s==2){float k=fract(sd*7.3);vec3 alt=k<.5?vec3(.75,.73,.68):vec3(.03,.035,.05);
  if(k<.13){float t=step(.5,fract(p.y*13.));b=mix(b,alt,mix(t,.5,smoothstep(.02,.05,px)));}
  else if(k<.24){float a=step(.62,vn(vec3(p*vec3(15.,15.,9.))+sd*40.)),c=step(.72,vn(vec3(p*vec3(26.,24.,12.))+sd*90.));b=mix(b,mix(vec3(.62,.5,.2),vec3(.7,.2,.18),step(.5,fract(sd*31.))),a);b=mix(b,vec3(.05,.18,.12),c);}
  else if(k<.32){vec2 g=step(.5,fract(p.xy*vec2(14.,14.)));b*=mix(1.,.45,(g.x+g.y)*.5);}
  else if(k<.44&&l==0){float d=length(vec2(p.x,p.y-1.27));if(p.z<0.)b=mix(b,alt,smoothstep(.055,.052,d)*step(.028,d+.02*step(.5,fract(p.y*40.))));}
  // An open jacket over a pale shirt.
  if(k>.74&&l==0&&p.z<0.&&(F&64)==0){float w=.035+.05*smoothstep(1.1,1.42,p.y);b=mix(b,vec3(.6,.58,.54),smoothstep(w,w-.006,abs(p.x)));ao*=1.-.5*smoothstep(.012,.0,abs(abs(p.x)-w));}
  if(l==0)ao*=1.-.4*smoothstep(1.475,1.5,p.y);
  h=(vn(vec3(p.x*9.,p.y*(l==0?11.:19.),p.z*9.)+sd*30.)*.010+vn(vec3(p.x*21.,p.y*30.,p.z*21.))*.004)*smoothstep(1.46,1.38,p.y);r=.88;}
 else if(s==3){b*=.82+.3*vn(p*vec3(14.,5.,14.)+sd*9.);h=vn(vec3(p.x*10.,p.y*(p.y<.25||abs(p.y-.5)<.09?34.:12.),p.z*10.)+sd*17.)*.009;r=.9;b*=1.-.35*smoothstep(.006,.002,abs(abs(p.x)-.165))*step(.6,p.y);}
 else if(s==4){vec3 c=fract(sd*5.7)<.4?vec3(.74,.72,.68):fract(sd*5.7)<.7?vec3(.025):vec3(.13,.06,.03);b=mix(c,fract(sd*9.1)<.6?vec3(.7,.69,.66):vec3(.02),smoothstep(.024,.02,p.y));r=.6;}
 else if(s==5){r=.7;b*=.8+.3*vn(p*30.);}
 else{r=.12;b=vec3(.01);if(p.y>.746)e=vec3(.45,.6,.8)*(.25+uNight*.9);}
 if(h>0.&&px<.03){vec3 a=cross(dy,n),c=cross(n,dx);float d=dot(dx,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*c);n=normalize(abs(d)*n-g*smoothstep(.03,.008,px));}
 // Where limbs meet the body, and under the chin.
 if(l>1&&l<4)ao*=mix(.62,1.,smoothstep(.0,.06,abs(p.x)-.165));if(l>3)ao*=mix(.7,1.,smoothstep(.0,.07,abs(p.x)-.02+.12*smoothstep(.8,.5,p.y)));ao*=mix(.6,1.,smoothstep(0.,.35,vY));
 vec3 c=light(vP,n,v,b,r,0.,ao,coat,n)+e;if(s==0)c+=b*vec3(1.,.35,.2)*uSunC*.02*pow(1.-max(dot(n,v),0.),2.);if(s==1)c+=b*uSunC*.12*pow(max(dot(reflect(-v,n),uSun),0.),12.);
 o=enc(fogged(c,vP));}`;
// ---- Screen passes
const QV = H + `out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,.9999995,1.);}`;
const SKY_FS = H + `in vec2 uv;out vec4 o;uniform vec3 uS,uU,uF,uTan,uSun,uSunC,uGnd;uniform float uLin,uRot,uDisc,uT;uniform sampler2D uSky;
vec3 dec(vec3 t){vec3 e=pow(t,vec3(2.2));return e/(1.-min(e,vec3(.985)));}
void main(){vec2 p=uv*2.-1.;vec3 d=normalize(uF+uS*(p.x-uTan.z)*uTan.x+uU*p.y*uTan.y);float a=atan(d.z,d.x)/6.28318+uRot,el=asin(clamp(d.y,-1.,1.))/3.14159;
 vec2 q=vec2(fract(a),(.5-el)*2048./1088.);vec3 c=dec(textureLod(uSky,vec2(q.x,min(q.y,.94)),0.).rgb);if(d.y<0.)c=mix(c,uGnd,smoothstep(0.,-.05,d.y));
 float s=max(dot(d,uSun),0.);c+=uSunC*(uDisc*smoothstep(.99955,.9998,s)*30.+pow(s,40.)*.05+pow(s,600.)*.25*uDisc);
 if(uLin<.5)c=max(mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.32),0.)*.57;
 o=vec4(uLin>.5?min(c,vec3(13.)):c/(1.+max(c.r,max(c.g,c.b))),1.);}`;
// Particle kinds: 0 flame, 1 smoke, 2 spark, 3 flash, 4 dust, 5 big fireball, 6 lamp flare.
const PART_VS = H + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;uniform mat4 uVP;uniform vec3 uS,uU,uEye,uF;uniform float uFlip,uBlood;` + HILL_GL + `out vec2 q0;out vec2 rq;flat out vec4 k;out vec3 wp;out float vz;flat out vec2 cs;flat out vec3 fc;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;k=vec4(b.x,b.y,b.w,a.w);vec3 p=a.xyz;float g=hill(p.xz);p.y+=g;cs=vec2(1.,0.);rq=q;fc=c.xyz;
 if(b.x>6.5){float L=a.w*(b.x>7.5?1.:.3+.7*(1.-pow(1.-b.y,3.)));vec3 d=normalize(c.xyz+vec3(0,.001,0)),s=normalize(cross(d,uEye-p));q.y=q.y*.5+.5;p+=d*(q.y*1.12-.12)*L+s*q.x*L*(b.x>7.5?1.25:.3);}
 else if(b.x>1.5&&b.x<2.5){vec3 v=c.xyz*(.021+.008*uBlood)+vec3(0,.001,0);vec3 s=normalize(cross(v,uEye-p));p+=v*q.y+s*q.x*a.w*(.2+uBlood*(.35+.6*fract(b.w*9.)));}
 else{float R=b.x>4.5?(b.x>5.5?0.:(b.w-.5)*.7):b.z,s=sin(R),e=cos(R);cs=vec2(e,s);vec2 r=vec2(q.x*e-q.y*s,q.x*s+q.y*e);rq=r;float z=a.w*(b.x>5.5?1.:b.x>4.5?1.62:b.x>2.5&&b.x<3.5?1.:1.55);p+=(uS*r.x+uU*r.y)*z;if(b.x>5.5)p+=normalize(uEye-p)*.35;}
 q0=q;if(uFlip>.5)p.y=2.*g-p.y;wp=p;vz=dot(p-uEye,uF);gl_Position=uVP*vec4(p,1.);}`;
const PART_FS = H + NOISE + `in vec2 q0;in vec2 rq;flat in vec4 k;in vec3 wp;in float vz;flat in vec2 cs;flat in vec3 fc;out vec4 o;uniform vec4 uHero;uniform sampler2D uBoom,uBlast,uSmoke,uDep;uniform vec2 uRes,uNF;uniform float uSoft,uFog,uBlood;uniform vec4 uL[8];uniform vec3 uEye,uSun,uSunC,uSH[9],uS,uU;uniform samplerCube uEnv;
vec4 fl(sampler2D t,vec2 u,float f,float n){float a=min(floor(f),n*n-1.),b=min(a+1.,n*n-1.);vec2 s=vec2(u.x,1.-u.y);vec4 x=texture(t,(vec2(mod(a,n),floor(a/n))+s)/n),y=texture(t,(vec2(mod(b,n),floor(b/n))+s)/n);return mix(x,y,fract(f));}
vec3 hot(vec4 c){vec3 u=c.rgb/max(c.a,.02),l=pow(u,vec3(2.2));float g=dot(u,vec3(.35,.5,.15));return l*vec3(1.15,.56,.27)*c.a*(.12+.55*smoothstep(.22,.5,g)+1.9*smoothstep(.45,1.,g)*smoothstep(.45,1.,g));}
// Blood: a wet surface from a height field. h is thickness, 0 at the edge.
vec4 gore(float h,float px,float a){vec2 g=vec2(dFdx(h),dFdy(h))/max(px,1e-4);vec3 v=normalize(uEye-wp),n=normalize(v-(uS*g.x+uU*g.y)*.55),hv=normalize(uSun+v);float th=smoothstep(.02,.55,h);
 vec3 b=mix(vec3(.17,.003,.003),vec3(.045,.0007,.0012),th),am=uSH[0]+uSH[1]*n.y;vec3 c=b*(am*1.1+uSunC*.21*(.3+.7*max(dot(n,uSun),0.)))+textureLod(uEnv,reflect(-v,n),2.5).rgb*(.035+.3*pow(1.-max(dot(n,v),0.),4.))+uSunC*.22*pow(max(dot(n,hv),0.),70.);
 float fg=1.-exp(-pow(distance(uEye,wp)*uFog,1.4));vec3 f2=min(textureLod(uEnv,normalize(vec3(wp.x-uEye.x,2.,wp.z-uEye.z)),5.).rgb,vec3(1.));return vec4(mix(c,f2,fg)*a,a);}
vec2 q;void main(){q=q0;float t=k.y;int K=int(k.x+.5);float soft=1.;if(uSoft>.5){float d=texture(uDep,gl_FragCoord.xy/uRes).r*2.-1.;float z=2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));if(K==6){if(z<vz-.4)discard;}else soft=clamp((z-vz)/clamp(k.w*.35,.08,1.6),0.,1.);}
 float near=smoothstep(1.,(K==1||K==4)&&uHero.w>0.?6.+k.w*2.2:3.5+k.w*.5,vz);
 // Keep a clear line of sight from the camera to the player's car.
 if(uHero.w>0.&&K!=2&&K!=6){vec3 h=uHero.xyz-uEye,w=wp-uEye;float D=length(h);h/=D;float s=dot(w,h),r=length(w-h*s)/(2.+5.5*s/D);near*=1.-uHero.w*(1.-smoothstep(.6,1.35,r))*(1.-smoothstep(D+2.,D+7.,s));}vec2 uv=q*.5+.5;
 if(uBlood>.5&&K!=6&&K!=1&&K!=4){float px=length(vec2(dFdx(q.x),dFdy(q.x))),sd=k.z*61.;near*=smoothstep(3.,5.+k.w*1.6,vz);
  if(K==3)discard;
  if(K==2){float w=sqrt(max(1.-q.y*q.y,0.))*(.35+.65*(q.y*.5+.5)),f=w-abs(q.x);if(f<0.)discard;o=gore(f*.6,px,smoothstep(0.,.25,f)*soft*smoothstep(1.,.8,t));return;}
  if(K>6){float y=q.y,pulse=K==8?(.25+.75*pow(abs(sin(t*k.w*7.+sd)),3.))*(1.-t):1.;y/=pulse*(K==8?.62:1.);if(y>1.||y<0.)discard;float n1=vn(vec3(q.x*1.2,y*2.6-t*4.,sd)),n2=vn(vec3(q.x*5.,y*6.-t*7.,sd+9.)),x=q.x+(n1-.5)*.9*y,w=(K==8?.1:.2)+.42*y*(1.-y*.75)*(K==8?.6:1.),f=1.-abs(x)/w-(n2-.25)*(.3+1.9*y)-(K==7?t*t*1.7:0.)-smoothstep(.7,1.,y)*.7;if(f<0.)discard;o=gore(f*.55,px,smoothstep(0.,.1,f)*near*soft);return;}
  // A burst: strings of liquid flung out from the middle, each with a bead at its tip, thinning until they part.
  float r=length(q),tt=1.-pow(1.-t,2.2),n1=vn(vec3(rq*2.3,sd-tt)),n2=vn(vec3(rq*6.5,sd+5.-tt*2.)),an=atan(rq.y,rq.x)/6.28318+.5+(n1-.5)*.13,f=.4*(1.-1.15*tt)-r+(n1-.5)*.5+(n2-.5)*.22;
  for(int i=0;i<3;i++){float N=i==0?9.:i==1?17.:31.,c=an*N,id=floor(c),a=h1(vec3(id,k.z*97.,float(i))),e=h1(vec3(id,k.z*53.,float(i)+7.)),L=(.3+.62*a)*(.3+.7*tt),x=(fract(c)-.5-(e-.5)*.5)*6.28318/N*r,z=r/max(L,.01),bd=(i==0?.075:i==1?.05:.032)*(.6+.8*e)*(1.-.45*tt);
   float st=bd*(.75*(1.-z)*(1.-z)+.3*z)*(1.3-1.5*tt)-abs(x)-step(1.,z);f=max(f,max(st-(n2-.45)*.05*tt,bd-length(vec2(x,(r-L)*.55))-(n2-.5)*.02));}
  if(f<0.)discard;f*=smoothstep(1.,.9,r);o=gore(f*2.2,px,smoothstep(0.,.018,f)*near*soft*smoothstep(1.,.8,t));return;}
 if(K==2){float a=(1.-abs(q.x))*(1.-q.y*q.y)*(1.-t);o=vec4(vec3(14.,5.5,1.4)*a*soft,0.);return;}
 if(K>6){float y=q.y,sc=K==8?t*k.w*9.+wp.x:t*5.,n=vn(vec3(q.x*2.2,y*3.2-sc,k.z*61.))*.62+vn(vec3(q.x*5.5,y*7.-sc*1.7,k.z*61.+9.))*.38,w=.5*pow(max(1.-y,0.),.6)*(.34+.8*y),die=K==8?smoothstep(.72,1.,t)*.8:t*t*1.05,f=1.-abs(q.x+(n-.5)*1.25*y)/max(w,.02)-(n-.32)*(.5+1.5*y)-die*1.7;if(K==8){q.x+=(n-.5)*.5*y+.12*sin(y*7.-t*k.w*8.+k.z*30.)*y;y-=.16*q.x*q.x;if(y<0.)discard;float ex=sqrt(max(1.-q.x*q.x,0.)),lick=vn(vec3(q.x*3.4+k.z*40.,t*k.w*3.2+k.z*9.,1.))*.75+vn(vec3(q.x*6.5+k.z*20.,t*k.w*6.,5.))*.3;f=(ex*(.1+.95*lick*lick*1.7)*(1.-die)-y+(n-.5)*.3*y)*1.6;}if(f<0.)discard;
  float e=smoothstep(0.,.13,f)*near*soft*smoothstep(K==8?-.1:0.,.06,y),h=f*.75+(1.-y)*.42-die*.9;vec3 fcol=mix(mix(vec3(.75,.09,.01),vec3(2.7,.72,.09),smoothstep(.05,.4,h)),vec3(6.5,3.7,1.35),smoothstep(.45,1.,h));o=vec4(fcol*e*(K==8?.75:.9),e*.8);return;}
 if(K==3){float d=max(0.,1.-length(q));o=vec4(vec3(5.5,2.6,.9)*d*d*(1.-t)*.8*soft*near,0.);return;}
 if(K==6){float d=length(q),c=exp(-d*d*26.)*1.6+exp(-d*5.)*.22*(1.-d);o=vec4(fc*max(c,0.)*k.y,0.);return;}
 vec3 amb=uSH[0]+uSH[1]*.45;float fg=1.-exp(-pow(distance(uEye,wp)*uFog,1.4));vec3 fc2=min(textureLod(uEnv,normalize(vec3(wp.x-uEye.x,2.,wp.z-uEye.z)),5.).rgb,vec3(1.));
 vec3 lg=vec3(0);for(int i=0;i<8;i++){float w=uL[i].w;if(abs(w)<.05)continue;vec3 lt=vec3(1.,.42,.13);if(w<-100.){w=-w-100.;lt=vec3(.08,.22,1.25);}else if(w<0.){w=-w;lt=vec3(1.3,.05,.03);}vec3 e=uL[i].xyz-wp;lg+=lt*w/(dot(e,e)*.3+4.);}
 if(K==5||K==0){vec4 c=K==5?fl(uBoom,uv,2.2+t*22.3,5.):fl(uBlast,uv,3.+t*20.,5.);float f=(1.-smoothstep(.72,1.,t))*soft*near;vec3 h=hot(c);float sm=1.-smoothstep(.12,.4,dot(c.rgb/max(c.a,.02),vec3(.35,.5,.15)));vec3 lit=(amb*.55+uSunC*.05+lg*.25)*.16*c.a;vec3 z=h*(K==5?1.05:.95)+lit*sm;z=mix(z,fc2*c.a,fg*sm);o=vec4(z*f,c.a*f*(K==0?.85:1.));return;}
 vec4 c=fl(uSmoke,uv,fract(k.z*7.)*20.+t*40.,8.);float d=c.a;float a=smoothstep(0.,.5,d)*(K==1?smoothstep(.06,.32,t):smoothstep(0.,.1,t))*pow(max(1.-t,0.),1.3)*soft*near*(K==4?.2:.55-.33*uBlood);
 vec2 g=rq;vec3 n=normalize(uS*g.x+uU*g.y+normalize(uEye-wp)*.7);float wr=.55+.45*dot(n,uSun);float dl=dot(c.rgb/max(c.a,.05),vec3(.33));vec3 b=(K==4?vec3(.36,.33,.29):uBlood>.5?vec3(.1,.006,.006):mix(vec3(.007),vec3(.042,.042,.045),t))*(.2+1.7*dl*dl);
 vec3 z=b*(uSunC*.13*wr*wr+amb*.8+lg*.3);z=mix(z,fc2,fg);o=vec4(z*a,a);}`;
const DEC_VS = H + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform mat4 uVP;out vec2 q;flat out vec2 k;out vec3 w;uniform float uBlood;
` + HILL_GL + `void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;k=b.zw;vec2 f=b.xy,s=vec2(-f.y,f.x);vec2 p;if(b.w<.5)p=a.xz+f*q.y+normalize(s+1e-6)*q.x*a.w;else if(b.w<1.5)p=a.xz+f*q.y*a.w+s*q.x*a.w;else p=a.xz+f*q.y+normalize(s+1e-6)*q.x*a.w;w=vec3(p.x,a.y,p.y);gl_Position=uVP*vec4(p.x,a.y+hill(p),p.y,1.);}`;
const DEC_FS = H + `in vec2 q;flat in vec2 k;in vec3 w;out vec4 o;uniform float uBlood;uniform vec3 uAmb,uSun,uSunC,uEye;uniform samplerCube uEnv;
` + NOISE + `void main(){float a;if(k.y<.5){a=(1.-smoothstep(.55,1.,abs(q.x)))*k.x*(.6+.5*vn(w*vec3(9.,1.,9.)));}
 else if(k.y>4.5){float f;if(k.y>5.5)f=(1.-abs(q.x))*.5-.45*vn(w*vec3(5.,1.,5.))+.12;else{float r=length(q);vec2 d=q/max(r,.01);f=.5+.45*vn(vec3(d*3.,w.x))+.25*vn(vec3(d*9.,w.z))-r*1.05;}
  a=smoothstep(0.,.06,f)*k.x*step(.5,uBlood);if(a<=0.)discard;vec3 v=normalize(uEye-w),n=normalize(vec3(vn(w*6.)-.5,6.,vn(w*6.+4.)-.5)),b=mix(vec3(.11,.002,.002),vec3(.03,.0004,.0007),smoothstep(0.,.3,f));vec3 c=b*(uAmb+uSunC*.32*max(uSun.y,0.))*.9+dot(textureLod(uEnv,reflect(-v,n),1.5).rgb,vec3(.3,.6,.1))*vec3(1.,.14,.15)*(.03+.5*pow(1.-max(dot(n,v),0.),5.));o=vec4(c*a,a);return;}
 else if(k.y<1.5){if(uBlood>.5)discard;float r=length(q)+(vn(w*1.3)-.5)*.5+(vn(w*4.)-.5)*.22;a=smoothstep(1.,.25,r)*k.x;}
 else if(k.y<2.5){vec2 d=max(abs(q)-vec2(.55,.8),0.)/vec2(.45,.2);a=k.x*(1.-smoothstep(0.,1.,length(d)));}
 else{float z=q.y*.5+.5,x=q.x/(.25+.75*z);float g=smoothstep(0.,.12,z)*pow(max(1.-z,0.),1.6)*exp(-x*x*3.);vec3 c=(k.y<3.5?vec3(.55,.47,.34):vec3(.7,.42,.18)*exp(-dot(q,q)*3.)*step(3.5,k.y))*(k.y<3.5?g:1.)*k.x;o=vec4(c,0.);return;}
 o=vec4(vec3(.006)*a,min(a,.96));}`;
const AO_FS = H + `in vec2 uv;out vec4 o;uniform sampler2D uDep;uniform vec3 uTan;uniform vec2 uNF;
vec3 pt(vec2 u){vec2 sz=vec2(textureSize(uDep,0));u=(floor(u*sz+.01)+.5)/sz;float d=textureLod(uDep,u,0.).r*2.-1.;float z=2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));vec2 p=u*2.-1.;return vec3((p.x-uTan.z)*uTan.x*z,p.y*uTan.y*z,z);}
void main(){vec3 p=pt(uv);if(p.z>90.){o=vec4(1);return;}vec2 e=1./vec2(textureSize(uDep,0));vec3 a=pt(uv+vec2(e.x*2.,0))-p,b=p-pt(uv-vec2(e.x*2.,0)),c=pt(uv+vec2(0,e.y*2.))-p,d=p-pt(uv-vec2(0,e.y*2.));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));if(dot(n,p)>0.)n=-n;
 float r=min(.5*.9/(p.z*uTan.y),.14),s=0.,ph=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283;float asp=uTan.y/uTan.x;for(int i=0;i<10;i++){float k=(float(i)+.5)/10.,g=ph+float(i)*2.4;vec3 v=pt(uv+vec2(cos(g)*asp,sin(g))*r*sqrt(k))-p;float l=dot(v,v);s+=max(0.,dot(v,n)-.012*p.z*.4-.01)/(l+.06)*step(l,2.6);}
 o=vec4(mix(clamp(1.-s*.2,.15,1.),1.,smoothstep(50.,90.,p.z)));}`;
const MERGE_FS = H + `in vec2 uv;out vec4 o;uniform sampler2D uTex,uAO,uPart;uniform float uAOn;uniform vec2 uD;
void main(){vec3 c=min(texture(uTex,uv).rgb,vec3(.985));c=c/(1.-max(c.r,max(c.g,c.b)));if(uAOn>.5){float a=0.;for(int i=0;i<4;i++)a+=texture(uAO,uv+uD*(vec2(i&1,i>>1)*2.-1.)).r;a*=.25;float l=dot(c,vec3(.3,.6,.1));c*=mix(a,1.,smoothstep(1.2,4.,l));}
 vec4 p=texture(uPart,uv);c=c*(1.-min(p.a,1.))+p.rgb;o=vec4(min(c,vec3(8.)),1.);}`;
const BLUR_FS = H + `in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uD;uniform float uK;
void main(){vec3 c=vec3(0);if(uK>.5){float w=0.;for(int i=0;i<4;i++){vec3 s=texture(uTex,uv+uD*(vec2(i&1,i>>1)*2.-1.)).rgb;float g=max(s.r,max(s.g,s.b)),k=1./(1.+g*.35);if(uK>1.5)s*=smoothstep(.9,2.6,g);c+=s*k;w+=k;}c/=w;}
 else{c=texture(uTex,uv).rgb*4.;for(int i=0;i<4;i++)c+=texture(uTex,uv+uD*(vec2(i&1,i>>1)*2.-1.)).rgb*1.+texture(uTex,uv+uD*(i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.))).rgb*2.;c/=16.;}o=vec4(c,1.);}`;
// Temporal supersampling. Each frame is drawn with a sub-pixel shift; samples gather at full output resolution.
// History follows the camera (and the player's car) and is clamped to what the new frame shows, so nothing smears.
// Alpha holds how much has gathered. With the scene held still it keeps adding up, like a long exposure.
const TAA_FS = H + `in vec2 uv;out vec4 o;uniform sampler2D uTex,uHist,uDep;uniform mat4 uInv,uPrev;uniform vec2 uRes,uJit;uniform vec4 uBox;uniform vec3 uMove;uniform float uCap,uK,uStill;
vec4 past(vec2 u){vec2 S=vec2(textureSize(uHist,0)),p=u*S,c=floor(p-.5)+.5,f=p-c,f2=f*f,f3=f2*f;vec2 w0=-.5*f3+f2-.5*f,w1=1.5*f3-2.5*f2+1.,w3=.5*f3-.5*f2,w2=1.-w0-w1-w3,w12=w1+w2,t0=(c-1.)/S,t3=(c+2.)/S,t12=(c+w2/w12)/S;
 float a=w12.x*w0.y,b=w0.x*w12.y,m=w12.x*w12.y,d=w3.x*w12.y,e=w12.x*w3.y;return max((texture(uHist,vec2(t12.x,t0.y))*a+texture(uHist,vec2(t0.x,t12.y))*b+texture(uHist,t12)*m+texture(uHist,vec2(t3.x,t12.y))*d+texture(uHist,vec2(t12.x,t3.y))*e)/(a+b+m+d+e),0.);}
void main(){vec2 p=uv*uRes+uJit,c=floor(p);ivec2 L=ivec2(uRes)-1;vec3 s=vec3(0),m1=s,m2=s;float w=0.,z=1.;
 for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 q=c+vec2(x,y);ivec2 i=clamp(ivec2(q),ivec2(0),L);vec3 t=texelFetch(uTex,i,0).rgb;t/=1.+max(t.r,max(t.g,t.b));vec2 d=q+.5-p;float k=exp(-dot(d,d)*uK)+1e-4;s+=t*k;w+=k;m1+=t;m2+=t*t;if(((x+y)&1)==0)z=min(z,texelFetch(uDep,i,0).r);}
 s/=w;m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,0.));vec4 h=uInv*vec4(uv*2.-1.,z*2.-1.,1.);vec3 wp=h.xyz/h.w;vec3 bd=abs(wp-uBox.xyz);if(uBox.w>0.&&max(bd.x,max(bd.y*1.6,bd.z*.7))<uBox.w)wp-=uMove;vec4 q=uPrev*vec4(wp,1.);vec2 u=uStill>.5?uv:q.xy/q.w*.5+.5;
 vec4 hs=vec4(0);if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.&&q.w>0.){hs=uStill>.5?texture(uHist,uv):past(u);if(uStill<.5){vec3 a=clamp(hs.rgb,m1-sd*1.15,m1+sd*1.15);float off=length(a-hs.rgb)/(length(sd)+.01);hs.rgb=a;hs.a=min(hs.a,uCap)*(1.-.5*min(off,1.));}else hs.a=min(hs.a,uCap);}
 o=vec4((hs.rgb*hs.a+s*w)/(hs.a+w),hs.a+w);}`;
const COMP_FS = H + `in vec2 uv;out vec4 o;uniform sampler2D uTex,uB1;uniform float uBlur,uFlash,uSlow,uT,uExp,uBlood;uniform vec3 uGrade;uniform vec2 uPx;uniform float uAsp;
vec3 lin(vec3 c){c=min(c,vec3(.985));return c/(1.-max(c.r,max(c.g,c.b)));}
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
void main(){vec2 d=uv-.5;float rr=dot(d,d);vec3 c;if(uBlur>.01){c=vec3(0);float j=fract(sin(dot(uv*917.,vec2(12.98,78.2)))*43758.5);for(int i=0;i<8;i++)c+=texture(uTex,uv-d*uBlur*(float(i)+j-4.)*.0065*rr*4.).rgb*.125;}
 else{c=texture(uTex,uv).rgb;vec3 s=texture(uTex,uv+vec2(uPx.x,0)).rgb+texture(uTex,uv-vec2(uPx.x,0)).rgb+texture(uTex,uv+vec2(0,uPx.y)).rgb+texture(uTex,uv-vec2(0,uPx.y)).rgb;vec3 k=c*1.8-s*.2;c=clamp(k,c*.78,c*1.24);}
 c=lin(c);
 vec3 b=texture(uB1,uv).rgb;c+=b*.09;c*=uExp*(1.+uFlash*.12);c=aces(c*1.55);float g=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(g),c,1.06);c=mix(c,c*uGrade,.6);
 // Film print: cool shadows, warm highlights, deeper toe.
 c*=mix(vec3(.9,.99,1.12),vec3(1.05,1.,.92),smoothstep(.02,.45,g));c=mix(c,mix(vec3(g),c,.72)*vec3(1.06,1.,.92),uSlow);
 // Vignette: a lens falloff, rounder than the frame, stronger in slow motion.
 {vec2 q=d*vec2(min(1.,mix(1.,uAsp,.55)),min(1.,mix(1.,1./uAsp,.55)))*2.;float f=smoothstep(.35,1.32,length(q*vec2(1.12,1.)));c*=1.-f*(.54+.22*uSlow);c*=mix(vec3(1.),vec3(1.02,.6,.58),f*uBlood);}c=pow(max(c,0.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.4);c=c*.985+.008;c+=(fract(sin(dot(uv*917.+uT,vec2(12.98,78.2)))*43758.5)-.5)*.022;o=vec4(c,1.);}`;
