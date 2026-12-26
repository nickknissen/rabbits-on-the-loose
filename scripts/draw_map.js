// Draws the game's own 3D world from above as its 2D map. Runs in a page that build_home.py opens.
async styleId => {
  const description = document.createElement('script');
  description.src = '/home/home.js';
  document.head.append(description);
  await new Promise(done => { description.onload = done; });
  const {area,loadWorld,createWorld,styles} = await import('/world.js');
  const world = await createWorld(document.createElement('canvas'),await loadWorld());
  if (!world) throw Error('No WebGL2');
  world.setStyle(styles.find(style => style.id === styleId));
  const {scene,camera,renderer,sun,actors,roof} = world.stage;
  actors.visible = roof.visible = false;
  scene.fog = null;

  // Looking straight down keeps the sloping terrain aligned with the route grid.
  const lean = 0, halfWidth = area.width/2, halfDepth = area.depth/2;
  const middleX = area.west+halfWidth, middleZ = area.north+halfDepth;
  camera.position.set(0,0,0);
  camera.rotation.set(0,0,0);
  camera.projectionMatrix.set(
    1/halfWidth,0,0,-middleX/halfWidth,
    0,lean/halfDepth,-1/halfDepth,middleZ/halfDepth,
    0,-1/60,0,0,
    0,0,0,1);
  camera.updateProjectionMatrix = () => {};

  renderer.shadowMap.enabled = true;
  // Reserve room for village geometry on software WebGL. All maps have
  // the same final size and world-to-pixel transform.
  const village = styleId !== 'regular';
  const shadowSize = village ? 4096 : 8192;
  sun.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(sun.shadow.camera,{left:-240,right:240,top:240,bottom:-240,near:1,far:600});
  sun.shadow.camera.updateProjectionMatrix();
  sun.position.set(middleX-120,210,middleZ+80);
  sun.target.position.set(middleX,0,middleZ);

  const width = area.width*8, height = area.depth*8;
  // Drawn larger and scaled down.
  const sample = village ? 1.5 : 2;
  renderer.setPixelRatio(1);
  renderer.setSize(width*sample,height*sample,false);
  // Chrome quietly hands out a smaller buffer above 5760 x 5760 pixels, which would crop the map.
  const {drawingBufferWidth,drawingBufferHeight} = renderer.getContext();
  if (drawingBufferWidth !== width*sample || drawingBufferHeight !== height*sample)
    throw Error(`Map drawn at ${drawingBufferWidth} x ${drawingBufferHeight}`);
  renderer.render(scene,camera);
  const picture = document.createElement('canvas');
  picture.width = width;
  picture.height = height;
  const context = picture.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(renderer.domElement,0,0,width,height);
  return picture.toDataURL('image/webp',.85).split(',')[1];
}
