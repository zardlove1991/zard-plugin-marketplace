export function parseArgs(argv, { booleans = new Set(), known } = {}) {
  // pnpm 通过 `script -- args` 传参时会把 `--` 原样传给脚本
  const input = argv[0] === '--' ? argv.slice(1) : argv
  const positionals = []
  const options = {}
  for (let i = 0; i < input.length; i += 1) {
    const token = input[i]
    if (token === '--') {
      positionals.push(...input.slice(i + 1))
      break
    }
    if (!token.startsWith('--')) {
      positionals.push(token)
      continue
    }
    const body = token.slice(2)
    const equals = body.indexOf('=')
    // 拼错的选项若被忽略，命令会带着默认值正常退出，所以直接报错
    if (known && !known.has(equals === -1 ? body : body.slice(0, equals)))
      throw new Error(`未知选项 --${equals === -1 ? body : body.slice(0, equals)}`)
    if (equals !== -1) {
      const key = body.slice(0, equals)
      const value = body.slice(equals + 1)
      if (booleans.has(key))
        options[key] = value !== 'false'
      else
        options[key] = value
      continue
    }
    if (booleans.has(body)) {
      options[body] = true
      continue
    }
    const next = input[i + 1]
    if (next === undefined || (next.startsWith('--') && !/^--?\d/.test(next)))
      throw new Error(`参数 --${body} 需要一个值`)
    options[body] = next
    i += 1
  }
  return { positionals, options }
}

export function numberOption(value, label) {
  if (value === undefined)
    return undefined
  const number = Number(value)
  if (!Number.isFinite(number))
    throw new TypeError(`${label} 必须是数字，收到 ${value}`)
  return number
}