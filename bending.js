// Approximate the primary image of the far disk in camera space.
// Preserve depth so the foreground disk and orbiters still occlude one another.
export const bend = `
  vec3 bendLight(vec3 p) {
    vec3 v = (modelViewMatrix * vec4(p,1.)).xyz;
    vec3 offset = mat3(modelViewMatrix) * p;
    float farSide = max(-offset.z, 0.);
    float b = length(offset.xy);
    float lens = sqrt(b*b + 2.55*farSide);
    float shift = (lens-b)*0.5 * smoothstep(0.,0.65,farSide);
    v.xy += offset.xy * shift / max(b,0.001);
    return v;
  }
`;
