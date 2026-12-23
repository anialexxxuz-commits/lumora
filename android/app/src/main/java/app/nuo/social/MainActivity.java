package app.nuo.social;
import android.app.Activity;import android.Manifest;import android.content.pm.PackageManager;import java.util.ArrayList;import java.util.LinkedHashSet;import android.os.Bundle;import android.webkit.*;import android.content.*;import android.net.Uri;import android.view.View;
public class MainActivity extends Activity {
 private final NuoFiles files=new NuoFiles(this);
 WebView web; ValueCallback<Uri[]> chooser; PermissionRequest mediaRequest; boolean mediaPermissionPending; static final int MEDIA_PERMISSIONS=73; static final String HOME="https://lumora-dnx15.vercel.app/"; static final String BACKUP="https://lumora.abdurahimikromiddinov.workers.dev/"; boolean backupUsed=false;
 @Override public void onCreate(Bundle b){super.onCreate(b);web=new WebView(this);setContentView(web);WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setMediaPlaybackRequiresUserGesture(false);s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setCacheMode(WebSettings.LOAD_DEFAULT);CookieManager.getInstance().setAcceptCookie(true);
 web.setWebViewClient(new WebViewClient(){
 @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){if(r.isForMainFrame())tryBackup(v,r.getUrl());}
 @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){if(r.isForMainFrame()&&(e.getStatusCode()==404||e.getStatusCode()>=500))tryBackup(v,r.getUrl());}
 @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){Uri u=r.getUrl();if(trustedOrigin(u))return false;if("https".equals(u.getScheme())||"http".equals(u.getScheme())){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){} }return true;}});
 web.setWebChromeClient(new WebChromeClient(){
 @Override public void onPermissionRequest(PermissionRequest r){runOnUiThread(()->requestWebMedia(r));}
 @Override public void onPermissionRequestCanceled(PermissionRequest r){runOnUiThread(()->{if(mediaRequest==r)mediaRequest=null;});}
 @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){if(chooser!=null)chooser.onReceiveValue(null);chooser=cb;try{startActivityForResult(p.createIntent(),42);return true;}catch(Exception e){chooser=null;cb.onReceiveValue(null);return true;}}});
 files.install(web);NuoPushBridge.install(this,web);web.loadUrl(getIntent().getBooleanExtra("nuo_incoming",false)?HOME+"?incoming=1":HOME);}
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);if(web==null)return;if(intent.getBooleanExtra("nuo_incoming",false)){Uri current=Uri.parse(web.getUrl()==null?"":web.getUrl());if(trustedOrigin(current)){web.evaluateJavascript("if(typeof nuoPollCalls==='function')nuoPollCalls()",null);}else web.loadUrl(HOME+"?incoming=1");}}

 private void tryBackup(WebView v,Uri failed){if(!backupUsed&&trustedOrigin(failed)&&Uri.parse(HOME).getHost().equals(failed.getHost())&&("/".equals(failed.getPath())||"/index.html".equals(failed.getPath())||failed.getPath()==null||failed.getPath().isEmpty())){backupUsed=true;v.loadUrl(BACKUP);}}
 private boolean trustedOrigin(Uri u){return u!=null&&"https".equals(u.getScheme())&&(Uri.parse(HOME).getHost().equals(u.getHost())||Uri.parse(BACKUP).getHost().equals(u.getHost()))&&(u.getPort()==-1||u.getPort()==443);}
 private String nativePermission(String resource){if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource))return Manifest.permission.RECORD_AUDIO;if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource))return Manifest.permission.CAMERA;return null;}
 private void requestWebMedia(PermissionRequest r){
  if(!trustedOrigin(r.getOrigin())||web==null||!trustedOrigin(Uri.parse(web.getUrl()==null?"":web.getUrl()))||mediaPermissionPending){r.deny();return;}
  LinkedHashSet<String> missing=new LinkedHashSet<>();
  for(String resource:r.getResources()){String p=nativePermission(resource);if(p==null){r.deny();return;}if(checkSelfPermission(p)!=PackageManager.PERMISSION_GRANTED)missing.add(p);}
  if(r.getResources().length==0){r.deny();return;}
  mediaRequest=r;
  if(missing.isEmpty()){finishWebMedia();return;}
  mediaPermissionPending=true;
  try{requestPermissions(missing.toArray(new String[0]),MEDIA_PERMISSIONS);}catch(Exception e){mediaPermissionPending=false;mediaRequest=null;r.deny();}
 }
 private void finishWebMedia(){
  PermissionRequest r=mediaRequest;mediaRequest=null;if(r==null)return;
  if(!trustedOrigin(r.getOrigin())||web==null||!trustedOrigin(Uri.parse(web.getUrl()==null?"":web.getUrl()))){r.deny();return;}
  ArrayList<String> granted=new ArrayList<>();
  for(String resource:r.getResources()){String p=nativePermission(resource);if(p==null||checkSelfPermission(p)!=PackageManager.PERMISSION_GRANTED){r.deny();return;}granted.add(resource);}
  if(granted.isEmpty())r.deny();else r.grant(granted.toArray(new String[0]));
 }
 @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] grantResults){
  super.onRequestPermissionsResult(requestCode,permissions,grantResults);NuoPushBridge.permissionResult(requestCode);if(requestCode==MEDIA_PERMISSIONS){mediaPermissionPending=false;finishWebMedia();}
 }
 @Override protected void onDestroy(){if(mediaRequest!=null){mediaRequest.deny();mediaRequest=null;}if(chooser!=null){chooser.onReceiveValue(null);chooser=null;}if(web!=null){web.stopLoading();web.setWebChromeClient(null);web.destroy();web=null;}super.onDestroy();}
 @Override protected void onActivityResult(int r,int c,Intent d){super.onActivityResult(r,c,d);if(r==NuoFiles.CREATE_DOCUMENT){files.finish(c,d);return;}if(r==42&&chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(c,d));chooser=null;}}
 @Override protected void onPause(){if(web!=null)web.onPause();CookieManager.getInstance().flush();super.onPause();}
 @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
 @Override public void onBackPressed(){if(web==null||web.getUrl()==null||!trustedOrigin(Uri.parse(web.getUrl()))){defaultBack();return;}
  web.evaluateJavascript("Boolean(window.nuoBack && window.nuoBack())", value->{
   if(!isFinishing()&&!isDestroyed()&&!"true".equals(value))defaultBack();
  });
 }
 private void defaultBack(){if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();}
}