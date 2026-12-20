export type VideoByteRange = {start:number; end:number};

export function videoByteRange(header: string, size: number): VideoByteRange | null {
  const match = /^bytes=(\d{0,16})-(\d{0,16})$/i.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const first = match[1] ? Number(match[1]) : null;
  const last = match[2] ? Number(match[2]) : null;
  if ((first !== null && !Number.isSafeInteger(first)) || (last !== null && !Number.isSafeInteger(last))) return null;
  if (first === null) return last && last > 0 ? {start:Math.max(0,size-last),end:size-1} : null;
  if (first >= size || (last !== null && last < first)) return null;
  return {start:first,end:last === null ? size-1 : Math.min(size-1,last)};
}
