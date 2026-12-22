// Local sources and tests use public/. Production references a content hash.
export const media = typeof __CAMPUS_MEDIA__ === 'string' ? __CAMPUS_MEDIA__ : ''
