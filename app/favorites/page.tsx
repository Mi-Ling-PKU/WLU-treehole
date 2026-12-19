"use client";

import { AuthGate } from "@/components/AuthGate";
import { PostBoard } from "@/components/PostBoard";

export default function FavoritesPage() {
  return (
    <AuthGate>
      <PostBoard mode="favorites" showComposer layout="centered" />
    </AuthGate>
  );
}
