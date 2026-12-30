// Car drawings and paint colours. The shared shading lives in the hidden <svg> at the top of index.html.
export const PAINT = { Blue: '#3c6df0', Red: '#d8344b', Black: '#2f2b3a', Silver: '#b4bac8', White: '#eceaf3', Yellow: '#f0c43c', Grey: '#7d8496', Green: '#2f9a83', Purple: '#7f58d6' };
export const BODIES = { hatch: 'Hatchback', sedan: 'Sedan', suv: 'SUV', mpv: 'MPV', coupe: 'Coupe' };
// Each shape: body, windows, pillars, rear wheel, front wheel, tail, nose.
const SHAPES = {
  sedan: ['M8 62C7 52 10 46 20 44L46 40C62 28 80 19 108 18.500C136 18 152 25 172 40C192 42 212 45 223 50C231 54 234 60 233 68C233 73 230 76 225 76H16C11 76 8 70 8 62Z', 'M58 40C72 30 88 25.500 108 25C130 24.500 143 29 158 40Z', [[109, 25]], 52, 188, 8, 233],
  hatch: ['M14 64C12 48 16 32 28 24C36 18 56 17 84 17C116 17 136 22 160 40C184 42 204 45 215 51C223 55 226 61 225 68C225 73 222 76 217 76H22C16 76 14 71 14 64Z', 'M34 40C35 31 41 24.500 54 24C68 23.500 76 23.500 86 23.500C112 23.500 128 28 146 40Z', [[91, 23.5]], 54, 181, 14, 225],
  suv: ['M10 62C8 40 13 22 26 14.500C33 11 50 10.500 84 10.500C124 10.500 142 14 166 36C190 38 210 41 221 47C229 52 232 58 231 67C231 73 228 76 223 76H19C13 76 10 70 10 62Z', 'M29 36C30 25 36 18 46 17.500C60 17 72 17 88 17C119 17 134 21 151 36Z', [[54, 17.3], [101, 17.4]], 53, 187, 10, 231],
  mpv: ['M9 64C7 36 10 18 22 11C28 8 44 7.500 90 7.500C132 7.500 152 10 182 36C202 39 218 43 227 50C233 56 234 62 233 68C232 74 230 76 225 76H17C11 76 9 71 9 64Z', 'M22 36C23 23 28 15 37 14.500C56 14 74 14 92 14C126 14 143 17 166 36Z', [[68, 14.3], [119, 15]], 51, 190, 9, 233],
  coupe: ['M7 62C7 53 12 47 24 44L52 39C74 27 94 21 116 21C140 21 156 28 174 41C196 43 214 46 225 52C232 56 235 61 234 68C233 74 230 76 225 76H15C10 76 7 69 7 62Z', 'M76 40C90 31.500 102 27.500 117 27.500C136 27.500 147 32 160 40.500Z', [[124, 27.7]], 52, 189, 7, 234],
};
const spokes = [0, 72, 144, 216, 288].map(a => `<path d="M0 0V-9.500" transform="rotate(${a})"/>`).join('');
export function drawCar({ bodyType, color }) {
  const [body, glass, pillars, a, z, back, front] = SHAPES[bodyType] ?? SHAPES.sedan, paint = PAINT[color] ?? PAINT.Grey, base = bodyType === 'sedan' || bodyType === 'coupe' ? 40 : 37;
  const wheel = x => `<circle cx="${x}" cy="70" r="17.500" fill="#1b1628"/><g transform="translate(${x} 70)"><circle r="15.500" fill="#2a2438"/><circle r="10.800" fill="url(#rim)"/><g class="wheel" stroke="#5c5670" stroke-width="2.600" stroke-linecap="round">${spokes}</g><circle r="2.400" fill="#2a2438"/></g>`;
  return `<svg class="car" viewBox="0 0 240 92" aria-hidden="true"><ellipse cx="120" cy="85" rx="112" ry="5" fill="url(#ground)"/><path d="${body}" fill="${paint}"/><path d="${body}" fill="url(#shade)"/>
    <path d="${glass}" fill="url(#glass)"/><g stroke="${paint}" stroke-width="4">${pillars.map(([x, y]) => `<path d="M${x} ${y}V${base}"/>`).join('')}</g>
    <g fill="none" stroke="#120c22" stroke-opacity=".2" stroke-width="1">${pillars.map(([x]) => `<path d="M${x} ${base + 1}V73"/>`).join('')}</g><path d="M${back + 10} 51C80 46 160 46 ${front - 14} 53" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="1.300" stroke-linecap="round"/>${pillars.map(([x]) => `<path d="M${x - 14} 51.500h8" stroke="#120c22" stroke-opacity=".32" stroke-width="1.800" stroke-linecap="round"/>`).join('')}
    <path d="M${front - 19} 54.500C${front - 12} 55 ${front - 6} 57 ${front - 3} 61H${front - 11}C${front - 16} 61 ${front - 19} 58.500 ${front - 19} 54.500Z" fill="#fff8ec"/><path d="M${back + 1} 53h8.500c2 0 2 6 0 6H${back}Z" fill="#ff4d63"/>${wheel(a)}${wheel(z)}</svg>`;
}
