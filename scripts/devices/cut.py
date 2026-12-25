import sys, json, numpy as np; from PIL import Image; from scipy import ndimage as nd
# cut.py <final width> names: takes the colour from inside the shape, so no edge is mixed with the background
W=int(sys.argv[1])
for n in sys.argv[2:]:
    c=np.array(Image.open(f"out/{n}-c.png").convert("RGB")); m=Image.open(f"out/{n}-m.png").getchannel("A")
    a=np.array(m.resize((c.shape[1],c.shape[0]),Image.BOX)); solid=nd.binary_erosion(a>=250,iterations=1)
    ix=nd.distance_transform_edt(~solid,return_distances=False,return_indices=True); c=c[ix[0],ix[1]]
    j=json.load(open(f"out/{n}.json")); H=round(W*j["h"]/j["w"]); s=j["screen"]
    rgb=Image.fromarray(c).resize((W,H),Image.LANCZOS); al=m.resize((W,H),Image.LANCZOS); rgb.putalpha(al)
    rgb.save(f"out/{n}.webp",quality=86,method=6,alpha_quality=95); rgb.save(f"out/{n}.png")
    import os; print(n,W,H,os.path.getsize(f"out/{n}.webp")//1024,"KB")
