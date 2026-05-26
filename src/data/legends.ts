/**
 * Static knowledge base of legend tips.
 *
 * This is intentionally a *prompt* knowledge base, not a UI tooltip database
 * — it gets embedded into the system prompt for the coaching LLM so the model
 * grounds advice in real Apex mechanics rather than hallucinating.
 *
 * Keep entries short (≤ 280 chars per legend). The model already knows
 * abilities; we give it competitive context.
 */

export interface LegendBrief {
  name: string;
  class: 'Assault' | 'Skirmisher' | 'Recon' | 'Support' | 'Controller';
  /** A compact, tactically-focused note used inside the LLM prompt. */
  brief: string;
}

export const LEGENDS: LegendBrief[] = [
  {
    name: 'Ash',
    class: 'Assault',
    brief:
      'Snare commits enemies; phase breach is a TP not an escape. Push the snared target, never away from teammates.',
  },
  {
    name: 'Bangalore',
    class: 'Assault',
    brief:
      'Smoke is for resets and rotations, not initiating fights you can win clean. Double Time triggers on incoming fire — use it.',
  },
  {
    name: 'Fuse',
    class: 'Assault',
    brief:
      'Knuckle Cluster pre-fires angles; Motherlode walls off a flank for revive/heal. Avoid throwing tac in your own face indoors.',
  },
  {
    name: 'Mad Maggie',
    class: 'Assault',
    brief:
      'Riot Drill flushes campers behind cover. Ult resets a fight — use it to crash a stacked building.',
  },
  {
    name: 'Ballistic',
    class: 'Assault',
    brief:
      'Whistler heat-overloads enemy guns; great vs Wingman/Sentinel. Ult before a push for free L2 gold mag.',
  },
  {
    name: 'Pathfinder',
    class: 'Skirmisher',
    brief:
      'Grapple is a tool for unexpected angles — high ground, building drops, repositions during reload. Zipline ult only when team commits to your line.',
  },
  {
    name: 'Wraith',
    class: 'Skirmisher',
    brief:
      'Phase is a heal/revive tool, not an aggressive engage. Portal pre-fight for a guaranteed reset.',
  },
  {
    name: 'Octane',
    class: 'Skirmisher',
    brief:
      'Stim is health-cost mobility — never stim below 75 HP without cover. Jump pad rotates your squad, not just you.',
  },
  {
    name: 'Horizon',
    class: 'Skirmisher',
    brief:
      'Lift breaks line-of-sight and resets fights. Hold ult for stacked teams in cover.',
  },
  {
    name: 'Valkyrie',
    class: 'Skirmisher',
    brief:
      'Jets are recon, not just rotation. Ult only with squad nearby and ring info confirmed.',
  },
  {
    name: 'Revenant',
    class: 'Skirmisher',
    brief:
      'Forged Shadows reset on knock. Tac silences enemy abilities — use it before pushing comp legends (Gibby, Catalyst, Wattson).',
  },
  {
    name: 'Alter',
    class: 'Skirmisher',
    brief:
      'Void Passage exposes campers; Nexus is a reset for the whole squad on knock. Hold ult for desperate disengages.',
  },
  {
    name: 'Bloodhound',
    class: 'Recon',
    brief:
      'Scan before every push and after every kill — clear the third party. Ult only when committed to a fight, not for rotates.',
  },
  {
    name: 'Crypto',
    class: 'Recon',
    brief:
      'Drone scans squads before engaging; EMP shreds shields and disables traps. Don\'t drone-dance when team is pushing without you.',
  },
  {
    name: 'Seer',
    class: 'Recon',
    brief:
      'Heartbeat is rotation intel, not just fight tool. Tac interrupts heals and revives — use to lock down a knock.',
  },
  {
    name: 'Vantage',
    class: 'Recon',
    brief:
      'Echo positioning is everything — use cliffs and ledges. Sniper ult marks targets for team focus fire.',
  },
  {
    name: 'Gibraltar',
    class: 'Support',
    brief:
      'Dome is a free reset and a free revive (passive). Don\'t dome offensively unless you\'re committed to the push.',
  },
  {
    name: 'Lifeline',
    class: 'Support',
    brief:
      'Drone heals while you reposition or shoot. Care package is bait — drop it to force a third party to commit.',
  },
  {
    name: 'Mirage',
    class: 'Support',
    brief:
      'Bamboozles work on panicked enemies — use after a knock or during a heal. Decoy ult is a reset, not an engage.',
  },
  {
    name: 'Loba',
    class: 'Support',
    brief:
      'Black Market is loot info — peek the icons before placing it. Bracelet is a vertical escape, not a fight tool.',
  },
  {
    name: 'Newcastle',
    class: 'Support',
    brief:
      'Mobile Shield walks with teammates during revives. Ult to crash a building — pair with Gibby/Catalyst control legends.',
  },
  {
    name: 'Conduit',
    class: 'Support',
    brief:
      'Shield regen tac stacks on multiple teammates — pop it BEFORE the fight, not mid-trade.',
  },
  {
    name: 'Caustic',
    class: 'Controller',
    brief:
      'Traps deny doorways and reset attempts — pre-stack 2-3 on the same door. Ult blocks line-of-sight for a rotate.',
  },
  {
    name: 'Wattson',
    class: 'Controller',
    brief:
      'Fences interrupt grenades and slow pushes — place them on the inside angle of a doorway. Pylon eats arc stars and ults.',
  },
  {
    name: 'Rampart',
    class: 'Controller',
    brief:
      'Walls are pre-placed pre-fight. Sheila ult mounted on a wall is a death sentence — use mobile Sheila for repositioning.',
  },
  {
    name: 'Catalyst',
    class: 'Controller',
    brief:
      'Piercing Spikes deny ziplines and doorways. Wall ult is the strongest reset in the game — use it the moment a teammate is knocked.',
  },
];

/** Compact dictionary of the current Apex meta facts. */
export const META_FACTS: string[] = [
  'Evo shield armor regenerates passively — be patient out of fights.',
  'Crafting at replicators gives the player a temporary debuff sound — listen for it.',
  'Care packages now spawn purple mags, white shields, and small heals.',
  'Mixtape modes do not have a ring or evo shield system.',
  'Ranked split resets MMR at the midpoint — be aware of demotion shields.',
  'Battle Pass weekly challenges award legend tokens — prioritize free XP.',
];
