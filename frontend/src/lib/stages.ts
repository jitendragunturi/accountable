export const STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'] as const
export type Stage = (typeof STAGES)[number]

export const OPEN_STAGES: readonly Stage[] = STAGES.slice(0, 4)
export const isOpen = (stage: Stage) => OPEN_STAGES.includes(stage)

export const USUAL_PROBABILITY: Record<Stage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
}

// Full class names, so Tailwind can find them
export const STAGE_DOT: Record<Stage, string> = {
  New: 'bg-green',
  Qualified: 'bg-marigold',
  Proposal: 'bg-coral',
  Negotiation: 'bg-cerulean',
  Won: 'bg-green-ink',
  Lost: 'bg-lost',
}

/** A solid block of the stage's colour, for large text */
export const STAGE_BLOCK: Record<Stage, string> = {
  New: 'bg-green text-ink',
  Qualified: 'bg-marigold text-ink',
  Proposal: 'bg-coral text-ink',
  Negotiation: 'bg-cerulean text-white',
  Won: 'bg-green-ink text-white',
  Lost: 'bg-lost text-ink',
}
