'use client';

import dynamic from 'next/dynamic';

const VillageCanvas = dynamic(() => import('../../src/town-map/VillageCanvas'), { ssr: false });

export default function Page() {
  return <VillageCanvas />;
}
