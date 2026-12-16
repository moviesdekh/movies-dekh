export const ALLOWED_NEWS_CATEGORIES = [
  "Hollywood",
  "South Cinema",
  "OTT News",
  "Box Office",
  "Upcoming",
] as const;

export type NewsCategory =
  (typeof ALLOWED_NEWS_CATEGORIES)[number];

export type NewsSourceItem = {
  headline: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string | null;
  category: NewsCategory;
};

const TRUSTED_FEEDS = [
  {
    name: "Variety",
    url: "https://variety.com/feed/",
  },
  {
    name: "The Hollywood Reporter",
    url: "https://www.hollywoodreporter.com/feed/",
  },
  {
    name: "Deadline",
    url: "https://deadline.com/feed/",
  },
  {
    name: "IndieWire",
    url: "https://www.indiewire.com/feed/",
  },
] as const;

const ALLOWED_HOSTS = new Set([
  "variety.com",
  "www.variety.com",
  "hollywoodreporter.com",
  "www.hollywoodreporter.com",
  "deadline.com",
  "www.deadline.com",
  "indiewire.com",
  "www.indiewire.com",
]);

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number(code))
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(parseInt(code, 16))
    )
    .replace(/\s+/g, " ")
    .trim();
}

function getTag(item: string, tag: string): string {
  const expression = new RegExp(
    `<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}\\s*>`,
    "i"
  );

  const match = item.match(expression);
  return match ? decodeXml(match[1]) : "";
}

function classifyNews(
  headline: string,
  summary: string
): NewsCategory {
  const text = `${headline} ${summary}`.toLowerCase();

  if (
    /\b(box office|box-office|collection|collections|opening day|worldwide gross|domestic gross|ticket sales)\b/.test(text)
  ) {
    return "Box Office";
  }

  if (
    /\b(netflix|prime video|amazon prime|jiohotstar|hotstar|zee5|sonyliv|ott|streaming platform|streaming release)\b/.test(text)
  ) {
    return "OTT News";
  }

  if (
    /\b(upcoming|release date|releasing soon|first look|teaser|trailer|announced for release)\b/.test(text)
  ) {
    return "Upcoming";
  }

  if (
    /\b(telugu|tamil|malayalam|kannada|south indian|tollywood|kollywood|mollywood|sandalwood)\b/.test(text)
  ) {
    return "South Cinema";
  }

  return "Hollywood";
}

function isTrustedArticleUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      ALLOWED_HOSTS.has(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function parseFeed(
  xml: string,
  sourceName: string
): NewsSourceItem[] {
  const items = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) ?? [];
  const results: NewsSourceItem[] = [];

  for (const item of items.slice(0, 20)) {
    const headline = getTag(item, "title");
    const summary = getTag(item, "description");
    const sourceUrl = getTag(item, "link");
    const publishedText = getTag(item, "pubDate");

    if (
      !headline ||
      !sourceUrl ||
      headline.length > 250 ||
      !isTrustedArticleUrl(sourceUrl)
    ) {
      continue;
    }

    const parsedDate = publishedText
      ? new Date(publishedText)
      : null;

    const publishedAt =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString()
        : null;

    results.push({
      headline,
      summary: summary.slice(0, 3000),
      sourceName,
      sourceUrl,
      publishedAt,
      category: classifyNews(headline, summary),
    });
  }

  return results;
}

export async function collectNewsSources(): Promise<{
  articles: NewsSourceItem[];
  errors: string[];
}> {
  const articles: NewsSourceItem[] = [];
  const errors: string[] = [];
  const seenUrls = new Set<string>();

  for (const feed of TRUSTED_FEEDS) {
    try {
      const response = await fetch(feed.url, {
        headers: {
          Accept: "application/rss+xml, application/xml, text/xml",
          "User-Agent": "MOVIES-DEKH-NewsCollector/1.0",
        },
        signal: AbortSignal.timeout(12000),
        cache: "no-store",
      });

      if (!response.ok) {
        errors.push(`${feed.name}: HTTP ${response.status}`);
        continue;
      }

      const xml = await response.text();

      if (!xml.includes("<rss") && !xml.includes("<feed")) {
        errors.push(`${feed.name}: Invalid RSS response`);
        continue;
      }

      for (const article of parseFeed(xml, feed.name)) {
        if (seenUrls.has(article.sourceUrl)) {
          continue;
        }

        seenUrls.add(article.sourceUrl);
        articles.push(article);
      }
    } catch {
      errors.push(`${feed.name}: Feed could not be fetched`);
    }
  }

  return {
    articles,
    errors,
  };
}
