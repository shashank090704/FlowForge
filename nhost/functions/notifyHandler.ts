// ============================================================
// notifyHandler — Hasura Event Trigger Handler
// POST /functions/notifyHandler
//
// Called when a step_run with type 'notify' is set to running.
// Sends Slack + Email notifications.
// ============================================================

import type { Request, Response } from "express";

export default async function handler(req: Request, res: Response) {
  const eventSecret = req.headers["x-event-secret"];
  if (eventSecret !== process.env.HASURA_EVENT_SECRET) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const event = req.body;
    const newRow = event?.event?.data?.new;

    if (!newRow) {
      return res.status(400).json({ error: "Invalid event payload" });
    }

    const results: Record<string, any> = {};

    // Slack notification
    const slackWebhook = process.env.SLACK_WEBHOOK_URL;
    if (slackWebhook) {
      const message = `🔔 *Workflow Notification*\nStep Run ID: ${newRow.id}\nStatus: ${newRow.status}\nOutput: \`\`\`${JSON.stringify(newRow.output, null, 2)}\`\`\``;
      const r = await fetch(slackWebhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: message }),
      });
      results.slack = { ok: r.ok, status: r.status };
    }

    // Email via Resend
    const resendKey = process.env.RESEND_API_KEY;
    const notifyEmail = process.env.NOTIFY_EMAIL;
    if (resendKey && notifyEmail) {
      const { Resend } = await import("resend");
      const resend = new Resend(resendKey);
      const emailResult = await resend.emails.send({
        from: "AI Workflow Builder <notifications@yourdomain.com>",
        to: notifyEmail,
        subject: "Workflow Step Notification",
        html: `
          <h2>Workflow Step Notification</h2>
          <p><strong>Step Run ID:</strong> ${newRow.id}</p>
          <p><strong>Status:</strong> ${newRow.status}</p>
          <pre>${JSON.stringify(newRow.output, null, 2)}</pre>
        `,
      });
      results.email = emailResult;
    }

    console.log("[notifyHandler] Notification sent:", results);
    return res.json({ success: true, results });
  } catch (err: any) {
    console.error("notifyHandler error:", err);
    return res.status(500).json({ error: err.message });
  }
}
