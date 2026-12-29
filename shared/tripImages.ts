/** Where itinerary pictures are kept. Apart from trip documents, which stay behind a sign-in. */

export const TRIP_IMAGE_BUCKET = 'journeycook-files'
export const TRIP_IMAGE_LIMIT = 4 * 1024 * 1024
export const TRIP_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function tripImagePath(id: string): string {
  return `${TRIP_IMAGE_BUCKET}/trip-images/${id}`
}
