import { bend } from "./bending.js?v=1";
import { addParticles } from "./accretion.js?v=1";

export function createBlackHole(T, scene) {
  const time = { value: 0 };
  const disk = new T.Group();
  scene.add(disk);
  const shadow = new T.Mesh(new T.SphereGeometry(0.775, 128, 80),
    new T.MeshBasicMaterial({ color: 0x010103, toneMapped: false }));
  scene.add(shadow);
  const glow = {
    transparent: true, depthWrite: false, toneMapped: false,
    blending: T.AdditiveBlending, side: T.DoubleSide, forceSinglePass: true
  };

  // Both images sample the same orbiting plasma. The secondary image
  // compresses the underside into a narrow band outside the shadow.
  const annulus = new T.RingGeometry(0.86, 2.78, 512, 112);
  for (const secondary of [false, true]) {
    const material = new T.ShaderMaterial({
      ...glow,
      uniforms: { time, secondary: { value: secondary } },
      vertexShader: bend + `
        uniform bool secondary;
        varying vec2 diskXY;
        varying float approaching;
        varying float weight;
        void main(){
          diskXY = position.xy;
          float r = length(diskXY);
          vec3 side = mat3(modelViewMatrix)*position;
          approaching = (mat3(modelViewMatrix)*vec3(-position.y,position.x,0.)).z/r;
          vec3 v = bendLight(position);
          weight = 1.;
          if(secondary){
            weight = smoothstep(0.,0.55,-side.z);
            float radius = 0.804 + 0.19*(1.-exp(-(r-0.86)*1.45));
            v.xy = -normalize(side.xy)*radius*(-v.z / length(cameraPosition));
          }
          gl_Position = projectionMatrix*vec4(v,1.);
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform bool secondary;
        varying vec2 diskXY;
        varying float approaching;
        varying float weight;
        float hash21(vec2 p){
          vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
          q += dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        float noise2d(vec2 p){
          vec2 i=floor(p), f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
                     mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
        }
        void main(){
          float r=length(diskXY);
          float t=clamp((r-.86)/1.92,0.,1.);
          // Overlapping rotating radial bands keep features coherent over long runs.
          float channel = r*8.;
          float k=floor(channel);
          float flow=0.;
          for(int j=0;j<2;j++){
            float lane=k+float(j);
            float phase=time*1.42*pow(lane/8.,-1.5)-4.*log(r);
            vec2 dir=diskXY/r;
            vec2 q=mat2(cos(phase),-sin(phase),sin(phase),cos(phase))*dir;
            float w=1.-smoothstep(0.,1.,abs(channel-lane));
            flow+=w*(.68*noise2d(q*4.+lane)+.32*noise2d(q*13.+lane));
          }
          float u=r+.028*flow+.008*diskXY.y;
          float fibres=noise2d(vec2(72.*u,flow*2.));
          float detail=mix(noise2d(vec2(182.*u,flow)),.5,smoothstep(.002,.011,fwidth(u)));
          float density=.26+.55*flow+.45*fibres+.24*detail;
          float hot=exp(-t*4.3);
          float boost=pow(1.+.29*approaching/sqrt(r),2.);
          float envelope=smoothstep(0.,.055,t)*(1.-smoothstep(.47,1.,t));
          vec3 tint=mix(vec3(.86,.29,.085),vec3(1.,.82,.59),sqrt(hot));
          tint=mix(tint,vec3(1.,.98,.91),hot*boost*.48);
          float lum=weight*envelope*density*boost*(.12+.98*hot);
          gl_FragColor=vec4(tint*1.5,clamp(lum*(secondary ? .38 : .667),0.,1.));
        }
      `
    });
    const layer = new T.Mesh(annulus, material);
    layer.renderOrder = secondary ? 1 : 2;
    disk.add(layer);
  }
  addParticles(T, disk, time);

  // Local emission around the photon ring. No full-frame blur on the planets.
  const corona = new T.Mesh(new T.PlaneGeometry(5.8,5.8), new T.ShaderMaterial({
    ...glow,
    vertexShader: `
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 p;
      void main(){
        float d=length(p)-.79;
        float width=max(.004,fwidth(d)*.55);
        float edge=exp(-abs(d)/width);
        float light=.68+.28*p.x/max(.01,length(p));
        vec3 c=vec3(1.,.88,.69)*edge*.92+vec3(1.,.55,.24)*
          (.26*exp(-abs(d)*32.)+.085*exp(-abs(d)*3.8));
        gl_FragColor=vec4(c/max(.0001,c.r),min(1.,c.r*light));
      }
    `
  }));
  corona.renderOrder=4;
  scene.add(corona);
  const reflection=new T.PointLight(0xffc089, 11, 6, 2);
  scene.add(reflection);
  function update(seconds, pointer) {
    time.value=seconds;
    disk.rotation.set(1.405+pointer.y*.046, pointer.x*.055, .155+pointer.x*.038, "ZXY");
  }
  update(0,{x:0,y:0});
  return { update };
}
