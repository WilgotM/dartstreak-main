import { useEffect, useRef } from "react";
import { courseImage, previewImages, type Selection, type Track } from "./menu";

async function decode(src: string, priority: "high" | "low" = "high") {
  const image = new Image();
  image.alt = "";
  image.fetchPriority = priority;
  image.src = src;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

interface Props {
  tour: Selection;
  preview: number;
  track?: Track;
}

export default function CourseImage({ tour, preview, track }: Props) {
  const picture = useRef<HTMLDivElement>(null);
  const images = useRef(new Map<string, ReturnType<typeof decode>>());
  const lastMove = useRef({ tour, preview, at: -Infinity });

  useEffect(() => {
    const { name, adjacent } = previewImages(tour, preview, track);
    const cache = images.current;
    const host = picture.current;
    let active = true;

    function load(key: string) {
      const cached = cache.get(key);
      if (cached) return cached;
      const request = decode(courseImage(key), key === name ? "high" : "low");
      cache.set(key, request);
      // A failed preload must not prevent a fresh attempt on selection.
      void request.then((image) => {
        if (!image && cache.get(key) === request) cache.delete(key);
      });
      return request;
    }

    async function show() {
      for (const key of cache.keys()) {
        if (key !== name && !adjacent.has(key)) cache.delete(key);
      }

      // Keep the last sharp frame until the selected image can be painted.
      // Reuse the decoded element itself, including on a quick step back.
      let image = await load(name);
      if (!active) return;
      if (!image) {
        image = await decode(courseImage(name, true));
        if (!active) return;
      }
      if (!image) host.replaceChildren();
      else if (image !== host.firstChild) host.replaceChildren(image);

      for (const key of adjacent) void load(key);
    }

    // Only coalesce repeated remote presses. A single move starts immediately.
    const now = performance.now();
    const last = lastMove.current;
    const moved = tour !== last.tour || preview !== last.preview;
    const repeating = track && moved && now - last.at < 130;
    if (moved) lastMove.current = { tour, preview, at: now };
    let timer: number;
    if (repeating) timer = window.setTimeout(show, 100);
    else void show();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [tour, preview, track]);

  return <div ref={picture} className="mg3-picture" aria-hidden />;
}
