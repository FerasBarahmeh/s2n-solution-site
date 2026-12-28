"""Hero film: 15 s seamless loop from plate.png. python film.py [--mirror] <out.mp4|--still t ...>

--mirror: the building stands on the left (Arabic page); the sign still reads normally."""
import sys, subprocess, numpy as np, cv2, re, math
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont
import os
D=os.path.dirname(os.path.abspath(__file__)); cv2.setNumThreads(1)
MIRROR='--mirror' in sys.argv; ARGS=[a for a in sys.argv[1:] if a!='--mirror']
W,H,FPS,T=1984,992,30,15.0; N=int(FPS*T); TAU=2*math.pi
P=cv2.imread(D+'/plate.png'); Pf=P.astype(np.float32)
rng=np.random.default_rng(5)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
ease=lambda x:(lambda c:c*c*(3-2*c))(min(max(x,0),1))
# ---- sign geometry: flat panel 184x88 units -> wall quad
S=8; PW,PH=184,88; SS=3
quad=np.float32([[1176,356],[1457.5,269],[1457.5,438],[1176,495]])
RX,RY,RW,RH=1150,240,340,280
M=cv2.getPerspectiveTransform(np.float32([[0,0],[PW*S,0],[PW*S,PH*S],[0,PH*S]]),np.float32((quad-[RX,RY])*SS))
def arc(cx,cy,r,a0,a1,n=60): a=np.radians(np.linspace(a0,a1,n)); return [(cx+r*math.cos(t),cy+r*math.sin(t)) for t in a]
def bez(p0,p1,p2,p3,n=60): t=np.linspace(0,1,n)[:,None]; p=[np.array(p) for p in(p0,p1,p2,p3)]; return [tuple(q) for q in (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]]
PATHS=dict(P=[(8,54),(8,6),(20,6)]+arc(20,20,14,-90,90)+[(8,34)],
 two=arc(66,19,13,180,360)+bez((79,19),(79,36),(64,46),(53,54))+[(81,54)],
 G=arc(114,20,14,-20.5,-180)+[(100,40)]+arc(114,40,14,180,0)+[(128,32),(115,32)])
K=.90; OX,OY=(PW-129*K)/2-3.5*K,6.5-1.5*K
def stroke(name,f):
    m=np.zeros((PH*S,PW*S),np.uint8)
    if f<=0: return m
    p=np.array(PATHS[name])*K+[OX,OY]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; L=d[-1]*f
    q=[tuple(a) for a in p[d<L]]+[(np.interp(L,d,p[:,0]),np.interp(L,d,p[:,1]))]
    cv2.polylines(m,[np.int32(np.array(q)*S*16)],False,255,int(9*K*S),cv2.LINE_AA,4); return m
def dot(c,f):
    m=np.zeros((PH*S,PW*S),np.uint8)
    if f>0: cv2.circle(m,tuple(int(v*S) for v in(c[0]*K+OX,c[1]*K+OY)),int(7*K*S*f),255,-1,cv2.LINE_AA)
    return m
font=ImageFont.truetype(D+'/sora600.ttf',int(13.2*S)); word='SOLUTION'; w=[font.getlength(c) for c in word]
full=129*K*S; gap=(full-sum(w))/(len(word)-1); LET=[]; x=(PW*S-full)/2
for c,cw in zip(word,w):
    im=Image.new('L',(PW*S,PH*S)); ImageDraw.Draw(im).text((x,80*S),c,font=font,fill=255,anchor='ls'); LET.append(np.array(im)); x+=cw+gap
def wall(m):
    if MIRROR: m=np.ascontiguousarray(m[:,::-1]) # the whole frame is flipped at the end
    w=cv2.resize(cv2.warpPerspective(m,M,(RW*SS,RH*SS),flags=cv2.INTER_AREA),(RW,RH),interpolation=cv2.INTER_AREA).astype(np.float32)/255
    return np.clip((w-.5)*1.35+.5,0,1) # crisp edges
WL=[wall(l) for l in LET]; FULL={k:wall(stroke(k,1)) for k in PATHS}
D1,D2=wall(dot((53,19),1)),wall(dot((81,54),1))
def glow(m,s):
    a=cv2.resize(m,(RW//4,RH//4),interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(a,(0,0),s/4),(RW,RH))
WHITE,BLUE,TEAL=np.float32([255,252,248]),np.float32([255,120,55]),np.float32([222,200,30])
ghostmask=np.clip(sum(FULL.values())+sum(WL),0,1)
# ---- the story: "ProgramminG" is typed, "rogrammin" flies into the blue dot, the dot draws the 2
CAP=17.5; WS=CAP/57            # height of the typed word, scale of its P and G against the big mark
fw=ImageFont.truetype(D+'/sora600.ttf',int(CAP/.70*S)); mid='rogrammin'; adv=[fw.getlength(c)/S for c in mid]
PWID,GWID,SP=26*WS+3.4,33.5*WS+1,2.0
TW=PWID+SP+sum(adv)+SP+GWID; X0=(PW-TW)/2; BASE=PH/2+CAP/2
GL=[]; x=X0+PWID+SP
for c,ad in zip(mid,adv):
    im=Image.new('L',(PW*S,PH*S)); ImageDraw.Draw(im).text((x*S,BASE*S),c,font=fw,fill=255,anchor='ls'); GL.append((np.array(im),x+ad/2)); x+=ad
XEND=[X0+PWID]+[c+ad/2 for (_,c),ad in zip(GL,adv)]+[X0+TW]
def place(name,k,ox,oy):       # P or G at any size
    m=np.zeros((PH*S,PW*S),np.uint8); p=np.array(PATHS[name])*k+[ox,oy]
    cv2.polylines(m,[np.int32(p*S*16)],False,255,max(1,int(9*k*S*(1+.12*(1-k/K)))),cv2.LINE_AA,4); return m
SMALL=dict(P=(WS,X0-3.5*WS,BASE-58.5*WS),G=(WS,X0+TW-132.5*WS,BASE-58.5*WS)); DOT=(53*K+OX,19*K+OY)
TYPE0,DT=1.55,.17; FOLD=4.5
def blink(t,t0,d=.35):   # tube start: one soft dip, then steady
    u=(t-t0)/d
    return 0 if u<=0 else 1 if u>=1 else (.8*ease(u*3) if u<.33 else .8-.45*ease((u-.33)*4) if u<.58 else .35+.65*ease((u-.58)/.42))
def sign(t):
    """lit masks at time t: white strokes, blue dot, teal dot, letters of SOLUTION"""
    if t<1.4:
        off=1-ease((t-.95)/.35); return [(m,off) for m in FULL.values()],off,off,[off]*8
    m=np.zeros((PH*S,PW*S),np.uint8); n=(t-TYPE0)/DT   # letters typed so far
    fold=ease((t-FOLD-.4)/1.15)
    for i,name in((0,'P'),(10,'G')):
        if n>=i:
            k,ox,oy=[a+(b-a)*fold for a,b in zip(SMALL[name],(K,OX,OY))]; m=np.maximum(m,place(name,k,ox,oy))
    for i,(g,cx) in enumerate(GL):
        if n<i+1: break
        u=ease((t-FOLD-.05*i)/.75)
        if u>=1: continue
        if u>0:
            k=1-.93*u; tx=(cx+(DOT[0]-cx)*u)*S; ty=((BASE-6)+(DOT[1]-BASE+6)*u-14*math.sin(math.pi*u))*S
            g=cv2.warpAffine(g,np.float32([[k,0,tx-k*cx*S],[0,k,ty-k*(BASE-6)*S]]),(PW*S,PH*S),flags=cv2.INTER_AREA)
        m=np.maximum(m,g)
    if t<FOLD and (n<11 or int((t-TYPE0)/.42)%2==0):    # text cursor
        cx=X0+1 if n<1 else XEND[min(int(n),10)]+1.6
        cv2.rectangle(m,(int(cx*S),int((BASE-CAP-1)*S)),(int((cx+1.5)*S),int((BASE+2)*S)),255,-1)
    st=[(wall(m),1)]; f=ease((t-5.55)/1.05)
    if f>0: st.append((FULL['two'] if f>=1 else wall(stroke('two',f)),1))
    return st,ease((t-FOLD-.45)/.75),ease((t-6.45)/.3),[blink(t,6.9+.13*i) for i in range(8)]
def add_sign(img,t):
    r=img[RY:RY+RH,RX:RX+RW]
    st,d1,d2,le=sign(t); lit=np.zeros((RH,RW),np.float32)
    for m,a in st: lit=np.maximum(lit,m*a)
    for m,a in zip(WL,le): lit=np.maximum(lit,m*a)
    sw=(t-12.6)/1.7 # light sweep across the finished sign
    pulse=1+.35*math.exp(-((t-8.0)/.35)**2)
    r+=(WHITE-r)*lit[...,None]
    halo=lit*.95
    r+=(glow(halo,4)*.07+glow(halo,26)*.26)[...,None]*np.float32([255,190,130])*pulse*(1-.75*lit[...,None])
    r+=(glow(D1*d1,10)[...,None]*BLUE+glow(D2*d2,10)[...,None]*TEAL)*.15
    if 0<sw<1:
        band=np.exp(-((xx[:RH,:RW]+yy[:RH,:RW]*.4-(-40+sw*500))/26)**2); r+=(band*(ghostmask*.0+glow(ghostmask,9)*.5))[...,None]*np.float32([255,220,150])
    for m,a,c in((D1,d1,BLUE),(D2,d2,TEAL)): r+=(c-r)*(m*a)[...,None]
    return float(lit.sum()/max(ghostmask.sum(),1))*pulse
# ---- light lines
B,G,R=[Pf[...,i] for i in range(3)]
led=((B>150)&(B-R>95)&(xx>1170)&(xx<1925)&(yy>210)&(yy<768)).astype(np.float32)
near=np.zeros((H,W),np.uint8)
for q in([(1184,490),(1457,437),(1457,269),(980,425)],[(1457,269),(1487,291),(1765,217),(1766,765)],[(1765,217),(1915,464),(1916,745)]): cv2.polylines(near,[np.int32(q)],False,1,26)
led*=near; led[240:395,1645:1753]=0; led=cv2.GaussianBlur(cv2.dilate(led,np.ones((3,3))),(0,0),3).clip(0,1)
def track(pts):
    p=np.float32(pts); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; return p,d
TR=[track([(1184,490),(1457,437),(1457,269),(1487,291),(1765,217),(1766,765)]),track([(980,425),(1457,269),(1487,291),(1765,217),(1915,464),(1916,745)])]
def runner(img,tr,u):
    if not 0<u<1: return
    p,d=tr; a=math.sin(math.pi*u)**.5; L=d[-1]*ease(u)*1.0; lay=np.zeros((H//4,W//4),np.float32); fine=np.zeros((H,W),np.float32)
    for i in range(110):
        s=L-i*1.6
        if s<0: break
        q=(np.interp(s,d,p[:,0]),np.interp(s,d,p[:,1])); v=(1-i/110)**1.6
        cv2.circle(fine,(int(q[0]*16),int(q[1]*16)),int(1.7*16),v,-1,cv2.LINE_AA,4); cv2.circle(lay,(int(q[0]/4),int(q[1]/4)),2,v,-1)
    fine=cv2.GaussianBlur(fine,(0,0),.8); lay=cv2.resize(cv2.GaussianBlur(lay,(0,0),4),(W,H)); img+=(fine[...,None]*np.float32([255,240,215])+lay[...,None]*np.float32([255,150,60])*1.1)*a
# ---- moving parts: one displacement field per frame
shore=np.interp(np.arange(W),[0,600,668,960,1330,1860,1984],[780,784,798,806,820,846,858])
water=np.clip((yy-shore[None]-2)/14,0,1); depth=np.clip((yy-shore[None])/200,0,1)
gray=cv2.cvtColor(P,cv2.COLOR_BGR2GRAY).astype(np.float32)
leaf=((gray<34)&(xx<490)&(yy>785)).astype(np.float32); leaf=cv2.GaussianBlur(cv2.dilate(leaf,np.ones((9,9))),(0,0),5).clip(0,1)
def ell(x0,y0,x1,y1):
    e=((xx-(x0+x1)/2)/((x1-x0)/2))**2+((yy-(y0+y1)/2)/((y1-y0)/2))**2; return np.clip((1-e)*2.2,0,1)
trees=np.maximum.reduce([ell(782,600,965,712),ell(1538,598,1792,718),ell(1424,655,1486,735),ell(1922,580,1990,725)])
cloud=np.maximum.reduce([ell(655,575,985,612)*1,ell(660,612,812,652),ell(1040,215,1330,338)*(yy<350-(xx-1190)*.31),ell(1905,380,2060,600),ell(-90,610,130,665)])
cloud=cv2.GaussianBlur(cloud.astype(np.float32),(0,0),9)*(1-ell(930,400,1960,900)); cloud*=np.where(xx>1500,np.clip((xx-1922)/25,0,1),np.clip((1310-xx)/30,0,1))
cloud*=np.where((yy>500)&(xx<1030),np.clip((900-xx)/70,0,1),1) # nothing moves next to the building's edge
# ---- twinkles
city=((gray>95)&(yy>738)&(yy<781)&(xx<745)).astype(np.float32); city=cv2.GaussianBlur(cv2.dilate(city,np.ones((3,3))),(0,0),1)
cells=rng.random((H//7+1,W//7+1)); ph=np.kron(cells,np.ones((7,7)))[:H,:W].astype(np.float32); kk=np.kron(rng.integers(2,8,(H//7+1,W//7+1)),np.ones((7,7)))[:H,:W].astype(np.float32)
dm=((B-R>70)&(G>70)&(xx>1645)&(xx<1753)&(yy>227+(1766-xx)*.27)&(yy<395)).astype(np.uint8); nl,lab=cv2.connectedComponents(cv2.dilate(dm,np.ones((3,3))))
dph=(xx*0+rng.random(nl).astype(np.float32)[lab]); dmask=cv2.GaussianBlur((lab>0).astype(np.float32),(0,0),1)
F32=lambda a:np.asarray(a,np.float32)
water,depth,leaf,trees,cloud,city,ph,kk,dph,led=map(F32,(water,depth,leaf,trees,cloud,city,ph,kk,dph,led))
cw,cph,ck=city[735:785,:760],ph[735:785,:760],kk[735:785,:760]
def remap(im,mx,my,*a,**k): return cv2.remap(im,F32(mx),F32(my),*a,**k)
def frame(i):
    t=i/FPS; a=TAU*t/T
    dx=water*(1-leaf)*(.25+2.6*depth)*(np.sin(yy*(.42-.2*depth)+a*7+np.sin(xx*.012+a*2)*1.3)+.6*np.sin(yy*.21-a*5+xx*.021))
    dx*=np.where(xx>900,.6,1)
    dy=water*(1-leaf)*(.2+1.1*depth)*np.sin(xx*.018+yy*.13+a*4)
    dx+=leaf*(4*np.sin(a*3+yy*.012)+1.5*np.sin(a*8+xx*.03)); dy+=leaf*1.6*np.sin(a*5+xx*.02)
    dx+=trees*(.9*np.sin(a*9+xx*.09+yy*.05)+.7*np.sin(a*5+yy*.11)); dy+=trees*.6*np.sin(a*7+xx*.07)
    f=t/T; g=(f+.5)%1; wt=abs(2*f-1) # two offset phases cross-fade, so the clouds never jump back
    A=remap(P,xx+dx+cloud*34*(.5-f),yy+dy,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT).astype(np.float32)
    for (y0,y1,x0,x1) in((200,680,1030,1340),(560,665,0,990),(370,610,1890,1984)):
        c=cloud[y0:y1,x0:x1]
        if c.max()>0:
            Q=remap(P,(xx+cloud*34*(.5-g)+dx)[y0:y1,x0:x1],(yy+dy)[y0:y1,x0:x1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT).astype(np.float32)
            k=(1-wt); k=k*np.clip(c*20,0,1); A[y0:y1,x0:x1]=A[y0:y1,x0:x1]*k[...,None]+Q*(1-k[...,None])
    A[735:785,:760]*=(1+cw*.45*np.sin(a*ck+TAU*cph))[...,None]
    z=slice(220,400),slice(1640,1760); A[z]*=(1+dmask[z]*.55*np.sin(a*4+TAU*dph[z]))[...,None]
    A*=(1+led*(.10*np.sin(a*3)))[...,None]
    p=add_sign(A,t)
    ref=np.exp(-((xx[840:]-1318)/95)**2)*np.clip((yy[840:]-845)/40,0,1)*np.exp(-(yy[840:]-845)/140)*(.75+.25*np.sin(yy[840:]*.5+a*7))
    A[840:]+=ref[...,None]*np.float32([62,48,36])*p
    runner(A,TR[0],(t-7.9)/2.6); runner(A,TR[1],(t-10.6)/2.8)
    A=A.clip(0,255).astype(np.uint8)
    return np.ascontiguousarray(A[:,::-1]) if MIRROR else A
if __name__=='__main__':
    if ARGS[0]=='--still':
        for t in ARGS[1:]: cv2.imwrite(f'still-{t}.png',frame(int(float(t)*FPS)))
    else:
        ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-crf','10','-pix_fmt','yuv420p',ARGS[0]],stdin=subprocess.PIPE)
        with Pool(4) as p:
            for f in p.imap(frame,range(N),4): ff.stdin.write(f.tobytes())
        ff.stdin.close(); ff.wait()
