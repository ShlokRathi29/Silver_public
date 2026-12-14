import { useEffect } from 'react';
import { Link } from 'react-router-dom';

export type BreadcrumbItem = {
  label: string;
  to?: string;
};

export function getSiteOrigin(): string | null {
  const siteUrl = import.meta.env.VITE_SITE_URL?.trim();
  if (!siteUrl) return null;
  try {
    const origin = new URL(siteUrl);
    if (origin.protocol !== 'https:' && origin.protocol !== 'http:') return null;
    return origin.origin;
  } catch {
    return null;
  }
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.append(tag);
  }
  tag.content = content;
}

export function usePageMetadata(
  title: string,
  description: string,
  canonicalPath?: string,
  options?: { noindex?: boolean; ogType?: string; image?: string | null },
) {
  const noindex = options?.noindex ?? false;
  const ogType = options?.ogType ?? 'website';
  const image = options?.image ?? null;

  useEffect(() => {
    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noindex ? 'noindex,nofollow' : 'index,follow');

    const origin = getSiteOrigin();
    const canonicalUrl = origin && canonicalPath && !noindex ? new URL(canonicalPath, origin).href : null;
    const existingCanonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalUrl) {
      const link = existingCanonical ?? document.createElement('link');
      link.rel = 'canonical';
      link.href = canonicalUrl;
      if (!existingCanonical) document.head.append(link);
    } else {
      existingCanonical?.remove();
    }

    const fallbackImage = origin ? `${origin}/og-image.jpg` : '/og-image.jpg';
    const resolvedImage = image || fallbackImage;

    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:image', resolvedImage);
    if (canonicalUrl) {
      upsertMeta('property', 'og:url', canonicalUrl);
    }

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', resolvedImage);
  }, [title, description, canonicalPath, noindex, ogType, image]);
}

export function useStructuredData(id: string, data: Record<string, unknown> | null) {
  useEffect(() => {
    const existing = document.getElementById(id);
    existing?.remove();
    if (!data) return;
    const script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(data).replaceAll('<', '\\u003c');
    document.head.append(script);
    return () => script.remove();
  }, [id, data]);
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const origin = getSiteOrigin();
  const structuredBreadcrumbs = origin
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.label,
          ...(item.to ? { item: new URL(item.to, origin).href } : {}),
        })),
      }
    : null;

  useStructuredData('breadcrumb-structured-data', structuredBreadcrumbs);

  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`}>
              {index > 0 && (
                <span className="breadcrumb-sep" aria-hidden="true">
                  /
                </span>
              )}
              {item.to && !isLast ? (
                <Link to={item.to}>{item.label}</Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined}>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
