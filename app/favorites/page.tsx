"use client";

import { AuthGate } from "@/components/AuthGate";
import { PostBoard } from "@/components/PostBoard";
import { useLanguage } from "@/lib/i18n";

export default function FavoritesPage() {
  const { t } = useLanguage();
  return (
    <AuthGate>
      <PostBoard mode="favorites" title={t("关注")} layout="centered" />
    </AuthGate>
  );
}
