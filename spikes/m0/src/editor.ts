// The textarea owns selection, IME and undo. The two pre elements follow its scroll.
export function setupEditor(source: HTMLTextAreaElement, onEdit: () => void) {
  const colors = document.querySelector('#colors')!
  const gutter = document.querySelector('#gutter')!
  const position = document.querySelector('#position')!
  const pattern =
    /--[^\n]*|\[\[[\s\S]*?\]\]|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\b(?:and|break|do|else|elseif|end|false|for|function|if|in|local|nil|not|or|repeat|return|then|true|until|while)\b|\b\d+(?:\.\d+)?|\b[a-zA-Z_]\w*(?=\s*\()/g
  function sync() {
    colors.scrollTop = gutter.scrollTop = source.scrollTop
    colors.scrollLeft = source.scrollLeft
  }
  function cursor() {
    const lines = source.value.slice(0, source.selectionStart).split('\n')
    position.textContent = `Ln ${lines.length}, Col ${lines.at(-1)!.length + 1}`
  }
  function highlight() {
    const code = source.value
    const fragment = document.createDocumentFragment()
    let start = 0
    for (const match of code.matchAll(pattern)) {
      fragment.append(code.slice(start, match.index))
      const span = document.createElement('span')
      const token = match[0]
      span.className = token.startsWith('--')
        ? 'comment'
        : /^['"\[]/.test(token)
          ? 'str'
          : /^\d/.test(token)
            ? 'num'
            : /^\s*\(/.test(code.slice(match.index + token.length))
              ? 'func'
              : 'word'
      span.textContent = token
      fragment.append(span)
      start = match.index + token.length
    }
    fragment.append(code.slice(start) + '\n')
    colors.replaceChildren(fragment)
    gutter.textContent = code
      .split('\n')
      .map((_, index) => index + 1)
      .join('\n')
    sync()
    cursor()
  }
  source.oninput = () => {
    highlight()
    onEdit()
  }
  source.onscroll = sync
  source.addEventListener('selectionchange', cursor)
  highlight()
}
