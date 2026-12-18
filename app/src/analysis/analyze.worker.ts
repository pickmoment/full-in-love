import { analyze, type Task } from './lua.ts'
self.onmessage = ({ data }: MessageEvent<Task>) => {
  const { source, paths, ...stamp } = data
  self.postMessage({ ...stamp, ...analyze(data) })
}
