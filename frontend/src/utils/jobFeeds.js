import { getCachedJobFeed, setCachedJobFeed } from '../db/resumeStore';

// 6-hour cache TTL strictly respects Remotive's max 4/day recommendation.
export const JOB_FEED_TTL_MS = 6 * 60 * 60 * 1000;
export const MANUAL_REFRESH_COOLDOWN_MS = 2 * 60 * 1000;
const FETCH_TIMEOUT_MS = 12000;

export const JOB_SOURCES = [
  {
    id: 'remotive',
    name: 'Remotive',
    url: 'https://remotive.com/api/remote-jobs?limit=30',
    homeUrl: 'https://remotive.com',
    regionNote: 'Mostly global remote',
  },
  {
    id: 'jobicy',
    name: 'Jobicy',
    url: 'https://jobicy.com/api/v2/remote-jobs?count=30',
    homeUrl: 'https://jobicy.com',
    regionNote: 'Remote listings',
  },
  {
    id: 'arbeitnow',
    name: 'Arbeitnow',
    url: 'https://www.arbeitnow.com/api/job-board-api',
    homeUrl: 'https://www.arbeitnow.com',
    regionNote: 'Mostly European / remote',
  },
];

export function isSafeHttpUrl(url) {
  const raw = String(url || '').trim();
  return /^https?:\/\//i.test(raw);
}

/**
 * Strips HTML markup into readable plain text without using DOM innerHTML execution.
 */
export function stripHtmlToText(raw = '') {
  return String(raw || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatDate(value) {
  if (!value) return '';
  const date = typeof value === 'number' ? new Date(value * 1000) : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function normalizeRemotiveJob(item) {
  const url = isSafeHttpUrl(item?.url) ? item.url.trim() : '';
  const salary = String(item?.salary || '').trim();
  const description = stripHtmlToText(item?.description || '');
  return {
    id: `remotive-${item?.id ?? url}`,
    sourceId: 'remotive',
    sourceName: 'Remotive',
    sourceHome: 'https://remotive.com',
    title: String(item?.title || 'Untitled role').trim(),
    company: String(item?.company_name || 'Company not listed').trim(),
    location: String(item?.candidate_required_location || 'Remote').trim(),
    remote: true,
    jobType: String(item?.job_type || '').trim(),
    salary, // Only rendered when non-empty
    tags: Array.isArray(item?.tags) ? item.tags.slice(0, 6).map(String) : [],
    publishedAt: formatDate(item?.publication_date),
    url,
    description: description.slice(0, 2000),
    excerpt: description.slice(0, 220),
  };
}

export function normalizeArbeitnowJob(item) {
  const url = isSafeHttpUrl(item?.url) ? item.url.trim() : '';
  const description = stripHtmlToText(item?.description || '');
  return {
    id: `arbeitnow-${item?.slug ?? url}`,
    sourceId: 'arbeitnow',
    sourceName: 'Arbeitnow',
    sourceHome: 'https://www.arbeitnow.com',
    title: String(item?.title || 'Untitled role').trim(),
    company: String(item?.company_name || 'Company not listed').trim(),
    location: String(item?.location || (item?.remote ? 'Remote' : 'Europe')).trim(),
    remote: Boolean(item?.remote),
    jobType: Array.isArray(item?.job_types) ? item.job_types.filter(Boolean).join(', ') : '',
    salary: '', // Arbeitnow public feed does not provide guaranteed salary fields
    tags: Array.isArray(item?.tags) ? item.tags.slice(0, 6).map(String) : [],
    publishedAt: formatDate(item?.created_at),
    url,
    description: description.slice(0, 2000),
    excerpt: description.slice(0, 220),
  };
}

export function normalizeJobicyJob(item) {
  const url = isSafeHttpUrl(item?.url) ? item.url.trim() : '';
  const minSal = item?.annualSalaryMin;
  const maxSal = item?.annualSalaryMax;
  const currency = String(item?.salaryCurrency || '').trim();
  let salary = '';
  if (minSal && maxSal) {
    salary = `${currency ? `${currency} ` : ''}${Number(minSal).toLocaleString('en-US')}–${Number(maxSal).toLocaleString('en-US')}/yr`;
  } else if (minSal) {
    salary = `${currency ? `${currency} ` : ''}${Number(minSal).toLocaleString('en-US')}+/yr`;
  }

  const description = stripHtmlToText(item?.jobDescription || item?.jobExcerpt || '');
  const types = Array.isArray(item?.jobType)
    ? item.jobType.filter(Boolean).join(', ')
    : String(item?.jobType || '').trim();
  const industries = Array.isArray(item?.jobIndustry)
    ? item.jobIndustry.slice(0, 4).map(String)
    : [];

  return {
    id: `jobicy-${item?.id ?? url}`,
    sourceId: 'jobicy',
    sourceName: 'Jobicy',
    sourceHome: 'https://jobicy.com',
    title: String(item?.jobTitle || 'Untitled role').trim(),
    company: String(item?.companyName || 'Company not listed').trim(),
    location: String(item?.jobGeo || 'Remote').trim(),
    remote: true,
    jobType: types,
    salary, // Only rendered when API genuinely provides salary fields
    tags: industries,
    publishedAt: formatDate(item?.pubDate),
    url,
    description: description.slice(0, 2000),
    excerpt: stripHtmlToText(item?.jobExcerpt || description).slice(0, 220),
  };
}

function normalizeBySource(sourceId, payload) {
  if (sourceId === 'remotive') {
    const raw = Array.isArray(payload?.jobs) ? payload.jobs : [];
    return raw.map(normalizeRemotiveJob).filter((j) => j.url);
  }
  if (sourceId === 'arbeitnow') {
    const raw = Array.isArray(payload?.data) ? payload.data.slice(0, 40) : [];
    return raw.map(normalizeArbeitnowJob).filter((j) => j.url);
  }
  if (sourceId === 'jobicy') {
    const raw = Array.isArray(payload?.jobs) ? payload.jobs : [];
    return raw.map(normalizeJobicyJob).filter((j) => j.url);
  }
  return [];
}

/**
 * Fetches one public job feed with 6-hour IndexedDB caching and honest error reporting.
 * Never fabricates listings if a source fails or is blocked by CORS/rate limit.
 */
export async function fetchJobSource(
  source,
  { forceRefresh = false, fetchImpl = fetch, now = Date.now() } = {}
) {
  let cached = null;
  try {
    cached = await getCachedJobFeed(source.id);
  } catch {
    cached = null;
  }

  if (cached && !forceRefresh && now - cached.fetchedAt < JOB_FEED_TTL_MS) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      status: 'cached',
      jobs: cached.jobs || [],
      fetchedAt: cached.fetchedAt,
      message: `Loaded from 6h local cache (${cached.jobs?.length || 0}).`,
    };
  }

  if (cached && forceRefresh && now - cached.fetchedAt < MANUAL_REFRESH_COOLDOWN_MS) {
    return {
      sourceId: source.id,
      sourceName: source.name,
      status: 'cached',
      jobs: cached.jobs || [],
      fetchedAt: cached.fetchedAt,
      message: 'Recently refreshed — using cached results to respect API rate limits.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetchImpl(source.url, { signal: controller.signal });
    if (res.status === 429) {
      return {
        sourceId: source.id,
        sourceName: source.name,
        status: cached ? 'stale' : 'error',
        jobs: cached?.jobs || [],
        fetchedAt: cached?.fetchedAt || null,
        message: `${source.name} rate limit reached (HTTP 429).${cached ? ' Showing older cached results.' : ''}`,
      };
    }
    if (!res.ok) {
      return {
        sourceId: source.id,
        sourceName: source.name,
        status: cached ? 'stale' : 'error',
        jobs: cached?.jobs || [],
        fetchedAt: cached?.fetchedAt || null,
        message: `${source.name} returned HTTP ${res.status}.${cached ? ' Showing older cached results.' : ''}`,
      };
    }

    const payload = await res.json();
    const normalized = normalizeBySource(source.id, payload);
    const saved = await setCachedJobFeed(source.id, normalized).catch(() => ({
      fetchedAt: now,
      jobs: normalized,
    }));

    return {
      sourceId: source.id,
      sourceName: source.name,
      status: 'live',
      jobs: normalized,
      fetchedAt: saved.fetchedAt,
      message: `Loaded ${normalized.length} live listing(s).`,
    };
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    return {
      sourceId: source.id,
      sourceName: source.name,
      status: cached ? 'stale' : 'error',
      jobs: cached?.jobs || [],
      fetchedAt: cached?.fetchedAt || null,
      message: isAbort
        ? `${source.name} request timed out.${cached ? ' Showing older cached results.' : ''}`
        : `${source.name} could not be reached from your browser (network or CORS restriction).${cached ? ' Showing older cached results.' : ''}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Builds direct external job-search links for India (LinkedIn, Naukri, Indeed).
 */
export function buildIndiaSearchLinks(query = '', location = 'India') {
  const q = encodeURIComponent(String(query || 'Software Engineer').trim() || 'Software Engineer');
  const loc = encodeURIComponent(String(location || 'India').trim() || 'India');

  return [
    {
      name: 'LinkedIn',
      url: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${loc}`,
    },
    {
      name: 'Naukri',
      url: `https://www.naukri.com/jobs-in-india?k=${q}&l=${loc}`,
    },
    {
      name: 'Indeed India',
      url: `https://in.indeed.com/jobs?q=${q}&l=${loc}`,
    },
  ];
}
