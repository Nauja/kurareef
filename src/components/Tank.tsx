import { type MouseEvent, useEffect, useRef, useState } from 'react';
import Button from 'react-bootstrap/Button';
import { renderFrame } from '../rendering/renderFrame';
import { GRID_H, GRID_W } from '../simulation/constants';
import { dropFood } from '../simulation/feed';
import { type Reef, reseedReef, stepReef } from '../simulation/reef';
import { VolumeOffIcon, VolumeUpIcon } from './icons';

const SIMULATION_STEP = 1 / 60;

interface Props {
  reef: Reef;
  isMuted: boolean;
  onToggleMuted: () => void;
}

export function Tank({ reef, isMuted, onToggleMuted }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isHudHovered, setIsHudHovered] = useState(false);
  const [isGraphExpanded, setIsGraphExpanded] = useState(false);
  const graphExpandedRef = useRef(isGraphExpanded);
  graphExpandedRef.current = isGraphExpanded;
  const [hudCounts, setHudCounts] = useState(() => ({
    algae: reef.algae.length,
    plankton: reef.plankton.length,
    herbivores: reef.fish.filter((fish) => fish.species !== 3).length,
    predators: reef.fish.filter((fish) => fish.species === 3).length,
  }));

  const paint = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) renderFrame(ctx, reef, canvas.width, graphExpandedRef.current);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    renderFrame(ctx, reef, canvas.width, graphExpandedRef.current);

    let lastTime = performance.now();
    let accumulator = 0;
    let frameId = 0;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        reef.synth.suspend();
      } else if (!reef.isMuted) {
        reef.synth.resume();
      }
    };

    const loop = (now: number) => {
      accumulator += Math.max(0, (now - lastTime) / 1000);
      lastTime = now;
      while (accumulator >= SIMULATION_STEP) {
        stepReef(reef, SIMULATION_STEP);
        accumulator -= SIMULATION_STEP;
      }
      renderFrame(ctx, reef, canvas.width, graphExpandedRef.current);
      frameId = requestAnimationFrame(loop);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    frameId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frameId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [reef]);

  useEffect(() => {
    if (!isHudHovered) return;

    const updateCounts = () => {
      let herbivores = 0;
      let predators = 0;
      for (const fish of reef.fish) {
        if (fish.species === 3) predators += 1;
        else herbivores += 1;
      }
      setHudCounts({
        algae: reef.algae.length,
        plankton: reef.plankton.length,
        herbivores,
        predators,
      });
    };

    updateCounts();
    const intervalId = window.setInterval(updateCounts, 100);
    return () => window.clearInterval(intervalId);
  }, [isHudHovered, reef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const tank = canvas?.parentElement;
    if (!canvas || !tank) return;

    const resizeObserver = new ResizeObserver(() => {
      const height = tank.clientHeight;
      if (height === 0) return;
      tank.style.setProperty('--reef-pixel-scale', `${height / GRID_H}px`);
      const viewportWidth = Math.max(1, Math.round((tank.clientWidth / height) * GRID_H));
      if (canvas.width === viewportWidth) return;
      canvas.width = viewportWidth;
      const ctx = canvas.getContext('2d');
      if (ctx) renderFrame(ctx, reef, viewportWidth, graphExpandedRef.current);
    });

    resizeObserver.observe(tank);
    return () => resizeObserver.disconnect();
  }, [reef]);

  const handleFeed = (event: MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const viewportX = ((event.clientX - rect.left) / rect.height) * GRID_H;
    const viewportY = ((event.clientY - rect.top) / rect.height) * GRID_H;
    const graphRight = isGraphExpanded ? 79 : 21;
    const graphBottom = isGraphExpanded ? 31 : 13;
    if (viewportX >= 5 && viewportX <= graphRight && viewportY >= 5 && viewportY <= graphBottom) {
      const expanded = !isGraphExpanded;
      graphExpandedRef.current = expanded;
      setIsGraphExpanded(expanded);
      return;
    }

    reef.synth.unlock();
    const worldX = viewportX - (event.currentTarget.width - GRID_W) / 2;
    dropFood(reef, worldX / GRID_W, viewportY / GRID_H);
    paint();
  };

  const handlePointerMove = (event: MouseEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * GRID_H;
    const scale = rect.height / GRID_H;
    const tooltipWidth = 168 / scale;
    const tooltipTop = isGraphExpanded ? 34 : 14;
    const tooltipBottom = tooltipTop + 109 / scale;
    const graphRight = isGraphExpanded ? 79 : 21;
    const graphBottom = isGraphExpanded ? 31 : 13;
    const isHovered =
      (x >= 5 && x <= graphRight && y >= 5 && y <= graphBottom) ||
      (x >= 5 && x <= 5 + tooltipWidth && y >= tooltipTop && y <= tooltipBottom);
    setIsHudHovered((current) => (current === isHovered ? current : isHovered));
  };

  return (
    <div id="tank" className="reef-tank">
      <canvas
        ref={canvasRef}
        className="reef-tank__canvas"
        width={GRID_W}
        height={GRID_H}
        role="img"
        aria-label="Interactive pixel art aquarium simulation. Click the graph icon to expand or hide the population graph, or click the water to drop food."
        onClick={handleFeed}
        onMouseMove={handlePointerMove}
        onMouseLeave={() => {
          setIsHudHovered(false);
        }}
      />
      {isHudHovered && (
        <div
          className={`reef-hud-tooltip${isGraphExpanded ? '' : ' reef-hud-tooltip--collapsed'}`}
          role="tooltip"
        >
          <strong>{isGraphExpanded ? 'Current population' : 'Population graph'}</strong>
          {!isGraphExpanded && <small>Click the icon to expand</small>}
          <span>
            <i className="reef-hud-tooltip__swatch reef-hud-tooltip__swatch--algae" />
            Algae
            <b>{hudCounts.algae}</b>
          </span>
          <span>
            <i className="reef-hud-tooltip__swatch reef-hud-tooltip__swatch--plankton" />
            Plankton
            <b>{hudCounts.plankton}</b>
          </span>
          <span>
            <i className="reef-hud-tooltip__swatch reef-hud-tooltip__swatch--herbivores" />
            Herbivores
            <b>{hudCounts.herbivores}</b>
          </span>
          <span>
            <i className="reef-hud-tooltip__swatch reef-hud-tooltip__swatch--predators" />
            Predators
            <b>{hudCounts.predators}</b>
          </span>
        </div>
      )}
      <div className="reef-tank__actions">
        <Button
          variant="secondary"
          className="reef-icon-button reef-tank-audio"
          aria-label={isMuted ? 'Unmute chiptune audio' : 'Mute chiptune audio'}
          onClick={onToggleMuted}
        >
          {isMuted ? <VolumeOffIcon /> : <VolumeUpIcon />}
        </Button>
        <Button
          variant="secondary"
          className="reef-icon-button reef-tank-reseed"
          aria-label="Reseed the reef"
          title="Reseed the reef"
          onClick={() => reseedReef(reef)}
        >
          <i className="bi bi-arrow-clockwise" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
