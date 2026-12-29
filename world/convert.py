"""Offline build utility. The distributed game does not need Python."""
from pathlib import Path
import json,sys,hashlib
import numpy as np
out=Path(__file__).resolve().parent
def verify(path,digest):
 with open(path,'rb') as f:
  if hashlib.file_digest(f,'sha256').hexdigest()!=digest:raise ValueError('Unexpected file '+path)
if sys.argv[1]=='model':
 import onnx
 from onnx import numpy_helper as nh
 verify(sys.argv[2],'fb59cbb9c2b6118b47d74105dad9532151945fc00d02462767c58456534f9f35')
 m=onnx.load(sys.argv[2])
 # Recenter signed patch projection and zero point together for ORT U8 x U8.
 for t in m.graph.initializer:
  if t.name in ('visual.conv1.weight_quantized','visual.conv1.weight_zero_point'):
   t.CopyFrom(nh.from_array((nh.to_array(t).astype('int16')+128).astype('uint8'),t.name))
 onnx.save(m,out/'vision.onnx')
else:
 verify(sys.argv[2],'4648928b006f85d83d28e5a27074ca9363465d82e778d708b369c5eaf54b8ef5')
 verify(sys.argv[3],'c72442de7b0cb7fcb55ab7ca08099d0f42fbd6769efe16ca64c1daa7a8b87db2')
 arr=np.load(sys.argv[3],mmap_mode='r')
 seen=set();indices=[]
 with open(out/'plants.tsv','w') as f:
  for i,(tax,common) in enumerate(json.load(open(sys.argv[2]))):
   if tax[0]!='Plantae' or not all(tax[5:]):continue
   name=' '.join(tax[5:]).strip()
   if name.casefold() in seen:continue
   seen.add(name.casefold());indices.append(i)
   print(*[v.replace('\t',' ').replace('\n',' ') for v in [name,tax[4],common]],sep='\t',file=f)
 print('Names:',len(indices),flush=True)
 # Block transpose the original feature-major file.
 v=np.empty((len(indices),768),'float32')
 for j in range(0,768,16):v[:,j:j+16]=arr[j:j+16,indices].T
 valid=np.isfinite(v).all(axis=1)&(np.max(np.abs(v),axis=1)>0)
 lines=(out/'plants.tsv').read_text().split('\n')
 print('Skipped unusable vectors:',sum(~valid),[lines[i] for i in np.flatnonzero(~valid)[:5]],flush=True)
 (out/'plants.tsv').write_text(''.join(lines[i]+'\n' for i in np.flatnonzero(valid)))
 with open(out/'plants.i8','wb') as f:
  for j in range(0,len(indices),8192):
   batch=v[j:j+8192][valid[j:j+8192]];scale=np.abs(batch).max(1,keepdims=True)
   assert np.isfinite(scale).all() and (scale>0).all()
   np.rint(batch*(127/scale)).astype('int8').tofile(f)
 (out/'manual.tsv').write_text(''.join(lines[i]+'\n' for i in np.flatnonzero(~valid)))
