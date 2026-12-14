import { lazy, Suspense, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Creator, Product } from './types';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { Breadcrumbs, getSiteOrigin, usePageMetadata, useStructuredData } from './lib/seo';
import './style.css';

const FeedbackPage = lazy(() => import('./FeedbackPage'));

const PAGE_SIZE = 20;
const SEARCH_LIMIT = 12;
const HOME_PREVIEW_LIMIT = 4;
type PageState = 'loading' | 'ready' | 'error' | 'unconfigured' | 'missing';
type CreatorGear = {
  product_id: string;
  verification_status: string | null;
  source_id: string | null;
  last_verified_at: string | null;
  products: { id: string; name: string; slug: string } | null;
};
type PublicAffiliateLink = { id: string; product_id: string; retailer_id: string; affiliate_url: string; retailer_name: string };
type AffiliateState = 'loading' | 'ready' | 'error';
type PageResult<T> = { rows: T[]; total: number };

function escapeLikeTerm(value: string) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatFollowers(count: number) {
  return `${new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(count)} followers`;
}

function safeHttpsUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function ProductImage({ src, alt, className }: { src: string | null | undefined; alt: string; className: string }) {
  const [failed, setFailed] = useState(false);
  const safeSrc = safeHttpsUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className={className}>
      {safeSrc && !failed ? (
        <img src={safeSrc} alt={alt} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span className="product-thumb-placeholder" aria-hidden="true">
          Gear
        </span>
      )}
    </div>
  );
}

function SiteHeader() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/">
          CreatorGear<span>.</span>
        </Link>
        <nav className="site-nav" aria-label="Main navigation">
          <NavLink to="/creators">Creators</NavLink>
          <NavLink to="/products">Gear</NavLink>
          <form className="header-search" onSubmit={submit}>
            <label className="sr-only" htmlFor="site-search">
              Search creators and gear
            </label>
            <input
              id="site-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search creators & gear"
            />
            <button type="submit" aria-label="Submit search">
              Search
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}

function Home() {
  const navigate = useNavigate();
  const [heroQuery, setHeroQuery] = useState('');
  const [featuredCreators, setFeaturedCreators] = useState<Creator[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [previewState, setPreviewState] = useState<'loading' | 'ready'>('loading');

  const origin = getSiteOrigin();

  usePageMetadata(
    'CreatorGear — Discover creator gear',
    'Explore the cameras, microphones, lighting, and studio gear used by published creators.',
    '/',
  );

  useStructuredData(
    'website-structured-data',
    origin
      ? {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'CreatorGear',
        url: origin,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      }
      : null,
  );

  useStructuredData(
    'organization-structured-data',
    origin
      ? {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'CreatorGear',
        url: origin,
        logo: `${origin}/favicon.svg`,
      }
      : null,
  );

  useEffect(() => {
    let alive = true;
    if (!isSupabaseConfigured || !supabase) {
      setPreviewState('ready');
      return () => {
        alive = false;
      };
    }
    Promise.all([
      supabase
        .from('creators')
        .select('id,name,slug,bio,country_name,follower_count')
        .eq('status', 'published')
        .order('name')
        .limit(HOME_PREVIEW_LIMIT),
      supabase
        .from('products')
        .select('id,name,slug,description,image_url,product_types(name)')
        .eq('status', 'published')
        .order('name')
        .limit(HOME_PREVIEW_LIMIT),
    ])
      .then(([creatorRes, productRes]) => {
        if (!alive) return;
        if (!creatorRes.error) setFeaturedCreators((creatorRes.data ?? []) as Creator[]);
        if (!productRes.error) setFeaturedProducts((productRes.data ?? []) as unknown as Product[]);
        setPreviewState('ready');
      })
      .catch(() => {
        if (alive) setPreviewState('ready');
      });
    return () => {
      alive = false;
    };
  }, []);

  const submitHeroSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = heroQuery.trim();
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
  };

  return (
    <main id="main-content">
      <section className="hero-wrap">
        <div className="hero">
          <p className="eyebrow">CREATORGEAR DIRECTORY</p>
          <h1>Discover the gear behind the creators you follow.</h1>
          <p className="hero-lead">
            Browse verified creator setups, inspect the cameras, microphones, and tools they rely on, and follow direct links to trusted retailers.
          </p>

          <form className="hero-search" onSubmit={submitHeroSearch}>
            <label className="sr-only" htmlFor="hero-search-input">
              Search creators or gear
            </label>
            <input
              id="hero-search-input"
              value={heroQuery}
              onChange={(event) => setHeroQuery(event.target.value)}
              placeholder="Search a creator or piece of gear…"
            />
            <button className="button" type="submit">
              Search
            </button>
          </form>

          <div className="actions">
            <Link className="button" to="/creators">
              Browse all creators
            </Link>
            <Link className="button secondary" to="/products">
              Explore all gear
            </Link>
          </div>
        </div>
      </section>

      {previewState === 'ready' && (featuredCreators.length > 0 || featuredProducts.length > 0) && (
        <div className="home-showcase">
          {featuredCreators.length > 0 && (
            <section aria-labelledby="home-creators-heading">
              <div className="related-head">
                <h2 id="home-creators-heading">Featured creators</h2>
                <Link className="card-footer-link" to="/creators">
                  View all creators →
                </Link>
              </div>
              <div className="grid">
                {featuredCreators.map((creator) => (
                  <article className="card" key={creator.id}>
                    <div className="creator-card-head">
                      <span className="avatar" aria-hidden="true">
                        {getInitials(creator.name)}
                      </span>
                      <div>
                        <Link className="card-link-title" to={`/creators/${creator.slug}`}>
                          <h3>{creator.name}</h3>
                        </Link>
                        <div className="meta-row" style={{ marginTop: 4 }}>
                          {creator.country_name && <span className="pill">{creator.country_name}</span>}
                          {creator.follower_count != null && (
                            <span className="pill accent">{formatFollowers(creator.follower_count)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {creator.bio && <p className="clamp-2">{creator.bio}</p>}
                    <Link className="card-footer-link" to={`/creators/${creator.slug}`}>
                      View setup →
                    </Link>
                  </article>
                ))}
              </div>
            </section>
          )}

          {featuredProducts.length > 0 && (
            <section aria-labelledby="home-gear-heading">
              <div className="related-head">
                <h2 id="home-gear-heading">Featured gear</h2>
                <Link className="card-footer-link" to="/products">
                  View all gear →
                </Link>
              </div>
              <div className="grid">
                {featuredProducts.map((product) => (
                  <article className="card" key={product.id}>
                    <ProductImage
                      src={product.image_url}
                      alt={`${product.name} product photo`}
                      className="product-thumb"
                    />
                    <Link className="card-link-title" to={`/products/${product.slug}`}>
                      <h3>{product.name}</h3>
                    </Link>
                    {product.product_types?.name && (
                      <div className="meta-row">
                        <span className="pill accent">{product.product_types.name}</span>
                      </div>
                    )}
                    {product.description && <p className="clamp-2">{product.description}</p>}
                    <Link className="card-footer-link" to={`/products/${product.slug}`}>
                      View gear →
                    </Link>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}

function Directory<T extends { id: string; slug: string; name: string }>({
  title,
  subtitle,
  path,
  load,
  render,
}: {
  title: string;
  subtitle: string;
  path: string;
  load: (query: string, page: number) => Promise<PageResult<T>>;
  render: (item: T) => ReactNode;
}) {
  const [result, setResult] = useState<PageResult<T>>({ rows: [], total: 0 });
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState<PageState>('loading');
  usePageMetadata(`${title} | CreatorGear`, `Browse and search published ${title.toLowerCase()} on CreatorGear.`, path);

  useEffect(() => {
    let alive = true;
    if (!isSupabaseConfigured || !supabase) {
      setState('unconfigured');
      return () => {
        alive = false;
      };
    }
    setState('loading');
    load(query.trim(), page)
      .then((data) => {
        if (alive) {
          setResult(data);
          setState('ready');
        }
      })
      .catch(() => {
        if (alive) setState('error');
      });
    return () => {
      alive = false;
    };
  }, [query, page, load]);

  const pageCount = Math.max(1, Math.ceil(result.total / PAGE_SIZE));

  return (
    <main id="main-content" className="content">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: title }]} />
      <div className="page-head">
        <p className="eyebrow">THE DIRECTORY</p>
        <h1>{title}</h1>
        <p className="page-subtitle">{subtitle}</p>
      </div>

      <label className="search">
        Search {title.toLowerCase()}
        <div className="search-input-wrap">
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder={`Filter ${title.toLowerCase()} by name…`}
          />
        </div>
      </label>

      <LoadState state={state} showSkeleton />

      {state === 'ready' &&
        (result.rows.length ? (
          <>
            <div className="grid" aria-live="polite">
              {result.rows.map((item) => (
                <article className="card" key={item.id}>
                  {render(item)}
                </article>
              ))}
            </div>
            <Pagination page={page} pageCount={pageCount} total={result.total} onChange={setPage} />
          </>
        ) : (
          <div className="empty-state">
            <p>No published listings found{query.trim() ? ` for “${query.trim()}”` : ''}.</p>
            {query.trim() && (
              <button
                type="button"
                className="button secondary sm"
                onClick={() => {
                  setQuery('');
                  setPage(1);
                }}
              >
                Clear filter
              </button>
            )}
          </div>
        ))}
    </main>
  );
}

function Pagination({
  page,
  pageCount,
  total,
  onChange,
}: {
  page: number;
  pageCount: number;
  total: number;
  onChange: (page: number) => void;
}) {
  if (pageCount <= 1) {
    return (
      <p className="result-count">
        {total} {total === 1 ? 'result' : 'results'}
      </p>
    );
  }
  return (
    <nav className="pagination" aria-label="Directory pages">
      <span className="result-count">
        Page {page} of {pageCount} · {total} results
      </span>
      <div>
        <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1}>
          Previous
        </button>
        <button type="button" onClick={() => onChange(page + 1)} disabled={page >= pageCount}>
          Next
        </button>
      </div>
    </nav>
  );
}

function LoadState({ state, showSkeleton = false }: { state: PageState; showSkeleton?: boolean }) {
  if (state === 'loading') {
    if (showSkeleton) {
      return (
        <div role="status" aria-label="Loading">
          <span className="sr-only">Loading…</span>
          <div className="skeleton-grid">
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
          </div>
        </div>
      );
    }
    return <p role="status">Loading…</p>;
  }
  if (state === 'unconfigured') {
    return (
      <p className="notice">
        Connect Supabase to load published listings. Set the variables in <code>.env.local</code>.
      </p>
    );
  }
  if (state === 'error') {
    return (
      <p className="notice" role="alert">
        This listing could not be loaded. Check public database access and try again.
      </p>
    );
  }
  if (state === 'missing') {
    return (
      <div className="empty-state">
        <p>No published listing was found.</p>
        <div className="meta-row" style={{ justifyContent: 'center' }}>
          <Link className="button secondary sm" to="/creators">
            Browse creators
          </Link>
          <Link className="button secondary sm" to="/products">
            Explore gear
          </Link>
        </div>
      </div>
    );
  }
  return null;
}

const loadCreators = async (query: string, page: number): Promise<PageResult<Creator>> => {
  if (!supabase) return { rows: [], total: 0 };
  let request = supabase
    .from('creators')
    .select('id,name,slug,bio,country_name,follower_count', { count: 'exact' })
    .eq('status', 'published')
    .order('name');
  if (query) request = request.ilike('name', `%${escapeLikeTerm(query)}%`);
  const { data, error, count } = await request.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) throw error;
  return { rows: (data ?? []) as Creator[], total: count ?? 0 };
};

const loadProducts = async (query: string, page: number): Promise<PageResult<Product>> => {
  if (!supabase) return { rows: [], total: 0 };
  let request = supabase
    .from('products')
    .select('id,name,slug,description,image_url,product_types(name)', { count: 'exact' })
    .eq('status', 'published')
    .order('name');
  if (query) request = request.ilike('name', `%${escapeLikeTerm(query)}%`);
  const { data, error, count } = await request.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) throw error;
  return { rows: (data ?? []) as unknown as Product[], total: count ?? 0 };
};

function CrossSearch() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [input, setInput] = useState(query);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [state, setState] = useState<PageState>('ready');
  usePageMetadata(
    query ? `Search: ${query} | CreatorGear` : 'Search | CreatorGear',
    'Search published creators and gear on CreatorGear.',
    '/search',
  );
  useEffect(() => setInput(query), [query]);
  useEffect(() => {
    let alive = true;
    if (!query.trim()) {
      setCreators([]);
      setProducts([]);
      setState('ready');
      return () => {
        alive = false;
      };
    }
    if (!isSupabaseConfigured || !supabase) {
      setState('unconfigured');
      return () => {
        alive = false;
      };
    }
    setState('loading');
    Promise.all([loadSearchCreators(query.trim()), loadSearchProducts(query.trim())])
      .then(([creatorRows, productRows]) => {
        if (alive) {
          setCreators(creatorRows);
          setProducts(productRows);
          setState('ready');
        }
      })
      .catch(() => {
        if (alive) setState('error');
      });
    return () => {
      alive = false;
    };
  }, [query]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setParams(input.trim() ? { q: input.trim() } : {});
  };

  return (
    <main id="main-content" className="content">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Search' }]} />
      <div className="page-head">
        <p className="eyebrow">DISCOVERY</p>
        <h1>Search creators and gear</h1>
        <p className="page-subtitle">Search across published creators and equipment in one place.</p>
      </div>

      <form className="search search-form" onSubmit={submit}>
        <label htmlFor="cross-search">Search all listings</label>
        <div>
          <input
            id="cross-search"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Try a creator or product name"
          />
          <button type="submit">Search</button>
        </div>
      </form>

      {!query.trim() && (
        <div className="empty-state">
          <p>Enter a creator or product name above to search across published listings.</p>
          <div className="meta-row" style={{ justifyContent: 'center' }}>
            <Link className="button secondary sm" to="/creators">
              Browse creators
            </Link>
            <Link className="button secondary sm" to="/products">
              Explore gear
            </Link>
          </div>
        </div>
      )}

      <LoadState state={state} showSkeleton />

      {state === 'ready' && query.trim() && (
        <div aria-live="polite">
          {creators.length === 0 && products.length === 0 ? (
            <div className="empty-state">
              <p>No published matches for “{query}”.</p>
            </div>
          ) : (
            <>
              <SearchGroup title="Creators" count={creators.length} max={SEARCH_LIMIT}>
                {creators.map((creator) => (
                  <article className="card" key={creator.id}>
                    <div className="creator-card-head">
                      <span className="avatar" aria-hidden="true">
                        {getInitials(creator.name)}
                      </span>
                      <div>
                        <Link className="card-link-title" to={`/creators/${creator.slug}`}>
                          <h3>{creator.name}</h3>
                        </Link>
                        {creator.country_name && <span className="pill">{creator.country_name}</span>}
                      </div>
                    </div>
                    <Link className="card-footer-link" to={`/creators/${creator.slug}`}>
                      View profile →
                    </Link>
                  </article>
                ))}
              </SearchGroup>
              <SearchGroup title="Gear" count={products.length} max={SEARCH_LIMIT}>
                {products.map((product) => (
                  <article className="card" key={product.id}>
                    <Link className="card-link-title" to={`/products/${product.slug}`}>
                      <h3>{product.name}</h3>
                    </Link>
                    {product.product_types?.name && (
                      <div className="meta-row">
                        <span className="pill accent">{product.product_types.name}</span>
                      </div>
                    )}
                    <Link className="card-footer-link" to={`/products/${product.slug}`}>
                      View gear →
                    </Link>
                  </article>
                ))}
              </SearchGroup>
            </>
          )}
        </div>
      )}
    </main>
  );
}

function SearchGroup({ title, count, max, children }: { title: string; count: number; max: number; children: ReactNode }) {
  if (!count) return null;
  return (
    <section className="related">
      <div className="related-head">
        <h2>{title}</h2>
        <span className="pill">
          {count} {count === 1 ? 'match' : 'matches'}
        </span>
      </div>
      <div className="grid">{children}</div>
      {count === max && <p className="result-count">Showing up to {max} matches.</p>}
    </section>
  );
}

const loadSearchCreators = async (query: string) => {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('creators')
    .select('id,name,slug,country_name')
    .eq('status', 'published')
    .ilike('name', `%${escapeLikeTerm(query)}%`)
    .order('name')
    .limit(SEARCH_LIMIT);
  if (error) throw error;
  return (data ?? []) as Creator[];
};

const loadSearchProducts = async (query: string) => {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('products')
    .select('id,name,slug,product_types(name)')
    .eq('status', 'published')
    .ilike('name', `%${escapeLikeTerm(query)}%`)
    .order('name')
    .limit(SEARCH_LIMIT);
  if (error) throw error;
  return (data ?? []) as unknown as Product[];
};

function usePublicRecord<T>(load: (slug: string) => Promise<T | null>) {
  const { slug = '' } = useParams();
  const [record, setRecord] = useState<T | null>(null);
  const [state, setState] = useState<PageState>('loading');
  useEffect(() => {
    let alive = true;
    if (!isSupabaseConfigured || !supabase) {
      setState('unconfigured');
      return () => {
        alive = false;
      };
    }
    setState('loading');
    load(slug)
      .then((value) => {
        if (alive) {
          setRecord(value);
          setState(value ? 'ready' : 'missing');
        }
      })
      .catch(() => {
        if (alive) setState('error');
      });
    return () => {
      alive = false;
    };
  }, [slug, load]);
  return { record, state };
}

const loadCreator = async (slug: string): Promise<Creator | null> => {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('creators')
    .select('id,name,slug,bio,country_name,follower_count')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw error;
  return data as Creator | null;
};

const loadCreatorGear = async (creatorId: string): Promise<CreatorGear[]> => {
  if (!supabase) return [];
  const { data: associations, error: associationError } = await supabase
    .from('creator_gear')
    .select('product_id,verification_status,source_id,last_verified_at')
    .eq('creator_id', creatorId)
    .eq('status', 'active');
  if (associationError) throw associationError;
  const productIds = [...new Set((associations ?? []).map((row) => row.product_id as string))];
  if (!productIds.length) return [];
  const { data: products, error: productError } = await supabase
    .from('products')
    .select('id,name,slug')
    .in('id', productIds)
    .eq('status', 'published')
    .order('name');
  if (productError) throw productError;
  const evidenceByProduct = new Map((associations ?? []).map((row) => [row.product_id as string, row]));
  return (products ?? []).map((product) => {
    const evidence = evidenceByProduct.get(product.id);
    return {
      product_id: product.id,
      verification_status: typeof evidence?.verification_status === 'string' ? evidence.verification_status : null,
      source_id: typeof evidence?.source_id === 'string' ? evidence.source_id : null,
      last_verified_at: typeof evidence?.last_verified_at === 'string' ? evidence.last_verified_at : null,
      products: product,
    };
  });
};

const loadPublicAffiliateLinks = async (productIds: string[]): Promise<Record<string, PublicAffiliateLink[]>> => {
  if (!supabase || productIds.length === 0) return {};
  const { data: rows, error } = await supabase
    .from('affiliate_links')
    .select('id,product_id,retailer_id,affiliate_url')
    .in('product_id', productIds)
    .eq('status', 'active');
  if (error) throw error;
  const retailerIds = [...new Set((rows ?? []).map((row) => row.retailer_id as string))];
  const { data: retailers, error: retailerError } = retailerIds.length
    ? await supabase.from('retailers').select('id,name').in('id', retailerIds)
    : { data: [], error: null };
  const retailerNames = new Map(
    !retailerError ? (retailers ?? []).map((retailer) => [retailer.id as string, retailer.name as string]) : [],
  );
  return (rows ?? []).reduce<Record<string, PublicAffiliateLink[]>>((result, row) => {
    const productId = row.product_id as string;
    const link: PublicAffiliateLink = {
      id: row.id as string,
      product_id: productId,
      retailer_id: row.retailer_id as string,
      affiliate_url: row.affiliate_url as string,
      retailer_name: retailerNames.get(row.retailer_id as string) || 'Retailer',
    };
    result[productId] = [...(result[productId] ?? []), link];
    return result;
  }, {});
};

function AffiliateLinks({ links, productName }: { links: PublicAffiliateLink[]; productName: string }) {
  const safeLinks = links
    .map((link) => ({ ...link, href: safeHttpsUrl(link.affiliate_url) }))
    .filter((link) => link.href);
  if (!safeLinks.length) return null;
  return (
    <div className="affiliate-links">
      {safeLinks.map((link) => (
        <a
          key={link.id}
          className="button secondary sm"
          href={link.href!}
          target="_blank"
          rel="sponsored nofollow noopener noreferrer"
          aria-label={`Buy ${productName} at ${link.retailer_name}`}
        >
          Buy at {link.retailer_name} ↗
        </a>
      ))}
    </div>
  );
}

function GearEvidence({ row }: { row: CreatorGear }) {
  const date = row.last_verified_at ? new Date(row.last_verified_at) : null;
  const formattedDate = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString() : null;
  const status =
    row.verification_status && row.verification_status.trim().toLowerCase() !== 'unverified'
      ? row.verification_status.replaceAll('_', ' ')
      : null;
  if (!status && !row.source_id && !formattedDate) return null;
  return (
    <div className="gear-evidence">
      {status && <span className="pill accent">Verification: {status}</span>}
      {row.source_id && <span className="pill warm">Source recorded</span>}
      {formattedDate && <span className="pill">Last checked: {formattedDate}</span>}
    </div>
  );
}

const loadProduct = async (slug: string): Promise<Product | null> => {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('products')
    .select('id,name,slug,description,image_url,product_type_id,product_types(name)')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw error;
  return data as unknown as Product | null;
};

const loadProductCreators = async (productId: string): Promise<Creator[]> => {
  if (!supabase) return [];
  const { data: gear, error: gearError } = await supabase
    .from('creator_gear')
    .select('creator_id')
    .eq('product_id', productId)
    .eq('status', 'active');
  if (gearError) throw gearError;
  const ids = [...new Set((gear ?? []).map((row) => row.creator_id as string))];
  if (!ids.length) return [];
  const { data, error } = await supabase
    .from('creators')
    .select('id,name,slug,bio,country_name,follower_count')
    .in('id', ids)
    .eq('status', 'published')
    .order('name');
  if (error) throw error;
  return (data ?? []) as Creator[];
};

function CreatorDetail() {
  const { record: creator, state } = usePublicRecord(loadCreator);
  const [gear, setGear] = useState<CreatorGear[]>([]);
  const [gearState, setGearState] = useState<PageState>('loading');
  const [affiliateLinks, setAffiliateLinks] = useState<Record<string, PublicAffiliateLink[]>>({});
  const [affiliateState, setAffiliateState] = useState<AffiliateState>('loading');
  const origin = getSiteOrigin();

  usePageMetadata(
    creator ? `${creator.name} | CreatorGear` : 'Creator profile | CreatorGear',
    creator?.bio || 'Discover the gear used by this creator.',
    creator ? `/creators/${creator.slug}` : undefined,
    { noindex: state === 'missing', ogType: 'profile' },
  );
  useStructuredData(
    'creator-structured-data',
    creator
      ? {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: creator.name,
        ...(origin ? { url: `${origin}/creators/${creator.slug}` } : {}),
        ...(creator.bio ? { description: creator.bio } : {}),
      }
      : null,
  );

  useEffect(() => {
    let alive = true;
    if (!creator || !supabase) return () => {
      alive = false;
    };
    setGearState('loading');
    loadCreatorGear(creator.id)
      .then((rows) => {
        if (alive) {
          setGear(rows);
          setGearState('ready');
        }
      })
      .catch(() => {
        if (alive) setGearState('error');
      });
    return () => {
      alive = false;
    };
  }, [creator]);

  useEffect(() => {
    if (gearState !== 'ready') return;
    let alive = true;
    const productIds = gear.map((row) => row.product_id);
    setAffiliateState('loading');
    loadPublicAffiliateLinks(productIds)
      .then((links) => {
        if (alive) {
          setAffiliateLinks(links);
          setAffiliateState('ready');
        }
      })
      .catch(() => {
        if (alive) setAffiliateState('error');
      });
    return () => {
      alive = false;
    };
  }, [gear, gearState]);

  const hasSafeAffiliateLinks = Object.values(affiliateLinks).some((links) =>
    links.some((link) => safeHttpsUrl(link.affiliate_url)),
  );

  return (
    <main id="main-content" className="content">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Creators', to: '/creators' },
          { label: creator ? creator.name : 'Profile' },
        ]}
      />
      <LoadState state={state} />
      {state === 'ready' && creator && (
        <>
          <section className="detail-hero">
            <div className="detail-profile-top">
              <span className="avatar lg" aria-hidden="true">
                {getInitials(creator.name)}
              </span>
              <div>
                <p className="eyebrow">CREATOR PROFILE</p>
                <h1>{creator.name}</h1>
                <div className="meta-row">
                  {creator.country_name && <span className="pill">{creator.country_name}</span>}
                  {creator.follower_count != null && (
                    <span className="pill accent">{creator.follower_count.toLocaleString()} followers</span>
                  )}
                </div>
              </div>
            </div>
            {creator.bio && <p className="detail-copy">{creator.bio}</p>}
          </section>

          <section className="related">
            <div className="related-head">
              <h2>Gear used</h2>
              {gearState === 'ready' && gear.length > 0 && (
                <span className="pill">
                  {gear.length} {gear.length === 1 ? 'item' : 'items'}
                </span>
              )}
            </div>
            {gearState === 'loading' && <p role="status">Loading gear…</p>}
            {gearState === 'error' && <p className="notice">Gear could not be loaded.</p>}
            {affiliateState === 'error' && <p className="notice">Retailer links could not be loaded.</p>}
            {gearState === 'ready' &&
              (gear.length ? (
                <div className="grid">
                  {gear.map(
                    (row) =>
                      row.products && (
                        <article className="card" key={row.product_id}>
                          <Link className="card-link-title" to={`/products/${row.products.slug}`}>
                            <h3>{row.products.name}</h3>
                          </Link>
                          <GearEvidence row={row} />
                          <AffiliateLinks links={affiliateLinks[row.product_id] ?? []} productName={row.products.name} />
                        </article>
                      ),
                  )}
                </div>
              ) : (
                <div className="empty-state">
                  <p>No published gear is listed for this creator.</p>
                </div>
              ))}
            {hasSafeAffiliateLinks && (
              <p className="affiliate-disclosure">
                Some links are affiliate links. CreatorGear may earn a commission from qualifying purchases.
              </p>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function ProductDetail() {
  const { record: product, state } = usePublicRecord(loadProduct);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [creatorsState, setCreatorsState] = useState<PageState>('loading');
  const [affiliateLinks, setAffiliateLinks] = useState<PublicAffiliateLink[]>([]);
  const [affiliateState, setAffiliateState] = useState<AffiliateState>('loading');
  const origin = getSiteOrigin();
  const safeImage = safeHttpsUrl(product?.image_url);

  usePageMetadata(
    product ? `${product.name} | CreatorGear` : 'Gear details | CreatorGear',
    product?.description || 'Discover creators who use this gear.',
    product ? `/products/${product.slug}` : undefined,
    { noindex: state === 'missing', image: safeImage },
  );
  useStructuredData(
    'product-structured-data',
    product
      ? {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        ...(origin ? { url: `${origin}/products/${product.slug}` } : {}),
        ...(product.description ? { description: product.description } : {}),
        ...(safeImage ? { image: safeImage } : {}),
        ...(product.product_types?.name ? { category: product.product_types.name } : {}),
      }
      : null,
  );

  useEffect(() => {
    let alive = true;
    if (!product || !supabase) return () => {
      alive = false;
    };
    setCreatorsState('loading');
    loadProductCreators(product.id)
      .then((rows) => {
        if (alive) {
          setCreators(rows);
          setCreatorsState('ready');
        }
      })
      .catch(() => {
        if (alive) setCreatorsState('error');
      });
    return () => {
      alive = false;
    };
  }, [product]);

  useEffect(() => {
    let alive = true;
    if (!product) return () => {
      alive = false;
    };
    setAffiliateState('loading');
    loadPublicAffiliateLinks([product.id])
      .then((result) => {
        if (alive) {
          setAffiliateLinks(result[product.id] ?? []);
          setAffiliateState('ready');
        }
      })
      .catch(() => {
        if (alive) setAffiliateState('error');
      });
    return () => {
      alive = false;
    };
  }, [product]);

  const hasSafeAffiliateLinks = affiliateLinks.some((link) => safeHttpsUrl(link.affiliate_url));

  return (
    <main id="main-content" className="content">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Gear', to: '/products' },
          { label: product ? product.name : 'Details' },
        ]}
      />
      <LoadState state={state} />
      {state === 'ready' && product && (
        <>
          <section className="detail-hero">
            <div className={safeImage ? 'detail-hero-grid has-media' : 'detail-hero-grid'}>
              {safeImage && (
                <ProductImage
                  src={product.image_url}
                  alt={`${product.name} product photo`}
                  className="detail-product-media"
                />
              )}
              <div>
                <p className="eyebrow">GEAR DETAILS</p>
                <h1>{product.name}</h1>
                {product.product_types?.name && (
                  <div className="meta-row">
                    <span className="pill accent">{product.product_types.name}</span>
                  </div>
                )}
                {product.description && <p className="detail-copy">{product.description}</p>}
              </div>
            </div>
          </section>

          <section className="related">
            <h2>Where to buy</h2>
            {affiliateState === 'loading' && <p role="status">Loading retailer links…</p>}
            {affiliateState === 'error' && <p className="notice">Retailer links could not be loaded.</p>}
            {affiliateState === 'ready' && !hasSafeAffiliateLinks && (
              <p className="result-count">No active retailer links are listed for this gear.</p>
            )}
            <AffiliateLinks links={affiliateLinks} productName={product.name} />
            {hasSafeAffiliateLinks && (
              <p className="affiliate-disclosure">
                Some links are affiliate links. CreatorGear may earn a commission from qualifying purchases.
              </p>
            )}
          </section>

          <section className="related">
            <div className="related-head">
              <h2>Creators using this gear</h2>
              {creatorsState === 'ready' && creators.length > 0 && (
                <span className="pill">
                  {creators.length} {creators.length === 1 ? 'creator' : 'creators'}
                </span>
              )}
            </div>
            {creatorsState === 'loading' && <p role="status">Loading creators…</p>}
            {creatorsState === 'error' && <p className="notice">Creator listings could not be loaded.</p>}
            {creatorsState === 'ready' &&
              (creators.length ? (
                <div className="grid">
                  {creators.map((creator) => (
                    <article className="card" key={creator.id}>
                      <div className="creator-card-head">
                        <span className="avatar" aria-hidden="true">
                          {getInitials(creator.name)}
                        </span>
                        <div>
                          <Link className="card-link-title" to={`/creators/${creator.slug}`}>
                            <h3>{creator.name}</h3>
                          </Link>
                          {creator.country_name && <span className="pill">{creator.country_name}</span>}
                        </div>
                      </div>
                      <Link className="card-footer-link" to={`/creators/${creator.slug}`}>
                        View profile →
                      </Link>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <p>No published creators are listed for this gear.</p>
                </div>
              ))}
          </section>
        </>
      )}
    </main>
  );
}

function NotFound() {
  usePageMetadata('Page not found | CreatorGear', 'The requested page could not be found on CreatorGear.', undefined, {
    noindex: true,
  });
  return (
    <main id="main-content" className="content">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Page not found' }]} />
      <section className="not-found-card">
        <p className="eyebrow">404 · NOT FOUND</p>
        <h1>We couldn’t find that page</h1>
        <p>
          The creator, product, or page you requested may have moved or is not published. Try searching the directory or browsing all listings below.
        </p>
        <div className="meta-row">
          <Link className="button sm" to="/">
            Return home
          </Link>
          <Link className="button secondary sm" to="/creators">
            Browse creators
          </Link>
          <Link className="button secondary sm" to="/products">
            Explore gear
          </Link>
          <Link className="button secondary sm" to="/search">
            Search directory
          </Link>
        </div>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <SiteHeader />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<CrossSearch />} />
        <Route
          path="/feedback"
          element={
            <Suspense
              fallback={
                <main id="main-content" className="content">
                  <p role="status">Loading…</p>
                </main>
              }
            >
              <FeedbackPage />
            </Suspense>
          }
        />
        <Route
          path="/creators"
          element={
            <Directory
              title="Creators"
              subtitle="Browse published creators and explore the gear they use."
              path="/creators"
              load={loadCreators}
              render={(creator) => (
                <>
                  <div className="creator-card-head">
                    <span className="avatar" aria-hidden="true">
                      {getInitials(creator.name)}
                    </span>
                    <div>
                      <Link className="card-link-title" to={`/creators/${creator.slug}`}>
                        <h2>{creator.name}</h2>
                      </Link>
                      <div className="meta-row" style={{ marginTop: 4 }}>
                        {creator.country_name && <span className="pill">{creator.country_name}</span>}
                        {creator.follower_count != null && (
                          <span className="pill accent">{formatFollowers(creator.follower_count)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {creator.bio && <p className="clamp-3">{creator.bio}</p>}
                  <Link className="card-footer-link" to={`/creators/${creator.slug}`}>
                    View setup →
                  </Link>
                </>
              )}
            />
          }
        />
        <Route path="/creators/:slug" element={<CreatorDetail />} />
        <Route
          path="/products"
          element={
            <Directory
              title="Gear"
              subtitle="Explore published cameras, audio equipment, and studio tools."
              path="/products"
              load={loadProducts}
              render={(product) => (
                <>
                  <ProductImage
                    src={product.image_url}
                    alt={`${product.name} product photo`}
                    className="product-thumb"
                  />
                  <Link className="card-link-title" to={`/products/${product.slug}`}>
                    <h2>{product.name}</h2>
                  </Link>
                  {product.product_types?.name && (
                    <div className="meta-row">
                      <span className="pill accent">{product.product_types.name}</span>
                    </div>
                  )}
                  {product.description && <p className="clamp-2">{product.description}</p>}
                  <Link className="card-footer-link" to={`/products/${product.slug}`}>
                    View gear →
                  </Link>
                </>
              )}
            />
          }
        />
        <Route path="/products/:slug" element={<ProductDetail />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <footer className="site-footer">
        <div className="footer-inner">
          <span>CreatorGear · Gear discovery for curious creators</span>
          <nav className="footer-links" aria-label="Footer navigation">
            <Link to="/">Home</Link>
            <Link to="/creators">Creators</Link>
            <Link to="/products">Gear</Link>
            <Link to="/search">Search</Link>
            <Link to="/feedback">Send feedback</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
