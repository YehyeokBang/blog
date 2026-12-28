import { Metadata } from "next";
import { getAllPosts } from "@/lib/markdown";
import PostList from "@/components/PostList";

export const metadata: Metadata = {
  title: "피드 | Yehyeok's Blog",
  description: "Yehyeok의 개발 아티클, 학습 기록, 질문과 독서 기록을 모았습니다.",
  openGraph: {
    title: "피드 | Yehyeok's Blog",
    description: "Yehyeok의 개발 아티클, 학습 기록, 질문과 독서 기록을 모았습니다.",
    url: "/",
    images: ["/images/og-default.png"],
  },
};

export default async function Home() {
  const posts = await getAllPosts();

  return (
    <div className="w-full">
      <h1 className="sr-only">피드</h1>
      <PostList initialPosts={posts} />
    </div>
  );
}
