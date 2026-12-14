package app.nuo.social;
import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
public final class NuoMessagingService extends FirebaseMessagingService {
 @Override public void onMessageReceived(RemoteMessage message){
  if(!NuoPushBridge.enabled(this))return;
  if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
  String kind=message.getData().get("kind");
  if(!"call".equals(kind)&&!"message".equals(kind))return;
  boolean call="call".equals(kind);
  if(call&&message.getSentTime()>0&&System.currentTimeMillis()-message.getSentTime()>45000)return;
  NotificationManager manager=getSystemService(NotificationManager.class);
  if(manager==null||!manager.areNotificationsEnabled())return;
  String channel=call?"nuo_calls_v2":"nuo_messages";
  if(Build.VERSION.SDK_INT>=26){
   NotificationChannel nc=new NotificationChannel(channel,call?"Входящие звонки":"Сообщения",call?NotificationManager.IMPORTANCE_HIGH:NotificationManager.IMPORTANCE_DEFAULT);
   if(call){nc.enableVibration(true);nc.setVibrationPattern(new long[]{0,500,300,500});nc.setSound(android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_RINGTONE),new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());}
   nc.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
   manager.createNotificationChannel(nc);
  }
  Intent open=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  open.putExtra("nuo_incoming",call);
  int id=(message.getMessageId()==null?kind:message.getMessageId()).hashCode();
  PendingIntent pi=PendingIntent.getActivity(this,id,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,channel):new Notification.Builder(this);
  b.setSmallIcon(android.R.drawable.stat_notify_chat).setContentTitle("Nuo").setContentText(call?"Входящий звонок":"Новое сообщение").setContentIntent(pi).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).setCategory(call?Notification.CATEGORY_CALL:Notification.CATEGORY_MESSAGE);
  if(Build.VERSION.SDK_INT>=26&&call)b.setTimeoutAfter(45000);
  if(call)b.addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_call,"Открыть звонок",pi).build());
  if(Build.VERSION.SDK_INT<26){b.setPriority(call?Notification.PRIORITY_HIGH:Notification.PRIORITY_DEFAULT);if(call)b.setSound(android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_RINGTONE)).setVibrate(new long[]{0,500,300,500});}
  manager.notify(id,b.build());
 }
}
