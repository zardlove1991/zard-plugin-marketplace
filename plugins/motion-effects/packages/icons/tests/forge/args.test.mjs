import { describe, expect, it } from 'vitest'
import { parseArgs } from '../../scripts/forge/args.mjs'

const KNOWN = new Set(['name', 'recipe', 'duration'])

describe('parseArgs', () => {
  it('accepts the leading -- forwarded by pnpm', () => {
    expect(parseArgs(['--', '--name', 'a'], { known: KNOWN })).toEqual({ positionals: [], options: { name: 'a' } })
  })

  it('accepts known options written with = and negative number values', () => {
    expect(parseArgs(['--name=a', '--duration', '-5'], { known: KNOWN })).toEqual({
      positionals: [],
      options: { name: 'a', duration: '-5' },
    })
  })

  it('rejects unknown options instead of silently dropping them', () => {
    // 拼错的选项若被忽略，命令会带着默认值正常退出
    expect(() => parseArgs(['x.svg', '--durations', '0.5'], { known: KNOWN })).toThrow(/--durations/)
    expect(() => parseArgs(['--instal'], { known: KNOWN, booleans: new Set(['install']) })).toThrow(/--instal/)
    expect(() => parseArgs(['--noaudit'], { known: KNOWN, booleans: new Set(['no-audit']) })).toThrow(/--noaudit/)
  })
})
