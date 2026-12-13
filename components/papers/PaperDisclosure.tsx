'use client';

import { useRef, useState, type ReactNode, type ToggleEvent } from 'react';
import DecodeText from './DecodeText';
import styles from './PaperDisclosure.module.css';

export type PaperDisclosureProps = {
  id: string;
  title: string;
  defaultOpen?: boolean;
  testId?: string;
  children: ReactNode;
};

export default function PaperDisclosure({
  id,
  title,
  defaultOpen = false,
  testId = `${id}-disclosure`,
  children,
}: PaperDisclosureProps) {
  const [toggleTick, setToggleTick] = useState(0);
  const prevOpenRef = useRef(defaultOpen);

  const handleToggle = (event: ToggleEvent<HTMLDetailsElement>) => {
    const nextOpen = event.currentTarget.open;
    if (nextOpen === prevOpenRef.current) return;
    prevOpenRef.current = nextOpen;
    setToggleTick((tick) => tick + 1);
  };

  return (
    <details
      className={styles.section}
      data-paper-disclosure={id}
      data-testid={testId}
      open={defaultOpen ? true : undefined}
      onToggle={handleToggle}
    >
      <summary className={styles.trigger} data-testid={`${testId}-toggle`}>
        <DecodeText className={styles.title} text={title} trigger={toggleTick} />
        <svg className={styles.chevron} width="15" height="15" viewBox="0 0 5 5" aria-hidden="true">
          <path fill="currentColor" d="M0 1h1v1H0zM1 2h1v1H1zM2 3h1v1H2zM3 2h1v1H3zM4 1h1v1H4z" />
        </svg>
      </summary>
      <div className={styles.content} data-paper-disclosure-body="">
        {children}
      </div>
    </details>
  );
}
