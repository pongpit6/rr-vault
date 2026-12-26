"""The kart as a sprite stack: flat slices from the ground up, front of the kart = down. Rows: six liveries, then the hero as a driver."""
import sys
from PIL import Image
C=24; Z=20 # cell and slices
DK='#15131f'; TY='#2b2838'; TL='#4a4560'; HUB='#cbd5e1'; ST='#64748b'; SL='#94a3b8'; CH='#e2e8f0'
LIV=[('#b91c1c','#ef4444','#fca5a5','#fef3c7'),('#1d4ed8','#3b82f6','#93c5fd','#e0f2fe'),('#a16207','#eab308','#fde047','#451a03'),('#7e22ce','#a855f7','#d8b4fe','#fdf4ff'),('#0f766e','#14b8a6','#5eead4','#042f2e'),('#c2410c','#f97316','#fdba74','#431407')]
def rgb(h): return tuple(int(h[i:i+2],16) for i in (1,3,5))+(255,)
def kart(L):
    a,b,c,s=L; V={}
    def box(x0,x1,y0,y1,z0,z1,col):
        for z in range(z0,z1+1):
            for y in range(y0,y1+1):
                for x in range(x0,x1+1): V[(x,y,z)]=col(x,y,z) if callable(col) else col
    # floor and frame (x 5..18, y 0..23)
    box(7,16,2,21,1,2,DK); box(8,15,3,20,3,3,ST)
    # side pods
    for x0,x1 in ((5,8),(15,18)): box(x0,x1,8,15,2,3,a); box(x0,x1,8,15,4,5,b); box(x0,x1,9,14,6,6,c)
    # nose, narrower to the front
    for y in range(15,23): w=4 if y<18 else 3 if y<21 else 2; box(12-w,11+w,y,y,2,3,a); box(12-w,11+w,y,y,4,4,b); 
    for y in range(15,21): w=3 if y<18 else 2; box(12-w,11+w,y,y,5,5,c); box(11,12,y,y,5,5,s)
    # bumpers
    box(5,18,22,23,1,2,b); box(6,17,23,23,3,3,s); box(6,17,0,1,2,3,TL)
    # engine and pipes behind the seat
    box(8,15,2,5,4,6,ST); box(9,14,2,5,7,7,SL)
    for x in (8,9,14,15): box(x,x,0,2,5,6,CH)
    # seat
    box(8,15,6,7,4,10,DK); box(8,8,7,12,4,7,DK); box(15,15,7,12,4,7,DK); box(9,14,7,12,4,4,TL)
    # tail wing
    for x in (6,7,16,17): box(x,x,1,2,4,9,TL)
    box(5,18,0,2,10,10,a); box(5,18,0,2,11,11,b); box(5,18,0,0,12,12,s)
    # wheel in his hands
    box(10,13,14,14,7,7,DK)
    # tyres
    for x0,x1 in ((2,5),(18,21)):
        for y0,y1,r in ((3,8,0),(16,21,0)):
            for z in range(0,7):
                i=1 if z in (0,6) else 0; box(x0,x1,y0+i,y1-i,z,z,TL if z==6 else TY)
            m=(y0+y1)//2; e=x0 if x0<10 else x1; box(e,e,m,m+1,2,4,HUB)
    return V
def hero():
    V={}; import math
    def ball(cx,cy,cz,r,f):
        for z in range(0,Z):
            for y in range(C):
                for x in range(C):
                    if (x-cx)**2+(y-cy)**2+((z-cz)*1.05)**2<=r*r: V[(x,y,z)]=f(x,y,z)
    G0,G1,G2='#14532d','#15803d','#22c55e'; SK,SK2='#f1c19a','#d79b72'; H0,H1='#1c1917','#3f3a36'
    for z in range(5,11):
        for y in range(8,13):
            for x in range(8,16):
                if (x in(8,15) and y in(8,12)): continue
                V[(x,y,z)]=G0 if z<7 else G1 if z<10 else G2
    for x in (8,15):
        for y in range(11,15): V[(x,y,8)]=G1
        V[(x+(1 if x<10 else -1),14,8)]=SK
    ball(11.5,10,14,3.9,lambda x,y,z: SK if (y>=12 and z<=15) else SK2 if (y>=11 and z<=12) else (H1 if z>=17 else H0))
    for x in (9,10,12,13,14): V[(x,13,14)]=H0
    return V
rows=[kart(l) for l in LIV]+[hero()]; I=Image.new('RGBA',(C*Z,C*len(rows)))
for r,V in enumerate(rows):
    for (x,y,z),h in V.items():
        c=rgb(h); d=0.78+0.22*min(1,z/8); I.putpixel((z*C+x,r*C+y),(int(c[0]*d),int(c[1]*d),int(c[2]*d),255))
I.save(sys.argv[1]); print(I.size)
