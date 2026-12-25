import { useEffect, useState } from 'react';
import { DEFAULT_PARAMS, syncAlgaePad } from '../simulation/reef';
import type { Reef } from '../simulation/reef';
import type { ReefParams } from '../simulation/types';
import { ControlPanel } from './ControlPanel';
import { Tank } from './Tank';

interface Props {
  reef: Reef;
  isMuted: boolean;
  onToggleMuted: () => void;
}

export function Aquarium({ reef, isMuted, onToggleMuted }: Props) {
  // Mutable simulation object, deliberately kept out of React's render cycle.
  const [params, setParams] = useState<ReefParams>(DEFAULT_PARAMS);

  useEffect(() => {
    reef.params = params;
    reef.isMuted = isMuted;
    syncAlgaePad(reef, 0.016);
  }, [reef, params, isMuted]);

  return (
    <>
      <Tank
        reef={reef}
        isMuted={isMuted}
        onToggleMuted={onToggleMuted}
      />
      <ControlPanel
        params={params}
        onChange={(change) => {
          reef.synth.unlock();
          setParams((prev) => ({ ...prev, ...change }));
        }}
      />
    </>
  );
}
