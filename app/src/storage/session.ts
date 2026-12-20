import { write, Conflict, DeletedProject, type Head } from './database.ts'
import { currentStep } from '../course/progress.ts'
import type { Project } from '../project/model.ts'
import { buildGroup, publish, supportsGeneration } from '../project/generation.ts'
export class Session {
  project: Project
  // The first save can finish before the lazy workspace mounts.
  readonly startedUnsaved: boolean
  head?: Head
  error?: Error
  saving = false
  notify = () => {}
  private save: typeof write
  private building = new WeakSet<object>()
  private disposed = false
  private musicQueue = Promise.resolve()
  private timer?: ReturnType<typeof setTimeout>
  private running?: Promise<boolean>
  private publication = 0
  private savedPublication = 0
  private stepStart?: Project
  constructor(p: Project, head?: Head, save = write) {
    this.project = p
    this.head = head
    this.startedUnsaved = !head
    if (!head && currentStep(p)) this.stepStart = p
    this.save = save
  }
  get dirty() {
    return this.project.revision !== this.head?.revision || this.publication !== this.savedPublication
  }
  get conflict() {
    return this.error instanceof Conflict
  }
  get deleted() {
    return this.error instanceof DeletedProject
  }
  get status() {
    if (this.error) return this.conflict ? '저장 충돌' : '저장 실패'
    return this.saving ? '저장 중' : this.dirty ? '저장 대기' : '로컬 저장됨'
  }
  update(p: Project) {
    const step = currentStep(p)
    if (step !== currentStep(this.project)) this.stepStart = step ? p : undefined
    this.project = p
    for (const a of p.assets) {
      if (!supportsGeneration(a) || a.status !== 'pending' || this.building.has(a)) continue
      this.building.add(a)
      const build = async () => {
        if (this.disposed || !this.project.assets.includes(a)) return
        const result = await buildGroup(p, a)
        if (this.disposed || !this.project.assets.includes(a)) return
        this.project = publish(this.project, a, result)
        this.publication++
        this.schedule()
        this.notify()
      }
      // Coalesce rapid edits before encoding. Export can still build its immutable snapshot immediately.
      if (a.sourcePaths[0].endsWith('/music.json')) {
        const delay = new Promise<void>((resolve) => setTimeout(resolve, 300))
        this.musicQueue = this.musicQueue.then(() => delay).then(build)
      } else void build()
    }
    this.schedule()
    this.notify()
  }
  private schedule() {
    clearTimeout(this.timer)
    if (!this.error) this.timer = setTimeout(() => void this.flush(), 500)
  }
  dispose() {
    this.disposed = true
    clearTimeout(this.timer)
    this.notify = () => {}
  }
  async flush(): Promise<boolean> {
    clearTimeout(this.timer)
    if (this.conflict) return false
    if (this.running) return this.running
    if (!this.dirty) return true
    this.error = undefined
    this.saving = true
    this.notify()
    this.running = this.drain()
    return this.running
  }
  private async drain() {
    try {
      while (this.dirty) {
        // Keep the exact entry state even when the first edit beats the autosave timer.
        const snapshot = this.stepStart ?? this.project
        const publication = snapshot === this.project ? this.publication : this.savedPublication
        this.head = await this.save(snapshot, this.head?.headId)
        if (this.stepStart === snapshot) this.stepStart = undefined
        this.savedPublication = publication
        this.notify()
      }
      return true
    } catch (error) {
      this.error = error instanceof Error ? error : Error(String(error))
      clearTimeout(this.timer)
      return false
    } finally {
      this.saving = false
      this.running = undefined
      this.notify()
    }
  }
}
