import * as T from 'three'

export function barrierMaterial(tint:number) {
  return new T.ShaderMaterial({
    uniforms:{tone:{value:new T.Color(tint)},strength:{value:0},clock:{value:0}},
    vertexShader:`
      varying vec3 vNormal0;
      varying vec3 vEye;
      varying vec3 vUnit;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        vNormal0=normalMatrix*normal;
        vEye=-eye.xyz;
        vUnit=position;
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader:`
      varying vec3 vNormal0;
      varying vec3 vEye;
      varying vec3 vUnit;
      uniform vec3 tone;
      uniform float strength;
      uniform float clock;
      float hex(vec2 pt){
        vec2 s=vec2(1.0,1.73205);
        vec2 a=mod(pt,s)-s*.5;
        vec2 b=mod(pt+s*.5,s)-s*.5;
        vec2 h=abs(dot(a,a)<dot(b,b)?a:b);
        float edge=max(dot(h,vec2(.5,.866025)),h.x);
        return smoothstep(.443,.493,edge);
      }
      void main(){
        float fres=1.-clamp(dot(normalize(vNormal0),normalize(vEye)),0.,1.);
        float rim=fres*fres;
        float grid=hex(vec2(atan(vUnit.z,vUnit.x)*5.41,vUnit.y*5.85));
        float wave=.5+.5*cos(vUnit.y*8.2-clock*5.6);
        float a=(.049+rim*.83+grid*(.051+.21*wave)+pow(wave,8.)*.08)*strength;
        gl_FragColor=vec4(tone,a);
        #include <colorspace_fragment>
      }
    `,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  })
}
