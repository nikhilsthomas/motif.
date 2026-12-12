import { Camera, CirclePlay, Globe, Music2 } from "lucide-react";
import type { Save } from "@/lib/format";

export function PlatformIcon({ platform, className }: { platform: Save["platform"]; className?: string }) {
  const Icon = { youtube: CirclePlay, tiktok: Music2, instagram: Camera, web: Globe }[platform];
  return <Icon className={className} aria-hidden />;
}
