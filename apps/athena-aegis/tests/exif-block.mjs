// The least a camera writes about when a photo was taken: one EXIF block with one date. For tests.
/** @param when "2025:07:14 15:30:12" @param little the byte order, as both kinds of camera have it */
export function exifBlock(when, { little = true, tag = 0x9003 } = {}) {
  const block = Buffer.alloc(64), short = (value, at) => little ? block.writeUInt16LE(value, at) : block.writeUInt16BE(value, at), long = (value, at) => little ? block.writeUInt32LE(value, at) : block.writeUInt32BE(value, at);
  block.write(little ? "II" : "MM", 0, "latin1"); short(42, 2); long(8, 4);
  short(1, 8); short(0x8769, 10); short(4, 12); long(1, 14); long(26, 18); long(0, 22);
  short(1, 26); short(tag, 28); short(2, 30); long(20, 32); long(44, 36); long(0, 40); block.write(when, 44, "latin1"); return block;
}
/** The same JPEG with that block in it. */
export function withExif(jpeg, when, more) {
  const block = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), exifBlock(when, more)]), head = Buffer.alloc(4); head.writeUInt16BE(0xffe1, 0); head.writeUInt16BE(block.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), head, block, jpeg.subarray(2)]);
}
