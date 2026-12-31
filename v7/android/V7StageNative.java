package org.amalona.app;

import android.app.Activity;
import android.os.CancellationSignal;
import android.os.Build;
import android.content.pm.PackageManager;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.credentials.*;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.core.content.ContextCompat;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.appcheck.FirebaseAppCheck;
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory;
import com.google.firebase.auth.*;
import com.google.firebase.firestore.*;
import com.google.firebase.functions.FirebaseFunctions;
import com.google.firebase.functions.FirebaseFunctionsException;
import com.google.firebase.messaging.FirebaseMessaging;
import org.json.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** Isolated Android staging bridge. Never returns credentials or tokens to JavaScript. */
final class V7StageNative {
 private static Set<String> values(String... items){return Collections.unmodifiableSet(new HashSet<>(Arrays.asList(items)));}
 private static final Set<String> COLLECTIONS=values("families","areas","research","campaigns","distributions","stock","stockMovements","vouchers","financialBalances","legacyCashRegisters","legacyCampaigns","legacyDistributions","legacyStaff","workTasks","myTasks","areaTasks","messages","notifications");
 private static final Set<String> ACTIONS=values("v7CreateInstitution","v7RequestMembership","v7DecideMembership","v7GetInstitutionScope","v7AssignMemberArea","v7SaveRecord","v7OperationalCommand","v7SendMessage","v7MarkMessageRead","v7StartFamilyMigration","v7AppendFamilyMigration","v7ListFamilyMigrations","v7BeginFamilyActivation","v7ActivateFamilyBatch","v7BeginFamilyRollback","v7RollbackFamilyBatch","v7BeginMigrationPurge","v7PurgeMigrationBatch");
 private final Activity activity;private final WebView web;private final FirebaseApp app;private final FirebaseAuth auth;private final FirebaseFirestore db;private final FirebaseFunctions functions;private final String clientId,workspace;
 private final ExecutorService worker=Executors.newSingleThreadExecutor();private volatile boolean closed=false;private final AtomicLong generation=new AtomicLong();private CancellationSignal cancellation;
 private final FirebaseMessaging messaging;private final SharedPreferences pushPreferences;private final ConcurrentHashMap<String,ListenerRegistration> subscriptions=new ConcurrentHashMap<>();
 private String permissionRequest; static final int PUSH_PERMISSION=713;
 static V7StageNative create(Activity a,WebView w,String workspace) {
  // Only a separately packaged staging APK can install this bridge.
  if(!"org.amalona.app.v7stage".equals(a.getPackageName())||!workspace.matches("ws-[a-f0-9]{32}"))return null;
  try(InputStream in=a.getAssets().open("v7-stage-config.json")){ByteArrayOutputStream b=new ByteArrayOutputStream();byte[] chunk=new byte[4096];int n;while((n=in.read(chunk))!=-1){b.write(chunk,0,n);if(b.size()>4096)throw new IOException("config too long");}return new V7StageNative(a,w,workspace,new JSONObject(b.toString("UTF-8")));}catch(Exception e){return null;}
 }
 private V7StageNative(Activity a,WebView w,String workspace,JSONObject c)throws Exception{
  this.activity=a;this.web=w;this.workspace=workspace;
  String project=c.getString("projectId"),appId=c.getString("appId"),key=c.getString("apiKey"),number=c.getString("messagingSenderId");clientId=c.getString("webClientId");
  if(!project.matches("amalona-v7-test-[a-z0-9][a-z0-9-]{2,12}")||project.endsWith("-")||!number.matches("[0-9]{5,20}")||!appId.matches("1:"+number+":android:[a-f0-9]+")||!key.matches("AIza[A-Za-z0-9_-]{30,55}")||!clientId.matches(number+"-[A-Za-z0-9_-]+\\.apps\\.googleusercontent\\.com"))throw new IllegalArgumentException("isolated project required");
  FirebaseOptions opts=new FirebaseOptions.Builder().setProjectId(project).setApplicationId(appId).setApiKey(key).setGcmSenderId(number).build();
  String name="amalona-v7-stage-"+workspace;FirebaseApp prior=null;
  for(FirebaseApp f:FirebaseApp.getApps(a))if(name.equals(f.getName()))prior=f;
  app=prior==null?FirebaseApp.initializeApp(a,opts,name):prior;
  if(!project.equals(app.getOptions().getProjectId()))throw new IllegalArgumentException("project mismatch");
  FirebaseAppCheck check=FirebaseAppCheck.getInstance(app);check.installAppCheckProviderFactory(PlayIntegrityAppCheckProviderFactory.getInstance());
  auth=FirebaseAuth.getInstance(app);db=FirebaseFirestore.getInstance(app);
  if(prior==null)db.setFirestoreSettings(new FirebaseFirestoreSettings.Builder().setLocalCacheSettings(MemoryCacheSettings.newBuilder().build()).build());
  functions=FirebaseFunctions.getInstance(app,"us-central1");
  // FCM uses the default app. Refuse an existing default app targeting any other project.
  FirebaseApp defaultApp;
  try{defaultApp=FirebaseApp.getInstance();}catch(IllegalStateException e){defaultApp=FirebaseApp.initializeApp(a,opts);}
  if(defaultApp==null||!project.equals(defaultApp.getOptions().getProjectId())||!appId.equals(defaultApp.getOptions().getApplicationId()))throw new IllegalArgumentException("FCM project mismatch");
  messaging=FirebaseMessaging.getInstance();messaging.setAutoInitEnabled(false);pushPreferences=a.getSharedPreferences("amalona-v7-stage-push",Activity.MODE_PRIVATE);
 }
 private FirebaseUser verified(){FirebaseUser u=auth.getCurrentUser();if(u==null||!u.isEmailVerified())return null;for(UserInfo i:u.getProviderData())if("google.com".equals(i.getProviderId()))return u;return null;}
 private JSONObject identity(FirebaseUser u)throws JSONException{return u==null?null:new JSONObject().put("uid",u.getUid()).put("email",u.getEmail()).put("emailVerified",true);}
 @JavascriptInterface public String identity(){try{JSONObject info=identity(verified());return info==null?"null":info.toString();}catch(Exception e){return "null";}}
 private static String org(String s){if(!s.matches("org_[a-f0-9]{32}"))throw new IllegalArgumentException("organization");return s;}
 private static String record(String s){if(!s.matches("[A-Za-z0-9_-]{1,128}"))throw new IllegalArgumentException("record");return s;}
 private static Object unwrap(Object x)throws JSONException{if(x==JSONObject.NULL)return null;if(x instanceof JSONObject){JSONObject j=(JSONObject)x;Map<String,Object> m=new HashMap<>();Iterator<String> k=j.keys();while(k.hasNext()){String key=k.next();m.put(key,unwrap(j.get(key)));}return m;}if(x instanceof JSONArray){JSONArray a=(JSONArray)x;List<Object> l=new ArrayList<>();for(int i=0;i<a.length();i++)l.add(unwrap(a.get(i)));return l;}return x;}
 private void emit(String callback,String id,JSONObject body){
  if(closed)return;final String raw=body.toString();
  activity.runOnUiThread(()->{if(closed||!"https://appassets.androidplatform.net/assets/index.html".equals(web.getUrl()))return;
   if("window.AmalonaV7NativeReply".equals(callback)){int size=24000,total=Math.max(1,(raw.length()+size-1)/size);
    for(int i=0;i<total;i++){String piece=raw.substring(i*size,Math.min(raw.length(),(i+1)*size));web.evaluateJavascript("window.AmalonaV7NativeChunk&&window.AmalonaV7NativeChunk("+JSONObject.quote(id)+","+i+","+total+","+JSONObject.quote(piece)+")",null);}
   }else web.evaluateJavascript(callback+"&&"+callback+"("+JSONObject.quote(id)+","+raw+")",null);
  });
 }
 private void reply(String request,boolean ok,Object value){try{emit("window.AmalonaV7NativeReply",request,new JSONObject().put("ok",ok).put("value",value==null?JSONObject.NULL:JSONObject.wrap(value)));}catch(Exception ignored){}}
 private void event(String id,Object value,boolean error){try{emit("window.AmalonaV7NativeEvent",id,new JSONObject().put("error",error).put("value",value==null?JSONObject.NULL:JSONObject.wrap(value)));}catch(Exception ignored){}}
 private void clearSubscriptions(){for(ListenerRegistration l:subscriptions.values())l.remove();subscriptions.clear();}
 private static <T>T waitTask(com.google.android.gms.tasks.Task<T> task)throws Exception{return Tasks.await(task,30,TimeUnit.SECONDS);}
 private Object call(String name,JSONObject data)throws Exception{if(!ACTIONS.contains(name))throw new IllegalArgumentException("method");return waitTask(functions.getHttpsCallable(name).call(unwrap(data))).getData();}
 private JSONArray rows(Query q,int limit,String id)throws Exception{QuerySnapshot snap=waitTask(q.limit(limit).get(Source.SERVER));JSONArray a=new JSONArray();for(DocumentSnapshot d:snap.getDocuments())a.put(new JSONObject(d.getData()).put(id,d.getId()));return a;}
 private Object list(String operation,JSONObject p,FirebaseUser user)throws Exception{
  String uid=user.getUid();
  if("memberships".equals(operation))return rows(db.collection("v7Users/"+uid+"/memberships"),100,"uid");
  String institution=org(p.getString("institutionId")),base="v7Institutions/"+institution+"/";
  if("members".equals(operation)||"requests".equals(operation))return rows(db.collection(base+operation),500,"uid");
  if(!"records".equals(operation))throw new IllegalArgumentException("operation");
  String collection=p.getString("collection"),cursor=p.optString("cursor");
  if(!COLLECTIONS.contains(collection))throw new IllegalArgumentException("collection");
  Object raw=call("v7GetInstitutionScope",new JSONObject().put("institutionId",institution));
  if(!(raw instanceof Map))throw new IllegalStateException("scope");JSONObject scope=new JSONObject((Map<?,?>)raw);
  if(!uid.equals(scope.getString("uid"))||!institution.equals(scope.getString("institutionId")))throw new IllegalStateException("scope");
  boolean manage=scope.optBoolean("canManage"),assigned=scope.optBoolean("assigned");String area=scope.optString("areaId");
  JSONArray data=new JSONArray();
  if("areas".equals(collection)&&!manage){if(assigned){DocumentSnapshot d=waitTask(db.document(base+"areas/"+record(area)).get(Source.SERVER));if(d.exists())data.put(new JSONObject(d.getData()).put("id",d.getId()));}return new JSONObject().put("institutionId",institution).put("collection",collection).put("records",data).put("nextCursor","");}
  if("legacyCashRegisters".equals(collection)&&!scope.optBoolean("canFinance"))throw new SecurityException("finance permission");
  if(values("legacyCampaigns","legacyDistributions","legacyStaff").contains(collection)&&!manage)throw new SecurityException("archive permission");
  if("workTasks".equals(collection)&&!manage||"myTasks".equals(collection)&&!scope.optBoolean("canWork")||"areaTasks".equals(collection)&&!assigned)throw new SecurityException("task permission");
  Query q=db.collection(base+(values("myTasks","areaTasks").contains(collection)?"workTasks":collection));
  if("myTasks".equals(collection))q=q.whereEqualTo("assigneeUid",uid);if("areaTasks".equals(collection))q=q.whereEqualTo("areaId",record(area));
  if(values("families","research","campaigns","distributions").contains(collection)&&!manage)q=q.whereEqualTo("areaId",record(area));
  if("messages".equals(collection))q=q.whereArrayContains("participants",uid);
  if("notifications".equals(collection))q=q.whereEqualTo("recipientUid",uid);
  if("messages".equals(collection)||"notifications".equals(collection)){
   String time="messages".equals(collection)?"sentAt":"createdAt";q=q.orderBy(time,Query.Direction.DESCENDING).orderBy(FieldPath.documentId(),Query.Direction.DESCENDING);
   if(!cursor.isEmpty()){if(!cursor.matches("m_[0-9]{13,}_[a-f0-9]{32}"))throw new IllegalArgumentException("cursor");q=q.startAfter(Long.parseLong(cursor.split("_")[1]),cursor);}
  }else{q=q.orderBy(FieldPath.documentId());if(!cursor.isEmpty())q=q.startAfter(record(cursor));}
  int pageSize=values("legacyCashRegisters","legacyCampaigns","legacyDistributions","workTasks","myTasks","areaTasks").contains(collection)?1:100;JSONArray page=rows(q,pageSize+1,"id");String next="";int bytes=0;
  for(int i=0;i<Math.min(page.length(),pageSize);i++){JSONObject row=page.getJSONObject(i);int length=row.toString().length();if(data.length()>0&&bytes+length>750000)break;data.put(row);bytes+=length;}
  if(page.length()>data.length())next=data.getJSONObject(data.length()-1).getString("id");
  return new JSONObject().put("institutionId",institution).put("collection",collection).put("records",data).put("nextCursor",next);
 }
 private void signIn(String request){
  activity.runOnUiThread(()->{if(closed||cancellation!=null){reply(request,false,"sign-in busy");return;}final long stamp=generation.incrementAndGet();cancellation=new CancellationSignal();
   try{GetGoogleIdOption option=new GetGoogleIdOption.Builder().setFilterByAuthorizedAccounts(false).setAutoSelectEnabled(false).setServerClientId(clientId).build();
    GetCredentialRequest credentialRequest=new GetCredentialRequest.Builder().addCredentialOption(option).build();
    CredentialManager.create(activity).getCredentialAsync(activity,credentialRequest,cancellation,ContextCompat.getMainExecutor(activity),new CredentialManagerCallback<GetCredentialResponse,GetCredentialException>(){
     @Override public void onResult(GetCredentialResponse result){cancellation=null;try{if(closed||generation.get()!=stamp)throw new IllegalStateException("changed");Credential cred=result.getCredential();if(!(cred instanceof CustomCredential)||!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(cred.getType()))throw new IllegalArgumentException("Google required");
      String token=GoogleIdTokenCredential.createFrom(cred.getData()).getIdToken();auth.signInWithCredential(GoogleAuthProvider.getCredential(token,null)).addOnCompleteListener(activity,t->{try{if(closed||generation.get()!=stamp||!t.isSuccessful()||verified()==null)throw new IllegalStateException("sign-in");reply(request,true,identity(verified()));}catch(Exception e){auth.signOut();reply(request,false,"verified Google account required");}});
     }catch(Exception e){reply(request,false,"Google sign-in failed");}}
     @Override public void onError(GetCredentialException e){cancellation=null;reply(request,false,"Google sign-in cancelled or unavailable");}
    });
   }catch(Exception e){cancellation=null;reply(request,false,"Google sign-in unavailable");}
  });
 }
 private void subscribe(String id,String operation,JSONObject p,FirebaseUser user)throws Exception{
  if(subscriptions.size()>=6||subscriptions.containsKey(id))throw new IllegalStateException("listener limit");
  String institution=org(p.getString("institutionId")),uid=user.getUid(),base="v7Institutions/"+institution+"/";long stamp=generation.get();ListenerRegistration l;
  if("watchMember".equals(operation)){
   l=db.document(base+"members/"+uid).addSnapshotListener(MetadataChanges.INCLUDE,(d,e)->{
    if(closed||stamp!=generation.get()||verified()==null||!uid.equals(verified().getUid())){event(id,null,true);return;}
    if(e!=null||d==null){event(id,null,true);return;}if(d.getMetadata().isFromCache())return;
    event(id,d.exists()?d.getData():null,false);
   });
  }else{
   l=db.collection(base+"notifications").whereEqualTo("recipientUid",uid).orderBy("createdAt",Query.Direction.DESCENDING).orderBy(FieldPath.documentId(),Query.Direction.DESCENDING).limit(30).addSnapshotListener(MetadataChanges.INCLUDE,(d,e)->{
    if(closed||stamp!=generation.get()||verified()==null||!uid.equals(verified().getUid())){event(id,null,true);return;}
    if(e!=null||d==null){event(id,null,true);return;}if(d.getMetadata().isFromCache())return;
    try{JSONArray records=new JSONArray();for(DocumentSnapshot item:d.getDocuments())records.put(new JSONObject(item.getData()).put("id",item.getId()));event(id,records,false);}catch(Exception ex){event(id,null,true);}
   });
  }
  subscriptions.put(id,l);
 }
 private Object managePush(boolean enable)throws Exception{
  FirebaseUser who=verified();if(who==null)throw new IllegalStateException("signed out");long stamp=generation.get();
  if(enable&&Build.VERSION.SDK_INT>=33&&ContextCompat.checkSelfPermission(activity,"android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED)throw new IllegalStateException("notification permission");
  String owner=who.getUid()+":"+workspace;
  // A shared device has one FCM token. Never deregister another workspace's token.
  if(!enable&&!owner.equals(pushPreferences.getString("owner","")))return true;
  String token=Tasks.await(messaging.getToken(),8,TimeUnit.SECONDS);
  if(stamp!=generation.get()||verified()==null||!who.getUid().equals(verified().getUid()))throw new IllegalStateException("session changed");
  if(enable){Tasks.await(functions.getHttpsCallable("v7RegisterPush").call(Collections.singletonMap("token",token)),12,TimeUnit.SECONDS);pushPreferences.edit().putString("owner",owner).apply();return true;}
  try{Tasks.await(functions.getHttpsCallable("v7UnregisterPush").call(Collections.singletonMap("token",token)),7,TimeUnit.SECONDS);}
  finally{try{Tasks.await(messaging.deleteToken(),7,TimeUnit.SECONDS);}finally{pushPreferences.edit().remove("owner").apply();}}return true;
 }
 private void completePush(String request){worker.execute(()->{try{reply(request,true,managePush(true));}catch(Exception e){reply(request,false,"تعذر تسجيل إشعارات الجهاز.");}});}
 private void enablePush(String request){activity.runOnUiThread(()->{
  if(closed||permissionRequest!=null){reply(request,false,"notification request busy");return;}
  if(Build.VERSION.SDK_INT>=33&&ContextCompat.checkSelfPermission(activity,"android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED){permissionRequest=request;activity.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},PUSH_PERMISSION);}else completePush(request);
 });}
 void onPermissionResult(int request,int[] results){if(closed||request!=PUSH_PERMISSION||permissionRequest==null)return;String id=permissionRequest;permissionRequest=null;if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)completePush(id);else reply(id,false,"لم يتم السماح بالإشعارات.");}
 @JavascriptInterface public void request(String request,String operation,String json){
  if(closed||request==null||!request.matches("[a-f0-9]{32}")||json==null||json.length()>1_000_000)return;
  if("signIn".equals(operation)){signIn(request);return;}
  if("enablePush".equals(operation)){enablePush(request);return;}
  worker.execute(()->{try{
   if("unsubscribe".equals(operation)){ListenerRegistration l=subscriptions.remove(new JSONObject(json).getString("id"));if(l!=null)l.remove();reply(request,true,true);return;}
   if("signOut".equals(operation)){clearSubscriptions();try{if(verified()!=null)managePush(false);}catch(Exception ignored){}generation.incrementAndGet();auth.signOut();reply(request,true,true);return;}
   if("disablePush".equals(operation)){reply(request,true,managePush(false));return;}
   final long stamp=generation.get();FirebaseUser who=verified();if(who==null)throw new IllegalStateException("verified Google account required");
   JSONObject p=new JSONObject(json);Object result;
   if("watchMember".equals(operation)||"watchNotices".equals(operation)){subscribe(request,operation,p,who);reply(request,true,true);return;}
   if("call".equals(operation))result=call(p.getString("name"),p.getJSONObject("data"));else result=list(operation,p,who);
   FirebaseUser now=verified();if(closed||stamp!=generation.get()||now==null||!who.getUid().equals(now.getUid()))throw new IllegalStateException("account changed");reply(request,true,result);
  }catch(Exception e){String code="unknown";Throwable cause=e;while(cause!=null){if(cause instanceof FirebaseFunctionsException){code=((FirebaseFunctionsException)cause).getCode().name().toLowerCase(Locale.ROOT).replace('_','-');break;}cause=cause.getCause();}
   try{reply(request,false,new JSONObject().put("message","تعذر تنفيذ العملية. تحقق من الصلاحيات والاتصال.").put("code","functions/"+code));}catch(JSONException ignored){}
  }});
 }
 void close(){closed=true;generation.incrementAndGet();if(cancellation!=null)cancellation.cancel();clearSubscriptions();worker.shutdownNow();}
}
