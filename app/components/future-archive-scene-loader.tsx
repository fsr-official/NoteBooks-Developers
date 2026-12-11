"use client";

import dynamic from "next/dynamic";

const FutureArchiveScene = dynamic(
  () => import("./future-archive-scene"),
  { ssr: false },
);

export default function FutureArchiveSceneLoader() {
  return <FutureArchiveScene />;
}
