#!/usr/bin/env python3
"""Run against a disposable checkout of Android, after assembling the reviewed V7 HTML.
No Firebase config is generated. A CI compile-only APK has no live connection.
"""
import json, pathlib, re, shutil, sys
if len(sys.argv) not in (3,4):
    raise SystemExit("usage: prepare-stage.py ANDROID_ROOT BUILT_V7_HTML [PUBLIC_ANDROID_CONFIG_JSON]")
android=pathlib.Path(sys.argv[1]).resolve()
html=pathlib.Path(sys.argv[2]).resolve()
root=pathlib.Path(__file__).resolve().parent
config_path=pathlib.Path(sys.argv[3]).resolve() if len(sys.argv)==4 else None
def patch(p, pairs):
    s=p.read_text()
    for old,new in pairs:
        if s.count(old)!=1: raise ValueError(f"unexpected Android baseline: {p.name}: {old[:70]}")
        s=s.replace(old,new,1)
    p.write_text(s)
cfg=None
if config_path:
    cfg=json.loads(config_path.read_text())
    allowed={"projectId","appId","apiKey","messagingSenderId","webClientId"}
    if not isinstance(cfg,dict) or set(cfg)!=allowed or not all(isinstance(x,str) for x in cfg.values()):
        raise ValueError("only public Android configuration fields are allowed")
    project=cfg["projectId"];number=cfg["messagingSenderId"]
    if not re.fullmatch(r"amalona-v7-test-[a-z0-9][a-z0-9-]{2,12}",project) or project.endswith("-") or not re.fullmatch(r"[0-9]{5,20}",number) or not re.fullmatch(r"1:"+number+r":android:[a-f0-9]+",cfg["appId"]) or not re.fullmatch(r"AIza[A-Za-z0-9_-]{30,55}",cfg["apiKey"]) or not re.fullmatch(number+r"-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com",cfg["webClientId"]):
        raise ValueError("isolated staging config required; production forbidden")
java=android/"app/src/main/java/org/amalona/app"
assets=android/"app/src/main/assets"
gradle=android/"app/build.gradle"
manifest=android/"app/src/main/AndroidManifest.xml"
patch(gradle,[("applicationId 'org.amalona.app'","applicationId 'org.amalona.app.v7stage'"),("versionCode 60592","versionCode 70001"),("versionName '6.5.92'","versionName '7.0.0-stage'"),("implementation 'com.google.firebase:firebase-firestore'","""implementation 'com.google.firebase:firebase-firestore'
    implementation 'com.google.firebase:firebase-functions'
    implementation 'com.google.firebase:firebase-appcheck-playintegrity'
    implementation 'com.google.firebase:firebase-messaging'
    implementation 'androidx.credentials:credentials:1.3.0'
    implementation 'androidx.credentials:credentials-play-services-auth:1.3.0'
    implementation 'com.google.android.libraries.identity.googleid:googleid:1.1.1'""")])
patch(manifest,[('<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES"/>','<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>'),('android:label="آمالنا"','android:label="آمالنا V7 سحابة اختبار"'),('android:supportsRtl="true">','android:supportsRtl="true">\n        <meta-data android:name="firebase_messaging_auto_init_enabled" android:value="false"/>')])
patch(java/"MainActivity.java",[
    ("private InstitutionalCloud cloud;","private InstitutionalCloud cloud;\n    private V7StageNative v7Cloud;"),
    ("updater=new AmalonaUpdater(this);","updater=null; // Staging never installs production updates."),
    ("cloud=new InstitutionalCloud(this,web,workspaceId);","cloud=null; // Never instantiate the V6 production project.\n        v7Cloud=V7StageNative.create(this,web,workspaceId);"),
    ('web.addJavascriptInterface(cloud,"AmalonaCloud");web.loadUrl(START);','if(v7Cloud!=null)web.addJavascriptInterface(v7Cloud,"AmalonaV7Native");web.loadUrl(START);'),
    ('@Override protected void onDestroy(){','@Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){super.onRequestPermissionsResult(request,permissions,results);if(v7Cloud!=null)v7Cloud.onPermissionResult(request,results);}\n    @Override protected void onDestroy(){if(v7Cloud!=null){web.removeJavascriptInterface("AmalonaV7Native");v7Cloud.close();}'),
    ('@JavascriptInterface public void openFirebaseUsage(){runOnUiThread(()->{try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://console.firebase.google.com/project/amalona-3c58f/usage")));}catch(Exception e){message("تعذر فتح لوحة Firebase الرسمية");}});}', '@JavascriptInterface public void openFirebaseUsage(){message("استخدم لوحة مشروع الاختبار المستقل فقط.");}')
])
shutil.copyfile(root/"V7StageNative.java",java/"V7StageNative.java")
s=html.read_text()
old="const cloud663supported=!access705fault&&!access705local()&&!!window.AmalonaCloud;"
if s.count(old)!=1 or "AmalonaV7TenantSession" not in s: raise ValueError("expected reviewed V7 candidate")
s=s.replace(old,"const cloud663supported=false; // no V6 service in staging")
s=s.replace("</head>","<script>window.AmalonaV7StageMode=true;</script></head>",1)
# Place after the main classic script; not inside a template string.
pos=s.rfind("</body>")
if pos<0: raise ValueError("missing main body")
native=(root/"native-adapter.js").read_text()
if "</script" in native.lower(): raise ValueError("native adapter script contains closing tag")
s=s[:pos]+"<script>\n"+native+"\n</script>"+s[pos:]
(assets/"index.html").write_text(s)
path=assets/"v7-stage-config.json"
if cfg:path.write_text(json.dumps(cfg,separators=(",",":")))
elif path.exists():raise ValueError("unexpected staging configuration in compile-only checkout")
print("Isolated Android staging source assembled. "+("Public staging config supplied; real device validation required." if cfg else "Compile-only, no cloud configuration."))
