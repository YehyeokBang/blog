'use client';

import { useState } from 'react';
import Image from 'next/image';

interface PostThumbnailProps {
  src: string;
  alt: string;
  type?: 'list' | 'detail';
  priority?: boolean;
}

export default function PostThumbnail({ src, alt, type = 'list', priority = false }: PostThumbnailProps) {
  const isList = type === 'list';
  const [loaded, setLoaded] = useState(false);
  
  const containerClass = isList
    ? 'feed-thumbnail shrink-0 relative overflow-hidden rounded-md bg-surface-muted'
    : 'w-full aspect-[800/440] max-h-[350px] relative overflow-hidden rounded-xl bg-surface-muted mb-xl';
    
  const imageClass = isList 
    ? 'object-cover object-center group-hover/card:scale-105'
    : 'object-cover object-center';

  return (
    <div className={containerClass}>
      {isList && (
        <div
          aria-hidden="true"
          className={`loading-shimmer absolute inset-0 transition-opacity duration-200 motion-reduce:transition-none ${loaded ? 'opacity-0' : 'opacity-100'}`}
        />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        sizes={isList ? "(max-width: 700px) 23vw, (max-width: 1000px) 19vw, 181px" : "(max-width: 800px) 100vw, 800px"}
        className={isList
          ? `${imageClass} transition-[opacity,transform] duration-300 motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`
          : imageClass}
        onLoad={isList ? () => setLoaded(true) : undefined}
      />
    </div>
  );
}
