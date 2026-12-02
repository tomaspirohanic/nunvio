// ============================================
// LISTING VIDEO + 3D VIRTUAL TOUR
// ============================================
// Agencies send videos (YouTube, Vimeo, an .mp4 file…) and 3D walk-through
// tours (Matterport, Kuula, …) in their feeds or type a link in the form.
// This module:
//   - cleans a link and decides what it is (video / tour),
//   - builds a safe embed URL only for known providers (everything else is
//     shown as a plain "open" link, never embedded),
//   - finds such links in an imported XML listing.
// Pure functions: safe for client and server.
// ============================================

export type MediaKind = "video" | "tour";

export type EmbedInfo =
  | { type: "iframe"; src: string; provider: string }
  | { type: "file"; src: string; provider: "file" }
  | { type: "link"; src: string; provider: string };

const MAX_URL_LENGTH = 1000;

/** Trimmed https URL (http is upgraded), or null when the value is not a web link. */
export function cleanMediaUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let s = raw.trim();
  if (!s || s.length > MAX_URL_LENGTH) return null;
  if (s.startsWith("//")) s = `https:${s}`;
  if (/^www\./i.test(s)) s = `https://${s}`;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.protocol === "http:") u.protocol = "https:";
  if (u.username || u.password) return null;
  return u.toString();
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

const VIDEO_FILE = /\.(mp4|webm|m4v|mov)(\?|#|$)/i;

function youTubeId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");
  let id: string | null = null;
  if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else {
      const m = url.pathname.match(/^\/(embed|shorts|live|v)\/([^/?#]+)/);
      if (m) id = m[2];
    }
  }
  return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
}

function vimeoId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host !== "vimeo.com" && host !== "player.vimeo.com") return null;
  const m = url.pathname.match(/(?:^|\/)(\d{5,12})(?:\/|$)/);
  return m ? m[1] : null;
}

/** 3D tour providers we embed. Key = host suffix, value = display name. */
const TOUR_HOSTS: Array<[string, string]> = [
  ["matterport.com", "Matterport"],
  ["kuula.co", "Kuula"],
  ["cloudpano.com", "CloudPano"],
  ["theta360.biz", "Ricoh360"],
  ["ricoh360.com", "Ricoh360"],
  ["istaging.com", "iStaging"],
  ["giraffe360.com", "Giraffe360"],
  ["seekbeak.com", "SeekBeak"],
  ["roundme.com", "Roundme"],
  ["momento360.com", "Momento360"],
  ["teliportme.com", "TeliportMe"],
  ["eyespy360.com", "EyeSpy360"],
  ["3dvista.com", "3DVista"],
  ["panoee.com", "Panoee"],
  ["virtualnaprehliadka.sk", "3D"],
  ["virtualniprohlidka.cz", "3D"],
];

function tourProvider(url: string): string | null {
  const host = hostOf(url);
  for (const [suffix, name] of TOUR_HOSTS) {
    if (host === suffix || host.endsWith(`.${suffix}`)) return name;
  }
  return null;
}

const IMAGE_FILE = /\.(jpe?g|png|gif|webp|avif|bmp|svg|pdf)(\?|#|$)/i;

/** True only for links to providers we recognise for sure (no guessing). */
function isKnownMediaLink(url: string): boolean {
  try {
    const u = new URL(url);
    return Boolean(youTubeId(u) || vimeoId(u) || tourProvider(url));
  } catch {
    return false;
  }
}

const TOUR_HINT = /(matterport|virtual|virtu[aá]ln|prehliadk|prohl[ií]dk|rundgang|360|3d[-_ ]?tour|tour|panoram)/i;

/** Best guess whether a link is a video or a 3D tour (null = neither). */
export function classifyMediaUrl(url: string, hint = ""): MediaKind | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (youTubeId(u) || vimeoId(u) || VIDEO_FILE.test(u.pathname)) return "video";
  if (tourProvider(url)) return "tour";
  if (IMAGE_FILE.test(u.pathname)) return null; // a thumbnail, not the media itself
  if (/(video|film|youtube|vimeo)/i.test(hint)) return "video";
  if (TOUR_HINT.test(hint) || TOUR_HINT.test(u.hostname)) return "tour";
  return null;
}

/** How to show a stored link on the listing page. */
export function mediaEmbed(url: string): EmbedInfo | null {
  const clean = cleanMediaUrl(url);
  if (!clean) return null;
  const u = new URL(clean);
  const yt = youTubeId(u);
  if (yt) return { type: "iframe", src: `https://www.youtube-nocookie.com/embed/${yt}?rel=0`, provider: "YouTube" };
  const vm = vimeoId(u);
  if (vm) return { type: "iframe", src: `https://player.vimeo.com/video/${vm}?dnt=1`, provider: "Vimeo" };
  if (VIDEO_FILE.test(u.pathname)) return { type: "file", src: clean, provider: "file" };
  const tour = tourProvider(clean);
  if (tour) {
    if (tour === "Matterport") {
      const m = u.searchParams.get("m");
      if (m && /^[A-Za-z0-9]{6,20}$/.test(m)) {
        return { type: "iframe", src: `https://my.matterport.com/show/?m=${m}&play=0&qs=1`, provider: tour };
      }
    }
    return { type: "iframe", src: clean, provider: tour };
  }
  return { type: "link", src: clean, provider: hostOf(clean) };
}

export type ListingMedia = { videoUrl: string | null; virtualTourUrl: string | null };

/** Pick one video and one tour from candidate links (first good one wins). */
export function pickListingMedia(candidates: Array<{ url: unknown; hint?: string }>): ListingMedia {
  let videoUrl: string | null = null;
  let virtualTourUrl: string | null = null;
  for (const c of candidates) {
    const url = cleanMediaUrl(c.url);
    if (!url) continue;
    const kind = classifyMediaUrl(url, c.hint ?? "");
    if (kind === "video" && !videoUrl) videoUrl = url;
    else if (kind === "tour" && !virtualTourUrl) virtualTourUrl = url;
    if (videoUrl && virtualTourUrl) break;
  }
  return { videoUrl, virtualTourUrl };
}

/** Field names CRMs use for a video / tour link in generic XML exports. */
const MEDIA_KEY = /^(video|videos|video_?url|videourl|video_?link|youtube|youtube_?url|vimeo|film|filmlink|virtual_?tour|virtualtour|virtual_?tour_?url|virtualna_?prehliadka|virtualni_?prohlidka|prehliadka|prohlidka|obhliadka|tour|tour_?3d|tour_?url|3d|3d_?tour|matterport|panorama|360|rundgang|virtuelle_?tour)$/i;

/**
 * Collects video / tour links from a parsed XML listing (any dialect):
 * known field names anywhere in the node, plus any link to a known provider.
 */
export function extractListingMedia(prop: unknown): ListingMedia {
  const candidates: Array<{ url: unknown; hint: string }> = [];
  const seen = new Set<unknown>();

  const visit = (node: unknown, key: string, depth: number) => {
    if (node == null || depth > 6) return;
    if (typeof node === "string") {
      const s = node.trim();
      if (MEDIA_KEY.test(key)) candidates.push({ url: s, hint: key });
      else if (/^https?:\/\//i.test(s) && isKnownMediaLink(s)) {
        candidates.push({ url: s, hint: key });
      }
      return;
    }
    if (typeof node !== "object" || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const x of node) visit(x, key, depth + 1);
      return;
    }
    const obj = node as Record<string, unknown>;
    // <video url="…"/> or <video><url>…</url></video>
    for (const [k, v] of Object.entries(obj)) {
      const name = k.replace(/^@_/, "");
      visit(v, MEDIA_KEY.test(name) ? name : MEDIA_KEY.test(key) && /^(url|href|src|link|#text|pfad)$/i.test(name) ? key : name, depth + 1);
    }
  };

  visit(prop, "", 0);
  return pickListingMedia(candidates);
}
