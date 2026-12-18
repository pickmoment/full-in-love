// This patch only applies to the hash-pinned 11.4.1 compat loader.
export function adapt(source) {
  const start = source.indexOf(
    'if(typeof ENVIRONMENT_IS_PTHREAD==="undefined"||!ENVIRONMENT_IS_PTHREAD){Module.addRunDependency("IDBFS_sync")',
  )
  const end = source.indexOf('return Love.ready', start)
  const dynamicScript = 'eval(UTF8ToString(ptr))'
  if (start < 0 || end < 0 || !source.includes(dynamicScript)) throw new Error('Unknown love.js loader')
  // No origin-wide IDBFS mount, unload handler or dynamic JS bridge.
  return (source.slice(0, start) + source.slice(end))
    .replace(dynamicScript, 'throw Error("JS bridge disabled in M0")')
    .replace('var ENV={}', 'var ENV={HOME:Module.saveHome}')
}
