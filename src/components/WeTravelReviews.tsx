"use client";
// WeTravel reviews badge (stars and review count). WeTravel's script reads its settings from its own <script> tag
// (id "wetravel_review_widget") and puts an iframe just before that tag, so the tag is created here, inside this box,
// and made again when the site changes page without a reload. If WeTravel can't load, the box simply stays empty.
import { useEffect, useRef } from "react";

const SRC = "https://cdn.wetravel.com/widgets/embed_reviews.js";
const SLUG = /^[a-z0-9-]{1,80}$/i, UID = /^\d{1,12}$/;

export default function WeTravelReviews({ slug, uid, className = "" }: { slug: string; uid: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const ok = SLUG.test(slug) && UID.test(uid);
  useEffect(() => {
    const box = ref.current; if (!ok || !box) return;
    document.getElementById("wetravel_review_widget")?.remove(); // only one on the page: the script finds it by this id
    const s = document.createElement("script");
    s.src = SRC; s.async = true; s.id = "wetravel_review_widget";
    Object.assign(s.dataset, { env: "https://www.wetravel.com", version: "v0.3", userslug: slug, uid, showstars: "true", showcount: "true", name: "WeTravel Review Widget" });
    box.appendChild(s);
    return () => { box.querySelectorAll("iframe, script").forEach((n) => n.remove()); };
  }, [ok, slug, uid]);
  if (!ok) return null;
  return (
    <div ref={ref} className={`min-h-[40px] ${className}`} aria-label="Our reviews on WeTravel" />
  );
}
