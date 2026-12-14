'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  CONFIRMATORY_N64_TABLES,
  CONFIRMATORY_PLAIN_INTRO,
  CONFIRMATORY_PROTOCOL_SUMMARY,
  CONFIRMATORY_STATISTICS,
  CORE_VS_RULER_TRADEOFF,
  formatConfirmatoryScore,
  type ConfirmatoryTable,
} from '@/lib/papers/context-folding-v09';
import DecodeText from './DecodeText';

type EditorialComparison = {
  summary: string;
  stat?: { prefix: string; holm?: string; suffix?: string };
};

const EDITORIAL_COMPARISONS: Record<string, Record<string, EditorialComparison>> = {
  qwen2_5_3b_4k: {
    full_kv: {
      summary: 'Uncompressed BF16 reference.',
      stat: { prefix: 'Needle 0.953 · Overflow 0.953 · FWE 0.871 · QA 0.797' },
    },
    cf_count_realloc: {
      summary: 'Led H2O-Q4 + Replay by +5.17 pp on M4C, driven by frequent-word counting (0.777 vs. 0.523).',
      stat: { prefix: 'H2: 95% CI [+0.57, +9.73] · ', holm: '0.1102', suffix: ' (nominal p = 0.036)' },
    },
    cf_witness_val: {
      summary: 'Adds 18 B/head Layer-0 value residuals inside the same 15% cap; trailed the default on 4K Core.',
      stat: { prefix: 'S3 vs. default: -3.55 pp [-6.73, -0.48], p = 0.0276' },
    },
    h2o_q4_replay: {
      summary: 'Matched 4-bit eviction control with the same byte-counted replay budget; nondominated on 4K retrieval (81.3%).',
      stat: { prefix: 'Needle 0.953 · Overflow 0.672 · FWE 0.523 · QA 0.797' },
    },
  },
  qwen2_5_3b_16k_core: {
    full_kv: {
      summary: 'Uncompressed BF16 reference (576.0 MiB at 16K).',
      stat: { prefix: 'Needle 0.922 (59/64) · Overflow 0.859 · FWE 0.887 · QA 0.703' },
    },
    cf_phase: {
      summary: 'Scored +4.06 pp over the default, but ran about 2x slower and missed the latency gate; not adopted as default.',
      stat: { prefix: 'H4: 95% CI [-0.03, +8.18] · ', holm: '0.1153', suffix: ' (2.02x summed runtime)' },
    },
    cf_witness: {
      summary: 'Adds zero-byte Layer-0 reciprocal-neighbor certificates, lifting FWE aggregation to 0.846.',
      stat: { prefix: 'S1 vs. default: +1.67 pp [-2.24, +5.57], p = 0.416' },
    },
    cf_count_fixed44: {
      summary: 'Fixed 44 B/slot metadata control isolating count-only readout from slot reallocation.',
      stat: { prefix: 'Needle 0.953 · FWE 0.817 · QA 0.547' },
    },
    cf_witness_val: {
      summary: 'Adds 18 B/head Layer-0 value residuals; trades 1.32 pp on Core M4C to lead 16K RULER-6 at 0.531.',
      stat: { prefix: 'S2 vs. CF-Witness: -1.32 pp [-5.23, +2.59], p = 0.512' },
    },
    cf_count_realloc: {
      summary: 'Default variant (+6.11 pp over H2O-Q4 + Replay); recovered 62/64 needles (0.969, exploratory).',
      stat: { prefix: 'H1: 95% CI [+0.86, +11.35] · ', holm: '0.1102', suffix: ' (nominal p = 0.0276)' },
    },
    h2o_q4_replay: {
      summary: 'Matched 4-bit eviction plus byte-counted replay under the same 12.5% (72.00 MiB) cap.',
      stat: { prefix: 'Needle 0.859 · Overflow 0.531 · FWE 0.598 · QA 0.516' },
    },
    cf_count_realloc_nr: {
      summary: 'Without replay on either side, beat H2O-Q4 by +17.86 pp (0.844 FWE aggregation).',
      stat: { prefix: 'H5: 95% CI [+12.10, +23.66] · ', holm: '0.00006', suffix: ' (Holm-significant)' },
    },
    h2o_q4_nr: {
      summary: '4-bit eviction control with neither folding nor replay (H5 comparator).',
      stat: { prefix: 'Needle 0.016 · Overflow 0.484 · FWE 0.645 · QA 0.328' },
    },
  },
  qwen2_5_3b_16k_ruler6: {
    full_kv: {
      summary: 'Uncompressed BF16 reference across six 16K RULER tasks.',
    },
    cf_witness_val: {
      summary: 'Highest compressed score on 16K RULER-6 (83.1% of Full KV), +4.09 pp over H2O-Q4 + Replay.',
      stat: { prefix: 'S4: 95% CI [+0.68, +7.50], unadjusted p = 0.020' },
    },
    cf_witness: {
      summary: 'Zero-byte Layer-0 certificates (+1.8 pp over H2O-Q4 + Replay).',
    },
    cf_count_realloc: {
      summary: 'Beat replay-free KeyDiff by +13.24 pp jointly from representation and replay (+1.3 pp descriptive vs. H2O-Q4 + Replay).',
      stat: { prefix: 'H6: 95% CI [+9.75, +16.75] · ', holm: '0.00006', suffix: ' (Holm-significant)' },
    },
    h2o_q4_replay: {
      summary: 'Matched 4-bit eviction plus byte-counted replay at the 12.5% cap.',
    },
    keydiff: {
      summary: 'Replay-free key-diversity eviction baseline at matched 8x cap (H6 comparator).',
    },
  },
  smollm2_1_7b_4k: {
    full_kv: {
      summary: 'Uncompressed BF16 reference on Full MHA (768.0 MiB at 4K).',
      stat: { prefix: 'Needle 1.000 · Overflow 0.359 · FWE 0.427 · QA 0.578' },
    },
    cf_count_realloc: {
      summary: 'Zero-retuning second-architecture check: 96.8% of Full KV, tied H2O-Q4 + Replay on M4C with 0.23 lower unrounded PPL.',
      stat: { prefix: 'H3: +0.05 pp [-5.08, +5.14] · ', holm: '0.9892', suffix: ' (inconclusive)' },
    },
    h2o_q4_replay: {
      summary: 'Tied CF-Count-Realloc to three decimals on M4C; led on Overflow (0.516 vs. 0.406).',
      stat: { prefix: 'Needle 0.906 · Overflow 0.516 · FWE 0.303 · QA 0.562' },
    },
  },
};

type ConfirmatoryLedgerProps = {
  tables?: readonly ConfirmatoryTable[];
  headingClassName?: string;
};

export default function ConfirmatoryLedger({
  tables = CONFIRMATORY_N64_TABLES,
  headingClassName,
}: ConfirmatoryLedgerProps) {
  const defaultIndex = Math.max(
    0,
    tables.findIndex((t) => t.id === 'qwen2_5_3b_16k_core'),
  );
  const [activeIndex, setActiveIndex] = useState(defaultIndex);
  const [switchTick, setSwitchTick] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const selectTab = useCallback((nextIndex: number, focusTab = false) => {
    setActiveIndex(nextIndex);
    setSwitchTick((t) => t + 1);
    const tab = tabRefs.current[nextIndex];
    if (tab) {
      if (focusTab) tab.focus();
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      tab.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }
  }, []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIndex: number | null = null;
      if (event.key === 'ArrowRight') {
        nextIndex = (index + 1) % tables.length;
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (index - 1 + tables.length) % tables.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = tables.length - 1;
      }
      if (nextIndex !== null) {
        event.preventDefault();
        selectTab(nextIndex, true);
      }
    },
    [selectTab, tables.length],
  );

  return (
    <section
      id="confirmatory-results"
      className="paper-results paper-confirmatory-suite confirmatory-ledger"
      aria-labelledby="confirmatory-suite-heading"
      data-testid="confirmatory-results"
    >
      <div className="paper-section-head">
        <span className="paper-callout-eyebrow">Table 1 · Locked 18/18-Shard N=64 Suites</span>
        <h3
          id="confirmatory-suite-heading"
          className={
            headingClassName ? `paper-section-subtitle ${headingClassName}` : 'paper-section-subtitle'
          }
        >
          Confirmatory benchmarks under a fixed per-session byte cap
        </h3>
        <p className="paper-section-note">{CONFIRMATORY_PLAIN_INTRO}</p>
      </div>

      <div
        className="confirmatory-ledger-tablist"
        role="tablist"
        aria-label="Confirmatory N=64 benchmark suites"
      >
        {tables.map((table, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={table.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`ledger-tab-${table.id}`}
              data-ledger-tab={table.id}
              aria-selected={isActive}
              aria-controls={`ledger-panel-${table.id}`}
              tabIndex={isActive ? 0 : -1}
              className={
                isActive ? 'confirmatory-ledger-tab is-active' : 'confirmatory-ledger-tab'
              }
              onClick={() => selectTab(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              <DecodeText
                text={table.tabLabel}
                mode="control"
                trigger={isActive ? switchTick : 0}
              />
            </button>
          );
        })}
      </div>

      <div className="confirmatory-ledger-panels">
        {tables.map((table, index) => {
          const isActive = index === activeIndex;
          const tableNotes = EDITORIAL_COMPARISONS[table.id] ?? {};
          return (
            <div
              key={table.id}
              role="tabpanel"
              id={`ledger-panel-${table.id}`}
              aria-labelledby={`ledger-tab-${table.id}`}
              data-active={isActive ? 'true' : undefined}
              data-provisional={table.provisional ? 'true' : 'false'}
              hidden={hydrated && !isActive}
              tabIndex={0}
              className="confirmatory-ledger-panel"
            >
              <div className="paper-section-head">
                <h4 id={`confirmatory-heading-${table.id}`} className="paper-table-heading">
                  {table.title}
                </h4>
                <p className="paper-section-note">{table.note}</p>
              </div>

              <div className="paper-table-scroll paper-table-scroll-sticky">
                <table
                  className="paper-table paper-table-sticky"
                  data-v09-table={table.id}
                  data-dataset={table.datasetKey}
                  data-provisional={table.provisional ? 'true' : 'false'}
                >
                  <thead>
                    <tr>
                      <th scope="col">Method</th>
                      <th scope="col" className="num">
                        {table.metricHeader}
                      </th>
                      {table.showPplColumn && (
                        <th
                          scope="col"
                          className="num"
                          title="Lower is better; measured without replay"
                        >
                          Long PPL ↓
                        </th>
                      )}
                      <th scope="col">Key Comparison</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row) => {
                      const isWinner = !table.provisional && Boolean(row.hero);
                      const isDefaultMethod = row.id === 'cf_count_realloc';
                      const ed = tableNotes[row.id];
                      return (
                        <tr
                          key={row.id}
                          data-v09-row={row.id}
                          data-method-id={row.pointId ?? row.id}
                          className={
                            [
                              isWinner ? 'is-hero-row' : undefined,
                              isDefaultMethod ? 'is-default-row' : undefined,
                              row.oracle ? 'is-oracle-row' : undefined,
                            ]
                              .filter(Boolean)
                              .join(' ') || undefined
                          }
                        >
                          <td>
                            <div className="table-method-name">{row.method}</div>
                          </td>
                          <td className="num">
                            {row.primaryMetric !== null ? (
                              formatConfirmatoryScore(row.primaryMetric)
                            ) : (
                              <span
                                className="paper-tbd-badge"
                                title={row.tbdLabel ?? 'Pending final confirmatory run'}
                              >
                                TBD
                              </span>
                            )}
                          </td>
                          {table.showPplColumn && (
                            <td className="num">
                              {row.ppl != null ? (
                                row.ppl.toFixed(2)
                              ) : (
                                <span
                                  className="paper-tbd-badge"
                                  title="TBD (measured without replay)"
                                >
                                  TBD
                                </span>
                              )}
                            </td>
                          )}
                          <td className="table-comparison-cell">
                            {ed ? (
                              <>
                                <div className="table-comparison-lead">{ed.summary}</div>
                                {ed.stat && (
                                  <div className="table-comparison-stat">
                                    {ed.stat.prefix}
                                    {ed.stat.holm && (
                                      <>
                                        p<sub>Holm</sub> = {ed.stat.holm}
                                      </>
                                    )}
                                    {ed.stat.suffix ?? ''}
                                  </div>
                                )}
                              </>
                            ) : (
                              row.deltaNote
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>

      <aside
        className="paper-takeaway"
        aria-label="Core versus RULER-6 tradeoff"
        data-testid="core-vs-ruler-callout"
      >
        <span className="paper-callout-eyebrow">{CORE_VS_RULER_TRADEOFF.eyebrow}</span>
        <h4 className="paper-takeaway-title">{CORE_VS_RULER_TRADEOFF.title}</h4>
        <p className="paper-takeaway-body">{CORE_VS_RULER_TRADEOFF.body}</p>
      </aside>

      <div className="paper-protocol-footnote" data-testid="confirmatory-protocol-footnote">
        <p>{CONFIRMATORY_PROTOCOL_SUMMARY}</p>
        <p>{CONFIRMATORY_STATISTICS}</p>
      </div>

      {/* Without JavaScript, reveal all four N=64 specimen tables sequentially so every table stays readable and crawlable. */}
      <noscript>
        <style>{`.confirmatory-ledger-tablist { display: none; } .confirmatory-ledger-panel:not([data-active='true']) { display: block; } .confirmatory-ledger-panel + .confirmatory-ledger-panel { margin-top: 32px; padding-top: 32px; border-top: 1px solid color-mix(in srgb, var(--homepage-ink) 16%, transparent); }`}</style>
      </noscript>
    </section>
  );
}
