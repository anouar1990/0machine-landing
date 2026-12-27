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

export const DEFAULT_EMAIL_BRAND = {
  companyName: 'COOLDELO LABS LLC',
  brandName: '0Machine',
  tagline: 'Plan it. Cut it. Profit.',
  addressLine1: '1209 Mountain Rd Pl NE, Ste R',
  addressLine2: 'Albuquerque, NM 87110, United States',
  supportEmail: 'support@0machine.com',
  supportPhone: '+1 (917) 814-3657',
  whatsappUrl: 'https://wa.me/19178143657',
  whatsappLabel: 'Contact us via WhatsApp',
  websiteUrl: 'https://www.0machine.com',
  showCeoSignature: true,
  ceoSignoff: 'Warm regards,',
  ceoName: 'The 0Machine Team',
  ceoTitle: 'COOLDELO LABS LLC',
  ceoNote: '',
  loveLine: 'Sent with love from 0Machine',
};

function sanitizeWhatsappUrl(rawUrl, fallback = DEFAULT_EMAIL_BRAND.whatsappUrl) {
  if (rawUrl === undefined || rawUrl === null) return fallback;
  const candidate = String(rawUrl).trim();
  if (!candidate) return '';
  if (/^\+?[\d\s().-]{7,20}$/.test(candidate)) {
    const digits = candidate.replace(/\D/g, '');
    return digits ? `https://wa.me/${digits}` : fallback;
  }
  return sanitizeCtaUrl(candidate, fallback);
}

function clampText(value, fallback, maxLen) {
  if (value === undefined || value === null) return fallback;
  return String(value).trim().slice(0, maxLen);
}

export function normalizeBrandProfile(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const rawShowSig =
    src.showCeoSignature !== undefined
      ? src.showCeoSignature
      : src.show_ceo_signature !== undefined
      ? src.show_ceo_signature
      : DEFAULT_EMAIL_BRAND.showCeoSignature;

  const rawSupportEmail = src.supportEmail ?? src.support_email;
  const validSupportEmail =
    rawSupportEmail !== undefined && rawSupportEmail !== null
      ? normalizeEmail(rawSupportEmail) || DEFAULT_EMAIL_BRAND.supportEmail
      : DEFAULT_EMAIL_BRAND.supportEmail;

  const rawWebsite = src.websiteUrl ?? src.website_url;
  const validWebsiteUrl =
    rawWebsite !== undefined && rawWebsite !== null
      ? sanitizeCtaUrl(rawWebsite, DEFAULT_EMAIL_BRAND.websiteUrl)
      : DEFAULT_EMAIL_BRAND.websiteUrl;

  const rawWhatsappUrl = src.whatsappUrl ?? src.whatsapp_url;
  const validWhatsappUrl = sanitizeWhatsappUrl(rawWhatsappUrl, DEFAULT_EMAIL_BRAND.whatsappUrl);

  return {
    companyName:
      clampText(src.companyName ?? src.company_name, DEFAULT_EMAIL_BRAND.companyName, 120) ||
      DEFAULT_EMAIL_BRAND.companyName,
    brandName:
      clampText(src.brandName ?? src.brand_name, DEFAULT_EMAIL_BRAND.brandName, 80) ||
      DEFAULT_EMAIL_BRAND.brandName,
    tagline: clampText(src.tagline, DEFAULT_EMAIL_BRAND.tagline, 120),
    addressLine1:
      clampText(src.addressLine1 ?? src.address_line1, DEFAULT_EMAIL_BRAND.addressLine1, 160) ||
      DEFAULT_EMAIL_BRAND.addressLine1,
    addressLine2: clampText(
      src.addressLine2 ?? src.address_line2,
      DEFAULT_EMAIL_BRAND.addressLine2,
      160
    ),
    supportEmail: validSupportEmail,
    supportPhone: clampText(
      src.supportPhone ?? src.support_phone,
      DEFAULT_EMAIL_BRAND.supportPhone,
      40
    ),
    whatsappUrl: validWhatsappUrl,
    whatsappLabel:
      clampText(src.whatsappLabel ?? src.whatsapp_label, DEFAULT_EMAIL_BRAND.whatsappLabel, 60) ||
      DEFAULT_EMAIL_BRAND.whatsappLabel,
    websiteUrl: validWebsiteUrl,
    showCeoSignature: rawShowSig === false || rawShowSig === 'false' ? false : true,
    ceoSignoff: clampText(src.ceoSignoff ?? src.ceo_signoff, DEFAULT_EMAIL_BRAND.ceoSignoff, 60),
    ceoName:
      clampText(src.ceoName ?? src.ceo_name, DEFAULT_EMAIL_BRAND.ceoName, 80) ||
      DEFAULT_EMAIL_BRAND.ceoName,
    ceoTitle: clampText(src.ceoTitle ?? src.ceo_title, DEFAULT_EMAIL_BRAND.ceoTitle, 100),
    ceoNote: clampText(src.ceoNote ?? src.ceo_note, DEFAULT_EMAIL_BRAND.ceoNote, 140),
    loveLine:
      clampText(src.loveLine ?? src.love_line, DEFAULT_EMAIL_BRAND.loveLine, 120) ||
      DEFAULT_EMAIL_BRAND.loveLine,
  };
}

export function getInitials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '0M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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
  brand = null,
  logoUrl = '',
} = {}) {
  const b = normalizeBrandProfile(brand || {});
  const cleanBase = String(baseUrl || 'https://www.0machine.com').replace(/\/+$/, '');
  const resolvedLogoUrl = logoUrl
    ? sanitizeCtaUrl(logoUrl, `${cleanBase}/logo.png`)
    : `${cleanBase}/logo.png`;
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

  const unsubscribeUrl = toEmail ? buildUnsubscribeUrl(toEmail, cleanBase) : `${cleanBase}/api/email/unsubscribe`;
  const privacyUrl = `${cleanBase}/privacy`;
  const termsUrl = `${cleanBase}/terms`;

  const paragraphHtml = personalizedParagraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#CBD5E1;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`
    )
    .join('\n');

  const preheaderHtml = finalPreview
    ? `<div style="display:none;font-size:1px;color:#111113;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(finalPreview)}</div>`
    : '';

  const ceoSignatureHtml = b.showCeoSignature
    ? `
              <p style="margin:20px 0 0;padding-top:14px;border-top:1px solid #27272A;font-size:11px;line-height:1.5;color:#85858B;">
                ${b.ceoSignoff ? `${escapeHtml(b.ceoSignoff)}<br/>` : ''}
                <span style="font-style:italic;font-weight:600;font-size:12px;color:#E4E4E7;">${escapeHtml(b.ceoName)}</span>${b.ceoTitle ? ` <span style="color:#6B6B73;">&middot; ${escapeHtml(b.ceoTitle)}</span>` : ''}${b.ceoNote ? `<br/><span style="font-size:10px;color:#6B6B73;">${escapeHtml(b.ceoNote)}</span>` : ''}
              </p>`
    : '';

  const whatsappButtonHtml = b.whatsappUrl
    ? `
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:10px auto 12px;">
                <tr>
                  <td style="border-radius:8px;background-color:rgba(37,211,102,0.12);border:1px solid rgba(37,211,102,0.35);">
                    <a href="${escapeHtml(b.whatsappUrl)}" target="_blank" style="display:inline-block;padding:7px 14px;font-size:11px;font-weight:600;color:#4ADE80;text-decoration:none;border-radius:8px;">
                      ${escapeHtml(b.whatsappLabel || 'Contact us via WhatsApp')} &rarr;
                    </a>
                  </td>
                </tr>
              </table>`
    : '';

  const addressHtml = `${escapeHtml(b.addressLine1)}${b.addressLine2 ? `, ${escapeHtml(b.addressLine2)}` : ''}`;
  const phoneHtml = b.supportPhone ? ` &middot; ${escapeHtml(b.supportPhone)}` : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(finalSubject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#111113;color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  ${preheaderHtml}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#111113;padding:28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#18181B;border:1px solid #27272A;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:20px 28px;border-bottom:1px solid #27272A;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td>
                    <img src="${escapeHtml(resolvedLogoUrl)}" alt="${escapeHtml(b.brandName)}" height="26" style="display:block;height:26px;width:auto;border:0;" />
                  </td>
                  <td align="right">
                    <span style="display:inline-block;padding:4px 9px;border-radius:999px;background-color:rgba(254,119,51,0.14);border:1px solid rgba(254,119,51,0.35);color:#FE7733;font-size:9px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                      ${escapeHtml(finalBadge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;">
              <h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;font-weight:800;color:#FFFFFF;">
                ${escapeHtml(finalHeadline)}
              </h1>
              ${paragraphHtml}
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0 4px;">
                <tr>
                  <td style="border-radius:10px;background-color:#FE7733;">
                    <a href="${escapeHtml(safeCtaUrl)}" target="_blank" style="display:inline-block;padding:12px 22px;font-size:13px;font-weight:700;color:#111113;text-decoration:none;border-radius:10px;">
                      ${escapeHtml(finalCtaLabel)}
                    </a>
                  </td>
                </tr>
              </table>${ceoSignatureHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 26px 20px;background-color:#111113;border-top:1px solid #27272A;text-align:center;">
              <p style="margin:0 0 6px;font-size:11px;font-weight:600;color:#E4E4E7;">
                <span style="color:#FE7733;">&#9829;</span> ${escapeHtml(b.loveLine)}
              </p>${whatsappButtonHtml}
              <p style="margin:0 0 5px;font-size:10px;line-height:1.5;color:#71717A;">
                <strong style="color:#A1A1A6;">${escapeHtml(b.companyName)}</strong> &middot; ${addressHtml}
              </p>
              <p style="margin:0 0 8px;font-size:10px;line-height:1.5;color:#71717A;">
                Questions? <a href="mailto:${escapeHtml(b.supportEmail)}" style="color:#FE7733;text-decoration:none;">${escapeHtml(b.supportEmail)}</a>${phoneHtml}
              </p>
              <p style="margin:0;font-size:10px;color:#52525B;">
                <a href="${escapeHtml(b.websiteUrl)}" style="color:#71717A;text-decoration:underline;">Visit ${escapeHtml(b.brandName)}</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(privacyUrl)}" style="color:#71717A;text-decoration:underline;">Privacy</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(termsUrl)}" style="color:#71717A;text-decoration:underline;">Terms</a>
                &nbsp;&middot;&nbsp;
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

  const ceoTextParts = b.showCeoSignature
    ? [
        '',
        ...(b.ceoSignoff ? [b.ceoSignoff] : []),
        b.ceoTitle ? `${b.ceoName} · ${b.ceoTitle}` : b.ceoName,
        ...(b.ceoNote ? [b.ceoNote] : []),
      ]
    : [];

  const textAddress = [b.addressLine1, b.addressLine2].filter(Boolean).join(', ');
  const textSupport = b.supportPhone ? `${b.supportEmail} | ${b.supportPhone}` : b.supportEmail;

  const textParts = [
    `${finalHeadline}`,
    '',
    ...personalizedParagraphs.map((p) => `${p}\n`),
    `${finalCtaLabel} ${safeCtaUrl}`,
    ...ceoTextParts,
    '',
    '---',
    b.loveLine,
    ...(b.whatsappUrl ? [`WhatsApp: ${b.whatsappUrl}`] : []),
    `${b.companyName} · ${textAddress}`,
    `Support: ${textSupport}`,
    `Website: ${b.websiteUrl}`,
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
