"""Add an app-private atomic garden store to the existing signed APK shell.
Only the updated DEX is emitted: pack.py retains every other original resource."""
import argparse, pathlib, subprocess, tempfile, zipfile
from pathlib import Path

METHODS=r'''
.method private gardenFile()Landroid/util/AtomicFile;
    .locals 3
    iget-object v0, p0, Lio/pollen/grove5/MainActivity$Bridge;->this$0:Lio/pollen/grove5/MainActivity;
    invoke-virtual {v0}, Landroid/content/Context;->getFilesDir()Ljava/io/File;
    move-result-object v0
    new-instance v1, Ljava/io/File;
    const-string v2, "garden-autosave.json"
    invoke-direct {v1,v0,v2}, Ljava/io/File;-><init>(Ljava/io/File;Ljava/lang/String;)V
    new-instance v0, Landroid/util/AtomicFile;
    invoke-direct {v0,v1}, Landroid/util/AtomicFile;-><init>(Ljava/io/File;)V
    return-object v0
.end method

.method public declared-synchronized loadGarden()Ljava/lang/String;
    .locals 4
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    invoke-direct {p0}, Lio/pollen/grove5/MainActivity$Bridge;->gardenFile()Landroid/util/AtomicFile;
    move-result-object v0
    :try_start_read
    invoke-virtual {v0}, Landroid/util/AtomicFile;->readFully()[B
    move-result-object v1
    array-length v2, v1
    if-eqz v2, :bad
    new-instance v2, Ljava/lang/String;
    const-string v3, "UTF-8"
    invoke-direct {v2,v1,v3}, Ljava/lang/String;-><init>([BLjava/lang/String;)V
    return-object v2
    :try_end_read
    .catch Ljava/io/FileNotFoundException; {:try_start_read .. :try_end_read} :missing
    .catch Ljava/lang/Exception; {:try_start_read .. :try_end_read} :error
    :missing
    move-exception v1
    invoke-virtual {v0}, Landroid/util/AtomicFile;->getBaseFile()Ljava/io/File;
    move-result-object v1
    invoke-virtual {v1}, Ljava/io/File;->exists()Z
    move-result v2
    if-nez v2, :bad
    # If an old AtomicFile backup still exists, treat this as a read failure.
    new-instance v2, Ljava/io/File;
    new-instance v3, Ljava/lang/StringBuilder;
    invoke-direct {v3}, Ljava/lang/StringBuilder;-><init>()V
    invoke-virtual {v1}, Ljava/io/File;->getPath()Ljava/lang/String;
    move-result-object v1
    invoke-virtual {v3,v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    const-string v1, ".bak"
    invoke-virtual {v3,v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    invoke-virtual {v3}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v1
    invoke-direct {v2,v1}, Ljava/io/File;-><init>(Ljava/lang/String;)V
    invoke-virtual {v2}, Ljava/io/File;->exists()Z
    move-result v1
    if-nez v1, :bad
    const-string v1, ""
    return-object v1
    :error
    move-exception v1
    :bad
    const-string v1, "!Garden file unreadable"
    return-object v1
.end method

.method public declared-synchronized saveGarden(Ljava/lang/String;)Z
    .locals 6
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    const/4 v0, 0x0
    invoke-direct {p0}, Lio/pollen/grove5/MainActivity$Bridge;->gardenFile()Landroid/util/AtomicFile;
    move-result-object v1
    const/4 v2, 0x0
    :try_start_write
    const-string v3, "UTF-8"
    invoke-virtual {p1,v3}, Ljava/lang/String;->getBytes(Ljava/lang/String;)[B
    move-result-object v3
    invoke-virtual {v1}, Landroid/util/AtomicFile;->startWrite()Ljava/io/FileOutputStream;
    move-result-object v2
    invoke-virtual {v2,v3}, Ljava/io/FileOutputStream;->write([B)V
    invoke-virtual {v2}, Ljava/io/FileOutputStream;->getFD()Ljava/io/FileDescriptor;
    move-result-object v4
    invoke-virtual {v4}, Ljava/io/FileDescriptor;->sync()V
    invoke-virtual {v1,v2}, Landroid/util/AtomicFile;->finishWrite(Ljava/io/FileOutputStream;)V
    const/4 v2, 0x0
    # AtomicFile logs some rename failures rather than throwing; verify bytes.
    invoke-virtual {v1}, Landroid/util/AtomicFile;->readFully()[B
    move-result-object v4
    invoke-static {v3,v4}, Ljava/util/Arrays;->equals([B[B)Z
    move-result v0
    return v0
    :try_end_write
    .catch Ljava/lang/Exception; {:try_start_write .. :try_end_write} :failed
    :failed
    move-exception v5
    if-eqz v2, :done
    invoke-virtual {v1,v2}, Landroid/util/AtomicFile;->failWrite(Ljava/io/FileOutputStream;)V
    :done
    return v0
.end method
'''
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--base',required=True,type=Path)
    p.add_argument('--apktool',required=True,type=Path)
    p.add_argument('--dex',required=True,type=Path)
    a=p.parse_args()
    with tempfile.TemporaryDirectory(prefix="plantifier-autosave-") as tmp:
        root=Path(tmp)
        shell=root/'shell.apk';decoded=root/'src';out=root/'rebuilt.apk'
        with zipfile.ZipFile(a.base) as src,zipfile.ZipFile(shell,'w') as dst:
            for i in src.infolist():
                if not i.filename.startswith(('assets/','lib/','META-INF/')):
                    dst.writestr(i,src.read(i))
        subprocess.run(['java','-jar',str(a.apktool.resolve()),'d','-r','-f',str(shell),'-o',str(decoded)],check=True)
        bridge=decoded/'smali/io/pollen/grove5/MainActivity$Bridge.smali'
        text=bridge.read_text()
        assert 'loadGarden()' not in text
        bridge.write_text(text+METHODS)
        subprocess.run(['java','-jar',str(a.apktool.resolve()),'b',str(decoded),'-o',str(out)],check=True)
        with zipfile.ZipFile(out) as z:
            dex=z.read('classes.dex')
            assert all(s in dex for s in (b'loadGarden',b'saveGarden',b'garden-autosave.json',b'Landroid/util/AtomicFile;',b'onPermissionRequest'))
            a.dex.write_bytes(dex)
if __name__=="__main__":main()
