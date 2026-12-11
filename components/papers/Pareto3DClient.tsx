'use client';

import dynamic from 'next/dynamic';
import type { ParetoData } from '@/lib/papers/context-folding-data';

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

export default function Pareto3DClient({ data }: { data: ParetoData }) {
  return (
    <>
      <Pareto3DFigure data={data} />
      <noscript>
        <style>{'.specimen-figure-loading { display: none; }'}</style>
        <div className="p3d-noscript">
          The interactive 3D voxel Pareto frontier requires JavaScript and WebGL. All ten sealed
          blind_test measurements are listed in the results table below.
        </div>
      </noscript>
    </>
  );
}
