// Car drawings and paint colours.
export const PAINT = { Blue: '#3f6fd8', Red: '#cf3f4f', Black: '#2b2730', Silver: '#b9bec8', White: '#f6f4f8', Yellow: '#e9c84a', Grey: '#858b97', Green: '#3d8f7c', Purple: '#7a5bb5' };
export const BODIES = { hatch: 'Hatchback', sedan: 'Sedan', suv: 'SUV', mpv: 'MPV', coupe: 'Coupe' };
const SHAPES = {
  sedan: ['M9 67Q7 50 22 47L62 43Q82 21 106 20H140Q162 21 186 43L216 48Q231 51 231 66L227 71H13Z', 'M73 42Q88 27 106 26H121V42ZM127 26H140Q156 27 173 42H127Z', 55, 187, 15, 231, 16],
  hatch: ['M15 67Q10 43 27 25Q33 19 48 19H130Q149 20 174 43L208 49Q223 52 223 66L219 71H19Z', 'M36 41Q39 26 50 25H88V41ZM94 25H129Q144 26 161 41H94Z', 53, 182, 15, 223, 21],
  suv: ['M12 65Q8 34 23 16Q28 11 44 11H138Q156 12 179 37L213 42Q229 45 229 63L225 69H16Z', 'M32 35Q34 18 45 17H88V35ZM94 17H137Q150 18 166 35H94Z', 53, 186, 17, 229, 16],
  mpv: ['M10 66Q8 30 19 14Q23 9 36 9H146Q165 10 194 39L220 45Q232 49 232 64L228 70H14Z', 'M25 35Q26 16 36 15H70V35ZM76 15H116V35H76ZM122 15H145Q159 17 179 35H122Z', 52, 189, 15, 232, 16],
  coupe: ['M9 67Q5 52 24 46L58 41Q92 24 120 23Q147 24 173 44L215 49Q232 53 232 66L228 71H13Z', 'M80 40Q100 29 120 29H124V41H80ZM130 29Q147 31 162 42H130Z', 53, 187, 17, 232, 16],
};
export function drawCar({ bodyType, color }) {
  const [body, glass, a, z, r, front, back] = SHAPES[bodyType] ?? SHAPES.sedan;
  const wheel = x => `<g class="wheel"><circle cx="${x}" cy="70" r="${r}" fill="#302643"/><circle cx="${x}" cy="70" r="${r * .48}" class="hub"/></g>`;
  return `<svg class="car" viewBox="0 0 240 90" aria-hidden="true"><path d="${body}" fill="${PAINT[color] ?? PAINT.Grey}" stroke="#302643" stroke-width="2.4" stroke-linejoin="round"/><path d="${glass}" fill="${color === 'Black' ? '#a79dba' : '#302643'}"/><path d="M${front - 11} 57h5" stroke="#ffd2a7" stroke-width="5" stroke-linecap="round"/><path d="M${back} 57h4" stroke="#cf3f4f" stroke-width="5" stroke-linecap="round"/>${wheel(a)}${wheel(z)}</svg>`;
}
