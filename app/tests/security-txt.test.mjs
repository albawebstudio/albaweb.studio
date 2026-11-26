import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const securityTxtPath = join(appRoot, 'public/.well-known/security.txt')

function parseSecurityTxt(raw) {
  const fields = new Map()
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) {
      continue
    }
    const colon = trimmed.indexOf(':')
    assert.ok(colon > 0, `invalid line: ${trimmed}`)
    const name = trimmed.slice(0, colon)
    const value = trimmed.slice(colon + 1).trim()
    if (!fields.has(name)) {
      fields.set(name, [])
    }
    fields.get(name).push(value)
  }
  return fields
}

describe('security.txt (RFC 9116)', () => {
  it('is published at /.well-known/security.txt', () => {
    const raw = readFileSync(securityTxtPath, 'utf8')
    assert.ok(raw.length > 0)
    const fields = parseSecurityTxt(raw)

    const contacts = fields.get('Contact')
    assert.ok(contacts?.length, 'Contact is required')
    assert.ok(
      contacts.some((c) => c.startsWith('mailto:support@albawebstudio.com')),
      'security reports should reach support@albawebstudio.com',
    )

    const expires = fields.get('Expires')?.[0]
    assert.ok(expires, 'Expires is required')
    const expiresAt = new Date(expires)
    assert.ok(!Number.isNaN(expiresAt.getTime()), 'Expires must be a valid date')
    assert.ok(expiresAt > new Date(), 'Expires must be in the future — update public/.well-known/security.txt')

    const canonical = fields.get('Canonical')?.[0]
    assert.equal(canonical, 'https://albawebstudio.com/.well-known/security.txt')
  })

  it('redirects /security.txt to the canonical well-known path', () => {
    const redirects = readFileSync(join(appRoot, 'public/_redirects'), 'utf8')
    assert.match(
      redirects,
      /^\/security\.txt\s+\/\.well-known\/security\.txt\s+301/m,
      'top-level security.txt must redirect per RFC 9116',
    )
  })
})