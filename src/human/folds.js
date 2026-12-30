import { Vector3 } from 'three'

/**
 * Folds in the clothes. Cloth gathers where a body bends: in the groin, behind the knee, at the waist,
 * under a raised arm, slantwise when the trunk turns. How much, the pose says; where, the place of a
 * point on the body at rest. All of it is drawn in the shader, no points are added.
 */
const BENDS = [
  'hipL',
  'hipR',
  'kneeL',
  'kneeR',
  'front',
  'back',
  'left',
  'right',
  'turn',
  'armL',
  'armR',
]
const at = Object.fromEntries(BENDS.map((n, i) => [n, i]))
export const FOLDS = BENDS.length

const clamp = (x) => Math.max(0, Math.min(1, x))
const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const v = new Vector3()
/** How much every joint gathers the cloth, 0 to 1 (`turn` from -1 to 1). */
export function bendsOf({ W, at: place }, out = new Float32Array(FOLDS)) {
  // the chest as the pelvis sees it
  const seen = W.Hips.clone().invert().multiply(W.Spine2)
  const up = v.set(0, 1, 0).applyQuaternion(seen).clone()
  const ahead = v.set(0, 0, 1).applyQuaternion(seen).clone()
  out[at.front] = ease(0.08, 0.6, up.z)
  out[at.back] = ease(0.08, 0.5, -up.z)
  out[at.left] = ease(0.05, 0.4, up.x)
  out[at.right] = ease(0.05, 0.4, -up.x)
  out[at.turn] = Math.max(-1, Math.min(1, ahead.x / 0.55))
  for (const [s, side] of [
    ['L', 'Left'],
    ['R', 'Right'],
  ]) {
    const [T, K, F] = ['UpLeg', 'Leg', 'Foot'].map((n) => place[side + n])
    const thigh = K.clone().sub(T).normalize()
    const down = v.set(0, -1, 0).applyQuaternion(W.Hips)
    out[at[`hip${s}`]] = ease(0.25, 1.5, thigh.angleTo(down))
    out[at[`knee${s}`]] = ease(0.3, 1.7, thigh.angleTo(F.clone().sub(K)))
    const arm = place[`${side}ForeArm`].clone().sub(place[`${side}Arm`]).normalize()
    out[at[`arm${s}`]] = ease(-0.55, 0.75, arm.dot(v.set(0, 1, 0).applyQuaternion(W.Spine2)))
  }
  return out
}

/**
 * `where`: the joints a piece of clothing covers, `amount`: how loose it is, `hang`: folds that are
 * there at rest, `hem`: how much a tight cuff gathers.
 */
export function gathers(shader, uniform, rest, { where, amount = 1, hang = 0, hem = 0 }) {
  const k = rest.leg / 0.7655
  const num = (x) => x.toFixed(4)
  const vec = (...v) => `vec3( ${v.map(num).join(', ')} )`
  const has = (part) => where.includes(part)
  const near = (joint, [x, y, z], r) => {
    const j = rest.at[joint]
    return `near( p, ${vec(j.x + x * k, j.y + y * k, j.z + z * k)}, ${vec(...r.map((v) => v * k))} )`
  }
  const waist = rest.at.Spine.y + 0.03 * k
  /** Adds folds with the strength `a`, only where something of them can be seen. */
  const fold = (a, env, along, [x, y, z]) => `
        a = ( ${a} ) * ( 1. - smoothstep( .3, .95, dot( pixel, ${vec(Math.abs(x), Math.abs(y), Math.abs(z))} ) ) );
        if ( a > .02 ) { a *= ${env}; if ( a > .02 ) h += a * ridge( ${along}, p ); }`
  const both = (f) => ['Left', 'Right'].map((side, i) => f(side, side[0], i ? -1 : 1)).join('')
  const terms = [
    has('hip') &&
      both((side, s, x) =>
        fold(
          `bends[ ${at[`hip${s}`]} ]`,
          near(`${side}UpLeg`, [0.01 * x, -0.015, 0.07], [0.1, 0.06, 0.09]),
          `dot( p, ${vec(-0.42 * x, 0.9, 0.1)} ) * 118.`,
          [50, 106, 12],
        ),
      ),
    has('knee') &&
      both((side, s) =>
        fold(
          `bends[ ${at[`knee${s}`]} ]`,
          near(`${side}Leg`, [0, 0.005, -0.05], [0.09, 0.055, 0.055]),
          'p.y * 150.',
          [0, 150, 0],
        ),
      ),
    has('arm') &&
      both((side, s, x) =>
        fold(
          `.8 * bends[ ${at[`arm${s}`]} ]`,
          `( 1. - smoothstep( ${num(rest.at.LeftArm.x - 0.03 * k)}, ${num(rest.at.LeftArm.x + 0.01 * k)}, abs( p.x ) ) ) * ${near(`${side}Arm`, [-0.05 * x, -0.085, 0.02], [0.055, 0.085, 0.1])}`,
          `dot( p, ${vec(0.75 * x, 0.66, 0)} ) * 105.`,
          [79, 69, 0],
        ),
      ),
    has('waist') &&
      `
        float up = p.y - ${num(waist)};
        float ahead = smoothstep( - .02, .05, p.z - ${num(rest.at.Spine.z)} );
        // not on the sleeves
        float trunk = 1. - smoothstep( ${num(rest.at.LeftArm.x - 0.02 * k)}, ${num(rest.at.LeftArm.x + 0.015 * k)}, abs( p.x ) );
        float girdle = trunk * exp( - up * up / ${num((0.085 * k) ** 2)} );
        ${fold(`bends[ ${at.front} ] * ahead + bends[ ${at.back} ] * ( 1. - ahead )`, 'girdle', 'p.y * 92. + abs( p.x ) * 9.', [9, 92, 0])}
        ${fold(`bends[ ${at.left} ] * smoothstep( .02, .1, p.x ) + bends[ ${at.right} ] * smoothstep( .02, .1, - p.x )`, 'girdle', 'p.y * 78. - abs( p.x ) * 14.', [14, 78, 0])}
        ${fold(
          `.8 * abs( bends[ ${at.turn} ] )`,
          `trunk * exp( - ( up - .06 ) * ( up - .06 ) / ${num((0.15 * k) ** 2)} )`,
          `( p.y * .8 + sign( bends[ ${at.turn} ] ) * p.x * ( ahead * 2. - 1. ) * .62 ) * 74.`,
          [46, 59, 170],
        )}`,
    hang &&
      `
        float around = atan( p.x, p.z - ${num(rest.at.Spine.z)} );
        h += ${num(hang)} * smoothstep( ${num(rest.at.Spine2.y + 0.02)}, ${num(rest.at.Spine.y - 0.04 * k)}, p.y )
          * ( .5 + .5 * sin( around * 9. + 1.3 * sin( p.y * 14. ) + 2. * sin( around * 2. ) ) );`,
    hem && `if ( vHem < .4 ) h += ${num(hem)} * exp( - vHem * 9. ) * ridge( p.y * 170., p );`,
  ]
  shader.uniforms.bends = uniform
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;')
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vRest;
      uniform float bends[ ${FOLDS} ];
      // round ridges with tight valleys between them; no two are alike
      float ridge( float x, vec3 p ) {
        x += .9 * sin( p.x * 23. + p.z * 31. ) + .7 * sin( p.y * 37. - p.x * 19. + p.z * 11. );
        float s = sin( x );
        return pow( s * s + .02, .32 ) * ( .72 + .28 * sin( x * .41 + p.x * 29. ) );
      }
      float near( vec3 p, vec3 c, vec3 r ) {
        p = ( p - c ) / r;
        float d = dot( p, p );
        return d > 4. ? 0. : exp( - d );
      }
      float clothAt( vec3 p, vec3 pixel, float fine ) {
        float h = 0., a;
        ${terms.filter(Boolean).join('')}
        return h * ${num(0.0032 * amount)} * fine;
      }`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      {
        // folds finer than the picture would only flicker
        vec3 pixel = fwidth( vRest );
        float fine = 1. - smoothstep( .0028, .009, length( pixel ) );
        float lift = fine > 0. ? clothAt( vRest, pixel, fine ) : 0.;
        vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition );
        vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx );
        float det = dot( sx, r1 ) * faceDirection;
        vec3 slope = sign( det ) * ( dFdx( lift ) * r1 + dFdy( lift ) * r2 );
        normal = normalize( abs( det ) * normal - slope );
      }`,
    )
}
