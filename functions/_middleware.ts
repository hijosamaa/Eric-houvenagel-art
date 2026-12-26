// Cloudflare Pages middleware: rewrites Open Graph, Twitter Card and canonical tags
// dynamically for the real request origin and for shared artwork links (/?oeuvre=<id>).

interface AssetFetcher {
  fetch(input: Request | string): Promise<Response>;
}

interface MiddlewareEnv {
  ASSETS: AssetFetcher;
}

interface MiddlewareContext {
  request: Request;
  env: MiddlewareEnv;
  next: () => Promise<Response>;
}

interface RewriterElement {
  setAttribute(name: string, value: string): RewriterElement;
  setInnerContent(content: string): RewriterElement;
  remove(): RewriterElement;
}

interface RewriterHandler {
  element(el: RewriterElement): void;
}

declare class HTMLRewriter {
  on(selector: string, handler: RewriterHandler): this;
  transform(response: Response): Response;
}

interface WorkEntry {
  id: string;
  title: string;
  medium?: string;
  dimensions?: string;
  description?: string;
  image?: string;
  imageFull?: string;
}

interface WorksPayload {
  works?: WorkEntry[];
}

function cleanText(val?: string | null): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed || /^TODO\b/i.test(trimmed)) return '';
  return trimmed;
}

function isHtmlCandidate(request: Request, url: URL): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  const p = url.pathname;
  if (p.startsWith('/api/') || p === '/api') return false;
  if (p.startsWith('/admin')) return false;
  if (/\.[a-z0-9]{2,8}$/i.test(p)) return false;
  return true;
}

function buildWorkDescription(work: WorkEntry): string {
  const specs = [cleanText(work.medium), cleanText(work.dimensions)].filter(Boolean).join(' · ');
  const desc = cleanText(work.description);
  if (specs && desc) return `${specs} — ${desc}`;
  if (specs) return `${specs} · Œuvre d'Eric Houvenagel.`;
  if (desc) return desc;
  return "Œuvre originale d'Eric Houvenagel — catalogue HD et galerie virtuelle 3D.";
}

export async function onRequest(context: MiddlewareContext): Promise<Response> {
  const url = new URL(context.request.url);
  if (!isHtmlCandidate(context.request, url)) {
    return context.next();
  }

  const response = await context.next();
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  const origin = url.origin;
  const requestedWorkId = url.searchParams.get('oeuvre')?.trim();

  if (requestedWorkId && context.env?.ASSETS) {
    try {
      const worksRes = await context.env.ASSETS.fetch(new Request(`${origin}/data/works.json`));
      if (worksRes.ok) {
        const payload = (await worksRes.json()) as WorksPayload;
        const work = payload.works?.find((w) => w.id === requestedWorkId);
        if (work) {
          const title = `${work.title} — Eric Houvenagel`;
          const description = buildWorkDescription(work);
          const rawImg = cleanText(work.imageFull) || cleanText(work.image);
          const imageUrl = rawImg
            ? `${origin}/${rawImg.replace(/^\/+/, '')}`
            : `${origin}/og/eric-houvenagel-1200x630.jpg`;
          const imageAlt = [work.title, cleanText(work.medium), 'Eric Houvenagel']
            .filter(Boolean)
            .join(' — ');
          const pageUrl = `${origin}/?oeuvre=${encodeURIComponent(work.id)}`;
          const isJpeg = /\.jpe?g$/i.test(imageUrl);

          let rewriter = new HTMLRewriter()
            .on('title', {
              element(el) {
                el.setInnerContent(title);
              },
            })
            .on('meta[name="description"]', {
              element(el) {
                el.setAttribute('content', description);
              },
            })
            .on('link[rel="canonical"]', {
              element(el) {
                el.setAttribute('href', pageUrl);
              },
            })
            .on('meta[property="og:title"]', {
              element(el) {
                el.setAttribute('content', title);
              },
            })
            .on('meta[property="og:description"]', {
              element(el) {
                el.setAttribute('content', description);
              },
            })
            .on('meta[property="og:url"]', {
              element(el) {
                el.setAttribute('content', pageUrl);
              },
            })
            .on('meta[property="og:image"]', {
              element(el) {
                el.setAttribute('content', imageUrl);
              },
            })
            .on('meta[property="og:image:alt"]', {
              element(el) {
                el.setAttribute('content', imageAlt);
              },
            })
            .on('meta[property="og:image:width"]', {
              element(el) {
                el.remove();
              },
            })
            .on('meta[property="og:image:height"]', {
              element(el) {
                el.remove();
              },
            })
            .on('meta[name="twitter:title"]', {
              element(el) {
                el.setAttribute('content', title);
              },
            })
            .on('meta[name="twitter:description"]', {
              element(el) {
                el.setAttribute('content', description);
              },
            })
            .on('meta[name="twitter:image"]', {
              element(el) {
                el.setAttribute('content', imageUrl);
              },
            })
            .on('meta[name="twitter:image:alt"]', {
              element(el) {
                el.setAttribute('content', imageAlt);
              },
            });

          if (!isJpeg) {
            rewriter = rewriter.on('meta[property="og:image:type"]', {
              element(el) {
                el.remove();
              },
            });
          }

          return rewriter.transform(response);
        }
      }
    } catch {
      // Fall through cleanly to the origin-rewritten homepage metadata
    }
  }

  // Homepage (or unknown ?oeuvre= id): rewrite canonical/OG/Twitter URLs to match the active domain
  const homeUrl = `${origin}/`;
  const homeImage = `${origin}/og/eric-houvenagel-1200x630.jpg`;

  return new HTMLRewriter()
    .on('link[rel="canonical"]', {
      element(el) {
        el.setAttribute('href', homeUrl);
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', homeUrl);
      },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute('content', homeImage);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute('content', homeImage);
      },
    })
    .transform(response);
}
