// Encode plain editor data as Lua 5.1 literals. JSON's \u escapes are not valid Lua.
export function luaValue(value: unknown, depth = 0): string {
  if (value === null) return 'nil'
  if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)))
    return String(value)
  if (typeof value === 'string')
    return (
      '"' +
      value.replace(/[\x00-\x1f"\\\x7f]/g, (c) =>
        c === '"' || c === '\\' ? '\\' + c : '\\' + String(c.charCodeAt(0)).padStart(3, '0'),
      ) +
      '"'
    )
  if (value && typeof value === 'object') {
    const parts = Array.isArray(value)
      ? value.map((item) => luaValue(item, depth + 1))
      : Object.entries(value)
          .filter(([, v]) => v !== undefined)
          .map(([key, v]) => '[' + luaValue(key) + '] = ' + luaValue(v, depth + 1))
    const inline = parts.join(', ')
    if (inline.length <= 90 && !inline.includes('\n')) return '{' + inline + '}'
    const indent = '  '.repeat(depth)
    return '{\n' + parts.map((part) => indent + '  ' + part + ',').join('\n') + '\n' + indent + '}'
  }
  throw Error('Lua로 저장할 수 없는 값입니다.')
}
