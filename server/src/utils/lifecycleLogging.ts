import mongoose from 'mongoose'
import { logger, toError } from './logger'

// An uncaught exception leaves the process in an unknown state, so log it and
// exit; `restart: unless-stopped` in docker-compose.prod.yml brings it back.
// A stray rejection is logged but not fatal — it's usually one failed request.
export function registerProcessLogging(): void {
  process.on('unhandledRejection', (reason) => {
    logger.error({ err: toError(reason) }, 'Unhandled promise rejection')
  })
  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'Uncaught exception — exiting')
    process.exit(1)
  })
}

// Atlas M0 occasionally fails over; these make a blip visible in the logs
// instead of showing up only as a burst of 500s.
export function registerMongoLogging(): void {
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'))
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'))
  mongoose.connection.on('error', (err) => logger.error({ err }, 'MongoDB connection error'))
}
