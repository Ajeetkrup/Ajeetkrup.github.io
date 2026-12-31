varying vec3 n;
varying vec2 uv0;
uniform sampler2D earth;

// A fixed screen of offset ink dots, like the mountain illustrations.
float screenTone(vec2 p, float shade) {
  vec2 cell = fract(mat2(.8, .6, -.6, .8) * p) - .5;
  float d = length(cell);
  float feather = min(.3, fwidth(d) * .6);
  return 1. - smoothstep(shade - feather, shade + feather, d);
}

void main() {
  vec3 N = normalize(n);
  vec3 ink = vec3(.055,.18,.19);
  vec3 ivory = vec3(1.,.953,.811);
  vec3 coral = vec3(.98,.345,.205);

  // Read the coastline and terrain from the map, then print them in two inks.
  vec3 map = texture2D(earth, uv0).rgb;
  // Dark forests and open water have similar luminance. The blue channel
  // dominates both red and green much more strongly in the deep ocean.
  float coast = dot(map,vec3(.45,.55,-1.));
  float land = smoothstep(-.105,-.079,coast);
  float elevation = smoothstep(.11,.62,map.g);
  float light = dot(N, normalize(vec3(-.6,.72,.48)));
  float shade = 1. - smoothstep(-.72,.58,light);
  float grain = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  float dots = screenTone(N.xy * 58., .09 + shade * .35 + .11 * (1. - elevation));
  vec3 ocean = mix(vec3(.18,.53,.51), ink, .16 + .65 * shade);
  vec3 earthInk = mix(vec3(.46,.71,.61), ivory, .38 + .62 * elevation);
  vec3 col = mix(ocean, earthInk, land);

  // Fine engraved meridians and parallels curve around the sphere.
  vec2 grid = uv0 * vec2(24.,12.);
  vec2 distanceToLine = abs(fract(grid + .5) - .5) / max(fwidth(grid), vec2(.0001));
  float lines = 1. - smoothstep(.18,.85,min(distanceToLine.x,distanceToLine.y));
  col = mix(col, ivory, lines * .32 * (1. - land));
  float edge = 1. - smoothstep(.004,.024,abs(coast + .092));
  col = mix(col,ink,edge * .68);
  col = mix(col,ink,dots * (.26 + .36 * shade));
  col += (grain - .5) * .12;
  col = mix(ink,col,smoothstep(.14,.18,N.z));
  col = mix(col,ivory,.7 * (1. - smoothstep(.008,.025,abs(N.z - .213))));

  // Noida, 28.54 N, 77.39 E. Keep the pin on the rotating surface.
  vec2 offset = (uv0 - vec2(.5 + 77.39/360., .5 + 28.54/180.)) * vec2(5.52,3.14159);
  float r = length(offset);
  float aa = max(.002,fwidth(r) * .5);
  col = mix(col,ink,1. - smoothstep(.058-aa,.058+aa,r));
  col = mix(col,ivory,1. - smoothstep(.047-aa,.047+aa,r));
  col = mix(col,coral,1. - smoothstep(.035-aa,.035+aa,r));
  gl_FragColor = vec4(col,1.);
}
