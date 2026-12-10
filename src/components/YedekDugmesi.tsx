"use client";

import { useRouter } from "next/navigation";

/** Yedek dosyasını indirir; indirme başladıktan sonra "son yedek" tarihini yeniler. */
export default function YedekDugmesi() {
  const router = useRouter();
  return (
    <a href="/ayarlar/yedek" download className="btn btn-ana no-underline"
      onClick={() => setTimeout(() => router.refresh(), 4000)}>
      Yedek indir
    </a>
  );
}
