from pathlib import Path
import re,json,base64,hashlib,shutil,io
from PIL import Image
root=Path(__file__).resolve().parent.parent
out=root/'dist-universal'
if out.exists(): shutil.rmtree(out)
out.mkdir()
source=(root/'site/index.html').read_text(encoding='utf-8')
(out/'index.html').write_text(source,encoding='utf-8')
shutil.copy(root/'site/browser.js',out/'browser.js')
shutil.copy(root/'site/startup.js',out/'startup.js')
vendor=out/'vendor';vendor.mkdir()
deps=root/'web-deps/node_modules'
for name in ['pdf.mjs','pdf.worker.mjs']: shutil.copy(deps/'pdfjs-dist/legacy/build'/name,vendor/name)
shutil.copy(deps/'fflate/umd/index.js',vendor/'fflate.js')
for lib in ['pdfjs-dist','fflate']:
 p=deps/lib/'LICENSE'
 if p.exists(): shutil.copy(p,vendor/(lib+'-LICENSE.txt'))
logo=re.search(r"const LOGO='data:image/png;base64,([^']+)'",source)
assert logo
img=Image.open(io.BytesIO(base64.b64decode(logo.group(1)))).convert('RGBA')
for n in [192,512]:
 canvas=Image.new('RGBA',(n,n),'white')
 scaled=img.copy();scaled.thumbnail((int(n*.84),int(n*.84)),Image.Resampling.LANCZOS)
 canvas.alpha_composite(scaled,((n-scaled.width)//2,(n-scaled.height)//2))
 canvas.convert('RGB').save(out/f'icon-{n}.png')
manifest={"id":"./","name":"آمالنا | Amalona Universal","short_name":"آمالنا","lang":"ar","dir":"rtl","start_url":"./","scope":"./","display":"standalone","background_color":"#eff1f5","theme_color":"#a91d63","icons":[{"src":f"./icon-{n}.png","sizes":f"{n}x{n}","type":"image/png","purpose":"any"} for n in [192,512]]}
(out/'manifest.webmanifest').write_text(json.dumps(manifest,ensure_ascii=False),encoding='utf-8')
(out/'.nojekyll').touch()
assets=sorted('./'+p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file())
digest=hashlib.sha256(b''.join((out/a[2:]).read_bytes() for a in assets)).hexdigest()[:16]
sw=(root/'site/sw-template.js').read_text().replace('__CACHE__','amalona-universal-'+digest).replace('__ASSETS__',json.dumps(assets))
(out/'sw.js').write_text(sw,encoding='utf-8')
print(f'PWA generated: {len(assets)} files, cache {digest}')
