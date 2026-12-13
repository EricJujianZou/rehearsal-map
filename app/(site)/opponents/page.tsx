import type { Metadata } from "next";
import { OpponentsScreen } from "@/components/opponents/OpponentsScreen";

export const metadata: Metadata = { title: "Opponents · Rehearsal Map" };

export default function OpponentsPage() {
  return <OpponentsScreen />;
}
