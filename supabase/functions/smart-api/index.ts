import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const fill = (text: string, p: any) =>
  String(text ?? "").replace(/\{(\w+)\}/g, (tag, key) =>
    key !== "token" && key !== "invite" && p?.[key] ? String(p[key]) : tag);
const personal = (mail: any[] | null, p: any) =>
  (mail ?? []).map((m) => ({ ...m, subject: fill(m.subject, p), body: fill(m.body, p) }));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const b = await req.json().catch(() => ({}));
  const clean = (s: unknown) => String(s ?? "").trim().toLowerCase();

  if (b.action === "login") {
    const q = () => db.from("players").select("*");
    let data = null;
    if (b.invite) ({ data } = await q().eq("invite", b.invite).maybeSingle());
    if (data && data.name !== clean(b.name)) return reply({ error: "wrong", message: data.deny_message }, 401);
    if (!data) ({ data } = await q().eq("name", clean(b.name)).maybeSingle());
    return data
      ? reply({ name: data.name, token: data.token, message: data.accept_message ? fill(data.accept_message, data) : null })
      : reply({ error: "unknown" }, 401);
  }
  if (b.action === "state" && !b.token) {  // not signed in yet
    const { data: mail } = await db.from("mail").select("id,subject,body,file").eq("after_count", 0).eq("signed_only", false).order("id");
    const { data: who } = b.invite ? await db.from("players").select("*").eq("invite", b.invite).maybeSingle() : { data: null };
    return reply({ name: "", puzzles: [], mail: personal(mail, who) });
  }
  const { data: player } = await db.from("players").select("*").eq("token", b.token).maybeSingle();
  if (!player) return reply({ error: "unknown" }, 401);

  if (b.action === "leaderboard") {
    if (!player.see_board) return reply({ error: "forbidden" }, 403);
    const { data: all } = await db.from("players").select("name");
    const { data: done } = await db.from("progress").select("player,solved");
    const rows = (all ?? []).map((p) => {
      const mine = (done ?? []).filter((d) => d.player === p.name);
      return { name: p.name, unlocked: mine.length, solved: mine.filter((d) => d.solved).length };
    }).sort((a, z) => z.solved - a.solved || z.unlocked - a.unlocked);
    return reply({ rows });
  }

  if (b.action === "read") {
    const { error } = await db.from("mail_reads").upsert({ player: player.name, mail_id: b.mailId });
    if (error) console.error(error);
    return reply({ ok: !error });
  }
  const { data: rows } = await db.from("progress").select("puzzle_id,solved").eq("player", player.name);
  const ids = (rows ?? []).map((r) => r.puzzle_id);
  // mail.after_count means: number of puzzles SOLVED before the email arrives
  const solvedCount = (rows ?? []).filter((r) => r.solved).length;

  if (b.action === "download") {  // only files the player has actually been offered
    const { data: p } = await db.from("puzzles").select("id").eq("filename", b.filename).maybeSingle();
    if (!p) return reply({ ok: false });
    const { data: mailed } = await db.from("mail").select("id").eq("file", b.filename).lte("after_count", solvedCount);
    if (!mailed?.length) return reply({ ok: false });
    const { error } = await db.from("progress").upsert({ player: player.name, puzzle_id: p.id }, { ignoreDuplicates: true });
    return reply({ ok: !error });
  }

  if (b.action === "advance") {
    const currentId = Number(b.puzzleId);
    if (!Number.isSafeInteger(currentId) || !ids.includes(currentId)) return reply({ error: "locked" }, 403);

    const { data: next, error: nextError } = await db.from("puzzles")
      .select("id,filename").gt("id", currentId).order("id").limit(1).maybeSingle();
    if (nextError) {
      console.error(nextError);
      return reply({ error: "next_puzzle_lookup_failed" }, 500);
    }
    const { error: solveError } = await db.from("progress").update({ solved: true })
      .eq("player", player.name).eq("puzzle_id", currentId);
    if (solveError) {
      console.error(solveError);
      return reply({ error: "puzzle_completion_failed" }, 500);
    }
    if (!next) return reply({ ok: true });  // that was the last puzzle
    const { error: unlockError } = await db.from("progress").upsert(
      { player: player.name, puzzle_id: next.id }, { ignoreDuplicates: true });
    if (unlockError) {
      console.error(unlockError);
      return reply({ error: "next_puzzle_unlock_failed" }, 500);
    }
    return reply({ ok: true, puzzleId: next.id, filename: next.filename });
  }

  if (b.action === "state") {
    const { data: puzzles, error: puzzleError } = await db.from("puzzles").select("id,title,filename").in("id", ids).order("id");
    if (puzzleError) { console.error(puzzleError); return reply({ error: "puzzle_lookup_failed" }, 500); }
    const { data: mail } = await db.from("mail").select("id,subject,body,file").lte("after_count", solvedCount).order("id");
    const { data: reads, error } = await db.from("mail_reads").select("mail_id").eq("player", player.name);
    if (error) console.error(error);
    const seen = new Set((reads ?? []).map((r) => r.mail_id));
    return reply({ name: player.name, board: player.see_board, puzzles, mail: personal(mail, player).map((m) => ({ ...m, read: seen.has(m.id) })) });
  }
  if (!ids.includes(b.id)) return reply({ error: "locked" }, 403);
  if (b.action === "redirect") {
    const { data: file, error } = await db.from("puzzles").select("redirect").eq("id", b.id).maybeSingle();
    if (error) {
      console.error(error);
      return reply({ error: "redirect_lookup_failed" }, 500);
    }
    if (!file?.redirect) return reply({ error: "redirect_missing" }, 404);
    return reply({ redirect: file.redirect });
  }
  return reply({ error: "unknown_action" }, 400);
});
