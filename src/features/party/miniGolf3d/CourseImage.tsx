import { useEffect, useState } from "react";
import { courseImage } from "./menu";

// Focus and labels move on every key press. Only fetch the large image
// when the remote has settled. Keep the thumbnail if decoding fails.
export default function CourseImage({ name }: { name: string }) {
  const [sharp, setSharp] = useState("");
  useEffect(() => {
    let current = true;
    const timeout = window.setTimeout(() => {
      const image = new Image();
      image.src = courseImage(name);
      void image
        .decode()
        .then(() => {
          if (current) setSharp(name);
        })
        .catch(() => {});
    }, 140);
    return () => {
      current = false;
      window.clearTimeout(timeout);
    };
  }, [name]);

  return (
    <div className="mg3-picture" aria-hidden>
      <img src={courseImage(name, true)} alt="" />
      {sharp === name && <img src={courseImage(name)} alt="" />}
    </div>
  );
}
