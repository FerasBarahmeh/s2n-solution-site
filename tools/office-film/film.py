"""Office hero film: 15 s seamless loop. python film.py [--mirror] <out.mp4 | --still t ...>"""
import sys,subprocess,math,numpy as np,cv2,os
from multiprocessing import Pool
cv2.setNumThreads(1)
MIR='--mirror' in sys.argv;A=[a for a in sys.argv[1:] if a!='--mirror']
UI='f-rtl' if MIR else 'f'
W,H,OW,OH,FPS,T=1984,1117,1920,1080,30,15.0;N=int(FPS*T);TAU=2*math.pi;K=W/1671
P=cv2.imread('plate.png');FR=cv2.imread('front.png',0).astype(np.float32)/255;quad=np.float32(np.load('quad.npy'))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);F32=lambda a:np.asarray(a,np.float32)
def poly(p,b,k=1):
    m=np.zeros((H,W),np.float32);cv2.fillPoly(m,[np.int32(np.float32(p)*K)],1.);return cv2.GaussianBlur(m,(0,0),b)
ca=lambda p:np.float32(p)/2+[760,60]
cb=lambda p:np.float32(p)/1.5032+[580,380]
# ---- depth, 0 = city, 1 = nearest chair; soft edges hide the parallax
D=np.zeros((H,W),np.float32)
def put(p,v,b):
    global D;m=poly(p,b);D=D*(1-m)+v*m
put([(0,560),(720,560),(720,941),(0,941)],.22,40);put([(0,690),(200,700),(200,941),(0,941)],.45,16);put([(0,320),(200,330),(200,720),(0,720)],.45,16)
put(ca([(752,415),(1784,308),(1806,1080),(766,1060)]),.42,8)
put([(935,340),(985,250),(1095,250),(1110,400),(1110,600),(960,600)],.46,8)
put([(330,765),(1000,745),(1671,740),(1671,941),(330,941)],.62,12);put([(1030,595),(1450,600),(1450,770),(1030,770)],.62,8)
put(cb([(180,430),(360,250),(370,60),(480,20),(590,70),(600,230),(690,340),(800,560),(780,660),(600,700),(600,843),(180,843)]),.78,9)
put(cb([(1130,620),(1280,400),(1330,130),(1430,70),(1540,130),(1540,290),(1640,350),(1640,843),(1390,843),(1370,690)]),.78,9)
put(cb([(10,440),(480,440),(560,843),(80,843)]),1,8);put(cb([(1480,843),(1540,560),(1640,450),(1640,843)]),1,8)
# ---- people: small turns around a joint (cx, cy in picture units), limited to a soft area
arm=poly(ca([(600,560),(760,630),(1000,640),(1180,560),(1200,740),(1000,770),(780,860),(640,820)]),11)
arm*=np.clip((xx/K-1050)/60,0,1)
upper=poly([(925,360),(975,240),(1110,240),(1110,420),(1060,560),(935,560)],16)
lhead=poly(cb([(355,20),(610,20),(625,215),(560,300),(400,290),(350,180)]),12)
lbody=poly(cb([(180,430),(350,230),(560,280),(690,400),(790,620),(600,700),(200,700)]),22)
rhead=poly(ca([(1385,720),(1710,720),(1720,960),(1660,1040),(1440,1060),(1385,930)]),12)
rbody=poly(cb([(1130,650),(1300,370),(1440,270),(1640,330),(1640,700),(1380,700)]),22)
wave=lambda t,k,p=0:math.sin(TAU*(k*t/T+p))
def pulse(t,a,b,e=.5):
    f=lambda x:(lambda c:c*c*(3-2*c))(min(max(x,0),1));return f((t-a)/e)*(1-f((t-b)/e))
TURN=[(arm,(1062,430),lambda t:-.9*pulse(t,3.2,5.0,.7)+1.5*pulse(t,7.2,9.0,.8)-1.1*pulse(t,11.6,13.6,.8)+.25*wave(t,4)),
 (upper,(1010,600),lambda t:.35*wave(t,1,.1)+.12*wave(t,3)),
 (lhead,(930,560),lambda t:1.2*pulse(t,5.6,8.2,1.0)-.8*pulse(t,10.2,13,.9)+.2*wave(t,2,.3)),
 (rhead,(1545,585),lambda t:-1.1*pulse(t,2.4,4.6,.8)+1.2*pulse(t,8.6,11.4,.9)+.2*wave(t,3,.6))]
# ---- plants, city lights, sky
g=cv2.cvtColor(P,cv2.COLOR_BGR2GRAY).astype(np.float32);B,G,R=[P[...,i].astype(np.float32) for i in range(3)]
plant=np.maximum.reduce([poly([(0,330),(200,320),(200,640),(130,700),(40,700),(0,640)],14),poly([(405,470),(505,465),(505,560),(405,565)],8),poly(cb([(955,360),(1075,355),(1080,440),(960,450)]),5)])
rng=np.random.default_rng(4)
city=((cv2.morphologyEx(g,cv2.MORPH_TOPHAT,np.ones((11,11)))>24)&(R>B+5)&(g>88)&(yy>400*K)&(yy<560*K)&(xx>190*K)&(xx<1140*K)).astype(np.float32);keep=1-np.maximum.reduce([upper,lhead,lbody,poly(ca([(752,415),(1784,308),(1806,1080),(766,1060)]),3),plant]).clip(0,1)
city=cv2.GaussianBlur(cv2.dilate(city,np.ones((3,3))),(0,0),1)*keep
ph=np.kron(rng.random((H//9+1,W//9+1)),np.ones((9,9)))[:H,:W].astype(np.float32);kk=np.kron(rng.integers(1,5,(H//9+1,W//9+1)),np.ones((9,9)))[:H,:W].astype(np.float32)
sky=np.clip((1-np.abs(yy/K-420)/130),0,1)*keep*((R>B-10)&(yy<520*K));sky=cv2.GaussianBlur(F32(sky),(0,0),14)
far=np.clip((.3-D)/.3,0,1);PB=cv2.GaussianBlur(P,(0,0),2.6).astype(np.float32)
Pf=P.astype(np.float32)
scrm=np.zeros((H*2,W*2),np.uint8);cv2.fillPoly(scrm,[np.int32(quad*2)],255);scrm=cv2.resize(scrm,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)/255
glow=cv2.GaussianBlur(scrm,(0,0),70)*(1-scrm)
SS=2;MS=cv2.getPerspectiveTransform(np.float32([[0,0],[1600,0],[1600,960],[0,960]]),quad*SS)
lq=cb([(737,362),(940,366),(913,560),(801,549)])*K;ML=cv2.getPerspectiveTransform(np.float32([[0,0],[1000,0],[1000,960],[0,960]]),np.float32(lq))
lm=np.zeros((H,W),np.float32);cv2.fillPoly(lm,[np.int32(lq)],1.);lm=cv2.GaussianBlur(lm,(0,0),1.5)
bx=(int(quad[:,0].min())-4,int(quad[:,1].min())-4,int(quad[:,0].max())+4,int(quad[:,1].max())+4)
reach=np.float32([1.]);prev={}
def frame(n):
    t=n/FPS
    f=.5+.5*wave(t,1,.25);a=(far*f*.55)[...,None];img=Pf*(1-a)+PB*a                           # focus drifts between city and people
    img*=1+(.40*city*np.sin(TAU*(kk*t/T+ph)))[...,None]
    img+=(sky*(3.5*wave(t,1)))[...,None]*np.float32([.3,.6,1])
    lap=cv2.warpPerspective(cv2.imread(f'{UI}/l{n}.jpg'),ML,(W,H),flags=cv2.INTER_AREA).astype(np.float32);l=lm[...,None];img=img*(1-l)+(lap*.72+[14,6,3])*l
    # screen, then the people in front of it, both moved by the same field
    dx=np.zeros((H,W),np.float32);dy=np.zeros((H,W),np.float32)
    for m,(cx,cy),fn in TURN:
        r=math.radians(fn(t));dx+=m*(yy-cy*K)*r;dy-=m*(xx-cx*K)*r
    br=wave(t,4);br2=wave(t,3,.4);dy+=lbody*1.3*br+rbody*1.2*br2+upper*.9*wave(t,4,.55);dx+=lbody*(xx-930*K)*-.0016*br+rbody*(xx-1560*K)*-.0016*br2
    dx+=plant*(1.7*np.sin(TAU*(2*t/T+yy/260))+.8*np.sin(TAU*(5*t/T+xx/170)));dy+=plant*.8*np.sin(TAU*(3*t/T+xx/210))
    mx,my=xx+dx,yy+dy
    base=cv2.remap(img.astype(np.float32),mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    fr=cv2.remap(FR,mx,my,cv2.INTER_LINEAR)
    s=cv2.imread(f'{UI}/s{n}.jpg');lum=float(s[::16,::16].mean())/255
    s=cv2.resize(cv2.warpPerspective(s,MS,(W*SS,H*SS),flags=cv2.INTER_AREA),(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)
    s=s*np.float32([.93,.86,.80])*(1-.10*(xx-bx[0])/(bx[2]-bx[0]))[...,None]+np.float32([10,5,4])
    m=(scrm*(1-fr))[...,None];img=base*(1-m)+s*m
    img+=(glow*(lum-.72)*(1-.3*fr))[...,None]*np.float32([46,34,24])
    # camera: slow push and drift, nearer things travel further; workflow panels float between city and people
    z=1.012+.012*(1-math.cos(TAU*t/T))/2;px=9*wave(t,1);py=2.5*wave(t,1,.25)
    gx,gy=np.meshgrid(np.linspace(-.5,.5,OW,dtype=np.float32),np.linspace(-.5,.5,OH,dtype=np.float32))
    ux=W*(.5+gx/z*.985);uy=H*(.5+gy/z*.985);d=cv2.remap(D,ux,uy,cv2.INTER_LINEAR)-.5
    zz=1-d*.004*(1-math.cos(TAU*t/T))
    o=cv2.remap(img,W/2+(ux-W/2)*zz+px*d*1.1,H/2+(uy-H/2)*zz+py*d,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    ov=np.zeros((H,W,4),np.float32);q=cv2.imread(f'{UI}/o{n}.png',-1);ov[40:310,880:1984]=q;ov[...,:3]*=ov[...,3:]/255
    ov=cv2.remap(ov,ux+px*.25,uy+py*.2+1.6*wave(t,2),cv2.INTER_LINEAR)
    al=ov[...,3:]/255;o=o*(1-al)+ov[...,:3];gl=cv2.resize(cv2.GaussianBlur(cv2.resize(ov[...,:3],(OW//4,OH//4),interpolation=cv2.INTER_AREA),(0,0),5),(OW,OH));o+=gl*.35
    vg=1-.16*((gx*2)**2*.6+(gy*2)**2*.6);o*=vg[...,None]
    o=np.clip(o,0,255).astype(np.uint8)
    return np.ascontiguousarray(o[:,::-1]) if MIR else o
if __name__=='__main__':
    if A[0]=='--still':
        for t in A[1:]:cv2.imwrite(f'still{"-rtl" if MIR else ""}-{t}.png',frame(int(round(float(t)*FPS))%N))
    else:
        p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{OW}x{OH}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-crf','12','-pix_fmt','yuv420p',A[0]],stdin=subprocess.PIPE)
        with Pool(4) as po:
            for f in po.imap(frame,range(N),chunksize=4):p.stdin.write(f.tobytes())
        p.stdin.close();p.wait()
