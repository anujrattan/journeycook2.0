#!/usr/bin/env node
/**
 * Turns a Google Takeout export of the JourneyCook Business Profile into
 * public/reviews-snapshot.json, which the site shows until the live reviews API is set up.
 *
 *   1. takeout.google.com → select only "Google Business Profile" → export, then unzip.
 *   2. node scripts/import-reviews.mjs path/to/Takeout
 *
 * It reads every JSON file under the folder, keeps reviews of 4 or 5 stars with a real comment,
 * and writes the best 50 (five stars first, newest first).
 */
import { readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const STARS = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }
const MAX = 50
const MIN_LENGTH = 40

async function jsonFiles(path) {
  const info = await stat(path)
  if (info.isFile()) return path.endsWith('.json') ? [path] : []
  const entries = await readdir(path)
  const nested = await Promise.all(entries.map((entry) => jsonFiles(join(path, entry))))
  return nested.flat()
}

/** Finds Business Profile review objects anywhere in a parsed JSON tree. */
function collect(node, found) {
  if (Array.isArray(node)) node.forEach((item) => collect(item, found))
  else if (node && typeof node === 'object') {
    if (typeof node.starRating === 'string' && node.reviewer) found.push(node)
    else Object.values(node).forEach((value) => collect(value, found))
  }
  return found
}

function cleanComment(text) {
  const translated = text.match(/\(Translated by Google\)\s*([\s\S]*?)\s*\(Original\)/)
  return (translated ? translated[1] : text).trim()
}

const source = process.argv[2]
if (!source) {
  console.error('Usage: node scripts/import-reviews.mjs <Takeout folder or reviews JSON file>')
  process.exit(1)
}

const raw = []
for (const file of await jsonFiles(source)) {
  try {
    collect(JSON.parse(await readFile(file, 'utf8')), raw)
  } catch {
    // Not JSON we understand; skip it.
  }
}

const seen = new Set()
const all = raw
  .filter((review) => {
    const key = review.reviewId ?? review.name ?? `${review.reviewer?.displayName}-${review.createTime}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  .map((review) => ({
    id: review.reviewId ?? review.name ?? `${review.reviewer?.displayName}-${review.createTime}`,
    author: review.reviewer?.isAnonymous ? 'A Google user' : (review.reviewer?.displayName ?? 'A Google user'),
    authorUrl: null,
    photo: review.reviewer?.profilePhotoUrl ?? null,
    rating: STARS[review.starRating] ?? null,
    when: null,
    publishTime: review.createTime ?? review.updateTime ?? null,
    text: cleanComment(review.comment ?? ''),
    url: null,
  }))

if (all.length === 0) {
  console.error('No Business Profile reviews found under', source)
  process.exit(1)
}

const rated = all.filter((review) => review.rating !== null)
const rating = Math.round((rated.reduce((sum, review) => sum + review.rating, 0) / rated.length) * 10) / 10
const top = all
  .filter((review) => (review.rating ?? 0) >= 4 && review.text.length >= MIN_LENGTH)
  .sort((a, b) => b.rating - a.rating || (b.publishTime ?? '').localeCompare(a.publishTime ?? ''))
  .slice(0, MAX)

const out = {
  source: 'snapshot',
  rating,
  count: all.length,
  mapsUrl: 'https://www.google.com/maps?cid=17212464824373508640',
  writeReviewUrl: null,
  exportedAt: new Date().toISOString(),
  reviews: top,
}

await writeFile(new URL('../public/reviews-snapshot.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`)
console.log(`Wrote ${top.length} of ${all.length} reviews (rating ${rating}) to public/reviews-snapshot.json`)
