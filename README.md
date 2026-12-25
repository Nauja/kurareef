# Kura Reef

<p align="center">
  <img src="paper/figures/tank.png" alt="The Kura Reef tank, with fish, jellyfish, algae and expanding pulse waves">
</p>

<p align="center">
  <a href="https://nauja.github.io/kurareef/"><strong>Open the aquarium</strong></a> ·
  <a href="https://nauja.github.io/kurareef/research-paper.pdf"><strong>Read the research paper (PDF)</strong></a>
</p>

A pixel art aquarium where every fish is a Kuramoto oscillator living in a small food web. Fish pulse, school, graze, hunt, divide and starve, and the tank plays chiptune music from what happens in it.

Click the tank to drop food. Sound is muted by default; use the speaker control to turn it on. The controls change the simulation mode, tempo, coupling between fish, and light.

## The experiment

Two kinds of collective rhythm are usually studied apart: oscillators that synchronise, like fireflies, and predators and prey whose numbers rise and fall together. Kura Reef puts both in the same animals and asks how much one affects the other.

### Rhythm

Each fish $i$ has a phase $\theta_i$ that advances at its own tempo $\omega_i$ and is pulled by its neighbours, as in the Kuramoto model. Leaving out the pull of passing waves:

```math
\dot\theta_i = \omega_i + \frac{\sum_j \kappa' K_{s_i s_j} g_{ij} \sin(\theta_j - \theta_i)}{\max(1, \sum_j g_{ij})}, \qquad g_{ij} = e^{-d_{ij}/24}
```

- $d_{ij}$ is the distance in pixels, up to 44, and $\kappa'$ is 0.65 times the coupling slider.
- $K$ says how each species reacts to each other. It is not symmetric: barracudas are drawn to the rhythm of their prey, while prey are pushed away from theirs.

At the end of each cycle a fish kicks forward, plays a note and sends out an expanding wave that others can ride or flee.

### Life

Energy drains with time and speed. A fish that stores enough divides in two, and one that runs out dies and feeds the algae:

```math
\dot E_i = -m - q \left(\frac{v_i}{v_{\max}}\right)^2
```

Algae grow with light, less so in deep water or on a crowded frond. Barracudas hunt schools more easily than lone fish. With $k$ prey of the target's species nearby, their reach is multiplied by

```math
F(k) = \frac{k^2}{k^2 + 4}
```

so a rare species is left alone until it recovers.

## The species

| | Species | Tempo | Speed (px/s) | Character |
|:-:|---|:-:|:-:|---|
| <img src="paper/figures/clownfish0.png" width="44" alt="Clownfish"> | **Clownfish** | 0.70 Hz | 15–35 | The gardener. Slow grazer that slightly feeds the algae around it. |
| <img src="paper/figures/tetra0.png" width="36" alt="Neon Tetra"> | **Neon Tetra** | 0.92 Hz | 21–44 | The schooler. Fastest rhythm, strongest coupling to its own kind, keenest on plankton. |
| <img src="paper/figures/tang0.png" width="48" alt="Royal Tang"> | **Royal Tang** | 0.62 Hz | 18–40 | The lawnmower. Grazes twice as fast as the others and takes over if nothing hunts it. |
| <img src="paper/figures/barracuda0.png" width="72" alt="Reef Barracuda"> | **Reef Barracuda** | 0.41 Hz | 19–48 | The predator. Its strong, slow waves scare prey away; it follows theirs to hunt. |
| <img src="paper/figures/jellyfish0.png" width="32" alt="Jellyfish"> | **Jellyfish** | 0.31–0.34 Hz | drifts | The contrarian. Its waves push every fish out of step. |
| <img src="paper/figures/crab.png" width="28" alt="Crab"> <img src="paper/figures/snail.png" width="20" alt="Snail"> | **Crabs and snails** | – | 2–7 | The recyclers. They stir up nutrients and turn leftover food into new ones. |
| <img src="paper/figures/clam1.png" width="28" alt="Clam"> | **Clams** | – | fixed | The listeners. They open when a wave passes and change the background chord. |
| <img src="paper/figures/plankton.png" width="16" alt="Plankton"> | **Plankton** | – | drifts | The bloom. A snack that multiplies when algae thrive. |
| <img src="paper/figures/algae-emerald.png" width="20" alt="Algae"> | **Algae** | – | rooted | The forest. Seven branching fronds that supply nearly all the energy. |

Tempo and speed are those of the default *Harmonic Lock* preset.

## What we found

These results come from 611 simulated runs of 25 minutes each.

- **Populations keep cycling.** Herbivores boom about every 108 seconds, and barracudas follow 28 seconds later, about a quarter of a cycle, as in the classic Lotka–Volterra model.
- **Ecology shapes the rhythm, but hardly the reverse.** The coupling slider strongly changes how synchronised the fish are, and barely changes how many there are.
- **Fish synchronise through their neighbours, not the visible waves.** A wave passes too quickly to shift a fish's rhythm, unless the fish surfs it.
- **Hunting schools first keeps the species together.** Without that rule, tangs are missing 91% of the time.
- **The tank needs visitors.** If new fish cannot hatch or swim in, the barracudas die out within three minutes.

The parameters were tuned by hand for a lively tank. This is not a model of a real reef.

## Compared with other simulations

| Simulation | What it does | What Kura Reef adds or changes |
|---|---|---|
| Kuramoto model | Oscillators synchronise | Oscillators that move, eat, breed and die |
| Swarmalators | Oscillators that sync and swarm | Changing populations and a food web |
| Boids, Vicsek model | Flocking from local rules | An inner rhythm, and energy to find |
| Particle Life, Clusters | Asymmetric attraction between kinds of particles | Asymmetry in rhythm as well, plus metabolism |
| Game of Life, Lenia | Life-like patterns on a grid or field | Individual animals with distinct roles |
| Wa-Tor, NetLogo Wolf–Sheep | Predators and prey with energy | Rhythm, signals that travel, and three competing prey species |
| EcoSim, Avida | Evolving agents or programs | Much less evolution: only the tempo is inherited |
| Conchordal | Musical agents with metabolism and rhythm | A 2D world with predators and prey |

We found no other model that combines coupled oscillators, movement in space, and births and deaths across a food web, but our search was not exhaustive. The [paper](https://nauja.github.io/kurareef/research-paper.pdf) has the full equations, experiments and references.

## Development

You need [Node.js](https://nodejs.org/) (the deployment uses version 22).

```sh
npm install
npm run dev
```

## License

**Kura Reef** is available under the [MIT](LICENSE)
