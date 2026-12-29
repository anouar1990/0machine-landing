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

export function normalizeTagName(raw, fallback = '') {
  const cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}

export function buildContactImportGroups(contacts, options = {}) {
  const list = Array.isArray(contacts) ? contacts : [];
  const {
    mode = 'single',
    groupName = 'past_buyer',
    groupPrefix = 'group',
    groupSize = 200,
    masterTag = 'past_buyer',
    customGroupNames = {},
    rangeStart = 1,
    rangeEnd = 0,
  } = options || {};

  if (list.length === 0) {
    return { groups: [], flatContacts: [] };
  }

  const cleanMaster = normalizeTagName(masterTag, '');

  if (mode === 'split') {
    const safeSize = Math.max(1, Math.min(50000, Math.round(Number(groupSize) || 200)));
    const safePrefix = normalizeTagName(groupPrefix, 'group');
    const groups = [];
    const flatContacts = [];

    for (let i = 0; i < list.length; i += safeSize) {
      const idx = groups.length;
      const slice = list.slice(i, i + safeSize);
      const customRaw = customGroupNames && typeof customGroupNames === 'object' ? customGroupNames[idx] : '';
      const name = normalizeTagName(customRaw || `${safePrefix}_${idx + 1}`, `group_${idx + 1}`);
      const groupTags = Array.from(new Set([cleanMaster, name].filter(Boolean)));
      const tagged = slice.map((c) => ({
        email: c.email,
        first_name: c.first_name ?? null,
        full_name: c.full_name ?? null,
        tags: groupTags,
      }));
      groups.push({
        index: idx,
        name,
        start: i + 1,
        end: i + slice.length,
        count: slice.length,
        contacts: tagged,
      });
      flatContacts.push(...tagged);
    }

    return { groups, flatContacts };
  }

  const startNum = Math.max(1, Math.round(Number(rangeStart) || 1));
  const endNumRaw = Math.round(Number(rangeEnd) || 0);
  const startIdx = Math.min(startNum - 1, list.length);
  const endIdx = endNumRaw >= startNum ? Math.min(endNumRaw, list.length) : list.length;
  const slice = list.slice(startIdx, endIdx);
  const name = normalizeTagName(groupName, 'past_buyer');
  const groupTags = Array.from(new Set([name, cleanMaster].filter(Boolean)));
  const tagged = slice.map((c) => ({
    email: c.email,
    first_name: c.first_name ?? null,
    full_name: c.full_name ?? null,
    tags: groupTags,
  }));

  if (tagged.length === 0) {
    return { groups: [], flatContacts: [] };
  }

  return {
    groups: [
      {
        index: 0,
        name,
        start: startIdx + 1,
        end: startIdx + tagged.length,
        count: tagged.length,
        contacts: tagged,
      },
    ],
    flatContacts: tagged,
  };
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

    let tags = [];
    if (Array.isArray(item?.tags)) {
      tags = Array.from(
        new Set(item.tags.map((t) => normalizeTagName(t, '')).filter(Boolean))
      ).slice(0, 10);
    }

    const row = {
      email,
      first_name: firstName.slice(0, 80) || null,
      full_name: fullName.slice(0, 120) || null,
    };
    if (tags.length > 0) {
      row.tags = tags;
    }

    contacts.push(row);
  }

  return { contacts, invalidCount, duplicateCount };
}

export function normalizeContactsPagination({
  page = 1,
  pageSize = 100,
  totalCount = null,
} = {}) {
  const parsedSize = Math.floor(Number(pageSize));
  const safePageSize = Number.isFinite(parsedSize) && parsedSize > 0
    ? Math.max(25, Math.min(200, parsedSize))
    : 100;

  const parsedPage = Math.floor(Number(page));
  const requestedPage = Number.isFinite(parsedPage) && parsedPage >= 1
    ? parsedPage
    : 1;

  if (totalCount !== null && totalCount !== undefined) {
    const safeTotal = Math.max(0, Math.floor(Number(totalCount) || 0));
    const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize));
    const safePage = Math.min(requestedPage, totalPages);
    const from = (safePage - 1) * safePageSize;
    const to = from + safePageSize - 1;
    const showingFrom = safeTotal === 0 ? 0 : from + 1;
    const showingTo = safeTotal === 0 ? 0 : Math.min(safeTotal, from + safePageSize);
    return {
      page: safePage,
      pageSize: safePageSize,
      from,
      to,
      totalCount: safeTotal,
      totalPages,
      showingFrom,
      showingTo,
    };
  }

  const from = (requestedPage - 1) * safePageSize;
  const to = from + safePageSize - 1;
  return {
    page: requestedPage,
    pageSize: safePageSize,
    from,
    to,
    totalCount: null,
    totalPages: 1,
    showingFrom: 0,
    showingTo: 0,
  };
}
