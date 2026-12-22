import random,math
INK="#2b1d3a"
def grad(i,stops,t="radial",a='cx=".36" cy=".24" r=".88"'):
    return f'<{t}Gradient id="{i}" {a}>'+"".join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in stops)+f'</{t}Gradient>'
DEFS="<defs>"+grad("cox",[(0,"#ffd487"),(.35,"#f3a640"),(.75,"#cf6f1e"),(1,"#a34d12")])+grad("pao",[(0,"#fff0b8"),(.4,"#f8cf69"),(.8,"#dd9a35"),(1,"#b8741f")])+grad("bri",[(0,"#a5694a"),(.3,"#6d3c28"),(.75,"#43221a"),(1,"#2f1612")])+grad("aba",[(0,"#ffe98a"),(.4,"#ffc62e"),(.8,"#ec951a"),(1,"#c46f10")])+grad("cup",[(0,"#ff9cc6"),(.5,"#ee5f9d"),(1,"#c23a78")],"linear",'x1="0" y1="0" x2="1" y2="1"')+grad("leaf",[(0,"#8fe06a"),(1,"#2f9447")],"linear",'x1="0" y1="0" x2=".6" y2="1"')+grad("leaf2",[(0,"#4fb457"),(1,"#1f6e3a")],"linear",'x1="0" y1="0" x2=".6" y2="1"')+grad("lens",[(0,"#6b5aa8"),(.5,"#2b1d3a"),(1,"#1a1026")],"linear",'x1="0" y1="0" x2="1" y2="1"')+"</defs>"
O=f'stroke="{INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"'
def l(d,w=3.4,c=INK,x=""): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {x}/>'
def eye(x,y,rx=4.6,ry=5.8,look=(0,0)):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{INK}"/><circle cx="{x+1.5+look[0]}" cy="{y-2.2+look[1]}" r="1.9" fill="#fff"/><circle cx="{x-1.4}" cy="{y+2.4}" r=".9" fill="#fff" opacity=".8"/>'
def cheeks(x1,x2,y,o=.75): return "".join(f'<ellipse cx="{x}" cy="{y}" rx="5" ry="3.2" fill="#ff7f8f" opacity="{o}"/>' for x in(x1,x2))
def happy(x,y,s=11,w=8,h=11): # closed happy eyes and open mouth
    return l(f"M{x-s-5} {y+2} Q{x-s} {y-6} {x-s+5} {y+2}",3.6)+l(f"M{x+s-5} {y+2} Q{x+s} {y-6} {x+s+5} {y+2}",3.6)+f'<path d="M{x-w} {y+7} Q{x} {y+9.5} {x+w} {y+7} Q{x+w-1} {y+7+h} {x} {y+7+h} Q{x-w+1} {y+7+h} {x-w} {y+7}Z" fill="#5c1023" stroke="{INK}" stroke-width="2.6" stroke-linejoin="round"/><ellipse cx="{x}" cy="{y+4.6+h}" rx="{w*.52}" ry="2.6" fill="#ff7f8f"/>'
def tear(x,y): return f'<path d="M{x} {y} q4.2 6 0 8.6 q-4.200 -2.600 0 -8.600Z" fill="#8fdcff" stroke="{INK}" stroke-width="1.8" stroke-linejoin="round"/>'
def sad(x,y,s=11): return eye(x-s,y,4.6,5.4,(0,1))+eye(x+s,y,4.6,5.4,(0,1))+l(f"M{x-s-6} {y-7} L{x-s+4} {y-11}")+l(f"M{x+s+6} {y-7} L{x+s-4} {y-11}")+l(f"M{x-6} {y+16} Q{x} {y+9.5} {x+6} {y+16}")+tear(x+s+4,y+6)
def specks(seed,n,inside,cols,avoid):
    r=random.Random(seed); out=""; pts=[]
    while len(pts)<n:
        x,y=r.uniform(12,88),r.uniform(12,90)
        if inside(x,y) and not avoid(x,y) and all((x-a)**2+(y-b)**2>26 for a,b in pts):
            pts.append((x,y)); s=r.uniform(.9,1.9)
            out+=f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{s:.1f}" ry="{s*.72:.1f}" transform="rotate({r.randint(0,180)} {x:.1f} {y:.1f})" fill="{r.choice(cols)}"/>'
    return out
def coxinha(m):
    d="M52 7 C54 20 85 45 84 70 C83 88 68 92 50 92 C32 92 17 88 16 70 C15 46 45 24 48 9 Q50 4 52 7Z"
    face={"n":eye(39,60)+eye(62,60)+l("M55 49.5 Q61 45 68 49")+l("M32 52 L43 53.500")+l("M42 73 Q52 80 62 71")+l("M62 71 L65 69.500",3)+cheeks(29,72,69),"h":happy(50,60)+cheeks(27,73,68),"s":sad(50,61)}[m]
    ins=lambda x,y:(x-50)**2/29**2+(y-68)**2/20**2<1 or (abs(x-50)<(y-14)*.62 and 18<y<60 and abs(x-50)<27)
    return f'<path d="{d}" fill="url(#cox)" {O}/>'+specks(4,34,ins,["#ffe2a6","#ffe2a6","#9c4a10","#b85c17"],lambda x,y:27<x<73 and 46<y<82)+l("M25.500 63 Q28 47 39.500 35",4.600,"#fff",'opacity=".5"')+l("M44.500 28.500 L45.500 27",4.200,"#fff",'opacity=".5"')+l("M31 84.500 Q50 88.500 70 83.500",2.800,"#ffc277",'opacity=".45"')+face
def pao(m):
    d="M20 46 Q22 28 38 27 Q46 18 58 24 Q74 22 79 38 Q92 48 87 65 Q86 84 68 86 Q50 93 34 87 Q13 86 13 66 Q9 54 20 46Z"
    crat=[(31,37,5.5,3.4,-25),(70,37,6.5,4,25),(52,30,4,2.4,0),(80,58,3,4.6,0),(19,62,2.800,4,0),(66,81,4.500,2.200,-10),(36,82,3.500,1.900,10)]
    c="".join(f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="#b8701c" opacity=".55" transform="rotate({r} {x} {y})"/><ellipse cx="{x+.6}" cy="{y+1}" rx="{a*.72:.1f}" ry="{b*.62:.1f}" fill="#fff0b8" opacity=".75" transform="rotate({r} {x} {y})"/>' for x,y,a,b,r in crat)
    lid=lambda x:f'<ellipse cx="{x}" cy="58" rx="5" ry="5" fill="{INK}"/><path d="M{x-6.500} 58.500 Q{x} 50 {x+6.500} 58.500Z" fill="#f0bd58"/>'+l(f"M{x-6} 58.5 H{x+6}",3.2)+f'<circle cx="{x+1.600}" cy="61" r="1.1" fill="#fff"/>'
    face={"n":lid(38)+lid(62)+f'<ellipse cx="50" cy="72" rx="4.200" ry="4.800" fill="#5c1023" stroke="{INK}" stroke-width="2.4"/>'+cheeks(28,72,68),"h":happy(50,57)+cheeks(27,73,66),"s":sad(50,58)}[m]
    z=l("M80 20 H88 L80 29 H88",3,"#fff",f'style="paint-order:stroke"')+l("M91 8 H96.500 L91 14 H96.500",2.4,"#fff") if m=="n" else ""
    return f'<path d="{d}" fill="url(#pao)" {O}/>'+c+l("M20 58 Q21 48 28 45",4.5,"#fff",'opacity=".6"')+face+z
def bri(m):
    pl="".join(l(f"M{x} {y1} L{x2} 92",2.2,"#8f1f54",'opacity=".6"') for x,y1,x2 in((25,74,31),(36,78,39),(50,80,50),(64,78,61),(75,74,69)))
    cup=f'<path d="M15 66 L20 72 L26 68 L32 75 L39 71 L45 77 L50 73 L55 77 L61 71 L68 75 L74 68 L80 72 L85 66 L75 93 Q50 97 25 93Z" fill="url(#cup)" {O}/>'+pl
    ins=lambda x,y:(x-50)**2+(y-46)**2<30**2
    r=random.Random(11); tries=0; pts=[]; sp=""; cols=["#ffd23f","#7bdff2","#ff6b6b","#fff8e7","#8fe06a"]
    while len(pts)<11 and (tries:=tries+1)<4000:
        x,y=r.uniform(18,82),r.uniform(14,70)
        if (x-50)**2+(y-46)**2<27**2 and not(29<x<71 and 32<y<68) and not(52<y<65) and not(x<45 and y<45) and not(30<x<70 and y>50) and all((x-a)**2+(y-b)**2>50 for a,b in pts):
            pts.append((x,y)); a=r.randint(0,180); sp+=f'<rect x="{x-3.400:.1f}" y="{y-1.500:.1f}" width="6.800" height="3" rx="1.500" fill="{cols[len(pts)%5]}" stroke="#2f1612" stroke-width=".9" transform="rotate({a} {x:.1f} {y:.1f})"/>'
    w=lambda x:f'<ellipse cx="{x}" cy="48" rx="6" ry="6.800" fill="#fff8e7"/>'
    nf=w(39)+f'<circle cx="40" cy="48.500" r="4.200" fill="{INK}"/><circle cx="41.600" cy="46.600" r="1.500" fill="#fff"/>'+l("M55 49 L62 46 M55 49 L62.500 51.500",3.400,"#fff8e7")+l("M33 38 Q39 34 44 37.500",3,"#fff8e7")+f'<path d="M41 58 Q51 65 60 57 Q60 66 51 66 Q43 66 41 58Z" fill="#fff8e7" stroke="#2f1612" stroke-width="1.500"/><path d="M49 61.500 Q56 60 57 62 Q58.500 71 53.500 71 Q48.500 71 49 61.500Z" fill="#ff6f86" stroke="#2f1612" stroke-width="1.800"/>'+cheeks(30,69,58,.8)
    inv=lambda s:s.replace(INK,"#fff8e7")
    hf=inv(l("M34 50 Q39 42 44 50",3.600)+l("M56 50 Q61 42 66 50",3.600))+'<path d="M41 56 Q50 59 59 56 Q58 68 50 68 Q42 68 41 56Z" fill="#fff8e7"/><path d="M44 63 Q50 60 56 63 Q54 67.500 50 67.500 Q46 67.500 44 63Z" fill="#ff6f86"/>'+cheeks(30,70,57,.8)
    sf="".join(w(x)+f'<circle cx="{x}" cy="50" r="4" fill="{INK}"/><circle cx="{x+1.400}" cy="48.400" r="1.300" fill="#fff"/>' for x in(39,61))+l("M32 41 L43 36.500 M68 41 L57 36.500",3,"#fff8e7")+l("M44 65 Q50 59 56 65",3.200,"#fff8e7")+tear(68,54)
    return f'<circle cx="50" cy="46" r="33" fill="url(#bri)" {O}/>'+sp+l("M25 41 Q28 27 40 20.500",5,"#fff",'opacity=".55"')+{"n":nf,"h":hf,"s":sf}[m]+cup
def aba(m):
    lv=lambda d,g:f'<path d="{d}" fill="url(#{g})" stroke="{INK}" stroke-width="3.400" stroke-linejoin="round"/>'
    crown=lv("M42 33 Q24 28 20 12 Q36 14 47 30Z","leaf2")+lv("M58 33 Q76 28 80 12 Q64 14 53 30Z","leaf2")+lv("M44 34 Q32 18 36 3 Q48 12 50 32Z","leaf")+lv("M56 34 Q68 18 64 3 Q52 12 50 32Z","leaf")+lv("M45 35 Q42 16 50 1 Q58 16 55 35Z","leaf")
    body='M50 29 C70 29 81 45 80 62 C79 82 67 94 50 94 C33 94 21 82 20 62 C19 45 30 29 50 29Z'
    g=""
    for k in range(-6,12):
        g+=f'<path d="M{k*13-20} 20 L{k*13+60} 100 M{k*13+20} 20 L{k*13-60} 100" stroke="#a8590c" stroke-width="1.900" opacity=".5" fill="none"/>'
    dots="".join(f'<path d="M{x-2} {y} L{x} {y-2.500} L{x+2} {y}" stroke="#7d3f06" stroke-width="1.500" fill="none" stroke-linecap="round" opacity=".6"/>' for j,y in enumerate(range(28,98,13)) for x in range(8+(j%2)*0,100,13))
    skin=f'<clipPath id="ab{m}"><path d="{body}"/></clipPath><path d="{body}" fill="url(#aba)" {O}/><g clip-path="url(#ab{m})">{g}{dots}</g><path d="{body}" fill="none" {O}/>'+l("M27 60 Q27 46 36 39",5,"#fff",'opacity=".6"')
    def shades(dy=0,rot=0): return f'<g transform="translate(0 {dy}) rotate({rot} 50 58)"><path d="M29 51 H48 Q48.500 66 38.500 66 Q28.500 66 29 51Z M52 51 H71 Q71.500 66 61.500 66 Q51.500 66 52 51Z" fill="url(#lens)" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'+l("M21.500 50 H78.500 M48 53 H52",4)+l("M33 61 L39 54 M56 61 L62 54",2.600,"#fff",'opacity=".75"')+'</g>'
    pad='<ellipse cx="50" cy="68" rx="21" ry="16" fill="#ffd45c" opacity=".75"/>'
    grin=f'<path d="M40 72 Q50 76 61 70.500 Q60 82 50 82 Q41.500 82 40 72Z" fill="#fff" stroke="{INK}" stroke-width="2.800" stroke-linejoin="round"/>'+l("M41.500 77 Q50 79.500 59.500 76",1.300)
    f={"n":pad+shades()+grin+cheeks(30,71,72),"h":pad+shades(-15,-6)+happy(50,60)+cheeks(28,72,68),"s":pad+sad(50,58).replace("","")}[m]
    return skin+crown+f
CH=[("Coxinha","coxinha",coxinha),("Pão de queijo","paoDeQueijo",pao),("Brigadeiro","brigadeiro",bri),("Abacaxi","abacaxi",aba)]
