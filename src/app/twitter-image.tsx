import { renderSocialCard } from "@/lib/og-image";

export const runtime = "edge";
export const alt = "ICS App Center — Every ICS app. One sign-in.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return renderSocialCard();
}
