import { clamp } from '../../engine/rules'

export const RUN_ACCELERATION = 2.12
export const RUN_MAX_SPEED = 515
export const RECOVERY_WINDOW = 1.58
export const runnerSpeed = (seconds: number) => clamp(255 + seconds * RUN_ACCELERATION, 255, RUN_MAX_SPEED)
export const nextObstacleGap = (random: number) => RUN_MAX_SPEED * (RECOVERY_WINDOW + .18 + random * .25)
export const JUMP_SPEED = 542
export const GRAVITY = 1090
export const SLIDE_TIME = .67
