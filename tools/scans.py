"""Builds the surface set from photo-scanned CC0 materials (Poly Haven and ambientCG, through the zuujis-cc0 mirror).
Each entry: game name -> (scan, metres per repeat, brightness reference, options). Output is the same pair the shader reads:
<name>_c.webp = sRGB colour with cavity shading, <name>_n.webp = normal x, normal y, roughness. 1K for headsets, 2K in tex/hi for desktops."""
import numpy as np,sys,os,json,subprocess,io
from PIL import Image
from scipy.ndimage import gaussian_filter as gf,zoom
here=os.path.dirname(os.path.abspath(__file__));OUT=here+'/../assets/tex';HI=OUT+'/hi';CC=os.environ.get('CC0','./cc0')
IDX={}
for t in json.load(open(CC+'/idx_all.json')).values():
    for r,p,u in t: IDX[p]=r
REF=json.load(open(here+'/tex_ref.json'))
M={ # structure
'concrete':('dirty_concrete',3,'concrete'),'concrete2':('concrete_slab_wall_02',3,'concrete'),'boardform':('Concrete044A',2.6,'concrete'),'spall':('Concrete042B',2.6,'concrete'),'crumble':('Concrete044C',2.6,'concrete'),'smoothcon':('concrete_wall_009',3,'concrete'),
'hangar':('hangar_concrete_floor',3,.10),'garage':('garage_floor',3.4,'concrete'),'wornfloor':('worn_concrete_floor',3,.12),'crackfloor':('cracked_concrete',2.6,.14),'greenpaint':('painted_concrete',2.6,.09),
'brick':('Bricks097',2,'brick'),'brickred':('castle_brick_02_red',2.2,'brick'),'brickpatch':('red_brick_plaster_patch_02',2.4,.16),'brickpaint':('painted_brick',2.4,.16),'whitebrick':('PaintedBricks004',2,.42),
'plaster':('white_plaster_02',2.6,'plaster'),'plasterclean':('Plaster001',2.4,.55),'plasterpeel':('PaintedPlaster015',2.6,.42),'plasterruin':('PaintedPlaster016',2.6,.30),'mould':('worn_mossy_plasterwall',2.8,.20),'yellowplaster':('yellow_plaster',2.8,.30),'peelpaint':('peeling_painted_wall',2.6,.16),'decrepit':('decrepit_wallpaper',2.6,.13),'blueplaster':('blue_plaster_weathered',2.8,.20),
'siding':('WoodSiding009',2.4,'siding'),'plankwall':('weathered_plank_siding',2.4,.10),'bluewood':('blue_painted_planks',2.2,.13),
'rust':('Metal041C',2.4,'rust',dict(me=.5)),'rust2':('rusty_metal_04',2.4,.09),'metal':('PaintedMetal012',2.4,'metal'),'steel':('MetalPlates013',2.8,.13),'tread':('metal_plate',1.4,.10),'corrugated':('CorrugatedSteel007B',2.4,.22),'container':('container_side',2.6,.08),'greenmetal':('green_metal_rust',2.6,.06),'shutter':('painted_metal_shutter',2.2,.28),'rustgrid':('rusty_metal_grid',2.4,.16),
'officecarpet':('Carpet012',1.2,'officecarpet'),'checkcarpet':('Carpet006',2.4,.06),'redcarpet':('Carpet013',1.4,.10),
'woodfloor':('wood_floor_worn',2.2,'woodfloor'),'parquet':('WoodFloor057',2,.16),'darkfloor':('WoodFloor043',2.2,.09),'planks':('weathered_brown_planks',2.2,'planks'),'rawfloor':('raw_wooden_floor_01',2.2,.19),'panel':('wooden_panels',2.6,'panel'),'oldplank':('worn_planks',2.2,.12),
'pooltile':('Tiles036',1.8,'pooltile'),'bluetile':('Tiles020',1.7,'bluetile'),'greentile':('Tiles023',1.6,'greentile'),'subway':('Tiles010',1.7,.50),'greensubway':('Tiles032',1.7,.08),'mosaic':('Tiles019',1.6,.10),'hextile':('Tiles072',1.6,.05),'dirtytile':('Tiles018',2.2,.20),'terrazzo':('Terrazzo005',2,.45),'darkterrazzo':('Terrazzo003',2,.06),'lino':('old_linoleum_flooring_01',2,.18),'checker':('Tiles012',2,'checker'),
'marble':('Marble012',2.6,'marble'),'darkmarble':('Marble016',2.6,.05),'greenmarble':('Marble009',2.6,.04),
'stoneblock':('Bricks076C',2.6,'stoneblock'),'sandstone':('large_sandstone_blocks_01',2.8,.22),'castle':('castle_wall_varriation',2.8,.13),'cobble':('cobblestone_floor_08',2.2,'cobble'),'cobblefan':('PavingStones048',2.4,.09),'slab':('PavingStones083',2.6,.22),
'rock':('Rock030',3,'rock'),'darkrock':('Rock037',3.2,.05),'redrock':('Rock029',3.4,.18),'mossrock':('Rock063',3,.13),'moon':('moon_04',4,'moon'),'whiterock':('Rock026',3.2,.42),
'dirt':('forrest_ground_01',2.4,'dirt'),'mud':('brown_mud_03',2.4,.05),'leaves':('forest_leaves_03',2.4,.07),'autumn':('forest_leaves_04',2.4,.13),'crackedmud':('mud_cracked_dry_03',2.6,.24),'gravel':('Gravel022',2,.14),'grass':('Grass004',1.8,'grass'),'deadgrass':('withered_grass',2.2,.17),'rockyground':('rocks_ground_02',2.8,.12),
'sand':('Ground097',2.8,'sand'),'wetsand':('coast_sand_01',2.6,.14),'snow':('Snow010A',2.8,'snow'),'packsnow':('snow_floor',2.4,.42),'ice':('Ice003',3.4,'ice'),
'asphalt':('asphalt_02',3,'asphalt'),'oldasphalt':('Asphalt021',3,.09),'ash':('burned_ground_01',2.8,'ash'),
'facade':('Facade018A',11,'facade'),'facade2':('Facade020A',11,.05),'shingle':('roof_slates_03',2.4,'shingle'),'rooftile':('clay_roof_tiles_02',2.4,.12),
'hedge':('Moss002',1.4,'hedge'),'bark':('bark_brown_02',1.2,'bark'),'palebark':('Bark007',1.2,.35),'redbark':('Bark012',1.2,.17),
'fabric':('Fabric062',.6,'fabric'),'leather':('fabric_leather_02',1.1,.085),'plastic':('Plastic018A',1.4,'plastic'),'cardboard':('Cardboard003',1.2,.30),'foil':('Foil001',1.2,.3),'thatch':('reed_roof_04',2.2,.16),
}
DESK2K='concrete concrete2 boardform spall crumble brick brickred brickpatch plaster plasterpeel plasterruin mould yellowplaster decrepit wallpaper carpet ceiling officecarpet hotelwall hotelcarpet woodfloor parquet planks panel pooltile bluetile checker marble stoneblock sandstone castle cobble rock darkrock dirt leaves grass sand snow asphalt metal rust steel garage hangar scifi neon siding'.split()
def lin(a): return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def srgb(a): a=np.clip(a,0,1);return np.where(a<=.0031308,a*12.92,1.055*a**(1/2.4)-.055)
def get(path,repo):
    f=CC+'/raw/'+path.split('/')[-1]
    if not os.path.exists(f) or os.path.getsize(f)<2000:
        r=subprocess.run(['curl','-sfL','--retry','4','-m','120','-o',f,f'https://raw.githubusercontent.com/zuujis-cc0/{repo}/main/{path}'])
        if r.returncode:
            if os.path.exists(f):os.remove(f)
            return None
    return np.asarray(Image.open(f).convert('RGB'),np.float32)/255
def scan(a,res='2k'):
    r=IDX[a]
    if r.startswith('poly'):
        c=get(f'{a}/{res}/{a}_diff_{res}.jpg',r);n=get(f'{a}/{res}/{a}_nor_gl_{res}.jpg',r);m=get(f'{a}/{res}/{a}_arm_{res}.jpg',r)
        if c is None:c=get(f'{a}/{res}/{a}_col_{res}.jpg',r)
        if c is None:
            for k in('col_1','col_01','col_02','diffuse','color'):
                c=get(f'{a}/{res}/{a}_{k}_{res}.jpg',r)
                if c is not None:break
        ro=m[...,1] if m is not None else get(f'{a}/{res}/{a}_rough_{res}.jpg',r)[...,0];ao=m[...,0] if m is not None else np.ones_like(ro)
    else:
        R=res.upper();b=f'{a}/{R}-JPG/{a}_{R}-JPG_';c=get(b+'Color.jpg',r);n=get(b+'NormalGL.jpg',r);ro=get(b+'Roughness.jpg',r);ro=ro[...,0] if ro is not None else np.full(c.shape[:2],.6);x=get(b+'AmbientOcclusion.jpg',r);ao=x[...,0] if x is not None else np.ones(c.shape[:2])
    s=2048
    f=lambda x:np.asarray(Image.fromarray((np.clip(x,0,1)*255).astype('uint8')).resize((s,s),Image.LANCZOS),np.float32)/255 if x.shape[:2]!=(s,s) else x
    return f(c),f(n),f(ro),f(ao)
def write(name,c,n,ro,lum=None,ao=None,sat=1.):
    """c in linear light"""
    if ao is not None:c=c*(.35+.65*ao)[...,None]
    if sat!=1:g=c.mean(-1,keepdims=True);c=g+(c-g)*sat
    if lum:
        L=(c@np.array([.2126,.7152,.0722])).mean();k=lum/L
        c=c*k if k<=1 else 1-(1-np.clip(c,0,1))**k if lum>.3 else c*k
    im=Image.fromarray((srgb(c)*255+.5).astype('uint8'));m=np.stack([n[...,0],n[...,1],ro],-1);nm=Image.fromarray((np.clip(m,0,1)*255+.5).astype('uint8'))
    im.resize((1024,1024),Image.LANCZOS).save(f'{OUT}/{name}_c.webp',quality=84,method=5);nm.resize((1024,1024),Image.LANCZOS).save(f'{OUT}/{name}_n.webp',quality=82,method=5,use_sharp_yuv=True)
    if name in DESK2K:os.makedirs(HI,exist_ok=True);im.save(f'{HI}/{name}_c.webp',quality=80,method=5);nm.save(f'{HI}/{name}_n.webp',quality=78,method=5,use_sharp_yuv=True)
    print(name,flush=True)
def build(name):
    a,sc,ref,*o=M[name];c,n,ro,ao=scan(a);write(name,lin(c),n,ro,REF[ref] if isinstance(ref,str) else ref,ao)
if __name__=='__main__':
    for k in(sys.argv[1:] or M):
        try:build(k)
        except Exception as e:print('FAILED',k,M[k][0],repr(e)[:120],flush=True)
