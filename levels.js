/**
 * Parses levels.properties format into structured level data.
 * Format: Level N, then 2 lines (Squeeze/Push), each with 3 modes.
 * Mode: label, activeSec, restSec, repeatCount (e.g. "Short,4,3,3x")
 */
export function parseLevels(content) {
  const lines = content.trim().split('\n').map((l) => l.trim()).filter(Boolean);
  const levels = [];
  let i = 0;

  while (i < lines.length) {
    const levelMatch = lines[i].match(/^Level\s+(\d+)$/i);
    if (!levelMatch) {
      i++;
      continue;
    }
    const levelNum = parseInt(levelMatch[1], 10);
    const line1 = lines[i + 1];
    const line2 = lines[i + 2];
    if (!line1 || !line2) break;

    const parseLine = (line) => {
      const colonIdx = line.indexOf(':');
      const lineLabel = line.slice(0, colonIdx).trim();
      const rest = line.slice(colonIdx + 1);
      const modes = [];
      const parts = rest.split(',');
      for (let j = 0; j + 3 < parts.length; j += 4) {
        const modeLabel = parts[j].trim();
        const activeSec = parseInt(parts[j + 1], 10) || 1;
        const restSec = parseInt(parts[j + 2], 10) || 1;
        const repeatStr = parts[j + 3].trim();
        const repeat = parseInt(repeatStr.replace(/x$/i, ''), 10) || 1;
        modes.push({ modeLabel, activeSec, restSec, repeat, lineLabel });
      }
      return modes;
    };

    const modes = [...parseLine(line1), ...parseLine(line2)];
    levels.push({ levelNum, modes });
    i += 3;
  }

  return levels;
}

// Bundled level data - keep in sync with levels.properties
const LEVELS_CONTENT = `Level 1
Squeeze:Short,4,3,3x,Quick,1,1,3x,Long,15,3,3x
Push:Short,4,3,3x,Quick,1,1,3x,Long,15,3,3x
Level 2
Squeeze:Short,4,3,4x,Quick,1,1,4x,Long,15,3,4x
Push:Short,4,3,4x,Quick,1,1,4x,Long,15,3,4x`;

export const LEVELS = parseLevels(LEVELS_CONTENT);

export function getLevelData(levelNum) {
  return LEVELS.find((l) => l.levelNum === levelNum) || LEVELS[0];
}

export function getMaxLevel() {
  return LEVELS.length > 0 ? Math.max(...LEVELS.map((l) => l.levelNum)) : 1;
}
