'use client';

import dynamic from 'next/dynamic';
import type { ParetoData } from '@/lib/papers/context-folding-data';
import type {
  WalkthroughLifecycleState,
  WalkthroughStepIndex,
} from './pareto3d-walkthrough';

export type { WalkthroughLifecycleState, WalkthroughStepIndex };

export type Pareto3DClientProps = {
  data: ParetoData;
  /** Defaults to 'qwen2_5_3b_16k_confirm'. */
  initialDatasetKey?: string;
  /** Editorial figure prefix in caption; defaults to 'Figure 4'. */
  figureLabel?: string;
  /** Auto-play 4-beat walkthrough once on first viewport intersection; defaults to true. */
  autoWalkthrough?: boolean;
};

const Pareto3DFigure = dynamic(() => import('./Pareto3DFigure'), {
  ssr: false,
  loading: () => (
    <div className="specimen-figure-loading" role="status" aria-label="Loading 3D Pareto figure">
      <div className="p3d-frame p3d-frame-placeholder">
        <span className="specimen-loading-label">Preparing 3D voxel drafting plate...</span>
      </div>
    </div>
  ),
});

export default function Pareto3DClient({
  data,
  initialDatasetKey,
  figureLabel,
  autoWalkthrough,
}: Pareto3DClientProps) {
  return (
    <>
      <Pareto3DFigure
        data={data}
        initialDatasetKey={initialDatasetKey}
        figureLabel={figureLabel}
        autoWalkthrough={autoWalkthrough}
      />
      <noscript>
        <style>{'.specimen-figure-loading { display: none; }'}</style>
        <div className="p3d-noscript">
          The interactive 3D voxel Pareto frontier walkthrough requires JavaScript and WebGL. All
          confirmatory and archive measurements appear in the tables below.
        </div>
      </noscript>
    </>
  );
}
