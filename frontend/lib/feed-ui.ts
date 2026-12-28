import type { PostMetadata } from "./markdown";

export const kindLabels = {
  all: "전체",
  article: "아티클",
  study: "학습",
  question: "질문",
  reading: "독서",
} as const;

export type FeedFilters = {
  kind: keyof typeof kindLabels;
  query: string;
  oldestFirst: boolean;
  searchOpen: boolean;
  tag: string | null;
};

export const defaultFilters: FeedFilters = {
  kind: "all",
  query: "",
  oldestFirst: false,
  searchOpen: false,
  tag: null,
};

export function selectFeedPosts(posts: PostMetadata[], filters: FeedFilters) {
  const { kind, query, oldestFirst, tag } = filters;
  const keyword = query.trim().toLowerCase();
  return posts.filter((post) => {
    if (kind !== "all" && post.kind !== kind) return false;
    if (tag && !post.tags?.includes(tag)) return false;
    return !keyword || [post.title, post.description, ...(post.tags ?? [])]
      .some((field) => field?.toLowerCase().includes(keyword));
  }).sort((a, b) => {
    if (a.date === b.date) return a.slug.localeCompare(b.slug);
    return (a.date < b.date ? -1 : 1) * (oldestFirst ? 1 : -1);
  });
}
