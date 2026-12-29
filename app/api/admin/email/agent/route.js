import { NextResponse } from 'next/server';
import { requireAdminAccess } from '../../../../lib/admin-auth.js';
import { computeEmailAnalytics } from '../../../../lib/email-tracking.js';
import { EMAIL_SEGMENTS, contactMatchesSegment } from '../../../../lib/email-segments.js';
import {
  callGroqAgentJson,
  sanitizeAgentMessages,
  validateEmailAgentAction,
} from '../../../../lib/admin-agents.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(req) {
  const auth = await requireAdminAccess(req, { requireFullAdmin: true });
  if (auth.errorResponse) return auth.errorResponse;
  const { supabaseAdmin } = auth;

  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GROQ_API_KEY is not configured on the server.' },
      { status: 503 }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const messages = sanitizeAgentMessages(body?.messages, 8, 2000);
  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    return NextResponse.json({ error: 'Please send a user message.' }, { status: 400 });
  }

  try {
    const nowIso = new Date().toISOString();
    const [
      { count: subscribedCount },
      { count: unsubscribedCount },
      { count: pendingQueueCount },
      { count: dueQueueCount },
      { count: sentQueueCount },
      { count: failedQueueCount },
      { data: flows },
      { data: campaigns },
      { data: sentRows },
    ] = await Promise.all([
      supabaseAdmin.from('email_contacts').select('*', { count: 'exact', head: true }).eq('status', 'subscribed'),
      supabaseAdmin.from('email_contacts').select('*', { count: 'exact', head: true }).neq('status', 'subscribed'),
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('status', 'pending').lte('scheduled_for', nowIso),
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('status', 'sent'),
      supabaseAdmin.from('email_send_queue').select('*', { count: 'exact', head: true }).eq('status', 'failed'),
      supabaseAdmin.from('email_flows').select('id, name, enabled, trigger_type, steps').order('id', { ascending: true }),
      supabaseAdmin
        .from('email_campaigns')
        .select('id, name, target_tag, status, sent_count, total_recipients')
        .order('created_at', { ascending: false })
        .limit(8),
      supabaseAdmin
        .from('email_send_queue')
        .select('source_type, source_id, status, to_email, sent_at, payload')
        .eq('status', 'sent')
        .order('sent_at', { ascending: false })
        .limit(2000),
    ]);

    const analytics = computeEmailAnalytics(sentRows || []);
    const segmentCounts = Object.fromEntries(EMAIL_SEGMENTS.map((s) => [s.id, 0]));
    const tagCounts = new Map();

    let offset = 0;
    const SCAN = 1000;
    while (offset < 20000) {
      const { data: cRows, error: cErr } = await supabaseAdmin
        .from('email_contacts')
        .select('email, tags, status')
        .eq('status', 'subscribed')
        .range(offset, offset + SCAN - 1);
      if (cErr || !cRows || cRows.length === 0) break;
      for (const row of cRows) {
        for (const t of row.tags || []) {
          if (!t) continue;
          tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
        }
        for (const seg of EMAIL_SEGMENTS) {
          if (contactMatchesSegment(row, seg.id, analytics)) {
            segmentCounts[seg.id] += 1;
          }
        }
      }
      if (cRows.length < SCAN) break;
      offset += SCAN;
    }

    const topTags = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([tag, count]) => ({ tag, count }));

    const flowSummary = (flows || []).map((f) => ({
      id: f.id,
      name: f.name,
      enabled: f.enabled,
      trigger_type: f.trigger_type,
      steps: (Array.isArray(f.steps) ? f.steps : []).map((s, idx) => ({
        stepIndex: idx,
        delayHours: s.delayHours ?? 0,
        subject: s.subject || '',
      })),
      metrics: analytics.byFlow[f.id] || null,
    }));

    const contextSnapshot = {
      contacts: { subscribed: subscribedCount || 0, unsubscribed: unsubscribedCount || 0 },
      queue: {
        pending: pendingQueueCount || 0,
        due: dueQueueCount || 0,
        sent: sentQueueCount || 0,
        failed: failedQueueCount || 0,
      },
      overallAnalytics: analytics.overall,
      segments: EMAIL_SEGMENTS.map((s) => ({ id: s.id, label: s.label, count: segmentCounts[s.id] || 0 })),
      topTags,
      flows: flowSummary,
      recentCampaigns: campaigns || [],
    };

    const systemPrompt = `You are the **0Machine Email Agent** inside the 0Machine Admin Email Studio (https://www.0machine.com — SaaS Workshop OS for laser cutting, CNC, LightBurn, xTool, Glowforge, SVG/DXF vectors, Nesting, LaserAI Studio, Cost Calculator).

LIVE EMAIL STUDIO SNAPSHOT:
${JSON.stringify(contextSnapshot)}

SCOPE & RULES:
- Stay strictly focused on 0Machine email marketing, AWS SES deliverability/warmup, Smart Segments, Flows, Campaigns, and revenue optimization.
- Reply in the SAME language the admin wrote in (Moroccan Darija, French, Arabic, or English) inside "reply".
- Write actual email copy (subject, headline, bodyParagraphs) in crisp, natural English unless the admin explicitly asks for another language.
- Zero AI clichés ("It's not X, it's Y", "supercharge", "seamless", "unlock", "game-changing"), zero markdown "**" bold inside bodyParagraphs, zero fake "Re:" subjects. Never invent fake numbers or promise dead links.
- For AWS SES safety, prefer dailyCap 150-300 (or splitDays 14-25) and smartSendHours: 24 unless the admin explicitly requests otherwise.
- When referencing a Smart Segment in targetTag or tag, prefix with "segment:" (e.g. "segment:free_not_paid", "segment:engaged_30d", "segment:past_buyers_not_paid", "segment:never_emailed").
- Whenever the admin asks you to audit/explain only, set "action": null.
- Whenever the admin asks to draft/queue a campaign, enroll a flow, edit a flow step, or send a test email, return ONE structured "action" object matching one of these EXACT shapes (the admin must click Approve before anything runs):

1. create_and_queue_campaign:
   { "type": "create_and_queue_campaign", "name": "...", "targetTag": "segment:free_not_paid", "subject": "<=60 chars", "previewText": "<=100 chars", "badge": "SHORT BADGE", "headline": "...", "bodyParagraphs": ["p1", "p2", "p3"], "ctaLabel": "Action →", "ctaUrl": "https://www.0machine.com/#pricing", "dailyCap": 200, "splitDays": 0, "smartSendHours": 24 }
2. enroll_flow:
   { "type": "enroll_flow", "flowId": "past_buyers_launch", "tag": "segment:past_buyers_not_paid", "dailyCap": 200, "splitDays": 25, "exitOnPaid": true, "smartSendHours": 24 }
3. update_flow_step:
   { "type": "update_flow_step", "flowId": "past_buyers_launch", "stepIndex": 1, "patch": { "subject": "...", "previewText": "...", "headline": "...", "bodyParagraphs": ["p1", "p2"] } }
4. send_test_email:
   { "type": "send_test_email", "draft": { "subject": "...", "previewText": "...", "badge": "TEST PREVIEW", "headline": "...", "bodyParagraphs": ["p1", "p2"], "ctaLabel": "Open 0Machine →", "ctaUrl": "https://www.0machine.com/#pricing" } }

Return ONLY valid JSON (no markdown fences):
{ "reply": "concise, actionable response using the live snapshot", "action": null }`;

    const aiRes = await callGroqAgentJson({
      apiKey,
      systemPrompt,
      messages,
      maxTokens: 1400,
      temperature: 0.5,
      timeoutMs: 22000,
    });

    if (!aiRes.ok) {
      return NextResponse.json({ error: aiRes.error || 'Email Agent failed.' }, { status: 502 });
    }

    const reply = String(aiRes.parsed?.reply || '').trim() || 'Done. Review the proposed action below.';
    const safeAction = validateEmailAgentAction(aiRes.parsed?.action);

    return NextResponse.json({
      ok: true,
      model: aiRes.model,
      reply,
      action: safeAction,
    });
  } catch (err) {
    console.error('[EMAIL AGENT ERROR]:', err?.message || err);
    return NextResponse.json({ error: err?.message || 'Email Agent error.' }, { status: 500 });
  }
}
