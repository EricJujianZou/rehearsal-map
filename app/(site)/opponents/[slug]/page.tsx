import type { Metadata } from "next";
import { BoardScreen } from "@/components/opponents/BoardScreen";

export const metadata: Metadata = { title: "Opponent board · Rehearsal Map" };

export default async function OpponentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BoardScreen slug={slug} />;
}
