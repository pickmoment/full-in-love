import { analyze, type Task } from './lua.ts'
self.onmessage = ({ data }: MessageEvent<Task & { withOutline: boolean }>) => {
  const { source, paths, withOutline, ...stamp } = data
  self.postMessage({ ...stamp, ...analyze(data, withOutline) })
}
