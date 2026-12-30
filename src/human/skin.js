import { Matrix4, Quaternion, ShaderChunk, Skeleton, Vector3 } from 'three'

/**
 * How the skin follows the bones. The usual way mixes the matrices of the bones and squeezes a wrist
 * that turns like the paper of a sweet. Here the turns are mixed as turns, around a point worked out
 * for every piece of skin (scripts/people/smooth.py, after Le and Hodgins 2016), so arms, knees and
 * hips keep their volume. The same sum is done for the points that watch the floor (floor.js).
 */
const TURN = `
	vec3 boneTurn( const in vec4 q, const in vec3 v ) {
		return v + 2. * cross( q.xyz, cross( q.xyz, v ) + q.w * v );
	}`
ShaderChunk.skinning_pars_vertex = ShaderChunk.skinning_pars_vertex.replace(
  '#ifdef USE_SKINNING',
  `#ifdef USE_SKINNING
	attribute vec3 pivot;
${TURN}
`,
)
ShaderChunk.skinbase_vertex += `
#ifdef USE_SKINNING
	vec4 turned = normalize( skinWeight.x * boneMatX[0] + skinWeight.y * boneMatY[0] + skinWeight.z * boneMatZ[0] + skinWeight.w * boneMatW[0] );
	vec3 pivotAt = skinWeight.x * ( boneTurn( boneMatX[0], pivot ) + boneMatX[1].xyz )
		+ skinWeight.y * ( boneTurn( boneMatY[0], pivot ) + boneMatY[1].xyz )
		+ skinWeight.z * ( boneTurn( boneMatZ[0], pivot ) + boneMatZ[1].xyz )
		+ skinWeight.w * ( boneTurn( boneMatW[0], pivot ) + boneMatW[1].xyz );
#endif
`
ShaderChunk.skinnormal_vertex = `
#ifdef USE_SKINNING
	objectNormal = mat3( bindMatrixInverse ) * boneTurn( turned, objectNormal );
#endif
`
ShaderChunk.skinning_vertex = `
#ifdef USE_SKINNING
	transformed = ( bindMatrixInverse * vec4( boneTurn( turned, transformed - pivot ) + pivotAt, 1. ) ).xyz;
#endif
`

/** The same for shaders of our own: \`bones\` is the texture of a \`TurnSkeleton\`. */
export const SKIN_GLSL = `${TURN}
	void bones2( float i, out vec4 q, out vec3 t ) {
		int w = textureSize( bones, 0 ).x, j = int( i + .5 ) * 4;
		q = texelFetch( bones, ivec2( j % w, j / w ), 0 );
		t = texelFetch( bones, ivec2( j % w + 1, j / w ), 0 ).xyz;
	}
	/** Moves \`p\` and turns \`n\` with four bones. */
	void follow( vec4 bone, vec4 pull, vec3 pivot, inout vec3 p, inout vec3 n ) {
		vec4 sum = vec4( 0. ), q; vec3 to = vec3( 0. ), t;
		for ( int k = 0; k < 4; k ++ ) {
			bones2( bone[ k ], q, t );
			sum += q * pull[ k ];
			to += ( boneTurn( q, pivot ) + t ) * pull[ k ];
		}
		sum = normalize( sum );
		p = boneTurn( sum, p - pivot ) + to;
		n = boneTurn( sum, n );
	}`

const m = new Matrix4()
const at = new Vector3()
const q = new Quaternion()
const size = new Vector3()
/** Gives the shader the turn and the shift of every bone instead of its matrix. */
export class TurnSkeleton extends Skeleton {
  constructor(bones) {
    super(bones)
    this.up = bones.map((b) => bones.indexOf(b.parent))
  }
  update() {
    const out = this.boneMatrices
    this.bones.forEach((b, i) => {
      m.multiplyMatrices(b.matrixWorld, this.boneInverses[i]).decompose(at, q, size)
      const o = i * 16
      const u = this.up[i] * 16
      // q and -q are the same turn; next to its parent a bone always takes the nearer one
      const s =
        u >= 0 && q.x * out[u] + q.y * out[u + 1] + q.z * out[u + 2] + q.w * out[u + 3] < 0 ? -1 : 1
      out[o] = q.x * s
      out[o + 1] = q.y * s
      out[o + 2] = q.z * s
      out[o + 3] = q.w * s
      out[o + 4] = at.x
      out[o + 5] = at.y
      out[o + 6] = at.z
    })
    if (this.boneTexture) this.boneTexture.needsUpdate = true
  }
}
