/**
 * Ecology tuning. Energies are in "fish units" (a newborn holds about 0.45),
 * rates are per second.
 */
export const BALANCE = {
  herbivore: {
    basalCost: 0.028,
    kineticCost: 0.012,
    /** Energy gained per nibble, plus a share of the energy stored in the tip. */
    biteGain: 0.22,
    biteEnergyShare: 0.08,
    /** Seconds between nibbles, divided by the species' grazing rate. */
    biteCooldown: 0.8,
    /** Above this energy the fish is full and leaves the algae alone. */
    satiety: 1.1,
    /** Pull towards the nearest frond, scaled by hunger. */
    forageForce: 32,
    forageRange: 80,
    splitEnergy: 0.96,
    reproCooldown: 9,
  },
  predator: {
    basalCost: 0.056,
    kineticCost: 0.024,
    mealGain: 0.45,
    mealEnergyShare: 0.2,
    /** Handling time: digestion before the next hunt. It caps the kill rate. */
    huntCooldown: 2.7,
    satiety: 0.9,
    /**
     * Strike range and catch radius are multiplied by k² / (k² + schoolHalf²), with k the
     * prey of that species sensed nearby. A school sends out more pulses, so it is easier to
     * lock onto than a lone fish. This lets scarce prey recover (a Holling type III response)
     * and shifts the hunt to whichever species is common, so none takes over.
     */
    strikeRange: 45,
    catchRadius: 10.6,
    schoolHalf: 2,
    senseRange: 60,
    splitEnergy: 1.02,
    reproCooldown: 13,
    /** Herbivores needed to attract a new predator after the last one died. */
    arrivalPrey: 8,
    arrivalCooldown: 8,
  },
  plankton: {
    /** Births per second if algae filled the tank: their oxygen feeds the bloom. */
    bloomRate: 2.4,
    /** Share of the plankton lost each second without being eaten. */
    mortality: 0.02,
    /** Sinking speed, in pixels per second, down to `maxDepth`. */
    sinkSpeed: 0.8,
    maxDepth: 36,
    /** Energy a herbivore gets from one plankton: a snack next to an algae nibble. */
    energy: 0.07,
    eatRadius: 5,
    /** `crestSurfGain.plankton` of an average species; higher means a bigger appetite. */
    typicalAffinity: 0.38,
    /** An average fish goes for plankton only if algae is this many times farther. */
    detour: 1.6,
  },
  algae: {
    photosynthesis: 0.9,
    /** Nodes a single frond can sustain in full light. */
    frondCapacity: 30,
    respiration: 0.049,
    respirationPerDepth: 0.0015,
    /** How much a dense frond shrinks the catch radius of a hunting predator. */
    shelter: 0.1,
    /** Fronds within 10px needed for full shelter. */
    shelterNodes: 8,
  },
};
