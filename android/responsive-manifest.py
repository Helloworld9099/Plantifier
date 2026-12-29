"""Brand the existing app and let Android follow device orientation.

Patch only the Android binary XML manifest string pool and exact application
label/activity orientation attributes. Preserve the installed package, existing
component names, permissions, resources, and native code.
"""
import struct

def patch_responsive(data: bytes) -> bytes:
    u16=lambda b,o:struct.unpack_from("<H",b,o)[0]
    u32=lambda b,o:struct.unpack_from("<I",b,o)[0]
    chunks=[];off=8;strings=[];brand_index=-1;labels=0;activities=0
    while off<len(data):
        typ,h,n=struct.unpack_from("<HHI",data,off)
        if n<8 or off+n>len(data):raise ValueError("Invalid manifest chunk")
        chunk=bytearray(data[off:off+n])
        if typ==1:
            count,styles,flags,start,style_start=struct.unpack_from("<IIIII",chunk,8)
            if h!=28 or styles or style_start or flags:raise ValueError("Unexpected string pool encoding")
            offsets=[u32(chunk,h+4*i) for i in range(count)]
            for q in offsets:
                q+=start;length=u16(chunk,q)
                if length&0x8000:raise ValueError("Unexpected long string")
                strings.append(bytes(chunk[q+2:q+2+length*2]).decode("utf-16le"))
            if "Plantifier" in strings:
                brand_index=strings.index("Plantifier")
            else:
                brand_index=len(strings);strings.append("Plantifier")
                payload=bytearray(chunk[start:]);offsets.append(len(payload))
                brand="Plantifier".encode("utf-16le")
                payload+=struct.pack("<H",len(brand)//2)+brand+b"\0\0"
                payload+=bytes((-len(payload))%4)
                new_start=h+len(offsets)*4
                chunk=bytearray(struct.pack("<HHIIIIII",1,h,new_start+len(payload),len(offsets),0,0,new_start,0))
                chunk+=struct.pack("<"+"I"*len(offsets),*offsets)+payload
        elif typ==0x102:
            tag=strings[u32(chunk,20)]
            start=16+u16(chunk,24);stride=u16(chunk,26);count=u16(chunk,28)
            if stride!=20:raise ValueError("Unexpected attribute stride")
            if tag=="application":
                for j in range(count):
                    attr=start+j*stride
                    if strings[u32(chunk,attr+4)]=="label":
                        if chunk[attr+15]!=3:raise ValueError("Application label is not a literal")
                        struct.pack_into("<I",chunk,attr+8,brand_index)
                        struct.pack_into("<I",chunk,attr+16,brand_index)
                        labels+=1
            if tag=="activity":
                attrs=[start+j*stride for j in range(count)]
                if not any(strings[u32(chunk,a+4)]=="name" and strings[u32(chunk,a+16)].endswith(".MainActivity") for a in attrs):
                    raise ValueError("Unexpected activity")
                for a in attrs:
                    if strings[u32(chunk,a+4)]=="screenOrientation":
                        # SCREEN_ORIENTATION_UNSPECIFIED: system follows device.
                        struct.pack_into("<I",chunk,a+8,0xffffffff)
                        chunk[a+15]=0x10
                        struct.pack_into("<I",chunk,a+16,0xffffffff)
                        activities+=1
        chunks.append(bytes(chunk));off+=n
    if labels!=1:raise ValueError("Application label did not match exactly once")
    if activities>1:raise ValueError("More than one activity orientation")
    result=b"".join(chunks)
    return struct.pack("<HHI",3,8,8+len(result))+result
