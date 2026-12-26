import { initDB } from '../db.js';

export const DEFAULT_AUTHOR = {
  name: 'Diwakar Singh',
  slug: 'author-diwakar-singh',
};

export const RETIRED_SCREENER_SLUGS = new Set([
  'complete-guide-stock-screener-india-indian-traders',
  'complete-guide-stock-screener-india-indian-traders-20261114',
  'complete-guide-screener-india-indian-traders',
  'complete-guide-stock-screener-india-traders',
  'complete-guide-stock-screener-india-traders-20261121',
  'complete-guide-stock-screeners-india-traders',
  'complete-guide-stock-screener-india-traders-20261128',
]);

export const SCREENER_CANONICAL_PATH =
  '/blog/complete-guide-stock-screener-india-indian-traders-20261123';

export const SLUG_CLUSTER_MAP: Record<string, string> = {
  'institutional-audit-score-explained': 'Audit Score',
  'deep-dive-audit-score-anatomy-20261129': 'Audit Score',
  '5-stocks-rejected-by-audit': 'Audit Score',
  'debt-to-equity-hard-reject-rule': 'Audit Score',
  'top-10-stocks-100-point-audit': 'Audit Score',
  'what-is-roce-why-it-matters': 'Audit Score',

  'complete-guide-stock-screener-india-indian-traders-20261123': 'Stock Screener',
  'best-stock-screener-india-institutional-audit-guide': 'Stock Screener',
  'what-is-sebi-compliant-stock-screener': 'Stock Screener',

  'how-to-trade-like-fii-dii-india': 'FII & DII Flows',
  'fii-dii-data-today-institutional-flows-stock-screener-india': 'FII & DII Flows',
  'fii-dii-tracking-beginners-guide': 'FII & DII Flows',
  'smart-money-fiidi-tracker-explained': 'FII & DII Flows',

  'abcd-tranche-laddering-guide': 'ABCD & Swing Strategy',
  'education-abcd-tranche-laddering-real-chart-20261129': 'ABCD & Swing Strategy',
  'swing-trading-strategies-for-beginners': 'ABCD & Swing Strategy',
  'swing-trading-with-abcd-walkthrough': 'ABCD & Swing Strategy',
  'swing-vs-intraday-india': 'ABCD & Swing Strategy',
  'how-abcd-tranche-saved-my-portfolio-2024': 'ABCD & Swing Strategy',
  'why-67-percent-fall-strategy-works': 'ABCD & Swing Strategy',
  'long-term-compounding-india': 'ABCD & Swing Strategy',

  'pricing-trial-faq-which-tier': 'Pricing & Plans',
};

export function toISODate(raw: unknown, fallback = '2026-11-30'): string {
  if (!raw) return fallback;
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  if (/^\d{4}-\d{2}-\d{2}[T ]/.test(str)) return str.slice(0, 10);
  const parsed = new Date(str);
  if (Number.isFinite(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return fallback;
}

export function computeReadTime(contentRaw: unknown): string {
  let sections: any[] = [];
  if (Array.isArray(contentRaw)) {
    sections = contentRaw;
  } else if (typeof contentRaw === 'string') {
    try {
      const parsed = JSON.parse(contentRaw);
      if (Array.isArray(parsed)) sections = parsed;
      else sections = [{ body: contentRaw }];
    } catch {
      sections = [{ body: contentRaw }];
    }
  }
  const text = sections
    .map((s) => `${s?.heading || ''} ${s?.body || ''}`)
    .join(' ')
    .replace(/<[^>]+>/g, ' ')
    .trim();
  const words = text ? text.split(/\s+/).length : 0;
  const mins = Math.max(1, Math.ceil(words / 200));
  return `${mins} min read`;
}

export function inferStockAnalysisTarget(slug: string): string | null {
  const m = slug.match(/^([a-z0-9&-]+)-stock-analysis-/i);
  if (!m) return null;
  return `/analysis/${m[1].toUpperCase()}/`;
}

export function buildPricingFaqPost() {
  const content = [
    {
      heading: 'Compare MarketBeacon Pro Tiers: Free, Pro, and Alpha',
      body: 'MarketBeacon Pro offers three transparent INR plans with zero hidden tiers: Free (₹0), Pro (₹99/month or ₹799/year), and Alpha (₹199/month or ₹1,599/year). There is no Enterprise tier. Every plan clearly states that MarketBeacon Pro is an educational research platform and not a SEBI-registered investment adviser.\n\n• Free (₹0): Access the public Stock Directory (/analysis/), 100-point fundamental audit previews, methodology rules, model portfolio ledger, and research blog.\n• Pro (₹99/mo or ₹799/yr): Unlocks A–D reference levels, strategy condition screening across eligible baskets, and full fundamental tables.\n• Alpha (₹199/mo or ₹1,599/yr): Unlocks all 10 proprietary strategies, Alpha-40 institutional basket filtering, and priority data refresh.',
    },
    {
      heading: 'How the 7-Day Free Alpha Trial Works (Code: ALPHA7)',
      body: 'New users can test full Alpha capabilities for 7 days at zero cost using voucher code ALPHA7. Sign in at /login?trial=ALPHA7 and redeem ALPHA7 in your account license desk. No credit card auto-debit is triggered when the 7-day trial ends — your account simply returns to the Free tier unless you choose to upgrade.',
    },
    {
      heading: 'Payment Methods: Automated Razorpay + Manual UPI Fallback',
      body: 'Upgrades on /license-desk support instant automated checkout via Razorpay (UPI apps, debit/credit cards, and netbanking) as well as a Manual UPI verification fallback where you can submit a 12-digit UTR reference for confirmation.',
    },
    {
      heading: 'Cancellation and 48-Hour Trial-Upgrade Refund Policy',
      body: 'You can cancel your subscription anytime with one click; your paid access continues until the end of your active billing cycle. First-time paid upgrades made after a trial include a 48-hour trial-upgrade refund window — matching the exact terms published on /license-desk and /terms.',
    },
  ];

  const keyTakeaways = [
    'Three clear INR tiers: Free (₹0), Pro (₹99/mo or ₹799/yr), and Alpha (₹199/mo or ₹1,599/yr).',
    'Start a 7-day Alpha trial without auto-debit using code ALPHA7.',
    'Pay instantly with automated Razorpay checkout or Manual UPI (12-digit UTR) fallback.',
    'Cancel anytime plus a 48-hour trial-upgrade refund window matching /license-desk and /terms.',
  ];

  return {
    slug: 'pricing-trial-faq-which-tier',
    title: 'Pricing & Trial FAQ: Free, Pro (₹99/mo), or Alpha (₹199/mo)?',
    meta_description:
      'Compare MarketBeacon Pro Free (₹0), Pro (₹99/mo), and Alpha (₹199/mo) tiers, ALPHA7 7-day trial, Razorpay + UPI checkout, and 48-hour refund policy.',
    content: JSON.stringify(content),
    tag: 'Product',
    tag_color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    read_time: computeReadTime(content),
    date: '2026-11-30',
    key_takeaways: JSON.stringify(keyTakeaways),
    related_slug: 'what-is-sebi-compliant-stock-screener',
    related_title: 'What Should a Responsible Stock Research Tool Look Like?',
    author_name: DEFAULT_AUTHOR.name,
    author_slug: DEFAULT_AUTHOR.slug,
    image_url: '/og-preview.png',
    cluster: 'Pricing & Plans',
    canonical_target: null as string | null,
  };
}

export async function reconcileContent(db: any) {
  const faq = buildPricingFaqPost();
  await db.run(
    `INSERT INTO blog_posts (
      title, slug, meta_description, content, tag, tag_color, read_time, date,
      key_takeaways, related_slug, related_title, author_name, author_slug,
      image_url, cluster, canonical_target, published, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
    ON CONFLICT(slug) DO UPDATE SET
      title = excluded.title,
      meta_description = excluded.meta_description,
      content = excluded.content,
      tag = excluded.tag,
      tag_color = excluded.tag_color,
      read_time = excluded.read_time,
      date = excluded.date,
      key_takeaways = excluded.key_takeaways,
      related_slug = excluded.related_slug,
      related_title = excluded.related_title,
      author_name = excluded.author_name,
      author_slug = excluded.author_slug,
      image_url = excluded.image_url,
      cluster = excluded.cluster,
      canonical_target = NULL,
      updated_at = CURRENT_TIMESTAMP`,
    [
      faq.title,
      faq.slug,
      faq.meta_description,
      faq.content,
      faq.tag,
      faq.tag_color,
      faq.read_time,
      faq.date,
      faq.key_takeaways,
      faq.related_slug,
      faq.related_title,
      faq.author_name,
      faq.author_slug,
      faq.image_url,
      faq.cluster,
      faq.canonical_target,
    ]
  );

  const rows: any[] = await db.all(
    'SELECT id, slug, tag, date, read_time, content, created_at, updated_at, author_name, author_slug, image_url, cluster, canonical_target FROM blog_posts'
  );

  let consolidatedStockCount = 0;
  let consolidatedClusterCount = 0;
  let normalizedRows = 0;

  for (const row of rows) {
    const slug: string = row.slug || '';
    const stockTarget = inferStockAnalysisTarget(slug);
    let canonicalTarget: string | null = row.canonical_target || null;
    let cluster: string = row.cluster || '';

    if (stockTarget) {
      canonicalTarget = stockTarget;
      cluster = 'Stock Analysis';
      consolidatedStockCount++;
    } else if (RETIRED_SCREENER_SLUGS.has(slug)) {
      canonicalTarget = SCREENER_CANONICAL_PATH;
      cluster = 'Stock Screener';
      consolidatedClusterCount++;
    } else if (!cluster || cluster === 'General') {
      cluster =
        SLUG_CLUSTER_MAP[slug] ||
        (String(row.tag || '').toLowerCase().includes('institution')
          ? 'FII & DII Flows'
          : String(row.tag || '').toLowerCase().includes('strategy')
            ? 'ABCD & Swing Strategy'
            : String(row.tag || '').toLowerCase().includes('deep') ||
                String(row.tag || '').toLowerCase().includes('educat')
              ? 'Audit Score'
              : 'Stock Screener');
    }

    const isoDate = toISODate(row.date || row.created_at, '2026-11-30');
    const authorName =
      !row.author_name || row.author_name === 'MarketBeacon Pro Research Team'
        ? DEFAULT_AUTHOR.name
        : row.author_name;
    const authorSlug = row.author_slug || DEFAULT_AUTHOR.slug;
    const imageUrl = row.image_url || '/og-preview.png';
    const readTime = computeReadTime(row.content);
    const updatedAt = row.updated_at || `${isoDate} 00:00:00`;

    if (
      row.date !== isoDate ||
      row.author_name !== authorName ||
      row.author_slug !== authorSlug ||
      row.image_url !== imageUrl ||
      row.cluster !== cluster ||
      (row.canonical_target || null) !== canonicalTarget ||
      row.read_time !== readTime ||
      !row.updated_at
    ) {
      await db.run(
        `UPDATE blog_posts
         SET date = ?, read_time = ?, author_name = ?, author_slug = ?, image_url = ?, cluster = ?, canonical_target = ?, updated_at = COALESCE(updated_at, ?)
         WHERE id = ?`,
        [isoDate, readTime, authorName, authorSlug, imageUrl, cluster, canonicalTarget, updatedAt, row.id]
      );
      normalizedRows++;
    }
  }

  return {
    faqReconciled: true,
    consolidatedStockCount,
    consolidatedClusterCount,
    normalizedRows,
  };
}

const isCli =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  /reconcileContent\.(ts|js)$/.test(process.argv[1]);

if (isCli) {
  initDB()
    .then(async (db) => {
      const summary = await reconcileContent(db);
      console.log('✅ Content reconciliation complete:', summary);
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Content reconciliation failed:', err);
      process.exit(1);
    });
}
