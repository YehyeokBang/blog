"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { defaultFilters, type FeedFilters } from "@/lib/feed-ui";
import { useContentScrollContainer } from "./ContentScrollContext";

type FeedEntry = {
  filters: FeedFilters;
  slug: string;
  offset: number;
  top: number;
};

// Only a same-tab Link.onNavigate can hand off to the next client route.
let pendingPost: string | null = null;

export function markFeedArrival(pathname: string) {
  if (pendingPost === pathname) {
    history.replaceState({ ...history.state, fromFeed: pathname }, "");
  }
  pendingPost = null;
}

export function removeFeedTag() {
  const url = new URL(window.location.href);
  url.searchParams.delete("tag");
  history.replaceState({ feed: null }, "", url);
}

export function resetFeed() {
  removeFeedTag();
  window.dispatchEvent(new Event("feed-reset"));
}

export function useFeedNavigation() {
  const container = useContentScrollContainer();
  const [filters, setFilters] = useState(defaultFilters);
  const restore = useRef<FeedEntry | null>(null);

  useEffect(() => {
    function readEntry() {
      if (window.location.pathname !== "/") return;
      const entry: FeedEntry | undefined = history.state?.feed;
      restore.current = entry ?? null;
      const tag = new URLSearchParams(window.location.search).get("tag");
      setFilters({ ...(entry?.filters ?? defaultFilters), tag });
    }

    const frame = requestAnimationFrame(readEntry);
    window.addEventListener("popstate", readEntry);
    window.addEventListener("feed-reset", readEntry);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", readEntry);
      window.removeEventListener("feed-reset", readEntry);
    };
  }, []);

  useLayoutEffect(() => {
    const entry = restore.current;
    if (!container || !entry) return;
    const card = container.querySelector<HTMLElement>(`[data-feed-slug="${CSS.escape(entry.slug)}"]`);
    const top = card
      ? container.scrollTop + card.getBoundingClientRect().top - entry.offset
      : entry.top;
    container.scrollTo({ top, behavior: "instant" });
    restore.current = null;
  }, [container, filters]);

  function rememberPost(slug: string) {
    if (!container) return;
    const card = container.querySelector<HTMLElement>(`[data-feed-slug="${CSS.escape(slug)}"]`);
    if (!card) return;
    const feed: FeedEntry = {
      filters, slug, offset: card.getBoundingClientRect().top, top: container.scrollTop,
    };
    history.replaceState({ ...history.state, feed }, "");
    pendingPost = `/posts/${slug}`;
  }

  return { filters, setFilters, rememberPost };
}
