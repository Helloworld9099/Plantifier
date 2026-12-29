"""Add sensorLandscape to the verified 3.2 shell's one MainActivity.
Keep all original strings, resources, permissions and manifest attributes."""
import struct
def patch_orientation(data: bytes) -> bytes:
    u16=lambda b,o:struct.unpack_from("<H",b,o)[0]
    u32=lambda b,o:struct.unpack_from("<I",b,o)[0]
    chunks=[]; off=8
    strings=[]; resource_ids=[]; name_index=-1; ns_index=-1
    while off<len(data):
        typ,h,n=struct.unpack_from("<HHI",data,off)
        if n<8 or off+n>len(data):raise ValueError("Invalid manifest chunk")
        chunk=bytearray(data[off:off+n])
        if typ==1:
            count,styles,flags,start,style_start=struct.unpack_from("<IIIII",chunk,8)
            if h!=28 or styles or style_start or flags:raise ValueError("Unexpected Android string pool encoding")
            offsets=[u32(chunk,h+4*i) for i in range(count)]
            for q in offsets:
                q+=start;length=u16(chunk,q)
                if length&0x8000:raise ValueError("Unexpected long string")
                strings.append(bytes(chunk[q+2:q+2+length*2]).decode("utf-16le"))
            ns_index=strings.index("http://schemas.android.com/apk/res/android")
            if "screenOrientation" in strings:raise ValueError("Existing orientation string; inspect before changing")
            name_index=len(strings); strings.append("screenOrientation")
            payload=bytearray(chunk[start:])
            offsets.append(len(payload))
            name="screenOrientation".encode("utf-16le")
            payload+=struct.pack("<H",len(name)//2)+name+b"\0\0"
            payload+=bytes((-len(payload))%4)
            new_start=h+len(offsets)*4
            chunk=bytearray(struct.pack("<HHIIIIII",1,h,new_start+len(payload),len(offsets),0,0,new_start,0))
            chunk+=struct.pack("<"+"I"*len(offsets),*offsets)+payload
        elif typ==0x180:
            resource_ids=list(struct.unpack_from("<"+"I"*((n-h)//4),chunk,h))
            assert name_index>=len(resource_ids)
            resource_ids+= [0]*(name_index-len(resource_ids))+[0x0101001e]
            chunk=bytearray(struct.pack("<HHI",typ,h,h+4*len(resource_ids))+struct.pack("<"+"I"*len(resource_ids),*resource_ids))
        elif typ==0x102 and strings[u32(chunk,20)]=="activity":
            start=16+u16(chunk,24); stride=u16(chunk,26); count=u16(chunk,28)
            if stride!=20:raise ValueError("Unexpected activity attribute stride")
            attrs=[bytes(chunk[start+j*stride:start+(j+1)*stride]) for j in range(count)]
            if not any(strings[u32(a,4)]=="name" and strings[u32(a,16)]=="io.pollen.grove5.MainActivity" for a in attrs):
                raise ValueError("Unexpected activity; refusing broad patch")
            if any(strings[u32(a,4)]=="screenOrientation" for a in attrs):raise ValueError("Orientation already present")
            attrs.append(struct.pack("<IIIHBBI",ns_index,name_index,0xffffffff,8,0,0x10,6))
            attrs.sort(key=lambda a:resource_ids[u32(a,4)] if u32(a,4)<len(resource_ids) else 0)
            chunk=chunk[:start]+b"".join(attrs)+chunk[start+stride*count:]
            struct.pack_into("<I",chunk,4,len(chunk));struct.pack_into("<H",chunk,28,count+1)
        chunks.append(bytes(chunk));off+=n
    result=b"".join(chunks)
    return struct.pack("<HHI",3,8,8+len(result))+result
