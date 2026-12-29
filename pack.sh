set -e
npm run build
python pack.py
android-15/zipalign -f -P 16 4 new.apk aligned.apk
if [ ! -f signing.p12 ];then openssl rand -hex 24 > .pass; keytool -genkeypair -keystore signing.p12 -storepass:file .pass -alias pollen -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Pollen Android test";fi
out=/mnt/data/Pollen-2.7-Discovery.apk
android-15/apksigner sign --ks signing.p12 --ks-pass file:.pass --out "$out" aligned.apk
android-15/apksigner verify --verbose "$out"
android-15/aapt dump badging "$out"|head -13
