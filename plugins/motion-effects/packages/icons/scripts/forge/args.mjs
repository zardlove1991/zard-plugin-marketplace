export function parseArgs(argv, { booleans = new Set() } = {}) {
  const positionals = []
  const options = {}
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--') {
      positionals.push(...argv.slice(i + 1))
      break
    }
    if (!token.startsWith('--')) {
      positionals.push(token)
      continue
    }
    const body = token.slice(2)
    const equals = body.indexOf('=')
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
    const next = argv[i + 1]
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