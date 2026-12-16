import type { Metadata } from "next";
import { DeveloperStudio } from "./developer-studio";

export const metadata: Metadata = {
  title: "Developer Studio",
  description:
    "Claim the App Center listing for an app you own in OnePass, then edit the storefront copy: about text, display logo, and screenshots. Identity and credentials stay in OnePass.",
};

/** Server shell so metadata is static while the studio runs client-side. */
export default function DeveloperPage() {
  return <DeveloperStudio />;
}
