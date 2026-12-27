import crypto from 'crypto';

const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeEmail(value) {
  const email = String(value ?? '').trim().toLowerCase();
  return EMAIL_REGEX.test(email) ? email : null;
}

export function sanitizeCtaUrl(rawUrl, fallback = 'https://app.0machine.com') {
  const candidate = String(rawUrl ?? '').trim();
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid url
  }
  return fallback;
}

export function personalizeText(template, { firstName = '' } = {}) {
  const safeName = String(firstName ?? '').trim() || 'Maker';
  return String(template ?? '').replace(/\{\{\s*first_name\s*\}\}/gi, safeName);
}

function getUnsubscribeSecret() {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.CRON_SECRET ||
    '0machine-unsub-dev-fallback-key'
  );
}

export function createUnsubscribeToken(email) {
  const normalized = String(email ?? '').trim().toLowerCase();
  return crypto
    .createHmac('sha256', getUnsubscribeSecret())
    .update(`0machine-unsub:${normalized}`)
    .digest('hex')
    .slice(0, 32);
}

export function verifyUnsubscribeToken(email, token) {
  const normalized = normalizeEmail(email);
  const provided = String(token ?? '').trim().toLowerCase();
  if (!normalized || !provided || provided.length !== 32 || !/^[0-9a-f]{32}$/.test(provided)) {
    return false;
  }
  const expected = createUnsubscribeToken(normalized);
  try {
    return crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

export function buildUnsubscribeUrl(email, baseUrl = 'https://www.0machine.com') {
  const cleanBase = String(baseUrl || 'https://www.0machine.com').replace(/\/+$/, '');
  const normalized = String(email ?? '').trim().toLowerCase();
  const token = createUnsubscribeToken(normalized);
  return `${cleanBase}/api/email/unsubscribe?email=${encodeURIComponent(normalized)}&token=${encodeURIComponent(token)}`;
}

export function renderBrandedEmail({
  subject = '0Machine Workshop Update',
  previewText = '',
  badge = '0MACHINE WORKSHOP',
  headline = 'Build smarter with 0Machine',
  bodyParagraphs = [],
  ctaLabel = 'Open 0Machine →',
  ctaUrl = 'https://app.0machine.com',
  firstName = '',
  toEmail = '',
  baseUrl = 'https://www.0machine.com',
} = {}) {
  const finalSubject = personalizeText(subject, { firstName });
  const finalPreview = personalizeText(previewText, { firstName });
  const finalBadge = personalizeText(badge, { firstName });
  const finalHeadline = personalizeText(headline, { firstName });
  const finalCtaLabel = personalizeText(ctaLabel, { firstName });
  const safeCtaUrl = sanitizeCtaUrl(ctaUrl);

  const paragraphs = Array.isArray(bodyParagraphs)
    ? bodyParagraphs
    : String(bodyParagraphs ?? '')
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);

  const personalizedParagraphs = paragraphs
    .map((p) => personalizeText(p, { firstName }).trim())
    .filter(Boolean);

  const unsubscribeUrl = toEmail ? buildUnsubscribeUrl(toEmail, baseUrl) : `${baseUrl}/api/email/unsubscribe`;

  const paragraphHtml = personalizedParagraphs
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#CBD5E1;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`
    )
    .join('\n');

  const preheaderHtml = finalPreview
    ? `<div style="display:none;font-size:1px;color:#111113;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(finalPreview)}</div>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(finalSubject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#111113;color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  ${preheaderHtml}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#111113;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;background-color:#18181B;border:1px solid #27272A;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 20px;border-bottom:1px solid #27272A;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="font-size:20px;font-weight:900;letter-spacing:1px;color:#FFFFFF;">
                    <span style="color:#FE7733;">0</span>MACHINE
                  </td>
                  <td align="right">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:rgba(254,119,51,0.14);border:1px solid rgba(254,119,51,0.35);color:#FE7733;font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                      ${escapeHtml(finalBadge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 18px;font-size:24px;line-height:1.25;font-weight:800;color:#FFFFFF;">
                ${escapeHtml(finalHeadline)}
              </h1>
              ${paragraphHtml}
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:28px 0 8px;">
                <tr>
                  <td style="border-radius:12px;background-color:#FE7733;">
                    <a href="${escapeHtml(safeCtaUrl)}" target="_blank" style="display:inline-block;padding:14px 26px;font-size:14px;font-weight:700;color:#111113;text-decoration:none;border-radius:12px;">
                      ${escapeHtml(finalCtaLabel)}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px 26px;background-color:#111113;border-top:1px solid #27272A;text-align:center;">
              <p style="margin:0 0 6px;font-size:12px;color:#A1A1AA;">
                <strong style="color:#FAFAFA;">Cut the Beaver · 0Machine Workshop OS</strong> — Plan it. Cut it. Profit.
              </p>
              <p style="margin:0 0 10px;font-size:11px;color:#71717A;">
                Questions? Reply directly or write <a href="mailto:0machine@cooldelo.com" style="color:#FE7733;text-decoration:none;">0machine@cooldelo.com</a>
              </p>
              <p style="margin:0;font-size:11px;color:#52525B;">
                <a href="${escapeHtml(safeCtaUrl)}" style="color:#71717A;text-decoration:underline;">Visit 0Machine</a>
                &nbsp;·&nbsp;
                <a href="${escapeHtml(unsubscribeUrl)}" style="color:#71717A;text-decoration:underline;">Unsubscribe in 1 click</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textParts = [
    `${finalHeadline}`,
    '',
    ...personalizedParagraphs.map((p) => `${p}\n`),
    `${finalCtaLabel} ${safeCtaUrl}`,
    '',
    '---',
    'Cut the Beaver · 0Machine Workshop OS — Plan it. Cut it. Profit.',
    `Unsubscribe: ${unsubscribeUrl}`,
  ];

  return {
    subject: finalSubject,
    html,
    text: textParts.join('\n'),
    unsubscribeUrl,
  };
}

function splitCsvLine(line, delimiter) {
  const result = [];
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
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseContactsCsv(rawText) {
  const text = String(rawText ?? '').replace(/^\uFEFF/, '').trim();
  if (!text) {
    return { contacts: [], invalidCount: 0, duplicateCount: 0 };
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { contacts: [], invalidCount: 0, duplicateCount: 0 };
  }

  const firstLine = lines[0];
  const delimiter = firstLine.includes(';') && !firstLine.includes(',') ? ';' : firstLine.includes('\t') && !firstLine.includes(',') ? '\t' : ',';
  const headerCells = splitCsvLine(firstLine, delimiter).map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, ''));

  const emailIdxCandidate = headerCells.findIndex((h) => h === 'email' || h === 'emailaddress' || h === 'buyeremail' || h === 'customeremail' || h.includes('email'));
  const hasHeaderRow = emailIdxCandidate !== -1 && !normalizeEmail(splitCsvLine(firstLine, delimiter)[emailIdxCandidate]);

  const emailIdx = hasHeaderRow ? emailIdxCandidate : 0;
  const firstNameIdx = hasHeaderRow
    ? headerCells.findIndex((h) => h === 'firstname' || h === 'first_name' || h === 'fname' || h === 'first')
    : -1;
  const fullNameIdx = hasHeaderRow
    ? headerCells.findIndex((h) => h === 'fullname' || h === 'full_name' || h === 'name' || h === 'customer' || h === 'buyer')
    : -1;

  const dataLines = hasHeaderRow ? lines.slice(1) : lines;
  const seen = new Set();
  const contacts = [];
  let invalidCount = 0;
  let duplicateCount = 0;

  for (const line of dataLines) {
    const cells = splitCsvLine(line, delimiter);
    let email = normalizeEmail(cells[emailIdx] || '');

    if (!email && !hasHeaderRow) {
      const found = cells.find((c) => normalizeEmail(c));
      email = found ? normalizeEmail(found) : null;
    }

    if (!email) {
      invalidCount += 1;
      continue;
    }

    if (seen.has(email)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(email);

    let fullName = '';
    let firstName = '';

    if (hasHeaderRow) {
      firstName = firstNameIdx !== -1 ? String(cells[firstNameIdx] || '').trim() : '';
      fullName = fullNameIdx !== -1 ? String(cells[fullNameIdx] || '').trim() : '';
    } else if (cells.length >= 2 && normalizeEmail(cells[0])) {
      fullName = String(cells[1] || '').trim();
    }

    if (!firstName && fullName) {
      firstName = fullName.split(/\s+/)[0] || '';
    }
    if (!fullName && firstName) {
      fullName = firstName;
    }

    contacts.push({
      email,
      first_name: firstName.slice(0, 80) || null,
      full_name: fullName.slice(0, 120) || null,
    });
  }

  return { contacts, invalidCount, duplicateCount };
}
