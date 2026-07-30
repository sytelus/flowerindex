export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, amount) {
  return a + (b - a) * amount;
}

export function truncate(value, length) {
  const text = String(value || '');
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

export function cap(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

export function hashStr(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
  return function random() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexToRgb(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!match) return { r: 170, g: 120, b: 150 };
  const value = Number.parseInt(match[1], 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function rgbToHex(red, green, blue) {
  function channel(value) {
    const rounded = clamp(Math.round(value), 0, 255);
    return `${rounded < 16 ? '0' : ''}${rounded.toString(16)}`;
  }
  return `#${channel(red)}${channel(green)}${channel(blue)}`;
}

export function shade(hex, amount) {
  const color = hexToRgb(hex);
  if (amount >= 0) {
    return rgbToHex(
      color.r + (255 - color.r) * amount,
      color.g + (255 - color.g) * amount,
      color.b + (255 - color.b) * amount,
    );
  }
  return rgbToHex(color.r * (1 + amount), color.g * (1 + amount), color.b * (1 + amount));
}

export function withAlpha(hex, alpha) {
  const color = hexToRgb(hex);
  return `rgba(${color.r},${color.g},${color.b},${alpha})`;
}

export function getPath(object, path) {
  const keys = path.split('.');
  let value = object;
  for (const key of keys) {
    if (value === null || value === undefined) return undefined;
    value = value[key];
  }
  return value;
}

export function setPath(object, path, value) {
  const keys = path.split('.');
  let target = object;
  for (let index = 0; index < keys.length - 1; index += 1) {
    if (target[keys[index]] === null || target[keys[index]] === undefined) target[keys[index]] = {};
    target = target[keys[index]];
  }
  target[keys.at(-1)] = value;
}

export function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}
