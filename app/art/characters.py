from draw import *
LV='x1="0" y1="0" x2="0" y2="1"'; LD='x1="0" y1="0" x2="1" y2="1"'
MORE=("".join(grad(i,[(0,a),(.4,b),(.8,c),(1,d)]) for i,a,b,c,d in(
("cajr","#ffb08a","#ff6a55","#dc3448","#a81f3a"),("cast","#d9a878","#a3703f","#744a25","#553317"),("chi","#8fc0ff","#3f86f5","#2560cf","#1a469e"),("coc","#c4f0a0","#74cf6c","#3f9d50","#27733a"),
("pic","#e6d3ff","#b58bfb","#8a5be0","#6a3fbd"),("poo","#c99460","#96622f","#6d431c","#4d2d10"),("bag","#f5ead0","#dccaa0","#b8a273","#927d52"),("skin","#ffe3c8","#f5c79f","#dd9e70","#bb7a4d"),
("dog","#ffdba6","#e8ae69","#c1803d","#99602a"),("ear","#b8824f","#8a5a34","#643d20","#4a2b15"),("cat","#dde1ec","#adb3c4","#828a9f","#646b80"),("wine","#a8466a","#6f2140","#47122a","#300a1c"),
("mon","#a8734a","#74482a","#4f2e18","#38200f"),("tan","#ffe2bd","#ecc093","#cf9660","#ad7644"),("reno","#c99360","#9d6639","#744522","#553015"),("snow","#ffffff","#f2f8ff","#c9dbee","#9fb9d6"),
("gift","#8fd0ff","#3fa7f0","#2276c4","#175792"),("redd","#ff8a7a","#e0403f","#b02435","#841728"),("grn","#8fe08a","#43a857","#2a7a3f","#1c5a2e"),("met","#eef2f6","#b0b8c2","#808a96","#5f6873"),("gold","#fff0a6","#ffd23f","#eea51e","#c27d0c")))
+'<clipPath id="ch-aba"><path d="M50 29 C70 29 81 45 80 62 C79 82 67 94 50 94 C33 94 21 82 20 62 C19 45 30 29 50 29Z"/></clipPath>')
def P(d,f,w=4): return f'<path d="{d}" fill="{f if f[0]=="#" else "url(#"+f+")"}" stroke="{INK}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>'
def EL(x,y,a,b,f,w=4,r=0): return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{f if f[0]=="#" else "url(#"+f+")"}"'+(f' stroke="{INK}" stroke-width="{w}"' if w else "")+(f' transform="rotate({r} {x} {y})"' if r else "")+'/>'
def gl(d,w=4.5,o=.55): return l(d,w,"#fff",f'opacity="{o}"')
def at(x,y,k,s): return f'<g transform="translate({x} {y}) scale({k}) translate(-50 -58)">{s}</g>'
def std(x,y,k=1,ck=22): # shared happy/sad, centred at x,y
    return {"h":at(x,y,k,happy(50,58)+cheeks(50-ck,50+ck,66)),"s":at(x,y,k,sad(50,58))}
C={}
def add(key,base,n,x,y,k=1,ck=22,top="",h=None,s=None):
    d=std(x,y,k,ck); C[key]=dict(base=base,n=n,h=h or d["h"],s=s or d["s"],top=top)
# --- the four approved ones
import re as _r
def split(fn,face_after=None):
    a,b,c=fn("n"),fn("h"),fn("s")
    i=0
    while a[i]==b[i]==c[i]: i+=1
    i=a.rfind("<",0,i+1); j=1
    while a[-j]==b[-j]==c[-j]: j+=1
    j-=1; t=a[len(a)-j:]; t=t[t.find("/>")+2:] if "/>" in t and not t.startswith("<") else t
    # only keep a shared tail that is whole elements (the cup)
    return i,len(t)
def keep(key,fn,tail=""):
    r={m:fn(m) for m in "nhs"}; i=0
    while r["n"][i]==r["h"][i]==r["s"][i]: i+=1
    i=r["n"].rfind("<",0,i+1)
    C[key]=dict(base=r["n"][:i],**{m:r[m][i:len(r[m])-len(tail)] for m in "nhs"},top=tail)
keep("coxinha",coxinha); keep("paoDeQueijo",pao); C["paoDeQueijo"]["n"]=eye(36,55,5.400,6.400)+eye(64,55,5.400,6.400)+l("M40 66 Q50 76 60 66",3.6)+cheeks(25,75,65)
b=bri("n"); keep("brigadeiro",bri,b[b.index('<path d="M15 66'):])
r={m:_r.sub(r'<clipPath.*?</clipPath>','',aba(m)).replace(f"url(#ab{m})","url(#ch-aba)") for m in "nhs"}; i=0
while r["n"][i]==r["h"][i]==r["s"][i]: i+=1
i=r["n"].rfind("<",0,i+1); C["abacaxi"]=dict(base=r["n"][:i],**{m:r[m][i:] for m in "nhs"},top="")
# --- padre do balao: a generic, kind little priest (a tribute, not a likeness)
def ball(x,y,f,r=0,a=10.5,b=12): return f'<g transform="rotate({r} {x} {y})">'+P(f"M{x-2.5} {y+b+3} L{x} {y+b-1} L{x+2.5} {y+b+3}Z",f,2.6)+EL(x,y,a,b,f,3.6)+l(f"M{x-a*.55} {y-1} Q{x-a*.5} {y-b*.55} {x-a*.05} {y-b*.62}",2.6,"#fff",'opacity=".75"')+'</g>'
strings="".join(l(d,3.6)+l(d,1.4,"#fff8e7") for d in("M19 30 Q17 60 30 84","M81 30 Q83 60 70 84","M35 24 Q34 40 36 60","M65 24 Q66 40 64 60","M50 26 V44"))
pbase=strings+ball(17,21,"grn",-14)+ball(83,21,"pic",14)+ball(34,13,"redd",-6)+ball(66,13,"gift",6)+ball(50,17,"gold")
pbase+=P("M22 97 Q21 80 38 78 H62 Q79 80 78 97 Q50 101 22 97Z","#3b3650")+l("M27 92 Q28 86 34 84",3,"#fff",'opacity=".3"')
pbase+=EL(23.5,62,4.5,5.5,"skin",3.4)+EL(76.5,62,4.5,5.5,"skin",3.4)+EL(50,61,27,23.5,"skin")
pbase+=P("M23 58 Q20 37 42 35 Q50 32 60 35.500 Q80 38 77 58 Q72 54 70 47 Q58 51 45 46 Q36 45 31 48 Q29 55 23 58Z","cast",3.6)+gl("M31 43 Q35 39 42 38.500",3,.4)
ptop=P("M39 81 Q50 87 61 81 L60 91 Q50 95 40 91Z","#3b3650",3)+P("M45.500 84 H54.500 V92 H45.500Z","#ffffff",2.4)
C["padre"]=dict(base=pbase,top=ptop,
 n=at(50,63,.86,eye(39,56,5,6,(.6,-1.2))+eye(61,56,5,6,(.6,-1.2))+l("M33 46 Q39 42.500 45 46 M55 46 Q61 42.500 67 46",3)+l("M41 67 Q50 76 59 67",3.6)+cheeks(29,71,66)),
 h=at(50,62,.86,happy(50,57)+cheeks(28,72,65)), s=at(50,62,.86,sad(50,57)))
# --- chinelo: the stern one
add("chinelo",P("M50 5 C68 5 77 17 76 34 C75 48 71 56 73 71 C75 88 65 95 50 95 C35 95 25 88 27 71 C29 56 25 48 24 34 C23 17 32 5 50 5Z","chi")+"".join(l(f"M{x} {y} h.1",3,"#1d4fb0",'opacity=".55"') for y in range(14,92,8) for x in range(32+(y//8%2)*4,70,8) if not(48<y<82))+l("M29 45 Q36 24 50 23 Q64 24 71 45",12,INK)+l("M29 45 Q36 24 50 23 Q64 24 71 45",6.6,"#ffd23f")+l("M33 38 Q38 27 47 25",2,"#fff",'opacity=".7"')+EL(50,22,4.4,3.6,"gold",3),
 l("M34.500 52 L45 56 M65.500 52 L55 56",4.2)+eye(40,62,4.4,4.8)+eye(60,62,4.4,4.8)+P("M41 75 Q50 71 59 75 L57 81 Q50 78.500 43 81Z","#ffffff",2.6)+l("M47 73.500 V79 M53 73.500 V79",1.4),50,62,.9,17)
# --- coco: total bliss, sipping
add("coco",l("M60 36 L68 7 L80 4",9.4)+l("M60 36 L68 7 L80 4",5,"#ff6bb5")+l("M61.500 28 L63 23 M65 15 L66.500 10",5,"#ffd0e8")+EL(50,59,37,35,"coc")+"".join(l(d,2.2,"#2c7d41",'opacity=".45"') for d in("M18 48 Q15 62 23 77","M82 48 Q85 62 77 77"))+gl("M22 56 Q22 41 32 33")+EL(55,32,18,7,"#fffaf0",3.6)+EL(56,33,12,4,"#d9efff",0)+l("M59.500 33 L61.500 26",9)+l("M59.500 33.500 L61.500 26",5,"#ff6bb5"),
 l("M31 59 Q37 65 43 59 M57 59 Q63 65 69 59",3.6)+EL(50,73,4.4,3.8,"#5c1023",2.4)+cheeks(27,73,69)+l("M33 49 Q37 47 41 49 M59 49 Q63 47 67 49",2.6),50,62)
# --- picole: freezing
add("picole",P("M44 72 H56 V92 Q56 97 50 97 Q44 97 44 92Z","tan")+P("M50 5 C70 5 79 16 79 34 V62 Q79 72 72 71 Q69 82 65 72 H36 Q31 80 29 71 Q21 72 21 62 V34 C21 16 30 5 50 5Z","pic")+P("M21 34 C21 16 30 5 50 5 C70 5 79 16 79 34 Q74 41 69 34 Q63 43 57 35 Q50 44 43 35 Q37 43 31 34 Q26 41 21 34Z","#fff3fb",3.4)+"".join(f'<rect x="{x}" y="{y}" width="6" height="2.800" rx="1.400" fill="{c}" transform="rotate({a} {x} {y})"/>' for x,y,a,c in((35,17,30,"#ffd23f"),(50,12,-20,"#ff6b81"),(62,20,50,"#3fa7f0"),(44,26,80,"#2ec4a0"),(70,29,10,"#ffd23f"),(29,28,-40,"#ff6b81"),(56,28,15,"#8a5be0")))+gl("M28 48.500 V53",4.4),
 eye(38,49,5,5.8)+eye(62,49,5,5.8)+P("M39 60 H61 Q63 60 62 64 Q61 68 58 68 H42 Q39 68 38 64 Q37 60 39 60Z","#ffffff",2.6)+l("M39 64 H61 M44.500 60.500 V67.500 M50 60.500 V67.500 M55.500 60.500 V67.500",1.4)+l("M12 40 Q8 45 12 50 M88 40 Q92 45 88 50",3,"#bfe6ff")+EL(29,60,4.6,3,"#8fc9ff",0)+EL(71,60,4.6,3,"#8fc9ff",0),50,52,.8,21)
# --- cocozinho: the refined one
add("cocozinho",P("M12 84 Q7 69 24 67 H76 Q93 69 88 84 Q86 95.500 74 95.500 H26 Q14 95.500 12 84Z","poo")+P("M20 69 Q14 51 34 49 H66 Q86 51 80 69 Q50 76 20 69Z","poo")+P("M31 51 Q26 37 43 33 Q53 29 50 14 Q49 7 55 9 Q66 17 66 32 Q75 38 69 51 Q50 57 31 51Z","poo")+gl("M38 43 Q39 38 45 37",4.4)+gl("M25 62 Q26 57 31 55",4.4)+gl("M17.500 84 Q17.500 80 21 78",4),
 eye(39,60.500,4.600,5.500)+eye(61,60.500,4.600,5.500)+l("M41 80 Q50 87 60 78",3.4)+cheeks(29,70,79.500),49,72,.94,23,
 h=l("M33.500 63 Q38.500 55.500 43.500 63 M56.500 63 Q61.500 55.500 66.500 63",3.4)+cheeks(29,71,80)+P("M42 77.500 Q50 79.500 58 77.500 Q57 88.500 50 88.500 Q43 88.500 42 77.500Z","#5c1023",2.6)+EL(50,85.500,4.200,2.200,"#ff7f8f",0),
 s=eye(39,62,4.200,5,(0,1))+eye(61,62,4.200,5,(0,1))+l("M43.500 87.500 Q50 80.500 56.500 87.500",3.2)+tear(69,75.500))
# --- cimento: the tough builder
add("cimento",P("M22 20 H78 Q86 20 85 28 L88 85 Q88 94 79 94 H21 Q12 94 12 85 L15 28 Q14 20 22 20Z","bag")+l("M18 80 L24 74 M82 88 L76 82",2.4,"#7d6a43",'opacity=".5"')+f'<rect x="14" y="71" width="72" height="16" rx="3" fill="#6f7780" stroke="{INK}" stroke-width="3.400"/><text x="50" y="83.200" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="11.500" fill="#fff8e7" letter-spacing="1">CIMENTO</text>'+gl("M20 62 L21 38",4.4)+P("M20 27 Q20 5 50 5 Q80 5 80 27Z","gold")+P("M44 6 Q44 3 50 3 Q56 3 56 6 V26 H44Z","gold",3.4)+P("M11 27 Q11 23 16 23 H84 Q89 23 89 27 Q89 32 84 32 H16 Q11 32 11 27Z","gold")+gl("M28 19 Q30 12 38 10",3.6,.7),
 l("M31 41 Q40 39 47 43 Q50 45 53 43 Q60 39 69 41",5)+eye(39,50,4.4,4.800)+eye(61,50,4.4,4.800)+l("M41 63 H57 L61 60.500",3.6)+l("M36 66.500 h.1 M42 68 h.1 M50 68.500 h.1 M58 68 h.1 M64 66.500 h.1",1.8,"#8d7a52"),50,49,.82,23)
# --- miguelangelo: the dreamy artist
add("miguelangelo",l("M62 72 L92 32",8.6)+l("M62 72 L92 32",4,"#d1924a")+P("M87 33 Q88 22 97 19 Q99 29 94 37Z","#3fa7f0",3)+EL(50,58,35,33,"skin")+"".join(EL(x,y,a,a,"cast",3.4) for x,y,a in((18,46,6),(16,56,5),(82,44,6),(84,54,5)))+l("M52 13 L55 5",4.4)+P("M17 36 Q12 14 48 11 Q84 8 86 27 Q77 36 55 32 Q34 29 17 36Z","redd")+gl("M27 27 Q32 19 44 17.500",4),
 EL(38,53,6.6,7.200,"#ffffff",2.6)+EL(62,53,6.6,7.200,"#ffffff",2.6)+f'<circle cx="39" cy="50.500" r="4.200" fill="#5b3a8a"/><circle cx="63" cy="50.500" r="4.200" fill="#5b3a8a"/><circle cx="40.500" cy="49" r="1.600" fill="#fff"/><circle cx="64.500" cy="49" r="1.600" fill="#fff"/>'+l("M30 42 Q37 37 44 41.500 M56 41.500 Q63 37 70 42",3)+l("M50 66 Q43 63 38 67 Q34 70 31 66 M50 66 Q57 63 62 67 Q66 70 69 66",3.6,"#6b3f20")+l("M45 72 Q50 76 55 72",3)+cheeks(27,73,63),50,57,.88,24,
 top=P("M46 82 Q50 80.500 54 82 L50 90Z","cast",2.8)+P("M3 82 Q3 69 18 68 Q33 67 34 78 Q35 86 27 86 Q22 87 22 91 Q21 96.500 13 95.500 Q3 94.500 3 82Z","#e8c08a",3.4)+"".join(EL(x,y,3,3,c,0) for x,y,c in((12,75,"#3fa7f0"),(22,73.500,"#ef9f27"),(10,85,"#5fae3b"),(28,79,"#d4537e"))))
# --- cachorro: overexcited
add("cachorro",EL(50,57,35,33,"dog")+P("M24 27 Q5 28 5 56 Q6 73 18 70 Q27 60 31 38Z","ear")+P("M76 27 Q95 28 95 56 Q94 73 82 70 Q73 60 69 38Z","ear")+EL(64,46,11,12,"#a86c38",0)+gl("M34 35 Q40 29 48 28",4.4)+EL(50,70,17,13,"#fff0d8",0)+EL(50,62,6.4,4.6,INK,0)+EL(48,60.500,1.900,1.200,"#ffffff",0),
 eye(37,49,6.2,7.400)+eye(63,49,6.2,7.400)+l("M50 66 V69 M38 68 Q44 75 50 69 Q56 75 62 68",3.2)+P("M44 73 Q50 71 56 73 V83 Q55 90 50 90 Q45 90 44 83Z","#ff6f86",2.800)+l("M50 75 V83",1.8,"#c23a5a"),50,50,1,24,
 h=at(50,50,1,l("M34 57.500 Q38.500 49 43 57.500 M57 57.500 Q61.500 49 66 57.500",4))+l("M50 66 V69",3)+P("M37 69 Q50 74 63 69 Q61 84 50 84 Q39 84 37 69Z","#5c1023",2.800)+EL(50,79,6.600,4.200,"#ff6f86",0),
 s=eye(37,50,5.6,6.600,(0,1))+eye(63,50,5.6,6.600,(0,1))+l("M34 41.500 L43 37.500 M66 41.500 L57 37.500",3.2)+l("M50 66 V69 M42 77 Q50 69 58 77",3.2)+tear(72,55))
# --- gato: unimpressed
add("gato",P("M18 48 L19 9 Q20 5 24 8 L45 27Z","cat")+P("M82 48 L81 9 Q80 5 76 8 L55 27Z","cat")+P("M23.500 33 L24.500 17 L36 27Z","#ff9fb2",0.1)+P("M76.500 33 L75.500 17 L64 27Z","#ff9fb2",0.1)+EL(50,60,38,32,"cat")+"".join(l(d,3.4,"#5f6679") for d in("M50 30 V42","M42 31 Q43 37 41 42","M58 31 Q57 37 59 42"))+gl("M19 56 Q21 44 30 38")+EL(41,71,10,7.500,"#f4f6fb",0)+EL(59,71,10,7.500,"#f4f6fb",0)+P("M46 63.500 H54 L50 68Z","#ff6b81",2.2)+l("M9 62 L23 65 M10 73 L23 71 M91 62 L77 65 M90 73 L77 71",2.4),
 "".join(EL(x,54,8,7.500,"#d9f27a",2.8)+EL(x+2,55,2.2,5.500,INK,0)+P(f"M{x-9.500} 54 Q{x} 41 {x+9.500} 54Z","#959caf",.1)+l(f"M{x-9} 53.500 H{x+9}",3.6) for x in(34,66))+l("M50 68 V71 M42 73 Q46 77 50 72 Q55 78 61 71",3),50,55,1,25,
 h=l("M27 57 Q34 46 41 57 M59 57 Q66 46 73 57",4)+l("M50 68 V70",3)+P("M41 71 Q50 75 59 71 Q58 83 50 83 Q42 83 41 71Z","#5c1023",2.800)+EL(50,79.500,5,2.800,"#ff6f86",0),
 s="".join(EL(x,55,7.500,8,"#d9f27a",2.8)+EL(x,56,4.600,5.800,INK,0)+f'<circle cx="{x+1.600}" cy="53.500" r="1.900" fill="#fff"/>' for x in(34,66))+l("M25 45 L39 41 M75 45 L61 41",3)+l("M50 68 V70 M43 77 Q50 70 57 77",3)+tear(73,61))
# --- papai noel: warm-hearted
g2="".join(f'<path d="M{x-7.5} 56 H{x+7.5} Q{x+7} 64 {x} 64 Q{x-7} 64 {x-7.5} 56Z" fill="#e8f6ff" fill-opacity=".55" stroke="#c98a12" stroke-width="2" stroke-linejoin="round"/>' for x in(38.5,61.5))+l("M46 56.500 Q50 54.500 54 56.500",2,"#c98a12")+l("M31 56 L22 53 M69 56 L78 53",1.8,"#c98a12")
brow=lambda a,b:P(f"M30 {a} Q37 {a-6} 45 {b} Q45 {b+3} 41 {b+2} Q36 {b} 31 {a+3} Q29 {a+2} 30 {a}Z","snow",2)+P(f"M70 {a} Q63 {a-6} 55 {b} Q55 {b+3} 59 {b+2} Q64 {b} 69 {a+3} Q71 {a+2} 70 {a}Z","snow",2)
add("papaiNoel",EL(50,56,33,30,"skin")+P("M15 52 Q9 78 25 90 Q33 98 42 95 Q50 100 58 95 Q67 98 75 90 Q91 78 85 52 Q80 67 66 67 Q50 71 34 67 Q20 67 15 52Z","snow")+l("M27 80 Q30 87 36 88 M73 80 Q70 87 64 88 M50 89 Q51 93 54 94",2.4,"#8fabc9",'opacity=".8"')+P("M17 34 Q26 3 60 4 Q82 6 92 28 L82 33Z","redd")+gl("M32 25 Q38 13 52 11")+P("M12 36 Q12 28 22 28 H78 Q88 28 88 36 Q88 44 78 43 H22 Q12 44 12 36Z","snow")+EL(90,30,7.5,7.5,"snow"),
 eye(39,51,3.600,4.200)+eye(61,51,3.600,4.200)+brow(45,44)+g2+cheeks(31,69,61.500,.85)+P("M42 74 Q50 84 58 74Z","#7a1f33",2.4),50,56,.8,24,
 h=l("M33 53.500 Q39 46.500 45 53.500 M55 53.500 Q61 46.500 67 53.500",3.4)+brow(44,43)+g2+cheeks(31,69,61.500,.85)+P("M39 73 Q50 77 61 73 Q59 88 50 88 Q41 88 39 73Z","#5c1023",2.6)+EL(50,83.500,5.500,3,"#ff6f86",0),
 s=eye(39,51.500,3.600,4.200,(0,1))+eye(61,51.500,3.600,4.200,(0,1))+brow(45,44)+g2+l("M44 81 Q50 75 56 81",3)+tear(71,55),
 top=P("M50 68 Q43 61 33 64 Q25 70 34 74 Q44 75 50 70 Q56 75 66 74 Q75 70 67 64 Q57 61 50 68Z","snow",3)+EL(50,62,5.4,4.2,"#ef7a6d",2.6)+EL(48.500,60.700,1.600,1.100,"#ffffff",0))
# --- vinho: tipsy
add("vinho",P("M40 8 H60 V28 Q60 34 67 39 Q79 47 79 61 V86 Q79 95 70 95 H30 Q21 95 21 86 V61 Q21 47 33 39 Q40 34 40 28Z","wine")+P("M39 6 Q39 3 43 3 H57 Q61 3 61 6 V22 H39Z","redd",3.6)+l("M40 16.500 H60",2.4)+gl("M28 63 Q28 50 38 44.500",4.6,.5)+gl("M46 7.500 V12",2.6,.6)+f'<path d="M23.500 53 Q50 48 76.500 53 V86 Q50 91 23.500 86Z" fill="#fff3d6" stroke="{INK}" stroke-width="3"/>'+l("M29 56 Q50 52.500 71 56 M28.500 82.500 Q50 86.500 71.500 82.500",1.6,"#c2486c"),
 l("M34 66 Q39.500 71.500 45 66",3.4)+l("M33 61 Q39 59.500 45 62",3)+eye(61,68,4.4,5,(-1,1))+l("M55.500 60 Q61 57 66.500 60",2.8)+l("M43 76.500 Q46 73.500 50 76.500 T58 75.500",3.2)+EL(32.500,74.500,5,3.4,"#ff7f8f",0)+EL(67.500,74.500,5,3.4,"#ff7f8f",0)+f'<circle cx="80" cy="34" r="4" fill="#f3a8c4" stroke="{INK}" stroke-width="2.200"/><circle cx="87" cy="22" r="5.500" fill="#f3a8c4" stroke="{INK}" stroke-width="2.200"/><circle cx="85.500" cy="20.500" r="1.400" fill="#fff"/>',50,68,.72,24)
# --- macaco: hungry, with his pot
add("macaco",EL(12,50,10.5,11.5,"mon")+EL(12.5,50.500,5,6,"tan",0)+EL(79,46,10.5,11.5,"mon")+EL(78.500,46.500,5,6,"tan",0)+EL(46,54,33,32,"mon")+l("M38 23 Q42 11 48 21 Q52 11 57 23",4)+gl("M22.500 42 Q26 34 33 30.500",4,.45)+P("M46 41 Q35 30 24 39 Q14 53 27 69 Q36 81 46 81 Q56 81 65 69 Q78 53 68 39 Q57 30 46 41Z","tan",2.8),
 eye(36,51,5,6,(1.600,2.200))+eye(57,51,5,6,(1.600,2.200))+l("M30 41 Q36 37 41 41 M52 41 Q57 37 63 41",3)+l("M44 59 h.1 M49 59 h.1",2.6)+P("M32 64 Q44 70 56 65 Q53 77 43 76 Q34 75 32 64Z","#ffffff",2.6)+l("M34 69.500 Q44 74 54 70",1.300)+P("M34.500 72 Q32.500 77 35.500 78.500 Q38.500 77 36.500 72.500Z","#8fdcff",1.6),42.500,52,.84,17,
 top=l("M72 62 Q67 56 72 51 Q77 46 72 40",5.600)+l("M88 62 Q83 56 88 51 Q93 46 88 40",5.600)+l("M72 62 Q67 56 72 51 Q77 46 72 40 M88 62 Q83 56 88 51 Q93 46 88 40",2.8,"#fff")+P("M60 71 H99 V87 Q99 97 89 97 H70 Q60 97 60 87Z","met")+P("M57 68 Q57 64 62 64 H97 Q102 64 102 68 Q102 73 97 73 H62 Q57 73 57 68Z","met",3.6)+gl("M67 80 V88",3.6,.8))
# --- rena: startled, bright nose
an="M34 34 Q30 20 24 6 M30 24 Q22 21 15 15 M27 15 Q32 10 36 5 M66 34 Q70 20 76 6 M70 24 Q78 21 85 15 M73 15 Q68 10 64 5"
nose=EL(50,65,8,6.4,"#4a2a18",3)+EL(47.500,62.800,2.400,1.500,"#ffffff",0)  # brown on purpose, never red
add("rena",l(an,9.4)+l(an,4.6,"#e8c48f")+EL(13,43,11.500,7,"reno",4,-24)+EL(87,43,11.500,7,"reno",4,24)+EL(14,43.500,6,3.200,"#f0b9a0",0,-24)+EL(86,43.500,6,3.200,"#f0b9a0",0,24)+EL(50,59,33,32,"reno")+gl("M24 52 Q26 41 36 35")+EL(50,73,21,15,"#f0d5ae",0),
 EL(36,50,8,9,"#ffffff",3)+EL(64,50,8,9,"#ffffff",3)+EL(37,50.500,3.600,4.200,INK,0)+EL(63,50.500,3.600,4.200,INK,0)+f'<circle cx="38.200" cy="48.800" r="1.300" fill="#fff"/><circle cx="64.200" cy="48.800" r="1.300" fill="#fff"/>'+l("M29 37 Q35 33 41 36 M71 37 Q65 33 59 36",3)+EL(50,81.500,4.200,4.600,"#5c1023",2.4),50,50,.94,26,
 h=l("M29 53 Q36 42 43 53 M57 53 Q64 42 71 53",4)+P("M41 77 Q50 80 59 77 Q58 88 50 88 Q42 88 41 77Z","#5c1023",2.6)+EL(50,84.500,4.800,2.600,"#ff6f86",0),
 s=eye(36,51,5,6,(0,1))+eye(64,51,5,6,(0,1))+l("M27 42 L40 37.500 M73 42 L60 37.500",3.4)+l("M43 83.500 Q50 77.500 57 83.500",3)+tear(73,56),top=nose)
# --- duende: up to something
add("duende",P("M18 54 Q6 50 1 36 Q15 36 24 45Z","skin")+P("M82 54 Q94 50 99 36 Q85 36 76 45Z","skin")+P("M22 77 L28 96 L40 86 L50 98 L60 86 L72 96 L78 77Z","redd")+"".join(EL(x,y,2.800,2.800,"gold",1.800) for x,y in((28,95),(50,96.500),(72,95)))+EL(50,60,33,30,"skin")+P("M18 40 Q28 3 62 2 Q82 8 88 26 Q78 22 80 40Z","grn")+gl("M31 30 Q36 14 52 9")+EL(88,29,6,6,"gold",3.4)+P("M13 42 Q13 34 23 34 H77 Q87 34 87 42 Q87 49 77 48 H23 Q13 49 13 42Z","redd"),
 l("M29 53 L43 58 M71 53 L57 58",4)+eye(38,62,4.400,4.600,(1,0))+eye(62,62,4.400,4.600,(1,0))+P("M34 72 Q50 80 66 70 Q63 86 49 86 Q37 85 34 72Z","#ffffff",2.8)+l("M35.500 77 Q50 84 64 75.500 M43 75.500 V83 M50 76.500 V85.500 M57 75 V83.500",1.300)+cheeks(28.500,71.500,65),50,63,.88,21)
# --- boneco de neve: goofy
add("bonecoDeNeve",EL(50,57,34,33,"snow")+gl("M23 55 Q24 42 34 35",4.4,1)+P("M20 78 Q50 93 80 78 L83 87 Q50 102 17 87Z","redd")+P("M64 87 L69 99 L82 95 L74 83Z","redd")+l("M34 88 V90.500 M50 90.500 V93 M70.500 92 L75.500 90.500",2.4,"#ffd23f")+P("M34 25 V7 Q34 2 39 2 H61 Q66 2 66 7 V25Z","#3b3650")+'<rect x="36" y="16.500" width="28" height="7" fill="#e0403f"/>'+gl("M40 7 V13",3,.4)+P("M25 28 Q25 24 30 24 H70 Q75 24 75 28 Q75 32 70 32 H30 Q25 32 25 28Z","#3b3650"),
 eye(37,48,5,5.6)+eye(63,48,5,5.6)+l("M30 40 Q36 37 42 40 M58 40 Q64 37 70 40",2.6)+"".join(EL(x,y,2.1,2.1,INK,0) for x,y in((33,67),(38,72),(62,72),(67,68.5)))+P("M43 70 Q50 73.500 57 70 V75 Q57 79 50 79 Q43 79 43 75Z","#5c1023",2.4)+P("M46 72 H54 V76.500 H50 H46Z","#ffffff",1.500)+cheeks(27,73,59),50,51,.9,25,
 h=l("M31 49 Q37 41 43 49 M57 49 Q63 41 69 49",3.6)+cheeks(27,73,58)+P("M41 68 Q50 71 59 68 Q58 79 50 79 Q42 79 41 68Z","#5c1023",2.6)+P("M46.500 69.700 H53.500 V73 H46.500Z","#ffffff",1.200)+EL(50,76.300,4.500,1.700,"#ff6f86",0),
 s=eye(37,49,4.400,5.200,(0,1))+eye(63,49,4.400,5.200,(0,1))+l("M29 42.500 L40 38.500 M71 42.500 L60 38.500",3)+l("M43 76 Q50 69 57 76",3)+tear(75.500,53),
 top=P("M48 57.500 Q50 54.500 54 56.500 L69 61.500 L53 64 Q47 62 48 57.500Z","#ff9331",2.8)+l("M56.500 59 L56 61 M61 60.500 L60.500 62",1.500,"#c25f12"))
# --- presente: can't keep a secret
add("presente",P("M49 21 Q28 -2 18 8 Q12 21 49 24Z","gold")+P("M51 21 Q72 -2 82 8 Q88 21 51 24Z","gold")+l("M25 12 Q34 13 44 20 M75 12 Q66 13 56 20",2.6,"#a86a00",'opacity=".6"')+P("M17 40 H83 V89 Q83 95 77 95 H23 Q17 95 17 89Z","gift")+"".join(EL(x,y,2.6,2.6,"#ffffff",0).replace("/>",' opacity=".45"/>') for x,y in((25,49),(75,49),(24,88),(76,88),(24,69),(76,69)))+P("M45 40 H55 V95 H45Z","gold",3)+P("M11 27 Q11 22 16 22 H84 Q89 22 89 27 V37 Q89 41 84 41 H16 Q11 41 11 37Z","gift")+P("M45 22 H55 V41 H45Z","gold",3)+EL(50,22,6,5.4,"gold",3)+gl("M18 29 V33",3.6,.6)+EL(50,67,25,19,"#8fd0ff",0),
 EL(39,62,7,8,"#ffffff",3)+EL(61,62,7,8,"#ffffff",3)+EL(39.500,63,4.600,5.400,INK,0)+EL(60.500,63,4.600,5.400,INK,0)+"".join(f'<circle cx="{x}" cy="60.500" r="1.900" fill="#fff"/><circle cx="{x-2.500}" cy="65.500" r="1" fill="#fff"/>' for x in(41.500,62.500))+l("M31 50.500 Q38 46.500 44 50 M56 50 Q62 46.500 69 50.500",3)+l("M41 76.500 Q43.500 73.500 46 76.500 Q50 80 54 76.500 Q56.500 73.500 59 76.500",3.2)+cheeks(29,71,73),50,65,.86,22)
ORDER="coxinha paoDeQueijo brigadeiro abacaxi padre chinelo coco picole cocozinho cimento miguelangelo cachorro gato papaiNoel vinho macaco rena duende bonecoDeNeve presente".split()

if __name__=="__main__":
    import json,re
    def mini(x): return re.sub(r"(\d\.\d+?)0+(?=\D)",r"\1",x).replace('stroke-linejoin="round" stroke-linecap="round"','class="r"')
    lab={"coxinha":"Coxinha","paoDeQueijo":"Pão de queijo","brigadeiro":"Brigadeiro","abacaxi":"Abacaxi","padre":"Padre do balão","chinelo":"Chinelo","coco":"Coco","picole":"Picolé","cocozinho":"Cocozinho","cimento":"Saco de cimento","miguelangelo":"Miguelângelo","cachorro":"Cachorrinho","gato":"Gatinho","papaiNoel":"Papai Noel","vinho":"Vinho","macaco":"Macaquinho","rena":"Rena","duende":"Duende","bonecoDeNeve":"Boneco de neve","presente":"Presente"}
    defs=DEFS.replace("<defs>","").replace("</defs>","")+MORE
    out="// Generated by app/art/characters.py (run: python3 characters.py > ../src/ui/characters.ts). Do not edit by hand.\n// Each character: the body once, three faces (n = its own personality, h = happy, s = sad) and what goes over the face.\n"
    out+="export interface Character { label: string; base: string; n: string; h: string; s: string; top: string }\n"
    out+="export const CHARACTER_DEFS = "+json.dumps(mini(defs))+"\n"
    out+="export const CHARACTERS: Record<string, Character> = "+json.dumps({k:dict(label=lab[k],**{q:mini(C[k][q]) for q in("base","n","h","s","top")}) for k in ORDER},ensure_ascii=False,indent=1)+"\n"
    print(out,end="")
