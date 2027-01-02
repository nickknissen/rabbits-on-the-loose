import * as T from './three.module.min.js';

// Flat two-tone light and ink outlines, as in an animated film.
const enabled = {value:0};

// Every Lambert material in the game shares this switch, so changing style compiles nothing.
T.MeshLambertMaterial.prototype.onBeforeCompile = function(shader) {
  shader.uniforms.cel = enabled;
  shader.fragmentShader = 'uniform float cel;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if (cel > .5) {
      const vec3 grey = vec3(.2126,.7152,.0722);
      float ink = max(.0001,dot(diffuseColor.rgb,grey));
      float direct = dot(reflectedLight.directDiffuse,grey)/ink;
      float sky = dot(reflectedLight.indirectDiffuse,grey)/ink;
      vec3 shade = vec3(.6,.6,.84)*(.7+.6*sky);
      vec3 vivid = max(vec3(0.),mix(vec3(ink),diffuseColor.rgb,1.16));
      outgoingLight = vivid*mix(shade,vec3(1.06,1.04,1.),smoothstep(.13,.17,direct))+totalEmissiveRadiance;
    }
    #include <opaque_fragment>`);
};

export function setCel(on) {
  enabled.value = on ? 1 : 0;
}

// The trimmed Three.js bundle omits the BackSide constant (1).
const ink = new T.MeshBasicMaterial({color:0x1d1a2e,side:1});
// Grow the back faces by a width that stays even on screen, whatever the piece's own scale.
ink.onBeforeCompile = shader => {
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',`
    mat4 pose = modelViewMatrix;
    #ifdef USE_INSTANCING
      pose = pose*instanceMatrix;
    #endif
    vec4 mvPosition = pose*vec4(transformed,1.);
    float width = clamp(-mvPosition.z*.0019,.0022,.045)*2.;
    for (int i=0; i<3; i++) {
      float size = length(pose[i].xyz);
      if (size > .00001) mvPosition.xyz += pose[i].xyz/size*position[i]*width;
    }
    gl_Position = projectionMatrix*mvPosition;`);
};

const outlined = [];

// Only the shared unit shapes, centred on their own origin, grow evenly in every direction.
function centred(geometry) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const {min,max} = geometry.boundingBox;
  return ['x','y','z'].every(axis => min[axis]>-.56 && max[axis]<.56 && max[axis]-min[axis]>.8);
}

function smallest(mesh) {
  let size = 0;
  const m = mesh.instanceMatrix.array;
  for (let i=0; i<m.length; i+=16)
    size = Math.max(size,Math.hypot(m[i],m[i+1],m[i+2]),Math.hypot(m[i+4],m[i+5],m[i+6]));
  return size;
}

// The lines of something `moving` stay on wherever it goes.
export function outline(root, moving = false) {
  const meshes = [];
  root.traverse(mesh => {
    if (!mesh.isMesh || mesh.name === 'ink' || !mesh.material.isMeshLambertMaterial) return;
    if (mesh.material.transparent || !centred(mesh.geometry)) return;
    // Lines around grass and gravel would only be noise.
    if (mesh.isInstancedMesh && smallest(mesh)<.3) return;
    meshes.push(mesh);
  });
  for (const mesh of meshes) {
    let line;
    if (mesh.isInstancedMesh) {
      line = new T.InstancedMesh(mesh.geometry,ink,mesh.count);
      line.instanceMatrix = mesh.instanceMatrix;
    } else line = new T.Mesh(mesh.geometry,ink);
    line.name = 'ink';
    line.visible = false;
    line.raycast = () => {};
    mesh.add(line);
    mesh.updateWorldMatrix(true,false);
    let center, radius = 0;
    if (mesh.isInstancedMesh && !moving) {
      mesh.computeBoundingSphere();
      center = mesh.boundingSphere.center.clone().applyMatrix4(mesh.matrixWorld);
      radius = mesh.boundingSphere.radius*mesh.matrixWorld.getMaxScaleOnAxis();
    }
    outlined.push({line,center,radius});
  }
  seen = null;
}

export function forgetOutlines(root) {
  const gone = new Set();
  root.traverse(mesh => gone.add(mesh));
  for (let i=outlined.length-1; i>=0; i--) if (gone.has(outlined[i].line)) outlined.splice(i,1);
}

// Far away the haze has already swallowed the lines, so they need not be drawn.
const reach = 42;
let seen;
export function followOutlines({x,y,z}) {
  if (seen && Math.hypot(seen.x-x,seen.z-z)<2) return;
  seen = {x,z};
  for (const {line,center,radius} of outlined)
    line.visible = !center || Math.hypot(center.x-x,center.y-y,center.z-z)-radius<reach;
}

export function hideOutlines() {
  seen = null;
  for (const {line} of outlined) line.visible = false;
}
