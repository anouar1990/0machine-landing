export const DEFAULT_SMTP_HOSTS = {
  aws_ses: (region = 'us-east-1') => `email-smtp.${String(region || 'us-east-1').trim().toLowerCase()}.amazonaws.com`,
  resend: () => 'smtp.resend.com',
  brevo: () => 'smtp-relay.brevo.com',
  sendgrid: () => 'smtp.sendgrid.net',
  postmark: () => 'smtp.postmarkapp.com',
  mailgun: (region = 'us') =>
    String(region || 'us').trim().toLowerCase() === 'eu'
      ? 'smtp.eu.mailgun.org'
      : 'smtp.mailgun.org',
};

export function resolveDefaultSmtpHost(providerId, region = 'us-east-1') {
  const fn = DEFAULT_SMTP_HOSTS[providerId];
  return typeof fn === 'function' ? fn(region) : '';
}

function splitCsvRow(line, delimiter) {
  const cells = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function normalizeHeader(h) {
  return String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function extractAwsRegionFromHost(host) {
  const m = String(host || '').match(/email-smtp\.([a-z0-9-]+)\.amazonaws\.com/i);
  return m ? m[1].toLowerCase() : '';
}

function pickValue(headers, row, aliases) {
  for (const alias of aliases) {
    const idx = headers.indexOf(alias);
    if (idx !== -1 && row[idx] !== undefined && String(row[idx]).trim() !== '') {
      return String(row[idx]).trim();
    }
  }
  return '';
}

export function parseProviderCredentialsCsv(
  rawText,
  providerId = 'aws_ses',
  currentRegion = 'us-east-1'
) {
  const clean = String(rawText ?? '').replace(/^\uFEFF/, '').trim();
  if (!clean) {
    return { ok: false, error: 'CSV file is empty.' };
  }

  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      ok: false,
      error: 'CSV must include a header row and at least one credential row.',
    };
  }

  const headerLine = lines[0];
  const delimiter =
    headerLine.includes(';') && !headerLine.includes(',')
      ? ';'
      : headerLine.includes('\t') && !headerLine.includes(',')
      ? '\t'
      : ',';

  const headers = splitCsvRow(headerLine, delimiter).map(normalizeHeader);
  const row = splitCsvRow(lines[1], delimiter);

  const smtpUser = pickValue(headers, row, [
    'smtpusername',
    'smtpuser',
    'username',
    'user',
    'login',
    'smtplogin',
  ]);
  const smtpPass = pickValue(headers, row, [
    'smtppassword',
    'smtppass',
    'password',
    'pass',
  ]);
  const smtpHostRaw = pickValue(headers, row, [
    'smtpendpoint',
    'endpoint',
    'smtphost',
    'host',
    'server',
    'smtpserver',
  ]);
  const smtpPortRaw = pickValue(headers, row, ['smtpport', 'port']);
  const accessKeyId = pickValue(headers, row, [
    'accesskeyid',
    'awsaccesskeyid',
    'accesskey',
  ]);
  const secretAccessKey = pickValue(headers, row, [
    'secretaccesskey',
    'awssecretaccesskey',
    'secretkey',
  ]);
  const apiKey = pickValue(headers, row, [
    'apikey',
    'key',
    'servertoken',
    'token',
    'secret',
  ]);
  const domain = pickValue(headers, row, ['domain', 'mailgundomain', 'sendingdomain']);
  const regionRaw = pickValue(headers, row, ['region', 'awsregion']);
  const fromEmail = pickValue(headers, row, ['fromemail', 'from', 'sender', 'senderemail']);

  // 1. AWS IAM Access Key CSV (check BEFORE generic username alias so "User name" never misclassifies)
  if (accessKeyId && secretAccessKey) {
    const publicConfig = { transport: 'api' };
    if (regionRaw || currentRegion) {
      publicConfig.region = regionRaw || currentRegion;
    }
    return {
      ok: true,
      detectedKind: 'aws_iam',
      summary: 'Imported AWS IAM access keys — click Save provider',
      secrets: { accessKeyId, secretAccessKey },
      publicConfig,
      fromEmail: fromEmail || undefined,
    };
  }

  // 2. AWS SES SMTP credentials.csv OR generic SMTP CSV
  if (smtpUser || smtpPass) {
    const inferredRegion =
      regionRaw ||
      extractAwsRegionFromHost(smtpHostRaw) ||
      currentRegion ||
      (providerId === 'mailgun' ? 'us' : 'us-east-1');
    const smtpHost = smtpHostRaw || resolveDefaultSmtpHost(providerId, inferredRegion);
    const parsedPort = parseInt(smtpPortRaw, 10);
    const smtpPort = [25, 465, 587, 2525].includes(parsedPort) ? parsedPort : 587;

    const secrets = {};
    if (smtpUser) secrets.smtpUsername = smtpUser;
    if (smtpPass) secrets.smtpPassword = smtpPass;

    const publicConfig = {
      transport: 'smtp',
      smtpHost,
      smtpPort,
    };
    if (inferredRegion && (providerId === 'aws_ses' || providerId === 'mailgun')) {
      publicConfig.region = inferredRegion;
    }

    return {
      ok: true,
      detectedKind: 'smtp',
      summary: `Imported SMTP credentials (${smtpHost}:${smtpPort}) — click Save provider`,
      secrets,
      publicConfig,
      fromEmail: fromEmail || undefined,
    };
  }

  // 3. Generic Provider API Key CSV
  if (apiKey) {
    const secrets =
      providerId === 'postmark' ? { serverToken: apiKey } : { apiKey };
    const publicConfig = { transport: 'api' };
    if (domain) publicConfig.domain = domain;
    if (regionRaw) publicConfig.region = regionRaw;

    return {
      ok: true,
      detectedKind: 'api_key',
      summary: `Imported API key${domain ? ` (domain: ${domain})` : ''} — click Save provider`,
      secrets,
      publicConfig,
      fromEmail: fromEmail || undefined,
    };
  }

  return {
    ok: false,
    error:
      'Could not find recognized SMTP or API columns (expected Smtp Username / Smtp Password, Access key ID / Secret access key, or API Key).',
  };
}
