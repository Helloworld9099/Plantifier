"""Patch the user's existing Pollen native shell for secure WebView live camera.
Requires apktool 2.9+ and the authorized 2.8 APK. Does not include model data.
"""
import argparse
import shutil
import subprocess
import tempfile
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ACTIVITY = r'''
# Plantifier live-scanner camera permission.
.method requestScannerPermission(Landroid/webkit/PermissionRequest;)V
    .locals 4
    const-string v0, "android.permission.CAMERA"
    invoke-virtual {p0, v0}, Lio/pollen/grove5/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v1
    if-nez v1, :ask
    const/4 v1, 0x1
    new-array v1, v1, [Ljava/lang/String;
    const/4 v2, 0x0
    const-string v3, "android.webkit.resource.VIDEO_CAPTURE"
    aput-object v3, v1, v2
    invoke-virtual {p1, v1}, Landroid/webkit/PermissionRequest;->grant([Ljava/lang/String;)V
    return-void
    :ask
    iget-object v1, p0, Lio/pollen/grove5/MainActivity;->scannerPermission:Landroid/webkit/PermissionRequest;
    if-eqz v1, :store
    invoke-virtual {p1}, Landroid/webkit/PermissionRequest;->deny()V
    return-void
    :store
    iput-object p1, p0, Lio/pollen/grove5/MainActivity;->scannerPermission:Landroid/webkit/PermissionRequest;
    const/4 v1, 0x1
    new-array v1, v1, [Ljava/lang/String;
    const/4 v2, 0x0
    aput-object v0, v1, v2
    const/16 v2, 0x4d
    invoke-virtual {p0, v1, v2}, Lio/pollen/grove5/MainActivity;->requestPermissions([Ljava/lang/String;I)V
    return-void
.end method

.method cancelScannerPermission(Landroid/webkit/PermissionRequest;)V
    .locals 2
    iget-object v0, p0, Lio/pollen/grove5/MainActivity;->scannerPermission:Landroid/webkit/PermissionRequest;
    if-ne v0, p1, :done
    const/4 v1, 0x0
    iput-object v1, p0, Lio/pollen/grove5/MainActivity;->scannerPermission:Landroid/webkit/PermissionRequest;
    :done
    return-void
.end method

.method public onRequestPermissionsResult(I[Ljava/lang/String;[I)V
    .locals 4
    invoke-super {p0,p1,p2,p3}, Landroid/app/Activity;->onRequestPermissionsResult(I[Ljava/lang/String;[I)V
    const/16 v0, 0x4d
    if-ne p1, v0, :done
    iget-object v0, p0, Lio/pollen/grove5/MainActivity;->scannerPermission:Landroid/webkit/PermissionRequest;
    const/4 v1, 0x0
    iput-object v1, p0, Lio/pollen/grove5/MainActivity;->scannerPermission:Landroid/webkit/PermissionRequest;
    if-eqz v0, :done
    array-length v2, p3
    if-eqz v2, :deny
    const/4 v2, 0x0
    aget v3, p3, v2
    if-nez v3, :deny
    const/4 v3, 0x1
    new-array v3, v3, [Ljava/lang/String;
    const-string v1, "android.webkit.resource.VIDEO_CAPTURE"
    aput-object v1, v3, v2
    invoke-virtual {v0,v3}, Landroid/webkit/PermissionRequest;->grant([Ljava/lang/String;)V
    goto :done
    :deny
    invoke-virtual {v0}, Landroid/webkit/PermissionRequest;->deny()V
    :done
    return-void
.end method

.method public onPause()V
    .locals 3
    invoke-super {p0}, Landroid/app/Activity;->onPause()V
    # The system permission dialog itself may pause the activity.
    iget-object v0, p0, Lio/pollen/grove5/MainActivity;->scannerPermission:Landroid/webkit/PermissionRequest;
    if-nez v0, :done
    iget-object v0, p0, Lio/pollen/grove5/MainActivity;->web:Landroid/webkit/WebView;
    if-eqz v0, :done
    const-string v1, "window.pollenScannerBackground?.()"
    const/4 v2, 0x0
    invoke-virtual {v0,v1,v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
    :done
    return-void
.end method

.method public onStop()V
    .locals 3
    invoke-super {p0}, Landroid/app/Activity;->onStop()V
    iget-object v0, p0, Lio/pollen/grove5/MainActivity;->web:Landroid/webkit/WebView;
    if-eqz v0, :done
    const-string v1, "window.pollenScannerBackground?.()"
    const/4 v2, 0x0
    invoke-virtual {v0,v1,v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
    :done
    return-void
.end method
'''
CHROME = r'''
# Only this app's secure local origin may request rear video; never grant audio.
.method public onPermissionRequest(Landroid/webkit/PermissionRequest;)V
    .locals 5
    invoke-virtual {p1}, Landroid/webkit/PermissionRequest;->getOrigin()Landroid/net/Uri;
    move-result-object v0
    if-eqz v0, :deny
    invoke-virtual {v0}, Landroid/net/Uri;->getScheme()Ljava/lang/String;
    move-result-object v1
    const-string v2, "https"
    invoke-virtual {v2,v1}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v1
    if-eqz v1, :deny
    invoke-virtual {v0}, Landroid/net/Uri;->getHost()Ljava/lang/String;
    move-result-object v1
    const-string v2, "pollen.local"
    invoke-virtual {v2,v1}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v1
    if-eqz v1, :deny
    invoke-virtual {v0}, Landroid/net/Uri;->getPort()I
    move-result v1
    const/4 v2, -0x1
    if-eq v1,v2,:port_ok
    const/16 v2, 0x1bb
    if-ne v1,v2,:deny
    :port_ok
    invoke-virtual {p1}, Landroid/webkit/PermissionRequest;->getResources()[Ljava/lang/String;
    move-result-object v0
    array-length v1,v0
    const/4 v2,0x0
    :loop
    if-ge v2,v1,:deny
    aget-object v3,v0,v2
    const-string v4,"android.webkit.resource.VIDEO_CAPTURE"
    invoke-virtual {v4,v3},Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v3
    if-nez v3,:grant
    add-int/lit8 v2,v2,0x1
    goto :loop
    :grant
    iget-object v0,p0,Lio/pollen/grove5/MainActivity$2;->this$0:Lio/pollen/grove5/MainActivity;
    invoke-virtual {v0,p1},Lio/pollen/grove5/MainActivity;->requestScannerPermission(Landroid/webkit/PermissionRequest;)V
    return-void
    :deny
    invoke-virtual {p1},Landroid/webkit/PermissionRequest;->deny()V
    return-void
.end method

.method public onPermissionRequestCanceled(Landroid/webkit/PermissionRequest;)V
    .locals 1
    iget-object v0,p0,Lio/pollen/grove5/MainActivity$2;->this$0:Lio/pollen/grove5/MainActivity;
    invoke-virtual {v0,p1},Lio/pollen/grove5/MainActivity;->cancelScannerPermission(Landroid/webkit/PermissionRequest;)V
    return-void
.end method
'''
def patch(decoded:Path):
    manifest=decoded/'AndroidManifest.xml'
    # Preserve resource package handling by apktool; its renameManifestPackage is grove5.
    text=manifest.read_text()
    if 'android.permission.CAMERA' not in text:
        text=text.replace('<uses-permission android:name="android.permission.INTERNET"/>',
            '<uses-permission android:name="android.permission.INTERNET"/>\n    <uses-permission android:name="android.permission.CAMERA"/>')
    assert 'android.permission.CAMERA' in text
    # Apktool retains the original resource package io.pollen.garden while
    # AAPT renames the APK manifest package. Relative component names would
    # otherwise resolve to the wrong package, so use the actual DEX names.
    text=text.replace('android:name=".MainActivity"','android:name="io.pollen.grove5.MainActivity"')
    text=text.replace('android:name=".CameraProvider"','android:name="io.pollen.grove5.CameraProvider"')
    assert 'android:name="io.pollen.grove5.MainActivity"' in text
    assert 'android:name="io.pollen.grove5.CameraProvider"' in text
    manifest.write_text(text)
    yml=decoded/'apktool.yml'
    s=yml.read_text().replace('versionCode: 28','versionCode: 29').replace('versionName: 2.8','versionName: 2.9')
    assert 'versionCode: 29' in s
    yml.write_text(s)
    root=decoded/'smali/io/pollen/grove5'
    activity=root/'MainActivity.smali'
    s=activity.read_text()
    assert 'onRequestPermissionsResult(' not in s and 'onPause()' not in s and 'onStop()' not in s
    # Insert field before the first method (within field declarations).
    first=s.index('.method ')
    s=s[:first]+'.field private scannerPermission:Landroid/webkit/PermissionRequest;\n\n'+s[first:]
    activity.write_text(s+ACTIVITY)
    chrome=root/'MainActivity$2.smali'
    s=chrome.read_text()
    assert 'onPermissionRequest(' not in s
    chrome.write_text(s+CHROME)

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--base',required=True,type=Path)
    p.add_argument('--apktool',required=True,type=Path)
    p.add_argument('--out',required=True,type=Path)
    p.add_argument('--web',default=Path('dist/index.html'),type=Path)
    a=p.parse_args()
    with tempfile.TemporaryDirectory(prefix='plantifier-native-') as tmp:
        root=Path(tmp);shell=root/'shell.apk';decoded=root/'decoded';rebuilt=root/'rebuilt.apk'
        with zipfile.ZipFile(a.base) as src,zipfile.ZipFile(shell,'w') as dst:
            for i in src.infolist():
                if not i.filename.startswith(('assets/','lib/','META-INF/')):
                    dst.writestr(i,src.read(i))
        subprocess.run(['java','-jar',str(a.apktool.resolve()),'d','-f',str(shell),'-o',str(decoded)],check=True)
        patch(decoded)
        subprocess.run(['java','-jar',str(a.apktool.resolve()),'b',str(decoded),'-o',str(rebuilt)],check=True)
        # Preserve the exact original model/index/native libraries. Only the
        # compiled shell and web asset change. Align every stored ZIP entry.
        import struct
        with zipfile.ZipFile(a.base) as src,zipfile.ZipFile(rebuilt) as shellzip,zipfile.ZipFile(a.out,'w') as out:
            def add(name,data,info):
                z=zipfile.ZipInfo(name,info.date_time)
                z.compress_type=info.compress_type;z.external_attr=info.external_attr;z.create_system=info.create_system
                if z.compress_type==zipfile.ZIP_STORED and not name.endswith('/'):
                    alignment=16384 if name.startswith('lib/') and name.endswith('.so') else 4
                    offset=out.fp.tell()+30+len(name.encode())
                    if offset%alignment:
                        pad=(-(offset+4))%alignment;z.extra=struct.pack('<HH',0xd935,pad)+bytes(pad)
                out.writestr(z,data,compresslevel=2 if z.compress_type==zipfile.ZIP_DEFLATED else None)
            for i in shellzip.infolist():
                if not i.filename.startswith(('assets/','lib/','META-INF/')):add(i.filename,shellzip.read(i),i)
            for i in src.infolist():
                if i.filename.startswith(('assets/','lib/')):
                    add(i.filename,a.web.read_bytes() if i.filename=='assets/index.html' else src.read(i),i)
        with zipfile.ZipFile(a.out) as z:
            assert z.read('assets/index.html')==a.web.read_bytes()
            manifest=z.read('AndroidManifest.xml')
            # AAPT may encode its pool as UTF-8 or UTF-16LE.
            def contains(value):
                return value.encode() in manifest or value.encode('utf-16le') in manifest
            for value in ('io.pollen.grove5.MainActivity','io.pollen.grove5.CameraProvider','android.permission.CAMERA'):
                assert contains(value),f"Invalid rebuilt manifest: {value}"
            dex=z.read('classes.dex')
            assert b'Lio/pollen/grove5/MainActivity;' in dex and b'onPermissionRequest' in dex
if __name__=='__main__':main()
