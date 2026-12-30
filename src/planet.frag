varying vec3 n;
varying vec2 uv0;
uniform sampler2D earth, night, clouds;
uniform float clock;
uniform vec3 sun;

void main() {
  vec3 N = normalize(n);
  float rim = 1. - clamp(N.z, 0., 1.);
  float light = dot(N, sun);
  float day = smoothstep(-.22, .36, light);
  float facing = max(dot(N.xy, normalize(sun.xy)), 0.);

  vec3 albedo = texture2D(earth, uv0).rgb;
  float land = smoothstep(-.09, .04, albedo.g - albedo.b);
  vec3 ocean = vec3(.006,.069,.23) + albedo.b * vec3(.01,.10,.24);
  vec3 surface = mix(ocean, vec3(.28,.38,.50) * pow(albedo.g, .63), land);
  float cover = texture2D(clouds, uv0 + vec2(clock * .00024, 0.)).a;
  float strands = texture2D(clouds, fract(uv0 * vec2(6., 5.))).a;
  cover = pow(cover, .82) * (.69 + strands * .52);
  vec3 terrain = mix(surface, vec3(.76,.87,1.), cover);

  vec3 col = vec3(.008,.016,.043) + terrain * (.085 + 1.14 * day);
  col += land * vec3(.018,.023,.039) * (1. - day);
  col += vec3(.007,.04,.12) * smoothstep(-.75, .2, light);
  // Keep the individual city lights sharp, with a softer bloom from the mip chain.
  float lamps = texture2D(night, uv0, -.85).r;
  float bloom = texture2D(night, uv0, 2.).r;
  vec3 lit = mix(vec3(1.,.51,.14), vec3(1.,.84,.55), lamps);
  col += (lit * pow(lamps, .99) * 1.84 + vec3(.4,.17,.036) * bloom) *
    (1. - .59 * cover) * smoothstep(.04,.24,N.z) * (1. - smoothstep(-.35,.08,light));

  // Scattered daylight and a narrow rim along the night side.
  col += vec3(.048,.34,.84) * (pow(rim,3.) * (.16 + facing * 1.25) + pow(rim,10.) * (.37 + facing));
  col += vec3(.42,.82,1.) * (.19 + facing * .94) * pow(rim,17.);
  col += vec3(.68,.77,1.) * pow(facing,12.) * pow(rim,5.);
  gl_FragColor = vec4(col, 1.);
}
