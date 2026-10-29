import { MongoMemoryServer } from 'mongodb-memory-server-core'
import type { TestProject } from 'vitest/node'
import { MONGO_VERSION } from './mongoVersion'

declare module 'vitest' {
  export interface ProvidedContext {
    mongoUri: string
  }
}

// One in-memory mongod for the whole run; each test file that needs it gets
// its own database (see setupTestDb), so files can run in parallel.
export default async function setup(project: TestProject) {
  const mongod = await MongoMemoryServer.create({ binary: { version: MONGO_VERSION } })
  project.provide('mongoUri', mongod.getUri())
  return async () => {
    await mongod.stop()
  }
}
