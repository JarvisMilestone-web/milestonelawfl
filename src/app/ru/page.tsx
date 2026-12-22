import type { Metadata } from "next";
import LanguageLanding from "@/components/LanguageLanding";
import { LANDING, isReviewed } from "@/lib/language-pages";

const copy = LANDING.ru;

export const metadata: Metadata = {
  title: copy.meta.title,
  description: copy.meta.description,
  // A draft translation is kept from search engines until the firm approves it.
  ...(isReviewed("ru") ? {} : { robots: { index: false, follow: false } }),
};

export default function RussianPage() {
  return <LanguageLanding lang="ru" />;
}
