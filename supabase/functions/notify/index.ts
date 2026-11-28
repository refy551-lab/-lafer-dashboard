// LA FER — يرسل ملخص المهام اليومي كإشعار على الأجهزة المشتركة
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

// مفتاح الخادم: القديم أو الجديد، حسب إعداد المشروع
const keyFromList = (() => { try { return Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"))[0] as string; } catch { return ""; } })();
const SERVER_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || keyFromList;
const sb = createClient(Deno.env.get("SUPABASE_URL")!, SERVER_KEY!);
webpush.setVapidDetails("mailto:refy551@gmail.com", Deno.env.get("VAPID_PUBLIC")!, Deno.env.get("VAPID_PRIVATE")!);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "content-type": "application/json" } });

// تاريخ اليوم بتوقيت الرياض بصيغة YYYY-MM-DD
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(new Date());

type Row = { id: string; data: any };

async function rows(col: string): Promise<Row[]> {
  const { data, error } = await sb.from("docs").select("id,data").eq("col", col);
  if (error) throw error;
  return (data || []) as Row[];
}

async function send(row: Row, payload: Record<string, string>) {
  try {
    await webpush.sendNotification(row.data.sub, JSON.stringify(payload));
    return true;
  } catch (e: any) {
    // الاشتراك انتهى أو انحذف: نشيله
    if (e?.statusCode === 404 || e?.statusCode === 410) {
      await sb.from("docs").delete().eq("col", "push").eq("id", row.id);
    }
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const body = await req.json().catch(() => ({}));
  const subs = await rows("push");

  // إشعار تجربة من داخل التطبيق: يوصل بس للجهاز اللي طلبه
  if (body?.test) {
    const row = subs.find((r) => r.data?.sub?.endpoint === body.endpoint);
    if (!row) return json({ ok: false, error: "not_found" }, 404);
    const ok = await send(row, { title: "LA FER", body: "الإشعارات شغالة ✓ بيوصلك ملخص مهامك كل يوم الصبح.", url: "./#tasks" });
    return json({ ok });
  }

  // الإرسال اليومي: لازم يجي من الجدولة ومعه الرمز السري
  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) return json({ ok: false }, 403);

  const t = today();
  const open = (await rows("tasks")).map((r) => r.data)
    .filter((x) => x && x.due && x.status !== "done" && x.status !== "cancelled");
  const dueToday = open.filter((x) => x.due === t);
  const late = open.filter((x) => x.due < t);
  const overdue = (await rows("finance")).map((r) => r.data)
    .filter((x) => x && x.type !== "expense" && x.due && x.due < t && (+x.amount || 0) - (+x.paid || 0) > 0);
  const reviews = (await rows("clients")).map((r) => r.data)
    .filter((x) => x && x.status === "active" && x.nextReview === t);

  if (!dueToday.length && !late.length && !overdue.length && !reviews.length) {
    return json({ ok: true, sent: 0, reason: "nothing_due" });
  }

  const title = dueToday.length ? `عندك ${dueToday.length} ${dueToday.length === 1 ? "مهمة" : "مهام"} اليوم` : "صباح الخير من LA FER";
  const lines: string[] = [];
  if (dueToday.length) lines.push(dueToday.slice(0, 3).map((x) => "• " + x.title).join("\n") + (dueToday.length > 3 ? `\n+ ${dueToday.length - 3} غيرها` : ""));
  if (late.length) lines.push(`متأخرة: ${late.length}`);
  if (reviews.length) lines.push(`مراجعة ربعية اليوم: ${reviews.map((x) => x.name).join("، ")}`);
  if (overdue.length) lines.push(`دفعات متأخرة: ${overdue.length}`);

  let sent = 0;
  for (const row of subs) if (await send(row, { title, body: lines.join("\n"), url: "./#tasks", tag: "lafer-" + t })) sent++;
  return json({ ok: true, sent, today: dueToday.length, late: late.length });
});
