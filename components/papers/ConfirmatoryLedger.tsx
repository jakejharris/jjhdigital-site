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

type ConfirmatoryLedgerProps = {
  tables?: readonly ConfirmatoryTable[];
  headingClassName?: string;
};

export default function ConfirmatoryLedger({
  tables = CONFIRMATORY_N64_TABLES,
  headingClassName,
}: ConfirmatoryLedgerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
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
        <h2
          id="confirmatory-suite-heading"
          className={
            headingClassName ? `paper-section-title ${headingClassName}` : 'paper-section-title'
          }
        >
          How much survives at a fixed byte cap?
        </h2>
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
                <div className="paper-section-head-row">
                  <h3
                    id={`confirmatory-heading-${table.id}`}
                    className={
                      headingClassName
                        ? `paper-section-subtitle ${headingClassName}`
                        : 'paper-section-subtitle'
                    }
                  >
                    {table.title}
                  </h3>
                  <span
                    className={
                      table.provisional ? 'paper-lock-tag is-provisional' : 'paper-lock-tag'
                    }
                  >
                    {table.lockStatus}
                  </span>
                </div>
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
                      <th scope="col">Class</th>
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
                      return (
                        <tr
                          key={row.id}
                          data-v09-row={row.id}
                          data-method-id={row.pointId ?? row.id}
                          className={
                            isWinner ? 'is-hero-row' : row.oracle ? 'is-oracle-row' : undefined
                          }
                        >
                          <td>
                            <div className="table-method-name">{row.method}</div>
                          </td>
                          <td className="table-group">{row.regime}</td>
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
                            {row.primaryMetric === null && row.tbdLabel ? (
                              <>
                                <span>{row.deltaNote}</span>
                                <span className="paper-tbd-inline"> · {row.tbdLabel}</span>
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
        className="paper-editorial-callout"
        aria-label="Core versus RULER-6 tradeoff"
        data-testid="core-vs-ruler-callout"
      >
        <span className="paper-callout-eyebrow">{CORE_VS_RULER_TRADEOFF.eyebrow}</span>
        <h3
          className={
            headingClassName ? `paper-callout-title ${headingClassName}` : 'paper-callout-title'
          }
        >
          {CORE_VS_RULER_TRADEOFF.title}
        </h3>
        <p className="paper-callout-body">{CORE_VS_RULER_TRADEOFF.body}</p>
      </aside>

      <div className="paper-columns paper-digest-full" data-testid="confirmatory-protocol-footnote">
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
