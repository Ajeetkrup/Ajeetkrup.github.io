varying vec2 v;
uniform vec3 sun;
void main() {
  float r = length(v);
  float height = abs(r - 1.);
  vec2 direction = normalize(sun.xy);
  float facing = max(0., dot(direction, v / max(r,.001)));
  float flare = length(v - direction);
  float scatter = .1 + pow(facing, 2.);
  vec3 sky = vec3(.018,.16,.48) * exp(-height * 6.) * scatter;
  sky += vec3(.07,.36,1.) * (.25 + facing) * exp(-height * 33.);
  sky += vec3(.38,.76,1.) * (.17 + .96 * facing) * exp(-height * 130.);
  sky += vec3(.55,.72,1.) * exp(-flare * 5.);
  sky += vec3(1.,.91,.78) * (exp(-flare * 32.) + 1.6 * exp(-flare * 90.));
  sky *= 1. - smoothstep(1.37,1.65,r);
  gl_FragColor = vec4(sky, max(sky.b,max(sky.r,sky.g)));
}
