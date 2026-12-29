"""Update the 3.1 native shell: inset the actual WebView parent and prepare the
checksum-verified worldwide scanner weights on the existing worker executor."""
import argparse, pathlib, subprocess, tempfile, zipfile
from pathlib import Path

def replace_once(text, old, new):
    assert text.count(old)==1, f"Expected exactly one patch anchor: {old[:80]}"
    return text.replace(old,new,1)

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--base',required=True,type=Path)
    p.add_argument('--apktool',required=True,type=Path)
    p.add_argument('--dex',required=True,type=Path)
    a=p.parse_args()
    with tempfile.TemporaryDirectory(prefix="plantifier-ui-") as tmp:
        root=Path(tmp);shell=root/'shell.apk';decoded=root/'src';out=root/'rebuilt.apk'
        with zipfile.ZipFile(a.base) as src,zipfile.ZipFile(shell,'w') as dst:
            for i in src.infolist():
                if not i.filename.startswith(('assets/','lib/','META-INF/')):
                    dst.writestr(i,src.read(i))
        subprocess.run(['java','-jar',str(a.apktool.resolve()),'d','-r','-f',str(shell),'-o',str(decoded)],check=True)
        folder=decoded/'smali/io/pollen/grove5'
        activity=folder/'MainActivity.smali';text=activity.read_text()
        old='''    iget-object p1, p0, Lio/pollen/grove5/MainActivity;->web:Landroid/webkit/WebView;

    new-instance v0, Lio/pollen/grove5/MainActivity$$ExternalSyntheticLambda0;

    invoke-direct {v0}, Lio/pollen/grove5/MainActivity$$ExternalSyntheticLambda0;-><init>()V

    invoke-virtual {p1, v0}, Landroid/webkit/WebView;->setOnApplyWindowInsetsListener(Landroid/view/View$OnApplyWindowInsetsListener;)V'''
        new='''    invoke-virtual {p0}, Lio/pollen/grove5/MainActivity;->getWindow()Landroid/view/Window;
    move-result-object p1
    const/4 v0, 0x0
    invoke-virtual {p1,v0}, Landroid/view/Window;->setDecorFitsSystemWindows(Z)V

    # Apply padding to the actual layout container, not WebView's HTML viewport.
    const v0, 0x1020002
    invoke-virtual {p0,v0}, Lio/pollen/grove5/MainActivity;->findViewById(I)Landroid/view/View;
    move-result-object p1
    new-instance v0, Lio/pollen/grove5/MainActivity$$ExternalSyntheticLambda0;
    invoke-direct {v0}, Lio/pollen/grove5/MainActivity$$ExternalSyntheticLambda0;-><init>()V
    invoke-virtual {p1,v0}, Landroid/view/View;->setOnApplyWindowInsetsListener(Landroid/view/View$OnApplyWindowInsetsListener;)V
    invoke-virtual {p1}, Landroid/view/View;->requestApplyInsets()V'''
        text=replace_once(text,old,new)
        text=replace_once(text,'''    invoke-virtual {p0, v1, v2, v3, v0}, Landroid/view/View;->setPadding(IIII)V

    return-object p1''','''    invoke-virtual {p0, v1, v2, v3, v0}, Landroid/view/View;->setPadding(IIII)V
    sget-object v0, Landroid/view/WindowInsets;->CONSUMED:Landroid/view/WindowInsets;
    return-object v0''')
        activity.write_text(text)
        engine=folder/'PlantEngine.smali';text=engine.read_text()
        text+='''
.method public prepare()Lorg/json/JSONObject;
    .locals 3
    # Existing model() validates size and SHA-256, and downloads atomically.
    # Avoid starting an expensive inference session until the scanner needs it.
    invoke-direct {p0}, Lio/pollen/grove5/PlantEngine;->model()Ljava/io/File;
    move-result-object v0
    new-instance v0, Lorg/json/JSONObject;
    invoke-direct {v0}, Lorg/json/JSONObject;-><init>()V
    const-string v1, "ready"
    const/4 v2, 0x1
    invoke-virtual {v0,v1,v2}, Lorg/json/JSONObject;->put(Ljava/lang/String;Z)Lorg/json/JSONObject;
    move-result-object v0
    return-object v0
.end method
'''
        engine.write_text(text)
        bridge=folder/'MainActivity$Bridge.smali';text=bridge.read_text()
        text=replace_once(text,'''    :try_start_0
    const-string v2, "names"''','''    :try_start_0
    const-string v2, "prepare"
    invoke-virtual {p1,v2}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v2
    if-eqz v2, :not_prepare
    iget-object p1, p0, Lio/pollen/grove5/MainActivity$Bridge;->this$0:Lio/pollen/grove5/MainActivity;
    invoke-static {p1}, Lio/pollen/grove5/MainActivity;->access$1(Lio/pollen/grove5/MainActivity;)Lio/pollen/grove5/PlantEngine;
    move-result-object p1
    invoke-virtual {p1}, Lio/pollen/grove5/PlantEngine;->prepare()Lorg/json/JSONObject;
    move-result-object p1
    goto/16 :goto_2
    :not_prepare
    const-string v2, "names"''')
        bridge.write_text(text)
        subprocess.run(['java','-jar',str(a.apktool.resolve()),'b',str(decoded),'-o',str(out)],check=True)
        with zipfile.ZipFile(out) as z:a.dex.write_bytes(z.read('classes.dex'))
if __name__=='__main__':main()
