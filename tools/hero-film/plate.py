# Clean plate: extend the canvas, remove baked text and the static sign.
import numpy as np, cv2
src=cv2.imread('source.png')[:,:,:3]
H,W=src.shape[:2]; rng=np.random.default_rng(3)
def solve(img,mask):
    """membrane (Laplace) fill, coarse to fine"""
    f=img.astype(np.float32); m=mask>0
    def rec(f,m,l):
        h,w=m.shape
        if min(h,w)>8 and l<8:
            k=(~m).astype(np.float32); 
            fs=cv2.resize(f*k[...,None],(w//2,h//2),interpolation=cv2.INTER_AREA); ks=cv2.resize(k,(w//2,h//2),interpolation=cv2.INTER_AREA)
            ms=ks<.05; fs=fs/np.maximum(ks,1e-3)[...,None]
            up=cv2.resize(rec(fs,ms,l+1),(w,h),interpolation=cv2.INTER_LINEAR)
            f=np.where(m[...,None],up,f)
        for _ in range(60):
            b=cv2.blur(f,(3,3)); f=np.where(m[...,None],b,f)
        return f
    return rec(f,m,0)
out=src.copy()
# 1 headline block + button on the sky. Ridge line under the button is rebuilt separately.
m=np.zeros((H,W),np.uint8)
for x0,y0,x1,y1 in [(112,140,645,176),(112,190,930,368),(112,382,640,470)]: m[y0:y1,x0:x1]=1
f=solve(out,m)
grain=cv2.GaussianBlur(rng.normal(0,1,(H,W)).astype(np.float32),(0,0),.7)*1.6
out=np.where(m[...,None]>0,f+grain[...,None],out).clip(0,255).astype(np.uint8)
# button: each row runs from the sky left of it to the sky right of it; then the hidden ridge
m=np.zeros((H,W),np.uint8); m[497:565,118:421]=1
L=cv2.GaussianBlur(out[:,106:117].astype(np.float32).mean(1,keepdims=True),(1,9),0)[:,0]; R=out[:,423:434].astype(np.float32).mean(1)
R[540:570]=R[539]+(R[539]-R[519])/20*np.arange(1,31)[:,None]
t=np.linspace(0,1,303)[None,:,None]
f=out.astype(np.float32); f[497:565,118:421]=L[497:565,None]*(1-t)+R[497:565,None]*t
fade=np.clip((np.arange(497,565)-497)/14,0,1)[:,None,None]
above=out[491:496,118:421].astype(np.float32).mean(0)[None]
f[497:565,118:421]=above*(1-fade)+f[497:565,118:421]*fade
hill=np.array([[423,548],[410,550],[396,553],[380,556],[362,559],[345,562],[328,564],[312,567],[312,570],[423,570]],np.int32)
hm=np.zeros((H,W),np.float32); cv2.fillPoly(hm,[hill],1); cv2.fillPoly(hm,[np.array([[128,570],[142,566],[158,562],[180,559],[198,560],[215,562],[240,563],[262,565],[300,570]],np.int32)],1); hm=cv2.GaussianBlur(hm,(0,0),.9)*m
col=out[566:570,350:420].reshape(-1,3).astype(np.float32).mean(0)
f=f*(1-hm[...,None])+col*hm[...,None]+grain[...,None]*m[...,None]
out=np.where(m[...,None]>0,f,out).clip(0,255).astype(np.uint8)
out[561:570,236:334]=cv2.GaussianBlur(out,(0,0),1.6)[561:570,236:334]
# 2 services text on the wall
m=np.zeros((H,W),np.uint8)
hsv=cv2.cvtColor(src,cv2.COLOR_BGR2GRAY)
roi=np.zeros_like(m); cv2.fillPoly(roi,[np.array([[1528,262],[1716,248],[1716,470],[1590,474],[1528,482]])],1)
m=((hsv>62)&(roi>0)).astype(np.uint8); m=cv2.dilate(m,np.ones((9,9)))&roi
out=np.where(m[...,None]>0,cv2.inpaint(out,m,4,cv2.INPAINT_TELEA).astype(np.float32)+grain[...,None]*2.2,out).clip(0,255).astype(np.uint8)
# 3 sign
roi[:]=0; cv2.fillPoly(roi,[np.array([[1196,232],[1300,190],[1425,170],[1425,300],[1300,325],[1196,340]])],1)
m=((hsv>52)&(roi>0)).astype(np.uint8); m=cv2.dilate(m,np.ones((15,15)))&roi
f=solve(out,m); out=np.where(m[...,None]>0,f+grain[...,None]*2,out).clip(0,255).astype(np.uint8)
# 4 extend: sky up 134, water down 65 -> 1984x992
T,B=134,65
g=cv2.GaussianBlur(src[0:24].astype(np.float32).mean(0,keepdims=True),(401,1),0)[0]
slope=(cv2.GaussianBlur(src[40:60].astype(np.float32).mean(0,keepdims=True),(401,1),0)[0]-g)/40
rows=np.stack([g+slope*(y-10-T)*.75*np.exp((y-T)/260) for y in range(T)])
rows+=cv2.GaussianBlur(rng.normal(0,1,(T,W)).astype(np.float32),(0,0),.7)[...,None]*1.6
top=rows
for i in range(14): # soften the seam
    a=(i+1)/15; out[i]=(top[-1]*(1-a)*.5+out[i]*(1-(1-a)*.5)).clip(0,255)
bot=out[H-1-B:H-1][::-1].astype(np.float32)*np.linspace(1,.72,B)[:,None,None]
P=np.vstack([top.clip(0,255),out,bot]).astype(np.uint8)
P=cv2.copyMakeBorder(P,0,0,0,1,cv2.BORDER_REPLICATE)
print(P.shape); cv2.imwrite('plate.png',P)

