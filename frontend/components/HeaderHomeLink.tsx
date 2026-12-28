"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { getScrollBehavior } from "@/lib/scroll-ux";
import { resetFeed } from "./useFeedNavigation";
import { useContentScrollContainer } from "./ContentScrollContext";

const brandClassName = "text-[20px] font-bold text-ink hover:opacity-80 transition-opacity";

export default function HeaderHomeLink() {
  const pathname = usePathname();
  const scrollContainer = useContentScrollContainer();

  if (pathname !== "/") {
    return (
      <Link href="/" scroll={true} className={brandClassName}>
        Yehyeok
      </Link>
    );
  }

  const handleNavigate = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    resetFeed();

    if (scrollContainer && scrollContainer.scrollTop > 0) {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      scrollContainer.scrollTo({ top: 0, behavior: getScrollBehavior(reducedMotion) });
    }
  };

  return (
    <Link href="/" scroll={true} onNavigate={handleNavigate} className={brandClassName}>
      Yehyeok
    </Link>
  );
}
