"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Search, X } from "lucide-react";
import type { PostMetadata } from "@/lib/markdown";
import { fetchAllEngagements, resolveFeedEngagementState } from "@/lib/engagement";
import { defaultFilters, kindLabels, selectFeedPosts, type FeedFilters } from "@/lib/feed-ui";
import { useContentRefresh } from "./ContentRefreshContext";
import { removeFeedTag, useFeedNavigation } from "./useFeedNavigation";
import PostThumbnail from "./PostThumbnail";

function FeedControls({ filters, onChange }: {
  filters: FeedFilters;
  onChange: (next: FeedFilters) => void;
}) {
  const searchButton = useRef<HTMLButtonElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const { oldestFirst, searchOpen, tag } = filters;
  const order = oldestFirst ? "오래된순" : "최신순";
  const SortIcon = oldestFirst ? ArrowUpNarrowWide : ArrowDownWideNarrow;

  function closeSearch() {
    onChange({ ...filters, searchOpen: false, query: "" });
    searchButton.current?.focus();
  }

  return (
    <div
      className="feed-controls border-b border-hairline-soft pb-md md:pb-5"
      onKeyDown={(event) => {
        if (event.key === "Escape" && searchOpen && !event.nativeEvent.isComposing) {
          event.preventDefault();
          closeSearch();
        }
      }}
    >
      <div className="feed-toolbar">
        <div className="feed-kinds" role="group" aria-label="글 유형">
          {(Object.keys(kindLabels) as FeedFilters["kind"][]).map((kind) => (
            <button key={kind} aria-pressed={filters.kind === kind} onClick={() => onChange({ ...filters, kind })}>
              {kindLabels[kind]}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-0 sm:gap-sm">
          <button
            className="feed-sort"
            aria-label={`${order}, ${oldestFirst ? "최신순" : "오래된순"}으로 변경`}
            onClick={() => onChange({ ...filters, oldestFirst: !oldestFirst })}
          >
            <SortIcon size={17} aria-hidden="true" className="hidden sm:block" />
            {order}
          </button>
          <button
            ref={searchButton}
            aria-label={searchOpen ? "검색 닫기" : "검색"}
            aria-expanded={searchOpen}
            aria-controls="feed-search"
            className="grid h-10 w-8 place-items-center rounded-md text-ink hover:bg-surface-muted sm:w-10"
            onClick={() => {
              if (searchOpen) return closeSearch();
              onChange({ ...filters, searchOpen: true });
              requestAnimationFrame(() => searchField.current?.focus());
            }}
          >
            {searchOpen ? <X size={21} /> : <Search size={21} />}
          </button>
        </div>
      </div>
      <input
        id="feed-search"
        ref={searchField}
        type="search"
        hidden={!searchOpen}
        placeholder="제목, 설명, 태그 검색"
        aria-label="피드 검색"
        className="mt-md w-full rounded-md border border-hairline bg-surface-soft px-md py-3"
        value={filters.query}
        onChange={(event) => onChange({ ...filters, query: event.target.value })}
      />
      {tag && (
        <button
          className="mt-md flex items-center gap-sm rounded-full bg-primary-surface px-3 py-2 text-tag text-primary-hover wrap-anywhere"
          aria-label={`${tag} 태그 필터 해제`}
          onClick={() => {
            removeFeedTag();
            onChange({ ...filters, tag: null });
          }}
        >
          태그 {tag} <X size={16} className="shrink-0" />
        </button>
      )}
    </div>
  );
}

export default function PostList({ initialPosts }: { initialPosts: PostMetadata[] }) {
  const { registerRefreshHandler } = useContentRefresh();
  const { filters, setFilters, rememberPost } = useFeedNavigation();
  const [posts, setPosts] = useState(initialPosts);
  const [engagements, setEngagements] = useState<Awaited<ReturnType<typeof fetchAllEngagements>> | null>(null);
  const [engagementError, setEngagementError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  function retry() {
    setEngagementError(false);
    setEngagements(null);
    setAttempt((previous) => previous + 1);
  }

  useEffect(() => {
    let active = true;
    fetchAllEngagements().then(
      (counts) => { if (active) setEngagements(counts); },
      () => { if (active) setEngagementError(true); },
    );
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    return registerRefreshHandler(async () => {
      const response = await fetch("/content-refresh/post-index", { cache: "no-store" });
      if (!response.ok) throw new Error("피드를 새로고침하지 못했습니다.");
      setPosts(await response.json() as PostMetadata[]);
      retry();
    });
  }, [registerRefreshHandler]);

  const visible = selectFeedPosts(posts, filters);
  const missingCounts = engagementError || (engagements && visible.some((post) => !engagements.has(post.slug)));

  return (
    <div className="feed">
      <FeedControls filters={filters} onChange={setFilters} />
      {!visible.length && (
        <div className="py-section text-center" role="status">
          조건에 맞는 글이 없습니다.
          <button
            className="mx-auto mt-md block font-semibold text-primary-hover"
            onClick={() => {
              removeFeedTag();
              setFilters(defaultFilters);
            }}
          >
            조건 초기화
          </button>
        </div>
      )}
      {missingCounts && visible.length > 0 && (
        <div className="flex flex-wrap items-center gap-sm pt-md text-tag" role="status">
          반응 정보를 불러오지 못했습니다.
          <button className="font-semibold text-primary-hover" onClick={retry}>다시 시도</button>
        </div>
      )}
      {visible.map((post) => {
        const counts = resolveFeedEngagementState(engagements, post.slug, engagementError);
        return (
          <article key={post.slug} data-feed-slug={post.slug}>
            <Link
              href={`/posts/${post.slug}`}
              prefetch={false}
              data-pull-refresh-allow
              className="feed-entry group/card"
              onNavigate={() => rememberPost(post.slug)}
            >
              <div className="min-w-0 flex-1">
                <div className="feed-meta">
                  <span className="font-semibold text-body">{kindLabels[post.kind]}</span>
                  <time dateTime={post.date}>{post.date.replaceAll("-", ". ")}</time>
                  <span>·</span>
                  <span>{post.readingTime}분</span>
                </div>
                <h2>{post.title}</h2>
                {post.description && <p className="line-clamp-2">{post.description}</p>}
                <div className="feed-meta mt-sm min-h-5">
                  {counts.status === "loading" ? (
                    <span className="loading-shimmer h-4 w-24 rounded-md" aria-busy="true">
                      <span className="sr-only">반응 정보 불러오는 중</span>
                    </span>
                  ) : counts.status === "ready" ? (
                    <span aria-label={`좋아요 ${counts.likeCount}, 댓글 ${counts.commentCount}`}>
                      ♡ {counts.likeCount}　댓글 {counts.commentCount}
                    </span>
                  ) : (
                    <span>반응 미확인</span>
                  )}
                </div>
              </div>
              {post.thumbnail && <PostThumbnail src={post.thumbnail} alt="" />}
            </Link>
          </article>
        );
      })}
    </div>
  );
}
