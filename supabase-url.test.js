import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeSupabaseUrl } from './supabase-url.js'

test('keeps the Supabase project root URL', () => {
  assert.equal(normalizeSupabaseUrl('https://example.supabase.co'), 'https://example.supabase.co')
  assert.equal(normalizeSupabaseUrl('https://example.supabase.co/'), 'https://example.supabase.co')
})

test('removes the REST API suffix copied from the dashboard', () => {
  assert.equal(normalizeSupabaseUrl('https://example.supabase.co/rest/v1'), 'https://example.supabase.co')
  assert.equal(normalizeSupabaseUrl('https://example.supabase.co/rest/v1/'), 'https://example.supabase.co')
  assert.equal(normalizeSupabaseUrl(' https://example.supabase.co/rest/v1/ '), 'https://example.supabase.co')
})

test('rejects unrelated paths instead of constructing broken API URLs', () => {
  assert.throws(() => normalizeSupabaseUrl('https://example.supabase.co/project/ref'), /project URL/)
})
