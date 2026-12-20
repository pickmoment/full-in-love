// Only the build step needs all curricula. Home and save validation use the summary.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { assetLabs } from '../src/course/asset-labs.ts'
import { assetSteps, assetTitle } from '../src/course/asset-practice.ts'
import { masters, masterCount } from '../src/course/master/index.ts'
import { genreCount, genreFocus, genres, genreProps } from '../src/course/genres.ts'
import { practiceCourses } from '../src/course/advanced.ts'
import { missions } from '../src/course/missions.ts'
import { flight, expedition, sectionsOf } from '../src/course/foundation.ts'
import { basicsTitle } from '../src/course/basics.ts'
import { labTitle } from '../src/course/lab.ts'
import { lessons } from '../src/course/lessons.ts'
import { rainLessons } from '../src/course/rain-content.ts'

const summarize = (list, map) =>
  Object.fromEntries(Object.entries(list).map(([id, course]) => [id, map(course, id)]))
const foundation = (title, steps) => ({
  title,
  total: steps.length,
  sections: sectionsOf(steps),
  originals: steps.map((step) => step.original ?? null),
})
const index = {
  basics: foundation(basicsTitle, flight),
  lab: foundation(labTitle, expedition),
  star: { title: '별콩 잡기', total: lessons.length, goal: missions.star.goal },
  rain: { title: '보석비', total: rainLessons.length, goal: missions.rain.goal },
  assets: {
    title: assetTitle,
    total: assetSteps.length,
    paths: assetSteps.map((s) => s.path),
    presets: assetSteps.map((s) => s.preset),
  },
  ...summarize(assetLabs, ({ title, topic, focus, steps }) => ({
    title,
    topic,
    focus,
    total: steps.length,
    paths: steps.map((s) => s.path),
  })),
  ...summarize(practiceCourses, ({ title, topic, controls, lessons }, id) => ({
    title,
    topic,
    controls,
    total: lessons.length,
    goal: missions[id].goal,
  })),
  ...summarize(genres, ({ title, genre, controls, assets }, id) => ({
    title,
    genre,
    controls,
    assets,
    prop: genreProps[id],
    total: genreCount(id),
    focus: genreFocus[id],
  })),
  ...summarize(masters, ({ title, genre, controls, pitch }, id) => ({
    title,
    genre,
    controls,
    pitch,
    total: masterCount(id),
  })),
}
const path = new URL('../src/course/course-index.json', import.meta.url)
const content = JSON.stringify(index, null, 2) + '\n'
if (!existsSync(path) || readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== content)
  writeFileSync(path, content)
