// LA FER — المساعد الذكي: يجاوب على الأسئلة من بيانات اللوحة باستخدام Claude
import { createClient } from "npm:@supabase/supabase-js@2";

const keyFromList = (() => { try { return Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"))[0] as string; } catch { return ""; } })();
const SERVER_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || keyFromList;
const sb = createClient(Deno.env.get("SUPABASE_URL")!, SERVER_KEY!);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "content-type": "application/json" } });

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(new Date());

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  // فقط فريق اللوحة: نتحقق من جلسة الدخول ومن قائمة الفريق
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await sb.auth.getUser(token);
  const email = u?.user?.email;
  if (!email) return json({ error: "auth" }, 401);
  const { data: member } = await sb.from("team").select("email").ilike("email", email).maybeSingle();
  if (!member) return json({ error: "forbidden" }, 403);

  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json({ error: "no_key" }, 500);

  const body = await req.json().catch(() => ({}));
  const question = String(body.question || "").slice(0, 8000);
  if (!question) return json({ error: "empty" }, 400);
  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
  const context = String(body.context || "").slice(0, 180000);

  const system = body.mode === "write"
    ? "أنت كاتبة محترفة تساعد ريفال، مؤسسة LA FER لإدارة نمو المبيعات والمشاريع في السعودية. اتبعي التعليمات في الرسالة بدقة."
    : `أنتِ المساعدة الذكية داخل لوحة إدارة LA FER الخاصة بريفال (إدارة نمو المبيعات والمشاريع للمتاجر والمشاهير في السعودية).
تاريخ اليوم: ${today()} (توقيت الرياض).
- جاوبي من بيانات اللوحة المرفقة تحت فقط. لا تخترعين أرقام أو أسماء أو مواعيد غير موجودة.
- إذا المعلومة مو موجودة في البيانات، قولي ذلك بوضوح واقترحي وين تنضاف في اللوحة.
- احسبي المجاميع والفروقات بدقة، واذكري الأرقام بالريال.
- تقدرين تعطين رأي أو توصية كمستشارة نمو مبيعات، بس فرّقي بين الحقيقة من البيانات ورأيك.
- ردي باللهجة السعودية، مختصر ومرتب، والجواب أول سطر.

بيانات اللوحة (JSON):
${context}`;

  const messages = [
    ...history.map((m: any) => ({ role: m.role === "user" ? "user" : "assistant", content: String(m.text || "").slice(0, 4000) })).filter((m: any) => m.content),
    { role: "user", content: question },
  ];

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("ANTHROPIC_MODEL") || "claude-haiku-5-5", max_tokens: 1500, system, messages }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: "api", detail: d?.error?.message || String(r.status) }, 502);
  const text = (d.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
  return json({ text });
});
