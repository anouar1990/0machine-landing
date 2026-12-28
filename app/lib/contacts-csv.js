const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

const EXACT_EMAIL_HEADERS = new Set([
  'email',
  'email_address',
  'emailaddress',
  'e_mail',
  'buyer_email',
  'buyeremail',
  'customer_email',
  'customeremail',
  'contact_email',
  'contactemail',
  'user_email',
  'useremail',
  'mail',
]);

const EMAIL_HEADER_DISQUALIFIERS = [
  'accepts',
  'marketing',
  'consent',
  'status',
  'opt',
  'verified',
  'subscribed',
  'bounce',
  'permission',
  'preference',
];

const FIRST_NAME_HEADERS = new Set([
  'firstname',
  'first_name',
  'fname',
  'first',
  'givenname',
  'given_name',
  'billingfirstname',
  'shippingfirstname',
]);

const LAST_NAME_HEADERS = new Set([
  'lastname',
  'last_name',
  'lname',
  'last',
  'surname',
  'familyname',
  'billinglastname',
  'shippinglastname',
]);

const FULL_NAME_HEADERS = new Set([
  'fullname',
  'full_name',
  'name',
  'customer',
  'customername',
  'buyer',
  'buyername',
  'billingname',
  'shippingname',
]);

export function normalizeEmail(value) {
  const email = String(value ?? '').trim().toLowerCase();
  return EMAIL_REGEX.test(email) ? email : null;
}

function normalizeHeader(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
}

function detectDelimiter(text) {
  let firstLine = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && (ch === '\n' || ch === '\r')) {
      if (firstLine.trim()) break;
    } else {
      firstLine += ch;
    }
  }
  const commas = (firstLine.match(/,/g) || []).length;
  const semis = (firstLine.match(/;/g) || []).length;
  const tabs = (firstLine.match(/\t/g) || []).length;
  if (semis > commas && semis >= tabs) return ';';
  if (tabs > commas && tabs > semis) return '\t';
  return ',';
}

function parseCsvRecords(rawText, delimiter) {
  const records = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < rawText.length; i += 1) {
    const ch = rawText[i];

    if (inQuotes) {
      if (ch === '"') {
        if (rawText[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && rawText[i + 1] === '\n') i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) {
        records.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== '')) {
    records.push(row);
  }

  return records;
}

function findEmailColumnIndex(headerCells) {
  const exactIdx = headerCells.findIndex((h) => EXACT_EMAIL_HEADERS.has(h));
  if (exactIdx !== -1) return exactIdx;

  return headerCells.findIndex(
    (h) => h.includes('email') && !EMAIL_HEADER_DISQUALIFIERS.some((d) => h.includes(d))
  );
}

function findBestEmailColumnByData(rows, maxScanRows = 50) {
  const limit = Math.min(rows.length, maxScanRows);
  const counts = new Map();

  for (let r = 0; r < limit; r += 1) {
    const cells = rows[r];
    for (let c = 0; c < cells.length; c += 1) {
      if (normalizeEmail(cells[c])) {
        counts.set(c, (counts.get(c) || 0) + 1);
      }
    }
  }

  let bestIdx = -1;
  let bestCount = 0;
  for (const [colIdx, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestIdx = colIdx;
    }
  }
  return bestCount > 0 ? bestIdx : -1;
}

function countValidEmailsInColumn(rows, colIdx, maxScanRows = 50) {
  if (colIdx < 0) return 0;
  const limit = Math.min(rows.length, maxScanRows);
  let count = 0;
  for (let r = 0; r < limit; r += 1) {
    if (normalizeEmail(rows[r][colIdx])) count += 1;
  }
  return count;
}

export function parseContactsCsv(rawText) {
  const text = String(rawText ?? '').replace(/^\uFEFF/, '').trim();
  if (!text) {
    return { contacts: [], invalidCount: 0, duplicateCount: 0 };
  }

  const delimiter = detectDelimiter(text);
  const records = parseCsvRecords(text, delimiter);
  if (records.length === 0) {
    return { contacts: [], invalidCount: 0, duplicateCount: 0 };
  }

  const firstRow = records[0];
  const headerCells = firstRow.map(normalizeHeader);
  const firstRowHasDirectEmail = firstRow.some((cell) => Boolean(normalizeEmail(cell)));

  const matchedHeaderEmailIdx = findEmailColumnIndex(headerCells);
  const firstNameIdxCandidate = headerCells.findIndex((h) => FIRST_NAME_HEADERS.has(h));
  const lastNameIdxCandidate = headerCells.findIndex((h) => LAST_NAME_HEADERS.has(h));
  const fullNameIdxCandidate = headerCells.findIndex((h) => FULL_NAME_HEADERS.has(h));

  const hasHeaderRow =
    !firstRowHasDirectEmail &&
    (matchedHeaderEmailIdx !== -1 ||
      firstNameIdxCandidate !== -1 ||
      lastNameIdxCandidate !== -1 ||
      fullNameIdxCandidate !== -1 ||
      (records.length > 1 && firstRow.length > 1));

  const dataRows = hasHeaderRow ? records.slice(1) : records;
  const firstNameIdx = hasHeaderRow ? firstNameIdxCandidate : -1;
  const lastNameIdx = hasHeaderRow ? lastNameIdxCandidate : -1;
  const fullNameIdx = hasHeaderRow ? fullNameIdxCandidate : -1;

  let emailIdx = -1;
  if (hasHeaderRow && matchedHeaderEmailIdx !== -1) {
    emailIdx = matchedHeaderEmailIdx;
  }
  if (emailIdx === -1 || countValidEmailsInColumn(dataRows, emailIdx, 50) === 0) {
    const detectedIdx = findBestEmailColumnByData(dataRows, 50);
    if (detectedIdx !== -1) {
      emailIdx = detectedIdx;
    } else if (emailIdx === -1) {
      emailIdx = 0;
    }
  }

  const seen = new Set();
  const contacts = [];
  let invalidCount = 0;
  let duplicateCount = 0;

  for (const cells of dataRows) {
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

    let firstName = '';
    let lastName = '';
    let fullName = '';

    if (hasHeaderRow) {
      firstName = firstNameIdx !== -1 ? String(cells[firstNameIdx] || '').trim() : '';
      lastName = lastNameIdx !== -1 ? String(cells[lastNameIdx] || '').trim() : '';
      fullName = fullNameIdx !== -1 ? String(cells[fullNameIdx] || '').trim() : '';
    } else if (cells.length >= 2 && normalizeEmail(cells[0])) {
      fullName = String(cells[1] || '').trim();
    }

    if (!fullName && (firstName || lastName)) {
      fullName = [firstName, lastName].filter(Boolean).join(' ').trim();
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

export function sanitizeContactItems(items) {
  if (!Array.isArray(items)) {
    return { contacts: [], invalidCount: 0, duplicateCount: 0 };
  }

  const seen = new Set();
  const contacts = [];
  let invalidCount = 0;
  let duplicateCount = 0;

  for (const item of items) {
    const email = normalizeEmail(item?.email);
    if (!email) {
      invalidCount += 1;
      continue;
    }
    if (seen.has(email)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(email);

    let firstName = String(item?.first_name ?? item?.firstName ?? '').trim();
    let fullName = String(item?.full_name ?? item?.fullName ?? '').trim();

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
