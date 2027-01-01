const encoder = new TextEncoder();

const NON_ASCII = /[\u0080-\uFFFF]/;

export const getUtf8ByteLength = (value: string): number =>
  NON_ASCII.test(value) ? encoder.encode(value).byteLength : value.length;
