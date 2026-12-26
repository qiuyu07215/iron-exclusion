import * as T from 'three'
import type {Settings} from '../config/settings'

// All occluders in this game are solid. Keep the renderer's shared shadow material
// independent of any scene's canvas maps, including when changing scenes mid-frame.
function opaqueShadow(_renderer:T.WebGLRenderer,_object:T.Object3D,_camera:T.Camera,
  _shadow:T.Camera,_geometry:T.BufferGeometry,depth:T.Material){
  if(depth instanceof T.MeshDepthMaterial||depth instanceof T.MeshDistanceMaterial)depth.map=null
}
export function prepareShadows(group:T.Object3D){
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  group.traverse(node=>{
    if(node instanceof T.Mesh&&node.castShadow&&!node.customDepthMaterial){
      node.customDepthMaterial=depth
      node.onBeforeShadow=opaqueShadow
    }
  })
}

export class Engine {
  readonly renderer:T.WebGLRenderer
  readonly camera = new T.PerspectiveCamera(52,1,.12,2680)
  width=0
  height=0
  private px=1
  constructor(canvas:HTMLCanvasElement,settings:Settings) {
    this.renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    this.renderer.outputColorSpace=T.SRGBColorSpace
    this.renderer.toneMapping=T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure=1.06
    this.renderer.shadowMap.type=T.PCFSoftShadowMap
    this.setQuality(settings)
    window.addEventListener('resize',()=>this.resize())
  }
  setQuality(s:Settings){
    this.px=Math.min(devicePixelRatio, [0.72,1,1.5][s.quality])
    this.renderer.shadowMap.enabled=s.shadows
    this.resize()
  }
  resize(){
    this.width=Math.max(1,window.innerWidth)
    this.height=Math.max(1,window.innerHeight)
    const scale=Math.min(this.px,Math.sqrt(3500000/(this.width*this.height)))
    this.renderer.setPixelRatio(scale)
    this.renderer.setSize(this.width,this.height,false)
    this.camera.aspect=this.width/this.height
    this.camera.updateProjectionMatrix()
  }
  draw(scene:T.Scene){ this.renderer.render(scene,this.camera) }
}
export function disposeTree(group:T.Object3D) {
  const mats=new Set<T.Material>(), textures=new Set<T.Texture>(), geos=new Set<T.BufferGeometry>()
  group.traverse(node=>{
    if(node instanceof T.InstancedMesh)node.dispose()
    if(node instanceof T.Mesh&&node.customDepthMaterial)mats.add(node.customDepthMaterial)
    if(node instanceof T.Light && 'shadow' in node) (node as T.DirectionalLight).shadow?.dispose()
    if(!(node instanceof T.Mesh||node instanceof T.Points||node instanceof T.Line||node instanceof T.Sprite))return
    if(!(node instanceof T.Sprite))geos.add(node.geometry)
    const arr=Array.isArray(node.material)?node.material:[node.material]
    for(const mat of arr) mats.add(mat)
  })
  for(const mat of mats){
    for(const v of Object.values(mat)) if(v instanceof T.Texture) textures.add(v)
    if(mat instanceof T.ShaderMaterial) for(const u of Object.values(mat.uniforms)) if(u.value instanceof T.Texture) textures.add(u.value)
    mat.dispose()
  }
  textures.forEach(t=>t.dispose())
  geos.forEach(g=>g.dispose())
  group.clear()
}
