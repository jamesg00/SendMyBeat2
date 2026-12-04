import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { Copy, Sparkles } from "lucide-react";
import { API } from "@/App";
import { Button } from "@/components/ui/button";
import { TAG_HUB_PATH, TAG_SETS, freeTagLink, moreTagSets, moreTagsFor, searchesFor, tagSetLink, tagSetPage, tagsFor, withYear, youtubeTagChars } from "@/lib/seoModel";
import { t as tNow, useI18n } from "@/lib/i18n";
import { richText } from "@/pages/tools/toolKit";
import "@/pages/PolicyPages.css";
import "@/pages/FreeTagGenerator.css";
import BackToDrop from "@/components/seo/BackToDrop";

const YEAR = new Date().getFullYear();
const SKELETON_WIDTHS = [148, 196, 124, 172, 210, 136];

const copyText = async (text, done) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error(tNow("tools.copyFailedTags"));
  }
};

// What people type into YouTube search for this artist or style. Indexed pages start from the
// searches saved in seoModel.js (so the prerendered page carries them too); the backend's weekly
// autocomplete cache replaces them once it loads. Hidden when there's nothing to show.
const BuyerSearches = ({ query, initial, checkedOn }) => {
  const { t } = useI18n();
  const [live, setLive] = useState(null); // null while loading

  useEffect(() => {
    let cancelled = false;
    setLive(null);
    axios
      .get(`${API}/seo/searches`, { params: { q: query } })
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data?.suggestions) ? res.data.suggestions : [];
        setLive(list.filter((s) => typeof s === "string" && s.trim()).slice(0, 10));
      })
      .catch(() => {
        if (!cancelled) setLive([]);
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const saved = initial && initial.length ? initial : null;
  const fresh = live && live.length ? live : null;
  const searches = fresh || saved || (live === null ? null : []);
  if (searches && searches.length === 0) return null;
  const loading = searches === null;
  const note = fresh ? t("tools.liveNote") : t("tools.checkedNote", { date: checkedOn });

  return (
    <section className="ftg-result" aria-label={t("tools.buyersSearchAria", { query })} aria-busy={loading}>
      <div className="ftg-result-head">
        <h2 className="policy-title">{t("tools.buyersSearchTitle")}</h2>
        <span className="smb-mono smb-t3 text-xs">{loading ? t("tools.loadingSuggestions") : note}</span>
      </div>
      {loading ? (
        <ul className="ftg-tags" aria-hidden="true">
          {SKELETON_WIDTHS.map((w) => (
            <li key={w} className="motion-safe:animate-pulse" style={{ width: w, opacity: 0.45 }}>&nbsp;</li>
          ))}
        </ul>
      ) : (
        <>
          <ul className="ftg-tags">
            {searches.map((s) => (
              <li key={s} className="inline-flex items-center gap-2">
                <Link to={freeTagLink(s)} title={t("tools.generateTagsFor", { query: s })}>{s}</Link>
                <button
                  type="button"
                  onClick={() => copyText(s, t("tools.tagCopied"))}
                  aria-label={t("tools.copyQuoted", { text: s })}
                  title={t("tools.copyTag")}
                  className="inline-flex items-center opacity-60 hover:opacity-100"
                >
                  <Copy className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => copyText(searches.join(", "), t("tools.searchesCopied"))} className="smb-btn smb-btn--sec">
              <Copy className="h-4 w-4" aria-hidden="true" /> {t("tools.copyThese")}
            </Button>
          </div>
        </>
      )}
    </section>
  );
};

// One page per artist or style: a ready tag set to copy, what buyers expect from the sound,
// and a one-tap route into the free generator with the search already filled in.
const TagSetPage = () => {
  const { slug } = useParams();
  const { t } = useI18n();
  const page = tagSetPage(slug);

  if (!page) {
    return (
      <div className="policy-shell">
        <div className="policy-wrap container mx-auto px-4 py-6 md:px-6 md:py-10">
          <BackToDrop />
          <div className="policy-card ftg p-5 sm:p-8 md:p-10">
            <h1 className="policy-title ftg-h1">{t("tools.noTagSetTitle")}</h1>
            <p className="policy-muted ftg-lede">
              {richText(t("tools.noTagSetBody"), {
                generator: <Link to="/free-tag-generator">{t("tools.freeTagGeneratorLink")}</Link>,
                hub: <Link to={TAG_HUB_PATH}>{t("tools.typeBeatTagsLink")}</Link>,
              })}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const tags = tagsFor(slug, YEAR);
  const moreTags = moreTagsFor(slug, YEAR);
  const copyAll = () => copyText(tags.join(", "), t("tools.tagsCopied"));
  const others = moreTagSets(slug, 24);

  return (
    <div className="policy-shell">
      <div className="policy-wrap container mx-auto px-4 py-6 md:px-6 md:py-10">
        <BackToDrop />
        <article className="policy-card ftg p-5 sm:p-8 md:p-10">
          <p className="smb-eyebrow">
            <Link to={TAG_HUB_PATH}>Type beat tags</Link> / {page.name}
          </p>
          <h1 className="policy-title ftg-h1">{page.h1}</h1>
          <p className="policy-muted ftg-lede">{page.lede}</p>

          <section className="ftg-result" aria-label={t("tools.typeBeatTagsTitle", { name: page.name })}>
            <div className="ftg-result-head">
              <h2 className="policy-title">{t("tools.tagsToCopy")}</h2>
              <span className="smb-mono smb-t3 text-xs">
                {t("tools.tagsAndChars", { count: tags.length, chars: youtubeTagChars(tags), limit: 500 })}
              </span>
            </div>
            <ul className="ftg-tags">
              {tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              <Button type="button" onClick={copyAll} className="smb-btn smb-btn--sec">
                <Copy className="h-4 w-4" aria-hidden="true" /> {t("tools.copyAllTags")}
              </Button>
              <Link to={freeTagLink(page.query)} className="smb-btn smb-btn--pri">
                <Sparkles className="h-4 w-4" aria-hidden="true" /> {t("tools.generateFreshFree")}
              </Link>
            </div>
          </section>

          {moreTags.length ? (
            <section className="ftg-result" aria-label="More tags to swap in">
              <h2 className="policy-title">More tags to swap in</h2>
              <p className="policy-muted">
                These didn&apos;t fit in the 500 characters above. Swap one in for a tag that doesn&apos;t describe your beat.
              </p>
              <ul className="ftg-tags">
                {moreTags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            </section>
          ) : null}

          <BuyerSearches query={page.query} initial={searchesFor(slug, YEAR)} checkedOn={page.searchedOn} />

          <section className="ftg-copy">
            <h2 className="policy-title">What buyers expect from a {page.query}</h2>
            <p>
              {page.sound} Tempo is {page.bpm}.
            </p>
            {page.insight ? <p>{page.insight}</p> : null}
            <h2 className="policy-title">A title that matches</h2>
            <p>
              Most titles that rank for this search follow the same order: free or not, the artist, &quot;type beat&quot;, the year, your beat&apos;s name,
              then a style. For example: <code>{withYear(page.titleExample, YEAR)}</code>
            </p>
            <h2 className="policy-title">How to use these tags</h2>
            <p>{page.howTo}</p>
          </section>

          <section className="ftg-copy">
            <h2 className="policy-title">Questions</h2>
            {page.faq.map(([q, a]) => (
              <div key={q}>
                <h3 className="policy-title ftg-q">{withYear(q, YEAR)}</h3>
                <p>{withYear(a, YEAR)}</p>
              </div>
            ))}
          </section>

          <section className="ftg-cta policy-feature-card u-cta">
            <h2 className="policy-title">Get tags for your exact beat</h2>
            <p>
              This set is a starting point. The free generator checks today's YouTube searches and the tags on {page.query}s that already
              rank, then scores and trims them for you. 3 free runs a day, no account.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to={freeTagLink(page.query)} className="smb-btn smb-btn--pri smb-btn--lg">Try the free generator</Link>
              <Link to="/?signup=1" className="smb-btn smb-btn--sec smb-btn--lg">Sign up free</Link>
            </div>
          </section>

          <nav className="ftg-copy" aria-label="Related tag sets">
            <h2 className="policy-title">Related type beat tags</h2>
            <ul>
              {page.related.map((s) => (
                <li key={s}><Link to={tagSetLink(s)}>{TAG_SETS[s].name} type beat tags</Link></li>
              ))}
            </ul>
            <h2 className="policy-title">More {page.kind === "artist" ? "artists" : "styles"}</h2>
            <p className="ftg-links">
              {others.map(([s, set]) => (
                <Link key={s} to={tagSetLink(s)}>{set.name}</Link>
              ))}
            </p>
          </nav>
        </article>
      </div>
    </div>
  );
};

export default TagSetPage;
