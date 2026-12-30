"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { FloorFile } from "@/components/iso-floor";
import { FILE_STAGES, stageLabel, stageRank, stageTone } from "@/lib/iso/stages";

function money(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

/** Pipeline strip plus a filterable, sortable table of the partner's files. */
export type FileColumn = { key: string; label: string };

export function IsoFilesBoard({
  files,
  hrefBase,
  heading = "Pipeline",
  columns,
}: {
  files: FloorFile[];
  hrefBase?: string;
  heading?: string;
  columns?: FileColumn[];
}) {
  const reduced = useReducedMotion() ?? false;
  const [stage, setStage] = useState<string>("all");
  const [query, setQuery] = useState("");
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const file of files) map.set(file.stage, (map.get(file.stage) ?? 0) + 1);
    return map;
  }, [files]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return files
      .filter((file) => stage === "all" || file.stage === stage)
      .filter((file) => !needle || file.name.toLowerCase().includes(needle))
      .sort((a, b) => stageRank(b.stage) - stageRank(a.stage) || b.enrolledDebt - a.enrolledDebt);
  }, [files, stage, query]);
  const enrolledTotal = files.filter((file) => file.stage === "active").reduce((sum, file) => sum + file.enrolledDebt, 0);
  const pipelineStages = FILE_STAGES.filter((item) => item.key !== "cancelled" && item.key !== "hold");

  return (
    <section className="min-w-0 rounded-3xl border border-line bg-card p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">{heading}</h2>
          <p className="mt-1 text-sm text-muted">
            {files.length} {files.length === 1 ? "file" : "files"} · {money(enrolledTotal)} enrolled and active
          </p>
        </div>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a business"
          className="w-full rounded-full border border-line px-4 py-2 text-sm sm:w-64"
          aria-label="Search files"
        />
      </div>

      <ol className="mt-5 grid gap-2 sm:grid-cols-4">
        {pipelineStages.map((item, index) => {
          const count = counts.get(item.key) ?? 0;
          const active = stage === item.key;
          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => setStage(active ? "all" : item.key)}
                className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                  active ? "border-emerald bg-emerald text-white" : "border-line bg-white hover:border-emerald/50"
                }`}
                aria-pressed={active}
              >
                <p className={`text-[11px] tracking-[0.14em] uppercase ${active ? "text-white/70" : "text-muted"}`}>
                  Step {index + 1}
                </p>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-semibold">{item.label}</span>
                  <motion.span
                    className={`text-2xl font-semibold ${active ? "text-white" : "text-ink"}`}
                    initial={reduced ? false : { scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: reduced ? 0 : index * 0.06, type: "spring", stiffness: 240, damping: 16 }}
                  >
                    {count}
                  </motion.span>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
      {(counts.get("hold") ?? 0) + (counts.get("cancelled") ?? 0) > 0 ? (
        <div className="mt-2 flex gap-2 text-xs">
          {(["hold", "cancelled"] as const).map((key) =>
            counts.get(key) ? (
              <button
                key={key}
                type="button"
                onClick={() => setStage(stage === key ? "all" : key)}
                className={`rounded-full px-3 py-1 ring-1 ${stage === key ? "bg-rose-600 text-white ring-rose-600" : stageTone(key)}`}
              >
                {stageLabel(key)} · {counts.get(key)}
              </button>
            ) : null,
          )}
        </div>
      ) : null}

      <div className="mt-6 overflow-x-auto">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line px-5 py-10 text-center">
            <p className="font-semibold text-ink">{files.length === 0 ? "No files yet" : "Nothing matches"}</p>
            <p className="mt-1 text-sm text-muted">
              {files.length === 0 ? "Submit a deal or share your referral link to put the first one on the board." : "Clear the filter to see every file."}
            </p>
            {files.length === 0 ? (
              <Link href="/iso/deals/new" className="mt-4 inline-flex rounded-full bg-emerald px-5 py-2 text-sm font-semibold text-white">
                Structure a deal
              </Link>
            ) : null}
          </div>
        ) : (
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead>
              <tr className="text-xs tracking-[0.12em] text-muted uppercase">
                <th className="py-2 font-semibold">Business</th>
                <th className="font-semibold">Stage</th>
                <th className="text-right font-semibold">Enrolled debt</th>
                {columns ? columns.map((column) => <th key={column.key} className="text-right font-semibold">{column.label}</th>) : <th className="text-right font-semibold">Program fee</th>}
              </tr>
            </thead>
            <tbody>
              {visible.map((file, index) => (
                <motion.tr
                  key={file.id}
                  className="border-t border-line"
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduced ? 0 : Math.min(index, 8) * 0.04 }}
                >
                  <td className="py-3 font-semibold text-ink">
                    {hrefBase ? (
                      <Link href={`${hrefBase}/${file.id}`} className="hover:text-emerald hover:underline">
                        {file.name}
                      </Link>
                    ) : (
                      file.name
                    )}
                  </td>
                  <td>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${stageTone(file.stage)}`}>{stageLabel(file.stage)}</span>
                  </td>
                  <td className="text-right tabular-nums">{money(file.enrolledDebt)}</td>
                  {columns ? (
                    columns.map((column) => (
                      <td key={column.key} className="text-right tabular-nums text-muted">
                        {file.extra?.[column.key] ?? ""}
                      </td>
                    ))
                  ) : (
                    <td className="text-right tabular-nums text-muted">{file.programFee == null ? "Not set" : money(file.programFee)}</td>
                  )}
                </motion.tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
