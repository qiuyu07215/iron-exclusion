import * as T from 'three'

const vertexShader=`
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const fragmentShader=`
varying vec2 v;
uniform sampler2D frame;
uniform sampler2D depth;
uniform vec2 texel;
uniform vec2 lens;
uniform float amount;
uniform float garage;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  float d=texture2D(depth,v).x;
  float z=lens.x*lens.y/(lens.y-(lens.y-lens.x)*d);
  float b=smoothstep(19.0,52.0,z)*(1.-garage*.38)+(1.-smoothstep(5.0,9.5,z))*.76;
  vec2 r=texel*vec2(1.0,0.86)*(b*amount);
  vec3 c=texture2D(frame,v).rgb;
  vec3 glow=vec3(0.);
  float sum=1.;
  vec2 dirt=gl_FragCoord.xy;
  vec2 t=vec2(.21,.35);
  for(int i=0;i<13;i++){
    t=mat2(-.7374,.6755,-.6755,-.7374)*t;
    float weight=(.6+float(i)*.085);
    vec3 o=texture2D(frame,v+t*r*weight*1.56).rgb;
    c+=o;sum+=1.;
    vec3 h=texture2D(frame,v+t*texel*weight*28.).rgb;
    glow+=max(h-vec3(.95),vec3(0.));
  }
  c/=sum;
  c+=min(glow/13.0,vec3(1.0))*.165;
  c=mix(c,c*vec3(1.067,1.01,.918),1.-garage);
  gl_FragColor=vec4(max(vec3(0.),c),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 col=gl_FragColor.rgb;
  col=(col-.42)*1.081+.42;
  float lum=dot(col,vec3(.28,.61,.11));
  col=mix(vec3(lum),col,1.08);
  col+=vec3(.016,.038,.052)*(1.-smoothstep(.04,.51,lum));
  float falloff=1.-.29*smoothstep(.22,.73,length((v-.5)*vec2(1.05,1.)));
  col*=falloff;
  col+=(hash(dirt)-.5)*.021;
  gl_FragColor=vec4(col,1.);
}
`

// A shallow depth-of-field pass is reserved for the menu and vehicle viewer.
export class Film {
  private target:T.WebGLRenderTarget
  private pass=new T.Scene()
  private quad:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  private camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  private size=new T.Vector2()
  constructor(garage:boolean) {
    this.target=new T.WebGLRenderTarget(1,1,{
      type:T.HalfFloatType,samples:2,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),depthBuffer:true,
      magFilter:T.LinearFilter,minFilter:T.LinearFilter
    })
    const uniforms={frame:{value:this.target.texture},depth:{value:this.target.depthTexture},
      texel:{value:new T.Vector2()},lens:{value:new T.Vector2()},amount:{value:4},garage:{value:garage?1:0}}
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false}))
    this.pass.add(this.quad)
  }
  draw(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
    renderer.getDrawingBufferSize(this.size)
    const {x:w,y:h}=this.size
    const u=this.quad.material.uniforms
    if(this.target.width!==w||this.target.height!==h){
      this.target.setSize(w,h)
      u.texel.value.set(1/w,1/h)
      u.amount.value=h/153
    }
    u.lens.value.set(camera.near,camera.far)
    renderer.setRenderTarget(this.target);renderer.render(scene,camera)
    renderer.setRenderTarget(null);renderer.render(this.pass,this.camera)
  }
  dispose(){
    this.quad.geometry.dispose();this.quad.material.dispose();this.target.dispose()
  }
}
