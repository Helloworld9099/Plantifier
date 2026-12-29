"""Repack the authorized Pollen 2.7 Android shell with the current web build."""
import argparse
import hashlib
import struct
import zipfile
import zlib
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument('--base',default='Pollen-2.7-Discovery.apk')
parser.add_argument('--output',default='unsigned.apk')
parser.add_argument('--old-package',default='io.pollen.grove4')
parser.add_argument('--package',default='io.pollen.grove5')
parser.add_argument('--old-label',default='Bloom4')
parser.add_argument('--label',default='Bloom5')
parser.add_argument('--old-version',default='2.7')
parser.add_argument('--version',default='2.8')
parser.add_argument('--version-code',type=int,default=28)
parser.add_argument('--responsive-brand', action='store_true', help='Set Plantifier label and follow device orientation')
parser.add_argument('--landscape', action='store_true', help='Set sensorLandscape on the exact 3.2 activity')
parser.add_argument('--dex',type=Path,help='Optional compiled replacement DEX')
args=parser.parse_args()
if Path(args.base).resolve()==Path(args.output).resolve():
    parser.error("Output must differ from the base APK")

def same_width(data,old,new,encoding):
    old,new=old.encode(encoding),new.encode(encoding)
    if len(old)!=len(new):
        raise ValueError("In-place binary Android string replacement requires equal width")
    return data.replace(old,new)

def update_version_code(data, version):
    """Find the typed integer versionCode attribute in binary Android XML."""
    buf=bytearray(data)
    u16=lambda off:struct.unpack_from('<H',buf,off)[0]
    u32=lambda off:struct.unpack_from('<I',buf,off)[0]
    off=8
    strings=[]
    while off<len(buf):
        typ,header,size=struct.unpack_from('<HHI',buf,off)
        if size<8:
            raise ValueError("Invalid AXML chunk")
        if typ==1:
            count,flags,start=u32(off+8),u32(off+16),u32(off+20)
            for i in range(count):
                q=off+start+u32(off+header+4*i)
                if flags&256:
                    n=buf[q];q+=1
                    if n&128:q+=1
                    n=buf[q];q+=1
                    if n&128:
                        n=((n&127)<<8)|buf[q];q+=1
                    strings.append(bytes(buf[q:q+n]).decode())
                else:
                    n=u16(q);q+=2
                    if n&0x8000:
                        n=((n&0x7fff)<<16)|u16(q);q+=2
                    strings.append(bytes(buf[q:q+2*n]).decode('utf-16le'))
        elif typ==0x0102 and strings[u32(off+20)]=='manifest':
            attrs=off+16+u16(off+24)
            stride,count=u16(off+26),u16(off+28)
            for i in range(count):
                p=attrs+i*stride
                if strings[u32(p+4)]=='versionCode':
                    assert buf[p+15]==0x10
                    struct.pack_into('<I',buf,p+16,version)
                    return bytes(buf)
        off+=size
    raise ValueError("Manifest versionCode not found")

html=Path('dist/index.html').read_bytes()
with zipfile.ZipFile(args.base) as old, zipfile.ZipFile(args.output,'w') as new:
    assert 'assets/index.html' in old.namelist()
    for info in old.infolist():
        k=info.filename
        if k.startswith("META-INF/"):
            continue
        data=old.read(info)
        if k=='assets/index.html':
            data=html
        elif k=='AndroidManifest.xml':
            assert args.old_package.encode('utf-16le') in data
            for a,b in [(args.old_package,args.package),(args.old_label,args.label),(args.old_version,args.version)]:
                data=same_width(data,a,b,'utf-16le')
            data=update_version_code(data,args.version_code)
            if args.landscape:
                import runpy
                data=runpy.run_path('android/landscape-manifest.py')['patch_orientation'](data)
            if args.responsive_brand:
                import runpy
                data=runpy.run_path('android/responsive-manifest.py')['patch_responsive'](data)
        elif k=='classes.dex':
            if args.dex: data=args.dex.read_bytes()
            for sep in ['/', '.', '-']:
                data=same_width(data,args.old_package.replace('.',sep),args.package.replace('.',sep),'utf-8')
            data=data[:12]+hashlib.sha1(data[32:]).digest()+data[32:]
            data=data[:8]+struct.pack('<I',zlib.adler32(data[12:]))+data[12:]
        dest=zipfile.ZipInfo(k,info.date_time)
        dest.compress_type=info.compress_type
        dest.external_attr=info.external_attr
        dest.create_system=info.create_system
        # APK stored entries must start at a four-byte boundary. For directly
        # mapped native libraries, align at 16 KiB. The supplied libraries are
        # compressed, but the data-entry validation below covers both cases.
        if dest.compress_type==zipfile.ZIP_STORED and not k.endswith('/'):
            alignment=16384 if k.startswith('lib/') and k.endswith('.so') else 4
            offset=new.fp.tell()+30+len(k.encode('utf-8'))
            if offset % alignment:
                padding=(-(offset+4))%alignment
                dest.extra=struct.pack('<HH',0xd935,padding)+bytes(padding)
        new.writestr(dest,data,compresslevel=2 if info.compress_type==zipfile.ZIP_DEFLATED else None)
with zipfile.ZipFile(args.output) as z,open(args.output,'rb') as raw:
    assert z.read('assets/index.html')==html
    assert args.package.encode('utf-16le') in z.read('AndroidManifest.xml')
    for info in z.infolist():
        if info.compress_type!=zipfile.ZIP_STORED or info.is_dir():
            continue
        raw.seek(info.header_offset+26)
        name_len,extra_len=struct.unpack('<HH',raw.read(4))
        alignment=16384 if info.filename.startswith('lib/') and info.filename.endswith('.so') else 4
        assert (info.header_offset+30+name_len+extra_len)%alignment==0,info.filename
