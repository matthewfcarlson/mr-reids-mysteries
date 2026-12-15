// Cel shading for the 3D style: two flat tones (lit and shade) with a soft edge,
// a gentle sky fill from above and a warm rim. Outline hulls are drawn unlit.
import bevy_pbr::render::forward_io::VertexOutput;

struct Toon {
    color: vec4<f32>,
    // xyz: direction towards the key light. w: unused.
    light: vec4<f32>,
    // x: 1 = unlit (outlines, glowing lights).
    params: vec4<f32>,
}

@group(constants::MATERIAL_BIND_GROUP) @binding(0) var<uniform> toon: Toon;

@fragment
fn fragment(in: VertexOutput) -> @location(0) vec4<f32> {
    if (toon.params.x > 0.5) {
        return toon.color;
    }
    let n = normalize(in.world_normal);
    let l = normalize(toon.light.xyz);
    let ndl = dot(n, l);
    let lit = smoothstep(-0.02, 0.08, ndl);
    let base = toon.color.rgb;
    // Shade tone: a little darker and cooler, never grey.
    let shade = base * vec3<f32>(0.74, 0.74, 0.86);
    var c = mix(shade, base, lit);
    // Soft fill from above so tops read as lit.
    c = c * (0.94 + 0.1 * clamp(n.y, 0.0, 1.0));
    return vec4<f32>(c, toon.color.a);
}
