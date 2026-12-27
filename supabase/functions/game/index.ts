import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const b = await req.json().catch(() => ({}));
  const clean = (s: unknown) => String(s ?? "").trim().toLowerCase();

  if (b.action === "login") {
    const { data } = await db.from("players").select("name,token").eq("name", clean(b.name)).maybeSingle();
    return data ? reply(data) : reply({ error: "unknown" }, 401);
  }
  const { data: player } = await db.from("players").select("name").eq("token", b.token).maybeSingle();
  if (!player) return reply({ error: "unknown" }, 401);

  if (b.action === "unlock") {
    const { data: p } = await db.from("puzzles").select("id").eq("filename", clean(b.filename)).maybeSingle();
    if (!p) return reply({ ok: false });
    const { error } = await db.from("progress").upsert({ player: player.name, puzzle_id: p.id });
    return reply({ ok: !error });
  }
  const { data: rows } = await db.from("progress").select("puzzle_id").eq("player", player.name);
  const ids = (rows ?? []).map((r) => r.puzzle_id);

  if (b.action === "state") {
    const { data: puzzles } = await db.from("puzzles").select("id,title").in("id", ids).order("id");
    const { data: mail } = await db.from("mail").select("id,subject,body,file").lte("after_count", ids.length).order("id");
    return reply({ name: player.name, puzzles, mail });
  }
  if (!ids.includes(b.id)) return reply({ error: "locked" }, 403);
  const { data: p } = await db.from("puzzles").select("html,answer,reward_file,reward_content").eq("id", b.id).single();
  if (!p) return reply({ error: "missing" }, 404);
  if (b.action === "open") return reply({ html: p.html });
  if (b.action === "answer" && clean(b.answer) === clean(p.answer))
    return reply({ file: p.reward_file, content: p.reward_content });
  return reply({ wrong: true });
});
