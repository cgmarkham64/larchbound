// CloudFront Function (runtime cloudfront-js-2.0), viewer-request event on the
// distribution's DEFAULT (S3) behavior only — never attach it to /api/*.
//
// Serves index.html for client-side routes (/plan, /map, /trips/...) so TanStack
// Router can handle them. Replaces the distribution-wide 403/404 → /index.html
// custom error responses, which also disguised API errors as 200 HTML.
// Requests whose last path segment has a file extension (JS, CSS, images)
// pass through untouched, so a missing asset still returns a real error.

var SPA_SHELL = '/index.html'

function handler(event) {
  var request = event.request
  var uri = request.uri
  var lastSegment = uri.substring(uri.lastIndexOf('/') + 1)

  if (lastSegment.indexOf('.') === -1) {
    request.uri = SPA_SHELL
  }

  return request
}
