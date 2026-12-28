import { chatKind, chatPayload } from "../lib/notify.js";

/**
 * Posts one short message to the team chat webhook the user set in Settings.
 * Only Slack, Microsoft Teams and Discord webhook addresses are accepted, redirects are not followed,
 * and the message is plain text, so this can't be used to reach any other server.
 */
export async function POST(request: Request): Promise<Response> {
  let body: { url?: unknown; text?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ ok: false, error: "Send JSON with url and text." }, { status: 400 });
  }
  const url = typeof body.url === "string" ? body.url.trim() : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const kind = chatKind(url);
  if (!kind) return Response.json({ ok: false, error: "That isn't a Slack, Microsoft Teams or Discord webhook link." }, { status: 400 });
  if (!text) return Response.json({ ok: false, error: "The message is empty." }, { status: 400 });
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(chatPayload(kind, text)), redirect: "manual", signal: AbortSignal.timeout(8000) });
    if (r.status >= 300) return Response.json({ ok: false, kind, error: `The chat service answered ${r.status}. Check the webhook link.` }, { status: 502 });
    return Response.json({ ok: true, kind });
  } catch (err) {
    return Response.json({ ok: false, kind, error: `Couldn't reach the chat service (${err instanceof Error ? err.message : err}).` }, { status: 502 });
  }
}
