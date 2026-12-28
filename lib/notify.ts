/*
  Team chat notices. Vouch posts short messages to a Slack, Microsoft Teams or Discord
  incoming webhook that the user pastes in Settings. Only those services are allowed,
  so the server can't be used to call any other address.
*/
export type ChatKind = "slack" | "teams" | "discord";

/** Which chat service a webhook link belongs to, or null if it isn't one we allow. */
export function chatKind(url: string): ChatKind | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.port || u.username || u.password) return null;
  const h = u.hostname.toLowerCase();
  if (h === "hooks.slack.com" && u.pathname.startsWith("/services/")) return "slack";
  if ((h === "discord.com" || h === "discordapp.com") && u.pathname.startsWith("/api/webhooks/")) return "discord";
  // Teams: "Workflows" webhooks (Power Automate / Logic Apps) and the older connector webhooks.
  if (h.endsWith(".webhook.office.com") || h.endsWith(".logic.azure.com") || h.endsWith(".powerplatform.com") || h.endsWith(".api.powerplatform.com")) return "teams";
  return null;
}

/** The request body each service expects for a plain text message. */
export function chatPayload(kind: ChatKind, text: string): unknown {
  const t = text.slice(0, 1500);
  if (kind === "slack") return { text: t };
  if (kind === "discord") return { content: t, allowed_mentions: { parse: [] } };
  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        content: { $schema: "http://adaptivecards.io/schemas/adaptive-card.json", type: "AdaptiveCard", version: "1.4", body: [{ type: "TextBlock", text: t, wrap: true }] },
      },
    ],
  };
}
