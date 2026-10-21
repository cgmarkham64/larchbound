/**
 * Minimal WOFF 1.0 → TrueType/OpenType decoder (https://www.w3.org/TR/WOFF/).
 *
 * resvg only reads raw sfnt fonts, and @fontsource ships WOFF/WOFF2. WOFF 1 is
 * the original sfnt with each table optionally zlib-compressed, so unwrapping
 * it is just: inflate each table and rebuild the sfnt header + directory.
 */

import { inflateSync } from 'node:zlib'

const WOFF_SIGNATURE = 0x774f4646 // 'wOFF'
const WOFF_HEADER_SIZE = 44
const WOFF_DIR_ENTRY_SIZE = 20
const SFNT_HEADER_SIZE = 12
const SFNT_DIR_ENTRY_SIZE = 16

interface WoffTable {
  tag: number
  checksum: number
  data: Buffer
}

const pad4 = (n: number) => (n + 3) & ~3

function readTables(woff: Buffer, numTables: number): WoffTable[] {
  return Array.from({ length: numTables }, (_, i) => {
    const at = WOFF_HEADER_SIZE + i * WOFF_DIR_ENTRY_SIZE
    const offset = woff.readUInt32BE(at + 4)
    const compLength = woff.readUInt32BE(at + 8)
    const origLength = woff.readUInt32BE(at + 12)
    const raw = woff.subarray(offset, offset + compLength)
    return {
      tag: woff.readUInt32BE(at),
      checksum: woff.readUInt32BE(at + 16),
      data: compLength < origLength ? inflateSync(raw) : raw,
    }
  })
}

function sfntHeader(flavor: number, numTables: number): Buffer {
  const entrySelector = Math.floor(Math.log2(numTables))
  const searchRange = 2 ** entrySelector * SFNT_DIR_ENTRY_SIZE
  const header = Buffer.alloc(SFNT_HEADER_SIZE)
  header.writeUInt32BE(flavor, 0)
  header.writeUInt16BE(numTables, 4)
  header.writeUInt16BE(searchRange, 6)
  header.writeUInt16BE(entrySelector, 8)
  header.writeUInt16BE(numTables * SFNT_DIR_ENTRY_SIZE - searchRange, 10)
  return header
}

export function woffToTtf(woff: Buffer): Buffer {
  if (woff.readUInt32BE(0) !== WOFF_SIGNATURE) throw new Error('Not a WOFF 1.0 font')
  const numTables = woff.readUInt16BE(12)
  const tables = readTables(woff, numTables)

  const directory = Buffer.alloc(numTables * SFNT_DIR_ENTRY_SIZE)
  let offset = SFNT_HEADER_SIZE + directory.length
  tables.forEach((table, i) => {
    const at = i * SFNT_DIR_ENTRY_SIZE
    directory.writeUInt32BE(table.tag, at)
    directory.writeUInt32BE(table.checksum, at + 4)
    directory.writeUInt32BE(offset, at + 8)
    directory.writeUInt32BE(table.data.length, at + 12)
    offset += pad4(table.data.length)
  })

  const body = tables.map((t) => Buffer.concat([t.data, Buffer.alloc(pad4(t.data.length) - t.data.length)]))
  return Buffer.concat([sfntHeader(woff.readUInt32BE(4), numTables), directory, ...body])
}
