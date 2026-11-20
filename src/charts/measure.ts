import type { SkFont } from 'react-native-skia';

/**
 * How far a label draws from where it starts: the right edge of its glyphs. The font's advance-based width falls
 * short of that on iOS, so right-aligned values were cut off at the chart's edge.
 */
export function textWidth(font: SkFont, text: string): number {
  const bounds = font.measureText(text);
  return bounds.x + bounds.width;
}
