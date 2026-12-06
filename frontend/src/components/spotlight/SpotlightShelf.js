import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";

// Horizontal producer rail with scroll buttons + edge fade so the last tile
// never looks like it's falling off the page.
export default function SpotlightShelf({ children, className = "", "aria-label": ariaLabel }) {
  const { t } = useI18n();
  const scrollerRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const update = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft;
    setCanPrev(left > 4);
    setCanNext(max > 4 && left < max - 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    update();
    const onScroll = () => update();
    el.addEventListener("scroll", onScroll, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [update, children]);

  const scrollByTiles = (dir) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.7, 160);
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  return (
    <div
      className={[
        "sp-shelf-wrap",
        canPrev ? "has-prev" : "",
        canNext ? "has-next" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {canPrev ? (
        <button
          type="button"
          className="sp-shelf-nav sp-shelf-nav--prev"
          aria-label={t("spotlight.shelfPrev")}
          onClick={() => scrollByTiles(-1)}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
      ) : null}
      <div ref={scrollerRef} className="sp-shelf" role="list" aria-label={ariaLabel}>
        {children}
      </div>
      {canNext ? (
        <button
          type="button"
          className="sp-shelf-nav sp-shelf-nav--next"
          aria-label={t("spotlight.shelfNext")}
          onClick={() => scrollByTiles(1)}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
