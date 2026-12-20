import type { AcademyId, PracticeId } from '../../project/model.ts'
import type { Lab } from './lesson.ts'
import { motion } from './motion.ts'
import { routes } from './routes.ts'
import { systems } from './systems.ts'
import { swarm } from './swarm.ts'
import { tunnel } from './tunnel.ts'
import { gallery } from './gallery.ts'
import { vault } from './vault.ts'
import { transfer } from './transfer.ts'

export const academy: Record<AcademyId, Lab> = {
  motion,
  routes,
  systems,
  swarm,
  tunnel,
  gallery,
  vault,
  transfer,
}
export const continuation: Partial<Record<PracticeId, PracticeId>> = {
  orbit: 'motion',
  motion: 'routes',
  routes: 'systems',
  systems: 'solo',
  tunnel: 'gallery',
  gallery: 'vault',
  release: 'transfer',
}

export function cumulative(lab: Lab) {
  const tests: string[] = []
  return lab.lessons.map(({ test }) => {
    tests.push('do\n' + test + '\nend')
    return tests.join('\n')
  })
}
