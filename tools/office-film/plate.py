import cv2,numpy as np
W,H=1984,1117;K=W/1671
s=cv2.imread('source.png');s=cv2.resize(s,(W,H),interpolation=cv2.INTER_LANCZOS4)
b=cv2.GaussianBlur(s,(0,0),1.6);s=np.clip(s.astype(np.float32)*1.35-b.astype(np.float32)*.35,0,255).astype(np.uint8)
c=lambda p:(np.float32(p)/2+[760,60])*K
# remove the glass panels: every column is joined from just above to just below
pan=[[(36,190),(221,177),(221,378),(36,388)],[(314,168),(497,152),(497,352),(314,366)],[(592,140),(782,124),(782,328),(592,342)],[(878,108),(1075,90),(1075,297),(878,314)],[(1174,76),(1381,56),(1381,268),(1174,286)],[(1486,42),(1703,21),(1703,242),(1486,257)]]
arr=[[(240,248),(296,248),(296,290),(240,290)],[(515,222),(575,222),(575,266),(515,266)],[(801,194),(861,194),(861,238),(801,238)],[(1094,163),(1156,163),(1156,206),(1094,206)],[(1402,131),(1466,131),(1466,175),(1402,175)]]
out=s.astype(np.float32);rng=np.random.default_rng(1)
for q in pan+arr:
    q=c(q)
    x0,x1=int(q[:,0].min())-7,int(q[:,0].max())+8;m=np.zeros((H,W),np.uint8);cv2.fillPoly(m,[np.int32(q)],255);m=cv2.dilate(m,np.ones((13,13)))
    for x in range(x0,x1):
        ys=np.flatnonzero(m[:,x])
        if len(ys)<2:continue
        a,d=ys[0],ys[-1];A=s[max(a-7,0):a-1,x].astype(float).mean(0);D=s[d+2:d+8,x].astype(float).mean(0);D=A if D.mean()>A.mean()+45 else D;t=np.linspace(0,1,d-a+1)[:,None];out[a:d+1,x]=A*(1-t)+D*t
    bl=cv2.GaussianBlur(out,(5,1),0);out=np.where(m[...,None]>0,bl,out)
    n=rng.normal(0,1.2,(H,W,1));out=np.where(m[...,None]>0,out+n,out)
P=np.clip(out,0,255).astype(np.uint8);lg=np.zeros((H,W),np.uint8);lg[690:706,1626:1654]=255;lg[520:536,1271:1285]=255;P=cv2.inpaint(P,lg,4,cv2.INPAINT_TELEA);cv2.imwrite('plate.png',P)
# people and chair in front of the big screen
quad=c([(771,433),(1757,334),(1778,1046),(783,1031)]);np.save('quad.npy',quad)
Q=np.zeros((H,W),np.uint8);cv2.fillPoly(Q,[np.int32(quad)],255)
gm=np.full((H,W),cv2.GC_BGD,np.uint8);gm[Q>0]=cv2.GC_PR_BGD
arm=c([(740,664),(771,670),(885,665),(990,653),(1020,650),(1085,625),(1130,612),(1138,622),(1100,650),(1108,690),(1085,712),(1010,700),(990,716),(900,752),(740,805)])
head=c([(1405,810),(1425,775),(1500,738),(1580,735),(1660,780),(1698,850),(1694,960),(1680,1035),(1795,1090),(1440,1090),(1425,980),(1405,940),(1400,900)])
for q in(arm,head):
    t=np.zeros((H,W),np.uint8);cv2.fillPoly(t,[np.int32(q)],255);big=cv2.dilate(t,np.ones((19,19)));sm=cv2.erode(t,np.ones((21,21)))
    gm[(big>0)]=cv2.GC_PR_FGD;gm[sm>0]=cv2.GC_FGD
gm[Q==0]=np.where(gm[Q==0]==cv2.GC_BGD,cv2.GC_BGD,gm[Q==0])
x,y=1340,240;box=(slice(240,800),slice(1330,1984))
r=P[box].copy();mm=gm[box].copy();cv2.grabCut(r,mm,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
F=np.zeros((H,W),np.uint8);F[box]=np.where((mm==1)|(mm==3),255,0)
# the dark side bar of the dashboard is not a person: keep only the drawn neighbourhood
near=np.zeros((H,W),np.uint8)
for q in(arm,head):cv2.fillPoly(near,[np.int32(q)],255)
F&=cv2.dilate(near,np.ones((13,13)))
sb=np.zeros((H,W),np.uint8);cv2.fillPoly(sb,[np.int32(c([(771,433),(880,420),(888,1035),(783,1031)]))],255)
ex=np.zeros((H,W),np.uint8);cv2.fillPoly(ex,[np.int32(arm)],255);F=np.where(sb>0,ex,F)
F=cv2.morphologyEx(F,cv2.MORPH_OPEN,np.ones((3,3)));F=cv2.morphologyEx(F,cv2.MORPH_CLOSE,np.ones((7,7)))
F=cv2.GaussianBlur(F,(0,0),1.1);cv2.imwrite('front.png',F)
v=P.copy();v[Q>0]=(0.5*v[Q>0]+[60,20,0]*1).clip(0,255);v=np.where(F[...,None]>127,P,np.where(Q[...,None]>0,np.uint8([255,220,190]),P)).astype(np.uint8)
cv2.imwrite('v.png',v[40:830,880:])
