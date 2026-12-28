export const Material = {
  Empty: 0,
  Sand: 1,
  Water: 2,
  Stone: 3,
  Wood: 4,
  Fire: 5,
  Smoke: 6,
  Steam: 7,
  Oil: 8,
  Lava: 9,
  Acid: 10,
  Glass: 11,
  Plant: 12,
  TNT: 13,
} as const

export type Material = (typeof Material)[keyof typeof Material]

export const WIDTH = 320
export const HEIGHT = 200
export const TICKS_PER_SECOND = 60

// Life is measured in simulation ticks, not display frames.
export const FIRE_LIFE = 36
export const SMOKE_LIFE = 170
export const STEAM_LIFE = 130
export const WOOD_FUEL = 420
export const PLANT_FUEL = 42
export const FLASH_LIFE = 15
export const WET_COOLING = 45
