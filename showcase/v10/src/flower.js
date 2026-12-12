/* Original parametric sculpture. z is up. All measurements are relative. */
(function (scope) {
  'use strict'
  const {cos, sin, PI, sqrt, pow, abs, min, max} = Math
  const TAU = 2 * PI
  const rows = [10, 10, 9, 8, 7, 6]
  function model(bloom = .85, split = 0, count = 6) {
    const vertices = [], indices = []
    const step=1.38+1.02*(1-bloom)**1.25, separation=split*step, spacing=(count-1)*.5
    function patch(U, V, surface, material, layer) {
      const start = vertices.length/9
      for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
        const [x, y, z, brightness = 1] = surface(i / U, j / V)
        vertices.push(x, y, z, 0, 0, 0, brightness, material, layer)
        if (i && j) {
          const a = start + j * (U+1) + i
          indices.push(a-U-2, a-U-1, a, a-U-2, a, a-1)
        }
      }
      for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
        const a = (start + j * (U+1) + i) * 9
        const b = i ? a-9 : a, c = i < U ? a+9 : a
        const d = j ? a-9*(U+1) : a, e = j < V ? a+9*(U+1) : a
        const X=vertices[c]-vertices[b], Y=vertices[c+1]-vertices[b+1], Z=vertices[c+2]-vertices[b+2]
        const A=vertices[e]-vertices[d], B=vertices[e+1]-vertices[d+1], C=vertices[e+2]-vertices[d+2]
        const x=Y*C-Z*B, y=Z*A-X*C, z=X*B-Y*A, length=sqrt(x*x+y*y+z*z)||1
        vertices[a+3]=x/length
        vertices[a+4]=y/length
        vertices[a+5]=z/length
      }
    }
    for (let r=0; r<count; r++) {
      const n=rows[r], f=r/5, lift=separation*(r-spacing)
      for (let k=0; k<n; k++) {
        const seed=(r*12+k)*15.37, angle=k*TAU/n+r*2.39+.035*sin(seed)
        const length=(2.56-f*1.57)*(1+.053*cos(seed))
        const tilt=(.19+.95*f+.07*sin(seed*2.5))
        const width=(1.24-.74*f)*(1+.06*cos(seed*2))*(.75+.25*bloom)
        patch(28, 17, (s, v) => {
          const t=.02+v*.98, u=s*2-1, u2=u*u
          const wave=sin(9*u+seed+t*3)+.4*cos(16*u+seed)+.18*sin(29*u-seed)
          const edge=1-.075*u2-.17*pow(u,6)-.06*pow(abs(cos(4.7*u+seed)),6)+.022*wave
          const depth=length*t*(1+(edge-1)*t*t)
          const bend=tilt+.43*(1-t)
          const W=width*pow(sin(t*1.98),.83)
          const across=W*(u+.10*sin(seed)*t)
          const curl=W*(.33*u2+.14*u+.080*wave*t+.13*sin(seed*5)*t*t)
          const openRadius=.13+.14*(1-f)+depth*cos(bend)-curl*sin(bend)
          const openZ=.43*f+depth*sin(bend)+curl*cos(bend)
          const folded=(1-bloom)**1.25
          const budRadius=(.2+.92*sin(t*2.81))*(1-.58*f) -.09*wave*t
          const radius=openRadius*(1-folded)+folded*(budRadius-.12*u2)
          const z=lift+openZ*(1-folded)+folded*(.4*f+(2.27-.82*f)*t*(.75+.25*edge)-.13*u2*t)
          const tangent=across*(1-folded)+folded*budRadius*(u+.14)*.62
          const light=.53+.44*sqrt(t)+.035*wave+.04*v**7
          return [radius*cos(angle)-tangent*sin(angle),radius*sin(angle)+tangent*cos(angle),z,light]
        }, 0, r)
      }
    }
    const center=.57+separation*(spacing+.72)
    function bead(x,y,z,w,h) {
      patch(8, 6, (u,v) => {
        const phi=(v-.5)*3.139
        return [x+w*cos(phi)*cos(TAU*u), y+w*cos(phi)*sin(TAU*u), z+h*sin(phi)]
      }, 1, 6)
    }
    bead(0,0,center,.41,.32)
    for (let k=0;k<68;k++) {
      const a=k*2.39996, r=.44*sqrt((k+1)/68), h=.65-.41*r+.05*sin(k*3.12)
      patch(5, 2, (u,t) => {
        const p=r*(.47+.53*t*t)
        return [p*cos(a)+.016*cos(TAU*u),p*sin(a)+.016*sin(TAU*u), center+t*h]
      }, 1, 6)
      bead(r*cos(a),r*sin(a),center+h,.036,.064)
    }
    return {xyz:new Float32Array(vertices), tris:new Uint32Array(indices), petalCount:rows.slice(0,count).reduce((a,b)=>a+b,0)}
  }
  function renderer(mesh) {
    const {xyz,tris}=mesh, projected=new Float32Array(xyz.length/9*6)
    let depth
    // Per-vertex porcelain shading, orthographic camera, software depth buffer.
    function draw(image, yaw, elevation, base, scale, shift) {
      const {width:w,height:h,data}=image
      if (!depth || depth.length!==w*h) depth=new Float32Array(w*h)
      data.fill(0)
      depth.fill(-100)
      const ca=cos(yaw),sa=sin(yaw),ce=cos(elevation),se=sin(elevation)
      const gold=[231,167,65]
      for (let j=0,i=0;j<xyz.length;j+=9,i+=6) {
        const x=xyz[j],y=xyz[j+1],z=xyz[j+2]-shift
        const d=x*sa+y*ca
        projected[i]=w*.5+scale*(x*ca-y*sa)
        projected[i+1]=h*.5+scale*(d*se-z*ce)
        projected[i+2]=d*ce+z*se
        const a=xyz[j+3],b=xyz[j+4],c=xyz[j+5],v=a*sa+b*ca
        let nx=a*ca-b*sa, ny=c*ce-v*se, nz=v*ce+c*se
        if (nz<0) {nx=-nx;ny=-ny;nz=-nz}
        const lambert=max(0,-.56*nx+.69*ny+.46*nz)
        const half=max(0,-.327*nx+.403*ny+.855*nz)
        const light=(.57+.49*lambert)*xyz[j+6]
        const glaze=pow(half,80)*68+pow(half,12)*19+pow(1-nz,3)*30
        const color=xyz[j+7]===1?gold:base
        for (let k=0;k<3;k++) projected[i+3+k]=color[k]*light+glaze+(k===2?7:0)
      }
      for (let i=0;i<tris.length;i+=3) {
        const A=tris[i]*6,B=tris[i+1]*6,C=tris[i+2]*6
        const x=projected[A],y=projected[A+1],bz=projected[B+2],cz=projected[C+2],az=projected[A+2]
        const bx=projected[B]-x,by=projected[B+1]-y,cx=projected[C]-x,cy=projected[C+1]-y
        const det=bx*cy-cx*by
        if (abs(det)<.00001) continue
        const l=max(0,Math.ceil(x+min(bx,cx,0))),r=min(w-1,x+max(bx,cx,0))
        const top=max(0,Math.ceil(y+min(by,cy,0))),bottom=min(h-1,y+max(by,cy,0))
        for (let row=top;row<=bottom;row++) for (let col=l;col<=r;col++) {
          const u=((col-x)*cy-(row-y)*cx)/det, v=((row-y)*bx-(col-x)*by)/det, t=1-u-v
          if (u<-.00001||v<-.00001||t<-.00001) continue
          const at=row*w+col,z=az*t+bz*u+cz*v
          if(z<depth[at]) continue
          depth[at]=z
          for(let k=0;k<3;k++) data[at*4+k]=t*projected[A+3+k]+u*projected[B+3+k]+v*projected[C+3+k]
          data[at*4+3]=255
        }
      }
      // A short screen-space occlusion pass darkens contact seams between overlapping petals.
      const gap=max(1,Math.round(w/160))
      for(let row=gap*2;row<h-gap*2;row++) for(let col=gap*2;col<w-gap*2;col++) {
        const p=row*w+col,z=depth[p]
        if(z===-100) continue
        let n=0
        for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++) {
          const d=(a*w+b)*gap
          if(depth[p+d]-z>.066)n++
          if(depth[p+d*2]-z>.135)n+=.56
        }
        const shade=1-n*.03
        data[p*4]*=shade
        data[p*4+1]*=shade
        data[p*4+2]*=shade
      }
      return image
    }
    return draw
  }
  scope.Porcelain={model,renderer,rows}
})(typeof module === 'undefined' ? window : module.exports)
