import zipfile,struct,zlib,hashlib
with zipfile.ZipFile('Pollen-2.3-Android.apk') as old,zipfile.ZipFile('new.apk','w') as new:
 for info in old.infolist():
  k=info.filename
  if k.startswith("META-INF/"):continue
  data=old.read(k)
  if k=='assets/index.html':data=open('dist/index.html','rb').read()
  if k=='AndroidManifest.xml':
   for a,b in [('io.pollen.garden','io.pollen.grove4'),('Pollen','Bloom4'),('2.3','2.7')]:
    data=data.replace(a.encode('utf-16le'),b.encode('utf-16le'))
  if k=='classes.dex':
   for c in ['/', '.', '-']:
    data=data.replace(('io'+c+'pollen'+c+'garden').encode(),('io'+c+'pollen'+c+'grove4').encode())
   data=data[:12]+hashlib.sha1(data[32:]).digest()+data[32:]
   data=data[:8]+struct.pack('<I',zlib.adler32(data[12:]))+data[12:]
  new.writestr(k,data,compress_type=info.compress_type,compresslevel=2 if info.compress_type==8 else None)
