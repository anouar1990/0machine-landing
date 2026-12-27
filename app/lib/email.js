import { SESClient, SendEmailCommand } from "@aws-sdk/client-ses";

let sesClientInstance = null;

function getSesClient() {
  const region = process.env.AWS_REGION || "us-east-1";
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!accessKeyId || !secretAccessKey) {
    return null;
  }

  if (!sesClientInstance) {
    sesClientInstance = new SESClient({
      region,
      credentials: { accessKeyId, secretAccessKey },
    });
  }
  return sesClientInstance;
}

export async function sendSubscriptionReceiptEmail({
  userEmail,
  planName = '0machine Pro',
  billingCycle = 'annual',
  amountPaid = '$149.00',
  nextBillingDate,
  invoiceId = '',
  supabaseAdmin = null,
}) {
  if (!userEmail) return;

  const formattedCycle = billingCycle === 'annual' ? 'Annual (1 Year)' : 'Monthly (1 Month)';
  const formattedDate = nextBillingDate ? new Date(nextBillingDate).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }) : 'Next Billing Period';

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #111317; color: #F1F5F9; margin: 0; padding: 40px 20px; }
    .container { max-width: 600px; margin: 0 auto; background: #1A1D21; border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 32px; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
    .header { text-align: center; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 24px; margin-bottom: 24px; }
    .logo { font-size: 24px; font-weight: 900; color: #FE7733; text-transform: uppercase; letter-spacing: 2px; }
    .badge { display: inline-block; background: rgba(16, 185, 129, 0.15); color: #10B981; border: 1px solid rgba(16, 185, 129, 0.3); font-weight: 700; font-size: 11px; padding: 4px 12px; border-radius: 50px; text-transform: uppercase; margin-top: 8px; }
    .title { font-size: 22px; font-weight: 800; color: #FFFFFF; margin-top: 16px; margin-bottom: 8px; }
    .text { font-size: 14px; color: #94A3B8; line-height: 1.6; margin-bottom: 20px; }
    .box { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; padding: 20px; margin-bottom: 24px; }
    .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.05); font-size: 13px; }
    .row:last-child { border-bottom: none; }
    .label { color: #8B95A8; }
    .value { font-weight: 700; color: #FFFFFF; text-align: right; }
    .highlight { color: #FE7733; }
    .section-title { font-size: 15px; font-weight: 700; color: #FFFFFF; margin-top: 24px; margin-bottom: 8px; }
    .btn { display: block; width: 100%; text-align: center; background: #FE7733; color: #FFFFFF; font-weight: 700; font-size: 14px; padding: 14px 0; border-radius: 12px; text-decoration: none; margin-top: 24px; }
    .footer { text-align: center; font-size: 12px; color: #64748B; margin-top: 32px; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 20px; }
    .support-link { color: #FE7733; text-decoration: none; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo"><img src="https://www.0machine.com/logo.png" alt="0Machine" height="28" style="display:block;margin:0 auto;height:28px;width:auto;border:0;" /></div>
      <div class="badge">Payment Confirmed & Verified</div>
      <div class="title">Welcome to ${planName}! 🎉</div>
      <div class="text">Thank you for subscribing to 0Machine. Your workshop account has been upgraded with full access to all Pro tools and features.</div>
    </div>

    <div class="box">
      <div class="row">
        <span class="label">Plan Name</span>
        <span class="value highlight">${planName}</span>
      </div>
      <div class="row">
        <span class="label">Billing Cycle</span>
        <span class="value">${formattedCycle}</span>
      </div>
      <div class="row">
        <span class="label">Next Billing Date</span>
        <span class="value" style="color:#10B981;">📅 ${formattedDate}</span>
      </div>
      <div class="row">
        <span class="label">Subscription Status</span>
        <span class="value" style="color:#10B981;">Active</span>
      </div>
    </div>

    <div class="section-title">💬 Need Help or Experiencing Issues?</div>
    <div class="text">
      If you ever experience any issue, need help setting up your laser machine presets or material stock inventory, our team is here for you. Simply contact us anytime at <a href="mailto:0machine@cooldelo.com" class="support-link">0machine@cooldelo.com</a>.
    </div>

    <a href="https://app.0machine.com" class="btn">Launch Workshop Dashboard →</a>

    <div class="footer">
      <div style="font-size:11px;font-weight:600;color:#E4E4E7;margin-bottom:8px;">
        <span style="color:#FE7733;">&#9829;</span> Sent with love from 0Machine
      </div>
      <div style="font-size:10px;color:#64748B;line-height:1.5;">
        COOLDELO LABS LLC · 1209 Mountain Rd Pl NE, Ste R, Albuquerque, NM 87110, United States<br/>
        <a href="mailto:support@0machine.com" class="support-link">support@0machine.com</a> · <a href="https://app.0machine.com" class="support-link">app.0machine.com</a>
      </div>
    </div>
  </div>
</body>
</html>
  `;

  const fromEmail = process.env.SES_FROM_EMAIL || "0machine@cooldelo.com";
  const fromName = process.env.SES_FROM_NAME || "0Machine";
  const subject = `Welcome to ${planName} — Subscription Receipt & Next Renewal Date`;
  const textContent = [
    `Welcome to ${planName}!`,
    '',
    `Plan Name: ${planName}`,
    `Billing Cycle: ${formattedCycle}`,
    ...(amountPaid ? [`Amount Paid: ${amountPaid}`] : []),
    ...(invoiceId ? [`Invoice ID: ${invoiceId}`] : []),
    `Next Billing Date: ${formattedDate}`,
    'Subscription Status: Active',
    '',
    'Launch Workshop Dashboard: https://app.0machine.com',
    'Support: support@0machine.com',
    '',
    '---',
    'Sent with love from 0Machine',
    'COOLDELO LABS LLC · 1209 Mountain Rd Pl NE, Ste R, Albuquerque, NM 87110, United States',
  ].join('\n');

  // 1. Primary path: Email Studio provider failover engine (AWS SES SMTP/API -> Resend -> others)
  if (supabaseAdmin) {
    try {
      const { sendWithProviderFailover } = await import('./email-providers.js');
      const failoverRes = await sendWithProviderFailover(supabaseAdmin, {
        toEmail: userEmail,
        subject,
        html: htmlContent,
        text: textContent,
      });
      if (failoverRes?.ok) {
        console.log(`[EMAIL RECEIPT] Sent via ${failoverRes.provider} to ${userEmail}`);
        return { success: true, provider: failoverRes.provider, messageId: failoverRes.messageId };
      }
      console.warn(`[EMAIL RECEIPT] Failover returned non-ok (${failoverRes?.error || 'unknown'}); trying env fallback.`);
    } catch (err) {
      console.warn('[EMAIL RECEIPT] Failover engine error; trying env fallback:', err?.message || err);
    }
  }

  // 2. Direct AWS SES SDK fallback (when AWS env keys are present)
  const client = getSesClient();
  if (client) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const command = new SendEmailCommand({
        Source: `${fromName} <${fromEmail}>`,
        Destination: { ToAddresses: [userEmail] },
        Message: {
          Subject: { Data: subject, Charset: "UTF-8" },
          Body: {
            Html: { Data: htmlContent, Charset: "UTF-8" },
            Text: { Data: textContent, Charset: "UTF-8" },
          },
        },
      });
      const response = await client.send(command, { abortSignal: controller.signal });
      console.log(`[EMAIL SES] Sent subscription receipt to ${userEmail} (MessageId: ${response.MessageId})`);
      return { success: true, provider: "aws_ses", messageId: response.MessageId };
    } catch (err) {
      console.error(`[EMAIL SES] Failed to send subscription receipt to ${userEmail}:`, err?.message || err);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // 3. Direct Resend env fallback (ensures receipts never silently drop on Vercel)
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${fromName} <${fromEmail}>`,
          to: [userEmail],
          subject,
          html: htmlContent,
          text: textContent,
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        console.log(`[EMAIL RESEND] Sent subscription receipt to ${userEmail} (id: ${data?.id || 'ok'})`);
        return { success: true, provider: 'resend', messageId: data?.id || null };
      }
      console.error(`[EMAIL RESEND] Failed to send receipt (${res.status}):`, data?.message || 'error');
      return { success: false, provider: 'resend', error: data?.message || `HTTP ${res.status}` };
    } catch (err) {
      console.error('[EMAIL RESEND] Error sending receipt:', err?.message || err);
      return { success: false, provider: 'resend', error: err?.message || 'Resend send failed' };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  console.warn(`[EMAIL RECEIPT] Skipping subscription receipt for ${userEmail}: no provider configured.`);
  return { success: false, skipped: true, reason: "No email provider configured" };
}
