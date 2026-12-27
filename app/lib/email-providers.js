import { SESClient, SendRawEmailCommand } from '@aws-sdk/client-ses';
import nodemailer from 'nodemailer';
import { decryptGatewaySecrets } from './payment-vault.js';
import { resolveDefaultSmtpHost } from './smtp-csv-parser.js';

export const EMAIL_PROVIDER_IDS = [
  'aws_ses',
  'resend',
  'brevo',
  'sendgrid',
  'postmark',
  'mailgun',
];

const PROVIDER_TIMEOUT_MS = 12000;

export const EMAIL_PROVIDER_CATALOG = {
  aws_ses: {
    id: 'aws_ses',
    displayName: 'AWS SES',
    description: 'High-volume production sending (up to 50,000/day). Reuses AWS env keys automatically if not overridden.',
    secretFields: [
      { key: 'accessKeyId', label: 'AWS Access Key ID', placeholder: 'AKIA...' },
      { key: 'secretAccessKey', label: 'AWS Secret Access Key', placeholder: 'Secret key' },
      { key: 'smtpUsername', label: 'SMTP Username', placeholder: 'AKIA...' },
      { key: 'smtpPassword', label: 'SMTP Password', placeholder: 'SMTP password' },
    ],
    publicFields: [
      { key: 'region', label: 'AWS Region', placeholder: 'us-east-1' },
      { key: 'smtpHost', label: 'SMTP Host', placeholder: 'email-smtp.us-east-1.amazonaws.com' },
      { key: 'smtpPort', label: 'SMTP Port', placeholder: '587' },
    ],
    defaultDailyLimit: 50000,
    docsHint: 'Upload your AWS SES SMTP credentials.csv (port 587 STARTTLS) or IAM access keys, and verify your sending domain (SPF + DKIM).',
  },
  resend: {
    id: 'resend',
    displayName: 'Resend',
    description: 'Developer-first transactional & broadcast email API with clean deliverability.',
    secretFields: [
      { key: 'apiKey', label: 'Resend API Key', placeholder: 're_...' },
      { key: 'smtpUsername', label: 'SMTP Username', placeholder: 'resend' },
      { key: 'smtpPassword', label: 'SMTP Password', placeholder: 're_...' },
    ],
    publicFields: [
      { key: 'smtpHost', label: 'SMTP Host', placeholder: 'smtp.resend.com' },
      { key: 'smtpPort', label: 'SMTP Port', placeholder: '587' },
    ],
    defaultDailyLimit: 3000,
    docsHint: 'Use a verified sender domain in Resend (e.g. hello@mail.0machine.com).',
  },
  brevo: {
    id: 'brevo',
    displayName: 'Brevo',
    description: 'Brevo (Sendinblue) transactional SMTP API with generous European/global throughput.',
    secretFields: [
      { key: 'apiKey', label: 'Brevo API Key (v3)', placeholder: 'xkeysib-...' },
      { key: 'smtpUsername', label: 'SMTP Username', placeholder: 'your-login@smtp-brevo.com' },
      { key: 'smtpPassword', label: 'SMTP Password', placeholder: 'xsmtpsib-...' },
    ],
    publicFields: [
      { key: 'smtpHost', label: 'SMTP Host', placeholder: 'smtp-relay.brevo.com' },
      { key: 'smtpPort', label: 'SMTP Port', placeholder: '587' },
    ],
    defaultDailyLimit: 10000,
    docsHint: 'Create an API key under Brevo SMTP & API settings.',
  },
  sendgrid: {
    id: 'sendgrid',
    displayName: 'SendGrid',
    description: 'Twilio SendGrid Mail Send v3 API for scalable campaign & transactional delivery.',
    secretFields: [
      { key: 'apiKey', label: 'SendGrid API Key', placeholder: 'SG....' },
      { key: 'smtpUsername', label: 'SMTP Username', placeholder: 'apikey' },
      { key: 'smtpPassword', label: 'SMTP Password', placeholder: 'SG....' },
    ],
    publicFields: [
      { key: 'smtpHost', label: 'SMTP Host', placeholder: 'smtp.sendgrid.net' },
      { key: 'smtpPort', label: 'SMTP Port', placeholder: '587' },
    ],
    defaultDailyLimit: 10000,
    docsHint: 'Grant Mail Send permission when generating your SendGrid API key.',
  },
  postmark: {
    id: 'postmark',
    displayName: 'Postmark',
    description: 'Ultra-fast transactional email delivery with top inbox placement.',
    secretFields: [
      { key: 'serverToken', label: 'Postmark Server Token', placeholder: 'xxxxxxxx-xxxx-...' },
      { key: 'smtpUsername', label: 'SMTP Username', placeholder: 'Server token' },
      { key: 'smtpPassword', label: 'SMTP Password', placeholder: 'Server token' },
    ],
    publicFields: [
      { key: 'messageStream', label: 'Message Stream (optional)', placeholder: 'outbound' },
      { key: 'smtpHost', label: 'SMTP Host', placeholder: 'smtp.postmarkapp.com' },
      { key: 'smtpPort', label: 'SMTP Port', placeholder: '587' },
    ],
    defaultDailyLimit: 10000,
    docsHint: 'Use a broadcast stream for bulk offers or outbound for transactional alerts.',
  },
  mailgun: {
    id: 'mailgun',
    displayName: 'Mailgun',
    description: 'Flexible bulk & transactional email API supporting US and EU endpoints.',
    secretFields: [
      { key: 'apiKey', label: 'Mailgun API Key', placeholder: 'key-...' },
      { key: 'smtpUsername', label: 'SMTP Username', placeholder: 'postmaster@mail.0machine.com' },
      { key: 'smtpPassword', label: 'SMTP Password', placeholder: 'SMTP password' },
    ],
    publicFields: [
      { key: 'domain', label: 'Mailgun Domain', placeholder: 'mail.0machine.com' },
      { key: 'region', label: 'Region (us or eu)', placeholder: 'us' },
      { key: 'smtpHost', label: 'SMTP Host', placeholder: 'smtp.mailgun.org' },
      { key: 'smtpPort', label: 'SMTP Port', placeholder: '587' },
    ],
    defaultDailyLimit: 10000,
    docsHint: 'Enter your verified Mailgun sending domain (e.g. mail.0machine.com).',
  },
};

export function maskSecret(value) {
  const s = String(value ?? '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••';
  return `••••${s.slice(-4)}`;
}

export function resolveProviderSecrets(row) {
  const stored = row?.encrypted_secrets ? decryptGatewaySecrets(row.encrypted_secrets) : {};
  const id = row?.id;
  const publicConfig = row?.public_config && typeof row.public_config === 'object' ? row.public_config : {};
  const regionDefault = id === 'mailgun'
    ? publicConfig.region || process.env.MAILGUN_REGION || 'us'
    : publicConfig.region || process.env.AWS_REGION || 'us-east-1';

  const smtpUsername =
    stored.smtpUsername ||
    (id === 'aws_ses' ? process.env.AWS_SES_SMTP_USERNAME || '' : '');
  const smtpPassword =
    stored.smtpPassword ||
    (id === 'aws_ses' ? process.env.AWS_SES_SMTP_PASSWORD || '' : '');
  const smtpHost =
    String(publicConfig.smtpHost || '').trim() ||
    resolveDefaultSmtpHost(id, regionDefault);
  const parsedPort = parseInt(publicConfig.smtpPort, 10);
  const smtpPort = [25, 465, 587, 2525].includes(parsedPort) ? parsedPort : 587;
  const hasSmtp = Boolean(smtpUsername && smtpPassword && smtpHost);
  const preferredTransport = publicConfig.transport === 'smtp' ? 'smtp' : 'api';

  const finalize = ({ apiSecrets, extraPublic = {}, hasApi, envFallbackReady }) => {
    const isConfigured = hasApi || hasSmtp;
    const activeTransport =
      preferredTransport === 'smtp' && hasSmtp
        ? 'smtp'
        : hasApi
        ? 'api'
        : hasSmtp
        ? 'smtp'
        : preferredTransport;
    return {
      secrets: {
        ...apiSecrets,
        ...(smtpUsername ? { smtpUsername } : {}),
        ...(smtpPassword ? { smtpPassword } : {}),
      },
      publicConfig: {
        ...publicConfig,
        ...extraPublic,
        smtpHost,
        smtpPort,
        transport: publicConfig.transport || activeTransport,
      },
      isConfigured,
      hasApi,
      hasSmtp,
      activeTransport,
      envFallbackReady,
    };
  };

  if (id === 'aws_ses') {
    const accessKeyId = stored.accessKeyId || process.env.AWS_ACCESS_KEY_ID || '';
    const secretAccessKey = stored.secretAccessKey || process.env.AWS_SECRET_ACCESS_KEY || '';
    const region = publicConfig.region || process.env.AWS_REGION || 'us-east-1';
    const envFallbackReady = Boolean(
      (!stored.accessKeyId && !stored.secretAccessKey && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) ||
      (!stored.smtpUsername && !stored.smtpPassword && process.env.AWS_SES_SMTP_USERNAME && process.env.AWS_SES_SMTP_PASSWORD)
    );
    return finalize({
      apiSecrets: { accessKeyId, secretAccessKey },
      extraPublic: { region },
      hasApi: Boolean(accessKeyId && secretAccessKey),
      envFallbackReady,
    });
  }

  if (id === 'resend') {
    const apiKey = stored.apiKey || process.env.RESEND_API_KEY || '';
    return finalize({
      apiSecrets: { apiKey },
      hasApi: Boolean(apiKey),
      envFallbackReady: Boolean(!stored.apiKey && process.env.RESEND_API_KEY),
    });
  }

  if (id === 'brevo') {
    const apiKey = stored.apiKey || process.env.BREVO_API_KEY || '';
    return finalize({
      apiSecrets: { apiKey },
      hasApi: Boolean(apiKey),
      envFallbackReady: Boolean(!stored.apiKey && process.env.BREVO_API_KEY),
    });
  }

  if (id === 'sendgrid') {
    const apiKey = stored.apiKey || process.env.SENDGRID_API_KEY || '';
    return finalize({
      apiSecrets: { apiKey },
      hasApi: Boolean(apiKey),
      envFallbackReady: Boolean(!stored.apiKey && process.env.SENDGRID_API_KEY),
    });
  }

  if (id === 'postmark') {
    const serverToken = stored.serverToken || process.env.POSTMARK_SERVER_TOKEN || '';
    return finalize({
      apiSecrets: { serverToken },
      hasApi: Boolean(serverToken),
      envFallbackReady: Boolean(!stored.serverToken && process.env.POSTMARK_SERVER_TOKEN),
    });
  }

  if (id === 'mailgun') {
    const apiKey = stored.apiKey || process.env.MAILGUN_API_KEY || '';
    const domain = publicConfig.domain || process.env.MAILGUN_DOMAIN || '';
    const region = publicConfig.region || process.env.MAILGUN_REGION || 'us';
    return finalize({
      apiSecrets: { apiKey },
      extraPublic: { domain, region },
      hasApi: Boolean(apiKey && domain),
      envFallbackReady: Boolean(!stored.apiKey && process.env.MAILGUN_API_KEY && domain),
    });
  }

  return {
    secrets: {},
    publicConfig,
    isConfigured: false,
    hasApi: false,
    hasSmtp: false,
    activeTransport: 'api',
    envFallbackReady: false,
  };
}

export function formatProviderForAdmin(row) {
  const catalog = EMAIL_PROVIDER_CATALOG[row.id] || {};
  const resolved = resolveProviderSecrets(row);
  const storedRaw = row?.encrypted_secrets ? decryptGatewaySecrets(row.encrypted_secrets) : {};
  const secretMasks = {};

  for (const field of catalog.secretFields || []) {
    const val = storedRaw[field.key] || '';
    secretMasks[field.key] = val ? maskSecret(val) : '';
  }

  const todayUtc = new Date().toISOString().slice(0, 10);
  const sentToday = row.sent_today_date === todayUtc ? Number(row.sent_today || 0) : 0;

  return {
    id: row.id,
    displayName: row.display_name || catalog.displayName || row.id,
    description: catalog.description || '',
    docsHint: catalog.docsHint || '',
    secretFields: catalog.secretFields || [],
    publicFields: catalog.publicFields || [],
    enabled: Boolean(row.enabled),
    isActive: Boolean(row.is_active),
    priority: Number(row.priority ?? 10),
    dailyLimit: Number(row.daily_limit ?? catalog.defaultDailyLimit ?? 1000),
    sentToday,
    sentTodayDate: todayUtc,
    fromEmail: row.from_email || process.env.SES_FROM_EMAIL || '0machine@cooldelo.com',
    fromName: row.from_name || process.env.SES_FROM_NAME || '0Machine · Cut',
    replyTo: row.reply_to || '',
    publicConfig: resolved.publicConfig,
    secretMasks,
    isConfigured: resolved.isConfigured,
    hasApi: resolved.hasApi,
    hasSmtp: resolved.hasSmtp,
    activeTransport: resolved.activeTransport,
    envFallbackReady: resolved.envFallbackReady,
    lastTestAt: row.last_test_at || null,
    lastTestOk: typeof row.last_test_ok === 'boolean' ? row.last_test_ok : null,
    lastError: row.last_error || null,
  };
}

function encodeHeaderWord(value) {
  const s = String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
  if (/^[\x20-\x7E]*$/.test(s)) {
    return s;
  }
  return `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`;
}

function wrapBase64(str) {
  const b64 = Buffer.from(String(str ?? ''), 'utf8').toString('base64');
  return b64.match(/.{1,76}/g)?.join('\r\n') || '';
}

export function buildRawMimeEmail({
  fromName = '0Machine · Cut',
  fromEmail = '0machine@cooldelo.com',
  replyTo = '',
  toEmail,
  subject,
  html,
  text,
  unsubscribeUrl = '',
}) {
  const boundary = `----=_0Machine_${Date.now().toString(16)}_${Math.random().toString(16).slice(2, 10)}`;
  const safeFromName = String(fromName).replace(/["\r\n]/g, '').trim();
  const cleanFromEmail = String(fromEmail).replace(/[\r\n<>]/g, '').trim();
  const cleanToEmail = String(toEmail).replace(/[\r\n<>]/g, '').trim();

  const headers = [
    `From: "${encodeHeaderWord(safeFromName)}" <${cleanFromEmail}>`,
    `To: <${cleanToEmail}>`,
    `Subject: ${encodeHeaderWord(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  if (replyTo) {
    headers.push(`Reply-To: <${String(replyTo).replace(/[\r\n<>]/g, '').trim()}>`);
  }

  if (unsubscribeUrl) {
    headers.push(`List-Unsubscribe: <${unsubscribeUrl}>`);
    headers.push('List-Unsubscribe-Post: List-Unsubscribe=One-Click');
  }

  const body = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(text || ''),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(html || ''),
    '',
    `--${boundary}--`,
  ];

  return `${headers.join('\r\n')}\r\n\r\n${body.join('\r\n')}`;
}

async function fetchWithTimeout(fetchImpl, url, options) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    return await fetchImpl(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function sendViaSmtp(
  {
    providerId = 'smtp',
    host,
    port = 587,
    username,
    password,
    fromName,
    fromEmail,
    replyTo,
    toEmail,
    subject,
    html,
    text,
    unsubscribeUrl = '',
  },
  { createTransportImpl = nodemailer.createTransport } = {}
) {
  const cleanHost = String(host || '').trim();
  const numericPort = [25, 465, 587, 2525].includes(parseInt(port, 10))
    ? parseInt(port, 10)
    : 587;
  if (!cleanHost || !username || !password) {
    return {
      ok: false,
      provider: providerId,
      status: 400,
      error: 'SMTP host, username, and password are required.',
    };
  }

  const transporter = createTransportImpl({
    host: cleanHost,
    port: numericPort,
    secure: numericPort === 465,
    requireTLS: numericPort === 587 || numericPort === 25,
    auth: {
      user: String(username).trim(),
      pass: String(password).trim(),
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 12000,
  });

  const headers = unsubscribeUrl
    ? {
        'List-Unsubscribe': `<${unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      }
    : undefined;

  try {
    const info = await transporter.sendMail({
      from: `"${String(fromName || '0Machine').replace(/"/g, '')}" <${fromEmail}>`,
      to: toEmail,
      replyTo: replyTo || fromEmail,
      subject,
      text,
      html,
      headers,
    });
    return {
      ok: true,
      provider: providerId,
      transport: 'smtp',
      messageId: info?.messageId || '',
    };
  } catch (err) {
    const code = Number(err?.responseCode || 0);
    return {
      ok: false,
      provider: providerId,
      transport: 'smtp',
      status: code || 502,
      error: err?.message || 'SMTP send failed',
    };
  } finally {
    if (typeof transporter?.close === 'function') {
      try {
        transporter.close();
      } catch {
        // ignore close errors
      }
    }
  }
}

export async function sendViaProvider(
  providerConfig,
  message,
  { fetchImpl = fetch, createTransportImpl = nodemailer.createTransport } = {}
) {
  const id = providerConfig.id;
  const fromEmail = providerConfig.fromEmail || process.env.SES_FROM_EMAIL || '0machine@cooldelo.com';
  const fromName = providerConfig.fromName || process.env.SES_FROM_NAME || '0Machine · Cut';
  const replyTo = providerConfig.replyTo || fromEmail;
  const secrets = providerConfig.secrets || {};
  const publicConfig = providerConfig.publicConfig || {};
  const { toEmail, subject, html, text, unsubscribeUrl = '' } = message;

  const hasApiCreds =
    id === 'aws_ses'
      ? Boolean(secrets.accessKeyId && secrets.secretAccessKey)
      : id === 'postmark'
      ? Boolean(secrets.serverToken)
      : id === 'mailgun'
      ? Boolean(secrets.apiKey && publicConfig.domain)
      : Boolean(secrets.apiKey);

  const hasSmtpCreds = Boolean(secrets.smtpUsername && secrets.smtpPassword);
  const useSmtp =
    (providerConfig.transport === 'smtp' && hasSmtpCreds) ||
    (!hasApiCreds && hasSmtpCreds);

  if (useSmtp) {
    const smtpHost =
      String(publicConfig.smtpHost || '').trim() ||
      resolveDefaultSmtpHost(id, publicConfig.region);
    return sendViaSmtp(
      {
        providerId: id,
        host: smtpHost,
        port: publicConfig.smtpPort || 587,
        username: secrets.smtpUsername,
        password: secrets.smtpPassword,
        fromName,
        fromEmail,
        replyTo,
        toEmail,
        subject,
        html,
        text,
        unsubscribeUrl,
      },
      { createTransportImpl }
    );
  }

  const listHeaders = unsubscribeUrl
    ? {
        'List-Unsubscribe': `<${unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      }
    : {};

  if (id === 'aws_ses') {
    if (!secrets.accessKeyId || !secrets.secretAccessKey) {
      return { ok: false, provider: id, status: 400, error: 'AWS SES credentials missing.' };
    }
    const client = new SESClient({
      region: publicConfig.region || 'us-east-1',
      credentials: {
        accessKeyId: secrets.accessKeyId,
        secretAccessKey: secrets.secretAccessKey,
      },
    });
    const rawMime = buildRawMimeEmail({
      fromName,
      fromEmail,
      replyTo,
      toEmail,
      subject,
      html,
      text,
      unsubscribeUrl,
    });
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
    try {
      const response = await client.send(
        new SendRawEmailCommand({
          RawMessage: { Data: Buffer.from(rawMime, 'utf8') },
        }),
        { abortSignal: controller.signal }
      );
      return { ok: true, provider: id, messageId: response?.MessageId || '' };
    } catch (err) {
      return {
        ok: false,
        provider: id,
        status: Number(err?.$metadata?.httpStatusCode || 500),
        error: err?.message || 'AWS SES send failed',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  if (id === 'resend') {
    if (!secrets.apiKey) {
      return { ok: false, provider: id, status: 400, error: 'Resend API key missing.' };
    }
    try {
      const res = await fetchWithTimeout(fetchImpl, 'https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secrets.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${fromName} <${fromEmail}>`,
          to: [toEmail],
          reply_to: replyTo,
          subject,
          html,
          text,
          headers: listHeaders,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          ok: false,
          provider: id,
          status: res.status,
          error: data?.message || data?.error || `Resend HTTP ${res.status}`,
        };
      }
      return { ok: true, provider: id, messageId: data?.id || '' };
    } catch (err) {
      return { ok: false, provider: id, status: 502, error: err?.message || 'Resend request failed' };
    }
  }

  if (id === 'brevo') {
    if (!secrets.apiKey) {
      return { ok: false, provider: id, status: 400, error: 'Brevo API key missing.' };
    }
    try {
      const res = await fetchWithTimeout(fetchImpl, 'https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': secrets.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: fromName, email: fromEmail },
          to: [{ email: toEmail }],
          replyTo: { email: replyTo },
          subject,
          htmlContent: html,
          textContent: text,
          headers: listHeaders,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          ok: false,
          provider: id,
          status: res.status,
          error: data?.message || `Brevo HTTP ${res.status}`,
        };
      }
      return { ok: true, provider: id, messageId: data?.messageId || '' };
    } catch (err) {
      return { ok: false, provider: id, status: 502, error: err?.message || 'Brevo request failed' };
    }
  }

  if (id === 'sendgrid') {
    if (!secrets.apiKey) {
      return { ok: false, provider: id, status: 400, error: 'SendGrid API key missing.' };
    }
    try {
      const res = await fetchWithTimeout(fetchImpl, 'https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secrets.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: toEmail }] }],
          from: { email: fromEmail, name: fromName },
          reply_to: { email: replyTo },
          subject,
          content: [
            { type: 'text/plain', value: text || '' },
            { type: 'text/html', value: html || '' },
          ],
          headers: listHeaders,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        return {
          ok: false,
          provider: id,
          status: res.status,
          error: data?.errors?.[0]?.message || `SendGrid HTTP ${res.status}`,
        };
      }
      return { ok: true, provider: id, messageId: res.headers?.get?.('x-message-id') || '' };
    } catch (err) {
      return { ok: false, provider: id, status: 502, error: err?.message || 'SendGrid request failed' };
    }
  }

  if (id === 'postmark') {
    if (!secrets.serverToken) {
      return { ok: false, provider: id, status: 400, error: 'Postmark server token missing.' };
    }
    try {
      const headersArray = Object.entries(listHeaders).map(([Name, Value]) => ({ Name, Value }));
      const res = await fetchWithTimeout(fetchImpl, 'https://api.postmarkapp.com/email', {
        method: 'POST',
        headers: {
          'X-Postmark-Server-Token': secrets.serverToken,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          From: `${fromName} <${fromEmail}>`,
          To: toEmail,
          ReplyTo: replyTo,
          Subject: subject,
          HtmlBody: html,
          TextBody: text,
          MessageStream: publicConfig.messageStream || 'outbound',
          Headers: headersArray,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          ok: false,
          provider: id,
          status: res.status,
          error: data?.Message || `Postmark HTTP ${res.status}`,
        };
      }
      return { ok: true, provider: id, messageId: data?.MessageID || '' };
    } catch (err) {
      return { ok: false, provider: id, status: 502, error: err?.message || 'Postmark request failed' };
    }
  }

  if (id === 'mailgun') {
    const domain = publicConfig.domain || '';
    if (!secrets.apiKey || !domain) {
      return { ok: false, provider: id, status: 400, error: 'Mailgun API key or domain missing.' };
    }
    const baseHost = String(publicConfig.region || 'us').toLowerCase() === 'eu'
      ? 'https://api.eu.mailgun.net'
      : 'https://api.mailgun.net';
    const form = new URLSearchParams();
    form.set('from', `${fromName} <${fromEmail}>`);
    form.set('to', toEmail);
    form.set('h:Reply-To', replyTo);
    form.set('subject', subject);
    form.set('text', text || '');
    form.set('html', html || '');
    if (unsubscribeUrl) {
      form.set('h:List-Unsubscribe', `<${unsubscribeUrl}>`);
      form.set('h:List-Unsubscribe-Post', 'List-Unsubscribe=One-Click');
    }
    const authToken = Buffer.from(`api:${secrets.apiKey}`, 'utf8').toString('base64');
    try {
      const res = await fetchWithTimeout(fetchImpl, `${baseHost}/v3/${encodeURIComponent(domain)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authToken}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return {
          ok: false,
          provider: id,
          status: res.status,
          error: data?.message || `Mailgun HTTP ${res.status}`,
        };
      }
      return { ok: true, provider: id, messageId: data?.id || '' };
    } catch (err) {
      return { ok: false, provider: id, status: 502, error: err?.message || 'Mailgun request failed' };
    }
  }

  return { ok: false, provider: id, status: 400, error: `Unsupported email provider: ${id}` };
}

export async function sendWithProviderFailover(supabaseAdmin, message, { preferredProviderId = null } = {}) {
  const { data: rows, error } = await supabaseAdmin
    .from('email_providers')
    .select('*')
    .order('is_active', { ascending: false })
    .order('priority', { ascending: true });

  if (error) {
    return { ok: false, error: `Could not load email providers: ${error.message}` };
  }

  const todayUtc = new Date().toISOString().slice(0, 10);
  let candidates = (rows || []).filter((r) => preferredProviderId ? r.id === preferredProviderId : Boolean(r.enabled));

  if (preferredProviderId && candidates.length === 0) {
    return { ok: false, error: `Provider ${preferredProviderId} not found.` };
  }

  let lastError = 'No enabled, configured email provider with remaining daily quota.';
  const attempted = [];

  for (const row of candidates) {
    const resolved = resolveProviderSecrets(row);
    if (!resolved.isConfigured) {
      lastError = `${row.display_name || row.id} is not configured.`;
      continue;
    }

    const currentSent = row.sent_today_date === todayUtc ? Number(row.sent_today || 0) : 0;
    const dailyLimit = Number(row.daily_limit || 1000);
    if (!preferredProviderId && currentSent >= dailyLimit) {
      lastError = `${row.display_name || row.id} reached daily limit (${dailyLimit}).`;
      continue;
    }

    attempted.push(row.id);
    const result = await sendViaProvider(
      {
        id: row.id,
        transport: resolved.activeTransport,
        fromEmail: row.from_email,
        fromName: row.from_name,
        replyTo: row.reply_to,
        secrets: resolved.secrets,
        publicConfig: resolved.publicConfig,
      },
      message
    );

    if (result.ok) {
      await supabaseAdmin
        .from('email_providers')
        .update({
          sent_today: currentSent + 1,
          sent_today_date: todayUtc,
          last_error: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      return { ...result, attempted };
    }

    lastError = result.error || `Failed via ${row.id}`;
    await supabaseAdmin
      .from('email_providers')
      .update({
        last_error: String(lastError).slice(0, 300),
        updated_at: new Date().toISOString(),
      })
      .eq('id', row.id);

    const retryableFailover = !result.status || result.status === 429 || result.status >= 500 || result.status === 402 || result.status === 403;
    if (!retryableFailover && preferredProviderId) {
      return { ok: false, provider: row.id, error: lastError, attempted };
    }
  }

  return { ok: false, error: lastError, attempted };
}
