import axios from 'axios'
import { useAuthStore } from '../store/auth'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:8000',
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

const HTML_CONTENT_TYPE = 'text/html'
const HTML_RESPONSE_ERROR = 'The server returned an unexpected response — your changes may not have been saved'

// The API only ever returns JSON. An HTML 200 means something in front of it
// (e.g. CloudFront's SPA error-page fallback) swallowed the request, so treat
// it as a failure instead of letting callers assume the write succeeded.
api.interceptors.response.use((response) => {
  const contentType = String(response.headers['content-type'] ?? '')
  if (contentType.includes(HTML_CONTENT_TYPE)) {
    return Promise.reject(new Error(HTML_RESPONSE_ERROR))
  }
  return response
})
