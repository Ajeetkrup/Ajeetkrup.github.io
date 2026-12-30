varying vec3 n;
varying vec2 uv0;
void main() {
  n = normalMatrix * normal;
  uv0 = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
