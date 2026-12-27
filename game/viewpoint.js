// Where the world editor looks from: over the town from above, moved about like a map on the web. Rules only: editor.js
// has the mouse, the fingers and the keys. The view is a point on the ground in the middle of the picture, `focus`,
// seen from `far` units away, turned by `yaw` and looking down by `tilt`. Points on the screen are in pixels from its
// top left corner.
import * as T from './three.module.min.js';

export const metre = 1.36, nearest = 4, furthest = 900;
const opening = 51, straight = Math.PI/2;
const between = (low, value, high) => Math.max(low,Math.min(high,value));
// From close by it may look almost along the ground. From high up that would show mostly sky.
export const lowest = far => .12+.4*between(0,(far-60)/(furthest-60),1);

// `heightAt` is the ground's height, `roofAt` the top of a roof over it or 0, and `limits` where the town ends.
export function createViewpoint({camera, heightAt, roofAt = () => 0, limits}) {
  const spot = new T.Vector3(), way = new T.Vector3();
  const view = {
    focus:[0,0,0], far:60, yaw:0, tilt:.8, width:1, height:1,
    // Places the camera another way, as a skråfoto does, and then says so.
    lens:null, through:false,
    // Units of the world to a pixel in the middle of the screen.
    get scale() { return 2*view.far*Math.tan(opening*Math.PI/360)/view.height; },
    get middle() { return [view.width/2,view.height/2]; },
    pose, ray, onto, hold, zoom, turn, go, settle,
  };

  function pose() {
    const {focus:[u,y,v],far,yaw,tilt,width,height} = view;
    view.through = !!view.lens?.(view);
    if (view.through) return camera.updateMatrixWorld();
    if (camera.view) camera.clearViewOffset();
    camera.up.set(0,1,0);
    camera.position.set(u+far*Math.sin(yaw)*Math.cos(tilt),y+far*Math.sin(tilt),v+far*Math.cos(yaw)*Math.cos(tilt));
    camera.rotation.set(-tilt,yaw,0,'YXZ');
    Object.assign(camera,{fov:opening,aspect:width/height,near:Math.max(.1,far*.04),far:far*5+2500});
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  // The way from the camera through a point on the screen.
  function ray([x,y]) {
    spot.set(x/view.width*2-1,1-y/view.height*2,.5).unproject(camera);
    way.copy(spot).sub(camera.position).normalize();
    return way.toArray();
  }
  // The point at a height that a point on the screen shows, or null if that is the sky.
  function onto(at, height) {
    const [a,b,c] = ray(at), {x,y,z} = camera.position, long = (height-y)/b;
    return long>0 && long<view.far*20+100 ? [x+a*long,height,z+c*long] : null;
  }
  // Moves the world so a place comes under a point on the screen, and stops at the edge of the town.
  function hold(place, at) {
    // Once is enough, except through a photo.
    for (let i=0; i<6; i++) {
      pose();
      const under = onto(at,place[1]);
      if (!under) return;
      const [u,,v] = view.focus;
      view.focus[0] = between(limits.west,u+place[0]-under[0],limits.east);
      view.focus[2] = between(limits.north,v+place[2]-under[2],limits.south);
      if (Math.hypot(view.focus[0]-u,view.focus[2]-v)<view.scale*.01) break;
    }
    pose();
  }
  // Brings the middle back on the ground, which changes nothing in the picture unless the camera would be in a house.
  function settle() {
    pose();
    for (let i=0; i<12; i++) {
      const [u,y,v] = view.focus, ground = heightAt(u,v);
      if (Math.abs(ground-y)<.001) break;
      const next = onto(view.middle,ground);
      if (!next) {
        view.focus[1] = ground;
        break;
      }
      // Halfway from the second on, or a steep bank could send it to and fro.
      const step = i ? .6 : 1;
      view.focus = next.map((value,k) => view.focus[k]+(value-view.focus[k])*step);
    }
    view.focus[0] = between(limits.west,view.focus[0],limits.east);
    view.focus[2] = between(limits.north,view.focus[2],limits.south);
    if (!view.through) {
      const {x,y,z} = camera.position, [u,v,w] = view.focus;
      view.far = between(nearest,Math.hypot(x-u,y-v,z-w),furthest);
      view.tilt = between(lowest(view.far),view.tilt,straight);
      pose();
      for (let i=0; i<60 && blocked(); i++) {
        if (i%2) view.far = Math.min(furthest,view.far*1.06);
        else view.tilt = Math.min(straight,view.tilt+.02);
        pose();
      }
    }
    pose();
  }
  function blocked() {
    const {x,y,z} = camera.position;
    return y<heightAt(x,z)+Math.max(.5,roofAt(x,z)+.5);
  }
  // Closer for a factor under 1. The place stays under the point on the screen.
  function zoom(factor, place, at) {
    view.far = between(nearest,view.far*factor,furthest);
    view.tilt = between(lowest(view.far),view.tilt,straight);
    hold(place,at);
  }
  function turn(around, down = 0) {
    // A photo is seen from where it was taken.
    if (view.through) return;
    view.yaw = Math.atan2(Math.sin(view.yaw+around),Math.cos(view.yaw+around));
    view.tilt = between(lowest(view.far),view.tilt+down,straight);
    pose();
  }
  function go({at:[u,v],yaw,tilt,far,height}) {
    Object.assign(view,{yaw,far:between(nearest,far,furthest),
      focus:[between(limits.west,u,limits.east),height,between(limits.north,v,limits.south)]});
    view.tilt = between(lowest(view.far),tilt,straight);
    settle();
  }
  return view;
}
