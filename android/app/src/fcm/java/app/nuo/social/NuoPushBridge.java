package app.nuo.social;
import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.WebView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import androidx.webkit.JavaScriptReplyProxy;
import com.google.firebase.messaging.FirebaseMessaging;
import org.json.JSONObject;
import java.util.Arrays;
import java.util.HashSet;
import java.util.UUID;

final class NuoPushBridge {
 static final int PERMISSION=74;
 static JavaScriptReplyProxy pending;
 static String pendingId;
 static Activity pendingActivity;
 static SharedPreferences prefs(Context c){return c.getSharedPreferences("nuo_push",Context.MODE_PRIVATE);}
 static boolean enabled(Context c){return prefs(c).getBoolean("enabled",false);}
 static String device(Context c){
  SharedPreferences p=prefs(c);String id=p.getString("device",null);
  if(id==null){id=UUID.randomUUID().toString();p.edit().putString("device",id).apply();}
  return id;
 }
 static void reply(JavaScriptReplyProxy proxy,String id,String state,String token,String device){
  try{JSONObject j=new JSONObject();j.put("id",id);j.put("state",state);if(token!=null)j.put("token",token);if(device!=null)j.put("device",device);proxy.postMessage(j.toString());}catch(Exception ignored){}
 }
 static void token(Activity a,JavaScriptReplyProxy proxy,String id,boolean enable){
  if(!enable&&!enabled(a)){reply(proxy,id,"disabled",null,null);return;}
  if(Build.VERSION.SDK_INT>=33&&a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){reply(proxy,id,"permission_denied",null,null);return;}
  FirebaseMessaging.getInstance().getToken().addOnCompleteListener(a,t->{
   if(!t.isSuccessful()||t.getResult()==null){reply(proxy,id,"error",null,null);return;}
   if(enable)prefs(a).edit().putBoolean("enabled",true).apply();
   if(!enabled(a)){reply(proxy,id,"disabled",null,null);return;}
   reply(proxy,id,"ready",t.getResult(),device(a));
  });
 }
 static void install(Activity a,WebView v){
  if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
  WebViewCompat.addWebMessageListener(v,"NuoNativePush",new HashSet<>(Arrays.asList("https://lumora.abdurahimikromiddinov.workers.dev","https://lumora-dnx15.vercel.app")),(view,message,sourceOrigin,isMainFrame,proxy)->{
   if(!isMainFrame)return;
   try{
    JSONObject data=new JSONObject(message.getData());String id=data.optString("id"),op=data.optString("op");
    if(id.length()>100||id.isEmpty())return;
    if("status".equals(op)){reply(proxy,id,enabled(a)?"enabled":"disabled",null,device(a));return;}
    if("sync".equals(op)){token(a,proxy,id,false);return;}
    if("disable".equals(op)){
     prefs(a).edit().putBoolean("enabled",false).apply();
     FirebaseMessaging m=FirebaseMessaging.getInstance();m.setAutoInitEnabled(false);
     m.deleteToken().addOnCompleteListener(a,t->reply(proxy,id,t.isSuccessful()?"disabled":"local_disabled",null,device(a)));return;
    }
    if(!"enable".equals(op))return;
    if(Build.VERSION.SDK_INT>=33&&a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
     if(pending!=null){reply(proxy,id,"busy",null,null);return;}
     pending=proxy;pendingId=id;pendingActivity=a;
     a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},PERMISSION);return;
    }
    token(a,proxy,id,true);
   }catch(Exception ignored){}
  });
 }
 static void permissionResult(int code){
  if(code!=PERMISSION||pending==null)return;
  JavaScriptReplyProxy p=pending;String id=pendingId;Activity a=pendingActivity;
  pending=null;pendingId=null;pendingActivity=null;
  if(a!=null)token(a,p,id,true);
 }
}
