export const SEGMENT_PREFIX = 'segment:';

export const EMAIL_SEGMENTS = [
  {
    id: 'free_not_paid',
    label: 'Free 100 Designs — Not Upgraded',
    description: 'Grabbed the 100 free designs pack and have not upgraded yet.',
  },
  {
    id: 'past_buyers_not_paid',
    label: 'Past Buyers — Not Upgraded',
    description: 'Imported past buyers who have not yet subscribed to 0Machine.',
  },
  {
    id: 'engaged_30d',
    label: 'Engaged (30d)',
    description: 'Opened or clicked an email in the last 30 days — best for AWS SES warmup.',
  },
  {
    id: 'paid_customers',
    label: 'Paid Customers',
    description: 'Active or past paid 0Machine customers.',
  },
  {
    id: 'never_emailed',
    label: 'Never Emailed Yet',
    description: 'Subscribed contacts who have not received any email yet.',
  },
];

const SEGMENT_ID_SET = new Set(EMAIL_SEGMENTS.map((s) => s.id));

export function isValidSegmentId(segmentId) {
  return SEGMENT_ID_SET.has(String(segmentId || '').trim());
}

export function parseAudienceTarget(raw = 'all') {
  const value = String(raw ?? 'all').trim();
  if (!value || value === 'all') {
    return { kind: 'all', value: 'all' };
  }
  if (value.startsWith(SEGMENT_PREFIX)) {
    const segId = value.slice(SEGMENT_PREFIX.length).trim();
    if (SEGMENT_ID_SET.has(segId)) {
      return { kind: 'segment', value: segId };
    }
  }
  return { kind: 'tag', value };
}

export function contactMatchesSegment(
  contact,
  segmentId,
  { engagedEmails30d = new Set(), emailedEmails = new Set() } = {}
) {
  if (!contact || contact.status !== 'subscribed') return false;
  const email = String(contact.email || '').trim().toLowerCase();
  const tags = Array.isArray(contact.tags) ? contact.tags : [];
  const isPaid = tags.includes('paid_customer');

  switch (segmentId) {
    case 'free_not_paid':
      return tags.includes('free_100_designs') && !isPaid;
    case 'past_buyers_not_paid':
      return tags.includes('past_buyer') && !isPaid;
    case 'engaged_30d':
      return Boolean(email && engagedEmails30d.has(email));
    case 'paid_customers':
      return isPaid;
    case 'never_emailed':
      return Boolean(email && !emailedEmails.has(email));
    default:
      return false;
  }
}
