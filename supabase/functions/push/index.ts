// Lumora push sender: called by database triggers on new notifications and messages.
import webpush from "npm:web-push@3.6.7";
import { postUrl } from "./post-url.mjs";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

let cfg: any = null;
async function getCfg() {
  if (cfg?.vapid_private) return cfg;
  let { data, error } = await sb.from("push_config").select("*").eq("id", 1).single();
  if (error) throw error;
  if (!data.vapid_private) {
    const k = webpush.generateVAPIDKeys();
    await sb.from("push_config").update({ vapid_public: k.publicKey, vapid_private: k.privateKey }).eq("id", 1).is("vapid_private", null);
    ({ data, error } = await sb.from("push_config").select("*").eq("id", 1).single());
    if (error) throw error;
  }
  cfg = data;
  webpush.setVapidDetails("https://lumora-dnx15.vercel.app", cfg.vapid_public, cfg.vapid_private);
  return cfg;
}

const KIND: Record<string, [string, string]> = {
  like: ["nLike", "оценил(а) вашу публикацию"],
  rep: ["nLike", "поделился(ась) вашей публикацией"],
  cmt: ["nCmt", "прокомментировал(а): "],
  fol: ["nFol", "подписался(ась) на вас"],
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const c = await getCfg();
    if (body.action === "key") return json({ key: c.vapid_public });
    if (req.headers.get("x-hook-secret") !== c.hook_secret) return json({ error: "forbidden" }, 403);

    const r = body.record || {};
    let targets: string[] = [], actor: string | null = null, pref = "", text = "", tag = "", title = "Nuo", url = "/";
    if (body.table === "notifications") {
      if (!r.user_id || (r.actor && r.actor === r.user_id && r.kind !== "sys")) return json({ sent: 0 });
      targets = [r.user_id];
      const k = KIND[r.kind];
      if (k) { actor = r.actor; pref = k[0]; text = k[1] + (r.kind === "cmt" ? String(r.text || "") : ""); }
      else text = String(r.text || "Новое уведомление");
      tag = "n-" + r.id;
      url = postUrl(r.post_id);
    } else if (body.table === "messages") {
      const { data: m } = await sb.from("conversation_members").select("user_id").eq("conv_id", r.conv_id);
      targets = (m || []).map((x: any) => x.user_id).filter((u: string) => u !== r.sender);
      actor = r.sender; pref = "nMsg"; tag = "c-" + r.conv_id;
      const b = r.body || {};
      text = r.expires_at ? "Новое сообщение" : typeof b.t === "string" && b.t.trim() ? b.t : b.voice ? "Голосовое сообщение" : "Новое сообщение";
    } else return json({ sent: 0 });
    if (!targets.length) return json({ sent: 0 });

    if (actor) {
      const { data: p } = await sb.from("profiles").select("name,handle").eq("id", actor).maybeSingle();
      if (p) title = p.name || (p.handle ? "@" + p.handle : "Nuo");
    }
    if (text.length > 140) text = text.slice(0, 137) + "…";

    const { data: subs } = await sb.from("push_subs").select("*").in("user_id", targets);
    let sent = 0;
    await Promise.all((subs || []).map(async (s: any) => {
      if (pref && s.prefs && s.prefs[pref] === false) return;
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body: text, tag, url }), { TTL: 86400 });
        sent++;
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint);
        else console.error("push failed", e?.statusCode, e?.body);
      }
    }));
    return json({ sent });
  } catch (e: any) {
    console.error(e);
    return json({ error: String(e?.message || e) }, 500);
  }
});
