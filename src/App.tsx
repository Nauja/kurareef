import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Container from 'react-bootstrap/Container';
import Modal from 'react-bootstrap/Modal';
import Nav from 'react-bootstrap/Nav';
import Navbar from 'react-bootstrap/Navbar';
import Row from 'react-bootstrap/Row';
import { SPRITES } from './rendering/sprites';
import { createReef, reseedReef } from './simulation/reef';
import type { SpeciesId } from './simulation/types';
import { Aquarium } from './components/Aquarium';
import { ErrorBoundary } from './components/ErrorBoundary';
import { VolumeOffIcon, VolumeUpIcon } from './components/icons';

type PixelArt = {
  rows: string[];
  palette: Record<string, string>;
};

const SMALL_SPECIES_ART: Record<'jellyfish' | 'crab' | 'snail' | 'algae' | 'plankton', PixelArt> = {
  jellyfish: {
    rows: ['..PPPP..', '.PPHHPP.', 'PPPPPPPP', '.P.PP.P.', '..P..P..', '.P....P.'],
    palette: { P: '#c084fc', H: '#f5d0fe' },
  },
  crab: {
    rows: ['..R..R..', '.RRRRRR.', 'R.RRRR.R', '.RRRRRR.', '..RRRR..', '.R.RR.R.', 'R......R'],
    palette: { R: '#ef4444' },
  },
  snail: {
    rows: ['...OOO..', '..OYYO..', '.OYYYYO.', 'OWYYYYY.', '.OWWWO..', '..OOOO..'],
    palette: { O: '#b0824c', Y: '#fbbf24', W: '#fef3c7' },
  },
  algae: {
    rows: ['...G....', '..G.G...', '..GGG...', '.G.G....', '..G.....'],
    palette: { G: '#10b981' },
  },
  plankton: {
    rows: ['.C...C..', '...C....', 'C....C..', '..C.....'],
    palette: { C: '#a5f3fc' },
  },
};

function PixelSpeciesIcon({ art }: { art: PixelArt }) {
  const width = art.rows[0].length;
  return (
    <svg
      className="reef-species-icon"
      viewBox={`0 0 ${width} ${art.rows.length}`}
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {art.rows.flatMap((row, y) =>
        Array.from(row, (symbol, x) => {
          const color = art.palette[symbol];
          return color ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={color} /> : null;
        }),
      )}
    </svg>
  );
}

function FishSpeciesIcon({ species }: { species: SpeciesId }) {
  const sprite = SPRITES[species];
  return <PixelSpeciesIcon art={{ rows: sprite.frames[0], palette: sprite.palette }} />;
}

function SpeciesEntry({
  icon,
  name,
  description,
}: {
  icon: ReactNode;
  name: string;
  description: string;
}) {
  return (
    <li>
      <div className="reef-species-line">
        {icon}
        <div>
          <strong>{name}</strong>
          <span>{description}</span>
        </div>
      </div>
    </li>
  );
}

const researchPaperUrl = import.meta.env.DEV
  ? '/paper/main.pdf'
  : `${import.meta.env.BASE_URL}research-paper.pdf`;

export function App() {
  const [reef] = useState(createReef);
  const [isMuted, setIsMuted] = useState(true);
  const [showAbout, setShowAbout] = useState(false);
  const [fps, setFps] = useState(0);

  const toggleAudio = () => {
    reef.synth.unlock();
    setIsMuted((prev) => !prev);
  };

  useEffect(() => {
    let frames = 0;
    let intervalStart = performance.now();
    let frameId = 0;
    const countFrame = (now: number) => {
      frames += 1;
      if (now - intervalStart >= 1000) {
        setFps(Math.round((frames * 1000) / (now - intervalStart)));
        frames = 0;
        intervalStart = now;
      }
      frameId = requestAnimationFrame(countFrame);
    };

    frameId = requestAnimationFrame(countFrame);
    return () => cancelAnimationFrame(frameId);
  }, []);

  return (
    <Container fluid as="main" className="reef-page">
      <Navbar expand="md" className="reef-navbar" aria-label="Main navigation">
        <Navbar.Brand as="div" className="reef-brand">
          <span className="reef-brand__mark" aria-hidden="true">
            <i className="bi bi-water" />
          </span>
          <span className="reef-brand__nameplate">
            <h1 className="reef-brand__name">Kura Reef</h1>
            <span className="reef-brand__caption">Sound-driven reef ecology</span>
          </span>
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="reef-navbar-nav" className="reef-navbar-toggle" />
        <Navbar.Collapse id="reef-navbar-nav">
          <Nav className="reef-nav-links ms-auto">
            <span className="reef-fps" aria-label={`${fps} frames per second`}>
              {fps} FPS
            </span>
            <Button
              variant="secondary"
              className="reef-icon-button reef-navbar-audio"
              aria-label={isMuted ? 'Unmute chiptune audio' : 'Mute chiptune audio'}
              onClick={toggleAudio}
            >
              {isMuted ? <VolumeOffIcon /> : <VolumeUpIcon />}
            </Button>
            <Button
              variant="secondary"
              className="reef-icon-button reef-navbar-reseed"
              aria-label="Reseed the reef"
              title="Reseed the reef"
              onClick={() => reseedReef(reef)}
            >
              <i className="bi bi-arrow-clockwise" aria-hidden="true" />
            </Button>
            <Nav.Link as="button" type="button" onClick={() => setShowAbout(true)}>
              About
            </Nav.Link>
            <Nav.Link
              href={researchPaperUrl}
              target="_blank"
              rel="noreferrer"
            >
              Research Paper
            </Nav.Link>
            <Nav.Link
              href="https://github.com/Nauja/kurareef"
              target="_blank"
              rel="noreferrer"
              aria-label="Kura Reef on GitHub (opens in a new tab)"
              className="reef-github-link"
            >
              <i className="bi bi-github" aria-hidden="true" />
              <span>Nauja/kurareef</span>
            </Nav.Link>
          </Nav>
        </Navbar.Collapse>
      </Navbar>
      <Card className="reef-card">
        <ErrorBoundary>
          <Aquarium reef={reef} isMuted={isMuted} onToggleMuted={toggleAudio} />
        </ErrorBoundary>
      </Card>
      <Modal
        show={showAbout}
        onHide={() => setShowAbout(false)}
        centered
        size="lg"
        className="reef-about-modal"
        aria-labelledby="about-title"
      >
        <Modal.Header closeButton>
          <Modal.Title id="about-title">About Kura Reef</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row className="g-4">
            <Col md={7}>
              <p>
                Kura Reef is an interactive pixel-art aquarium where movement, ecology, and sound
                grow from the same pulse-driven simulation.
              </p>
              <h2>How it works</h2>
              <p>
                Fish and other reef life carry phases that influence when they move and interact. A
                Kuramoto-style coupling term lets nearby oscillators fall into or drift out of sync.
                Their pulses travel through the tank and affect swimming, feeding, algae growth, and
                the chiptune soundtrack.
              </p>
              <h2>Explore the reef</h2>
              <p>
                Choose a simulation mode and adjust tempo, coupling, and light below the aquarium.
                Click the water to drop food. Sound is muted by default; use the speaker control to
                turn it on.
              </p>
              <section className="reef-about-modes-section">
                <h2>Simulation modes</h2>
                <ul className="reef-about-modes">
                  <li>
                    <strong>Harmonic Lock</strong> balances synchronization and species interactions.
                  </li>
                  <li>
                    <strong>Algae Chorus</strong> emphasizes algae pulses and the fish that follow them.
                  </li>
                  <li>
                    <strong>Sync Surge</strong> increases coupling for stronger, more coordinated bursts.
                  </li>
                </ul>
              </section>
            </Col>
            <Col md={5} className="reef-about-species">
              <ul>
                <SpeciesEntry
                  icon={<PixelSpeciesIcon art={SMALL_SPECIES_ART.algae} />}
                  name="Algae"
                  description="Grow in the light and emit pulse waves that shape movement, grazing, and music."
                />
                <SpeciesEntry
                  icon={<PixelSpeciesIcon art={SMALL_SPECIES_ART.plankton} />}
                  name="Plankton"
                  description="Drift with currents, feed fish, and echo passing pulses as notes."
                />
                <SpeciesEntry
                  icon={<FishSpeciesIcon species={0} />}
                  name="Clownfish"
                  description="Graze algae and synchronize with nearby reef life."
                />
                <SpeciesEntry
                  icon={<FishSpeciesIcon species={1} />}
                  name="Neon tetra"
                  description="School in sync, graze algae, eat plankton, and avoid predator pulses."
                />
                <SpeciesEntry
                  icon={<FishSpeciesIcon species={2} />}
                  name="Royal tang"
                  description="Graze algae along its pulse crests, eat nearby plankton, and avoid predator waves."
                />
                <SpeciesEntry
                  icon={<FishSpeciesIcon species={3} />}
                  name="Reef barracuda"
                  description="Track prey and surf their pulse waves."
                />
                <SpeciesEntry
                  icon={<PixelSpeciesIcon art={SMALL_SPECIES_ART.jellyfish} />}
                  name="Jellyfish"
                  description="Send out waves that alter nearby fish rhythms and movement, adding notes to the soundtrack."
                />
                <SpeciesEntry
                  icon={<PixelSpeciesIcon art={SMALL_SPECIES_ART.crab} />}
                  name="Crab"
                  description="Scavenge pellets and stir nutrients across the seafloor."
                />
                <SpeciesEntry
                  icon={<PixelSpeciesIcon art={SMALL_SPECIES_ART.snail} />}
                  name="Snail"
                  description="Scavenge pellets and stir nutrients across the seafloor."
                />
              </ul>
            </Col>
          </Row>
        </Modal.Body>
      </Modal>
    </Container>
  );
}
