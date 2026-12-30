"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { learnNavLabel } from "@/lib/marketing/learn-label";

export function LearnFooterLink() {
  const pathname = usePathname();
  return (
    <Link href="/learn" className="block hover:text-white">
      {learnNavLabel(pathname)}
    </Link>
  );
}
