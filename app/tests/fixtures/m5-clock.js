// Loaded in a Blob Worker by the M5 performance harness before the static worker.
const importOriginal = self.importScripts.bind(self)
self.importScripts = (...urls) => {
  importOriginal(...urls)
  const factory = self.Love
  if (!factory) return
  self.Love = (options) => {
    const post = options.postMainLoop
    let frame = 0
    let batch = []
    self.addEventListener('message', ({ data }) => {
      if (data.type !== 'M5ResizeCanvas') return
      options.canvas.width = data.width
      options.canvas.height = data.height
    })
    options.postMainLoop = function (...args) {
      const before = performance.now()
      const result = post.apply(this, args)
      const after = performance.now()
      frame++
      if (frame <= 721) {
        batch.push({ frame, before, after })
        if (frame % 30 === 0 || frame === 721) {
          self.postMessage({ type: 'M5Clock', batch })
          batch = []
        }
      }
      return result
    }
    return factory(options)
  }
}
