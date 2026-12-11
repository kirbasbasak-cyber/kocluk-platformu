import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  // Yedek dosyasını (geri yükleme) sunucu eylemiyle göndermek için gövde sınırı artırıldı.
  experimental: { serverActions: { bodySizeLimit: "20mb" } },
};

export default nextConfig;

initOpenNextCloudflareForDev();
