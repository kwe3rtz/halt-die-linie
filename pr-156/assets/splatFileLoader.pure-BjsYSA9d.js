import{aR as V,a4 as q,aQ as ce,aO as Ne,a6 as qt,aV as Lt,af as Xe,aK as Y,ad as He,ah as Ft,ai as we,aW as J,aX as Dt,aY as te,a as H,aZ as Bt,a5 as Te,a_ as qe,a$ as he,b0 as je,e as Ae,b1 as ze,b2 as ne,b3 as me,b4 as ae,ao as Pt,b5 as kt,aP as bt,b6 as zt,b7 as Et,b8 as Ot,b9 as It,ba as Wt,bb as Ee,a9 as Ut}from"./index-Bdm5c1kY.js";import"./math.color-D_Dag6e6.js";import{C as P}from"./constants-C4ISgQKt.js";import"./modulepreload-polyfill-B5Qt9EMX.js";class Nt{constructor(e,t,s,o,i){this.idx=0,this.color=new V(1,1,1,1),this.position=q.Zero(),this.rotation=q.Zero(),this.uv=new ce(0,0),this.velocity=q.Zero(),this.pivot=q.Zero(),this.translateFromPivot=!1,this._pos=0,this._ind=0,this.groupId=0,this.idxInGroup=0,this._stillInvisible=!1,this._rotationMatrix=[1,0,0,0,1,0,0,0,1],this.parentId=null,this._globalPosition=q.Zero(),this.idx=e,this._group=t,this.groupId=s,this.idxInGroup=o,this._pcs=i}get size(){return this.size}set size(e){this.size=e}get quaternion(){return this.rotationQuaternion}set quaternion(e){this.rotationQuaternion=e}intersectsMesh(e,t){if(!e.hasBoundingInfo)return!1;if(!this._pcs.mesh)throw new Error("Point Cloud System doesnt contain the Mesh");if(t)return e.getBoundingInfo().boundingSphere.intersectsPoint(this.position.add(this._pcs.mesh.position));const s=e.getBoundingInfo().boundingBox,o=s.maximumWorld.x,i=s.minimumWorld.x,r=s.maximumWorld.y,n=s.minimumWorld.y,a=s.maximumWorld.z,l=s.minimumWorld.z,f=this.position.x+this._pcs.mesh.position.x,p=this.position.y+this._pcs.mesh.position.y,S=this.position.z+this._pcs.mesh.position.z;return i<=f&&f<=o&&n<=p&&p<=r&&l<=S&&S<=a}getRotationMatrix(e){let t;if(this.rotationQuaternion)t=this.rotationQuaternion;else{t=Ne.Quaternion[0];const s=this.rotation;qt.RotationYawPitchRollToRef(s.y,s.x,s.z,t)}t.toRotationMatrix(e)}}class Oe{get groupID(){return this.groupId}set groupID(e){this.groupId=e}constructor(e,t){this.groupId=e,this._positionFunction=t}}var yt;(function(m){m[m.Color=2]="Color",m[m.UV=1]="UV",m[m.Random=0]="Random",m[m.Stated=3]="Stated"})(yt||(yt={}));class Vt{get positions(){return this._positions32}get colors(){return this._colors32}get uvs(){return this._uvs32}constructor(e,t,s,o){this.particles=new Array,this.nbParticles=0,this.counter=0,this.vars={},this._promises=[],this._positions=new Array,this._indices=new Array,this._normals=new Array,this._colors=new Array,this._uvs=new Array,this._updatable=!0,this._isVisibilityBoxLocked=!1,this._alwaysVisible=!1,this._groups=new Array,this._groupCounter=0,this._computeParticleColor=!0,this._computeParticleTexture=!0,this._computeParticleRotation=!0,this._computeBoundingBox=!1,this._isReady=!1,this.name=e,this._size=t,this._scene=s||Lt.LastCreatedScene,o&&o.updatable!==void 0?this._updatable=o.updatable:this._updatable=!0}async buildMeshAsync(e){return await Promise.all(this._promises),this._isReady=!0,await this._buildMeshAsync(e)}async _buildMeshAsync(e){this.nbParticles===0&&this.addPoints(1),this._positions32=new Float32Array(this._positions),this._uvs32=new Float32Array(this._uvs),this._colors32=new Float32Array(this._colors);const t=new Xe;t.set(this._positions32,Y.PositionKind),this._uvs32.length>0&&t.set(this._uvs32,Y.UVKind);let s=0;this._colors32.length>0&&(s=1,t.set(this._colors32,Y.ColorKind));const o=new He(this.name,this._scene);t.applyToMesh(o,this._updatable),this.mesh=o,this._positions=null,this._uvs=null,this._colors=null,this._updatable||(this.particles.length=0);let i=e;return i||(i=new Ft("point cloud material",this._scene),i.emissiveColor=new we(s,s,s),i.disableLighting=!0,i.pointsCloud=!0,i.pointSize=this._size),o.material=i,o}_addParticle(e,t,s,o){const i=new Nt(e,t,s,o,this);return this.particles.push(i),i}_randomUnitVector(e){e.position=new q(Math.random(),Math.random(),Math.random()),e.color=new V(1,1,1,1)}_getColorIndicesForCoord(e,t,s,o){const i=e._groupImageData,r=s*(o*4)+t*4,n=[r,r+1,r+2,r+3],a=n[0],l=n[1],f=n[2],p=n[3],S=i[a],_=i[l],x=i[f],b=i[p];return new V(S/255,_/255,x/255,b)}_setPointsColorOrUV(e,t,s,o,i,r,n,a){a=a??0,s&&e.updateFacetData();const f=2*e.getBoundingInfo().boundingSphere.radius;let p=e.getVerticesData(Y.PositionKind);const S=e.getIndices(),_=e.getVerticesData(Y.UVKind+(a?a+1:"")),x=e.getVerticesData(Y.ColorKind),b=q.Zero();e.computeWorldMatrix();const C=e.getWorldMatrix();if(!C.isIdentity()){p=p.slice(0);for(let G=0;G<p.length/3;G++)q.TransformCoordinatesFromFloatsToRef(p[3*G],p[3*G+1],p[3*G+2],C,b),p[3*G]=b.x,p[3*G+1]=b.y,p[3*G+2]=b.z}let c,g,h,y,M,u,d,w,v,E,A,R,k;const O=q.Zero(),D=q.Zero(),z=q.Zero(),F=q.Zero(),T=q.Zero();let B,N,j,I,L,X;const $=ce.Zero(),fe=ce.Zero(),ge=ce.Zero(),W=ce.Zero(),Ze=ce.Zero();let Ye,Qe,$e,Ke,Je,et,tt,st,it,ot,rt,nt;const _e=J.Zero(),Le=J.Zero(),at=J.Zero(),lt=J.Zero(),ut=J.Zero();let ee,xe;n=n||0;let pe,be,U=new J(0,0,0,1),Fe,De,ct,se,ht,dt,ft;const ye=new Dt(q.Zero(),new q(1,0,0));let Be,Se;for(let G=0;G<S.length/3;G++){g=S[3*G],h=S[3*G+1],y=S[3*G+2],M=p[3*g],u=p[3*g+1],d=p[3*g+2],w=p[3*h],v=p[3*h+1],E=p[3*h+2],A=p[3*y],R=p[3*y+1],k=p[3*y+2],O.set(M,u,d),D.set(w,v,E),z.set(A,R,k),D.subtractToRef(O,F),z.subtractToRef(D,T),_&&(B=_[2*g],N=_[2*g+1],j=_[2*h],I=_[2*h+1],L=_[2*y],X=_[2*y+1],$.set(B,N),fe.set(j,I),ge.set(L,X),fe.subtractToRef($,W),ge.subtractToRef(fe,Ze)),x&&o&&(Ye=x[4*g],Qe=x[4*g+1],$e=x[4*g+2],Ke=x[4*g+3],Je=x[4*h],et=x[4*h+1],tt=x[4*h+2],st=x[4*h+3],it=x[4*y],ot=x[4*y+1],rt=x[4*y+2],nt=x[4*y+3],_e.set(Ye,Qe,$e,Ke),Le.set(Je,et,tt,st),at.set(it,ot,rt,nt),Le.subtractToRef(_e,lt),at.subtractToRef(Le,ut));let Pe,_t,pt,mt,gt,ie,oe,Me;const xt=new we(0,0,0),ve=new we(0,0,0);let re,Z;for(let ke=0;ke<t._groupDensity[G];ke++)c=this.particles.length,this._addParticle(c,t,this._groupCounter,G+ke),Z=this.particles[c],ee=Math.sqrt(te(0,1)),xe=te(0,1),pe=O.add(F.scale(ee)).add(T.scale(ee*xe)),s&&(Fe=e.getFacetNormal(G).normalize().scale(-1),De=F.clone().normalize(),ct=q.Cross(Fe,De),se=te(0,2*Math.PI),ht=De.scale(Math.cos(se)).add(ct.scale(Math.sin(se))),se=te(.1,Math.PI/2),Se=ht.scale(Math.cos(se)).add(Fe.scale(Math.sin(se))),ye.origin=pe.add(Se.scale(1e-5)),ye.direction=Se,ye.length=f,Be=ye.intersectsMesh(e),Be.hit&&(ft=Be.pickedPoint.subtract(pe).length(),dt=te(0,1)*ft,pe.addInPlace(Se.scale(dt)))),Z.position=pe.clone(),this._positions.push(Z.position.x,Z.position.y,Z.position.z),o!==void 0?_&&(be=$.add(W.scale(ee)).add(Ze.scale(ee*xe)),o?i&&t._groupImageData!==null?(Pe=t._groupImgWidth,_t=t._groupImgHeight,re=this._getColorIndicesForCoord(t,Math.round(be.x*Pe),Math.round(be.y*_t),Pe),Z.color=re,this._colors.push(re.r,re.g,re.b,re.a)):x?(U=_e.add(lt.scale(ee)).add(ut.scale(ee*xe)),Z.color=new V(U.x,U.y,U.z,U.w),this._colors.push(U.x,U.y,U.z,U.w)):(U=_e.set(Math.random(),Math.random(),Math.random(),1),Z.color=new V(U.x,U.y,U.z,U.w),this._colors.push(U.x,U.y,U.z,U.w)):(Z.uv=be.clone(),this._uvs.push(Z.uv.x,Z.uv.y))):(r?(xt.set(r.r,r.g,r.b),pt=te(-n,n),mt=te(-n,n),Me=xt.toHSV(),gt=Me.r,ie=Me.g+pt,oe=Me.b+mt,ie<0&&(ie=0),ie>1&&(ie=1),oe<0&&(oe=0),oe>1&&(oe=1),we.HSVtoRGBToRef(gt,ie,oe,ve),U.set(ve.r,ve.g,ve.b,1)):U=_e.set(Math.random(),Math.random(),Math.random(),1),Z.color=new V(U.x,U.y,U.z,U.w),this._colors.push(U.x,U.y,U.z,U.w))}}_colorFromTexture(e,t,s){if(e.material===null){H.Warn(e.name+"has no material."),t._groupImageData=null,this._setPointsColorOrUV(e,t,s,!0,!1);return}const i=e.material.getActiveTextures();if(i.length===0){H.Warn(e.name+"has no usable texture."),t._groupImageData=null,this._setPointsColorOrUV(e,t,s,!0,!1);return}const r=e.clone();r.setEnabled(!1),this._promises.push(new Promise(n=>{Bt.WhenAllReady(i,()=>{let a=t._textureNb;a<0&&(a=0),a>i.length-1&&(a=i.length-1);const l=()=>{t._groupImgWidth=i[a].getSize().width,t._groupImgHeight=i[a].getSize().height,this._setPointsColorOrUV(r,t,s,!0,!0,void 0,void 0,i[a].coordinatesIndex),r.dispose(),n()};t._groupImageData=null;const f=i[a].readPixels();f?f.then(p=>{t._groupImageData=p,l()}):l()})}))}_calculateDensity(e,t,s){let o,i,r,n,a,l,f,p,S,_,x,b;const C=q.Zero(),c=q.Zero(),g=q.Zero(),h=q.Zero(),y=q.Zero(),M=q.Zero();let u;const d=[];let w=0;const v=s.length/3;for(let R=0;R<v;R++)o=s[3*R],i=s[3*R+1],r=s[3*R+2],n=t[3*o],a=t[3*o+1],l=t[3*o+2],f=t[3*i],p=t[3*i+1],S=t[3*i+2],_=t[3*r],x=t[3*r+1],b=t[3*r+2],C.set(n,a,l),c.set(f,p,S),g.set(_,x,b),c.subtractToRef(C,h),g.subtractToRef(c,y),q.CrossToRef(h,y,M),u=.5*M.length(),w+=u,d[R]=w;const E=new Array(v);let A=e;for(let R=v-1;R>0;R--){const k=d[R];if(k===0)E[R]=0;else{const D=(k-d[R-1])/k*A,z=Math.floor(D),F=D-z,T=+(Math.random()<F),B=z+T;E[R]=B,A-=B}}return E[0]=A,E}addPoints(e,t=this._randomUnitVector){const s=new Oe(this._groupCounter,t);let o,i=this.nbParticles;for(let r=0;r<e;r++)o=this._addParticle(i,s,this._groupCounter,r),s&&s._positionFunction&&s._positionFunction(o,i,r),this._positions.push(o.position.x,o.position.y,o.position.z),o.color&&this._colors.push(o.color.r,o.color.g,o.color.b,o.color.a),o.uv&&this._uvs.push(o.uv.x,o.uv.y),i++;return this.nbParticles+=e,this._groupCounter++,this._groupCounter}addSurfacePoints(e,t,s,o,i){let r=s||0;(isNaN(r)||r<0||r>3)&&(r=0);const n=e.getVerticesData(Y.PositionKind),a=e.getIndices();this._groups.push(this._groupCounter);const l=new Oe(this._groupCounter,null);switch(l._groupDensity=this._calculateDensity(t,n,a),r===2?l._textureNb=o||0:o=o||new V(1,1,1,1),r){case 2:this._colorFromTexture(e,l,!1);break;case 1:this._setPointsColorOrUV(e,l,!1,!1,!1);break;case 0:this._setPointsColorOrUV(e,l,!1);break;case 3:this._setPointsColorOrUV(e,l,!1,void 0,void 0,o,i);break}return this.nbParticles+=t,this._groupCounter++,this._groupCounter-1}addVolumePoints(e,t,s,o,i){let r=s||0;(isNaN(r)||r<0||r>3)&&(r=0);const n=e.getVerticesData(Y.PositionKind),a=e.getIndices();this._groups.push(this._groupCounter);const l=new Oe(this._groupCounter,null);switch(l._groupDensity=this._calculateDensity(t,n,a),r===2?l._textureNb=o||0:o=o||new V(1,1,1,1),r){case 2:this._colorFromTexture(e,l,!0);break;case 1:this._setPointsColorOrUV(e,l,!0,!1,!1);break;case 0:this._setPointsColorOrUV(e,l,!0);break;case 3:this._setPointsColorOrUV(e,l,!0,void 0,void 0,o,i);break}return this.nbParticles+=t,this._groupCounter++,this._groupCounter-1}setParticles(e=0,t=this.nbParticles-1,s=!0){var h,y;if(!this._updatable||!this._isReady)return this;this.beforeUpdateParticles(e,t,s);const o=Ne.Matrix[0],i=this.mesh,r=this._colors32,n=this._positions32,a=this._uvs32,l=Ne.Vector3,f=l[5].copyFromFloats(1,0,0),p=l[6].copyFromFloats(0,1,0),S=l[7].copyFromFloats(0,0,1),_=l[8].setAll(Number.MAX_VALUE),x=l[9].setAll(-Number.MAX_VALUE);Te.IdentityToRef(o);let b;if((h=this.mesh)!=null&&h.isFacetDataEnabled&&(this._computeBoundingBox=!0),t=t>=this.nbParticles?this.nbParticles-1:t,this._computeBoundingBox&&(e!=0||t!=this.nbParticles-1)){const M=(y=this.mesh)==null?void 0:y.getBoundingInfo();M&&(_.copyFrom(M.minimum),x.copyFrom(M.maximum))}let C,c,g;for(let M=e;M<=t;M++){const u=this.particles[M];b=u.idx,C=3*b,c=4*b,g=2*b,this.updateParticle(u);const d=u._rotationMatrix,w=u.position,v=u._globalPosition;if(this._computeParticleRotation&&u.getRotationMatrix(o),u.parentId!==null){const I=this.particles[u.parentId],L=I._rotationMatrix,X=I._globalPosition,$=w.x*L[1]+w.y*L[4]+w.z*L[7],fe=w.x*L[0]+w.y*L[3]+w.z*L[6],ge=w.x*L[2]+w.y*L[5]+w.z*L[8];if(v.x=X.x+fe,v.y=X.y+$,v.z=X.z+ge,this._computeParticleRotation){const W=o.m;d[0]=W[0]*L[0]+W[1]*L[3]+W[2]*L[6],d[1]=W[0]*L[1]+W[1]*L[4]+W[2]*L[7],d[2]=W[0]*L[2]+W[1]*L[5]+W[2]*L[8],d[3]=W[4]*L[0]+W[5]*L[3]+W[6]*L[6],d[4]=W[4]*L[1]+W[5]*L[4]+W[6]*L[7],d[5]=W[4]*L[2]+W[5]*L[5]+W[6]*L[8],d[6]=W[8]*L[0]+W[9]*L[3]+W[10]*L[6],d[7]=W[8]*L[1]+W[9]*L[4]+W[10]*L[7],d[8]=W[8]*L[2]+W[9]*L[5]+W[10]*L[8]}}else if(v.x=0,v.y=0,v.z=0,this._computeParticleRotation){const I=o.m;d[0]=I[0],d[1]=I[1],d[2]=I[2],d[3]=I[4],d[4]=I[5],d[5]=I[6],d[6]=I[8],d[7]=I[9],d[8]=I[10]}const A=l[11];u.translateFromPivot?A.setAll(0):A.copyFrom(u.pivot);const R=l[0];R.copyFrom(u.position);const k=R.x-u.pivot.x,O=R.y-u.pivot.y,D=R.z-u.pivot.z;let z=k*d[0]+O*d[3]+D*d[6],F=k*d[1]+O*d[4]+D*d[7],T=k*d[2]+O*d[5]+D*d[8];z+=A.x,F+=A.y,T+=A.z;const B=n[C]=v.x+f.x*z+p.x*F+S.x*T,N=n[C+1]=v.y+f.y*z+p.y*F+S.y*T,j=n[C+2]=v.z+f.z*z+p.z*F+S.z*T;if(this._computeBoundingBox&&(_.minimizeInPlaceFromFloats(B,N,j),x.maximizeInPlaceFromFloats(B,N,j)),this._computeParticleColor&&u.color){const I=u.color,L=this._colors32;L[c]=I.r,L[c+1]=I.g,L[c+2]=I.b,L[c+3]=I.a}if(this._computeParticleTexture&&u.uv){const I=u.uv,L=this._uvs32;L[g]=I.x,L[g+1]=I.y}}return i&&(s&&(this._computeParticleColor&&i.updateVerticesData(Y.ColorKind,r,!1,!1),this._computeParticleTexture&&i.updateVerticesData(Y.UVKind,a,!1,!1),i.updateVerticesData(Y.PositionKind,n,!1,!1)),this._computeBoundingBox&&(i.hasBoundingInfo?i.getBoundingInfo().reConstruct(_,x,i._worldMatrix):i.buildBoundingInfo(_,x,i._worldMatrix))),this.afterUpdateParticles(e,t,s),this}dispose(){var e;(e=this.mesh)==null||e.dispose(),this.vars=null,this._positions=null,this._indices=null,this._normals=null,this._uvs=null,this._colors=null,this._indices32=null,this._positions32=null,this._uvs32=null,this._colors32=null}refreshVisibleSize(){var e;return this._isVisibilityBoxLocked||(e=this.mesh)==null||e.refreshBoundingInfo(),this}setVisibilityBox(e){if(!this.mesh)return;const t=e/2;this.mesh.buildBoundingInfo(new q(-t,-t,-t),new q(t,t,t))}get isAlwaysVisible(){return this._alwaysVisible}set isAlwaysVisible(e){this.mesh&&(this._alwaysVisible=e,this.mesh.alwaysSelectAsActiveMesh=e)}set computeParticleRotation(e){this._computeParticleRotation=e}set computeParticleColor(e){this._computeParticleColor=e}set computeParticleTexture(e){this._computeParticleTexture=e}get computeParticleColor(){return this._computeParticleColor}get computeParticleTexture(){return this._computeParticleTexture}set computeBoundingBox(e){this._computeBoundingBox=e}get computeBoundingBox(){return this._computeBoundingBox}initParticles(){}recycleParticle(e){return e}updateParticle(e){return e}beforeUpdateParticles(e,t,s){}afterUpdateParticles(e,t,s){}}const St=.28209479177387814;async function de(m,e,t){return await new Promise((o,i)=>{const r=t.createCanvasImage();if(!r)throw new Error("Failed to create ImageBitmap");r.onload=()=>{try{const a=t.createCanvas(r.width,r.height);if(!a)throw new Error("Failed to create canvas");const l=a.getContext("2d");if(!l)throw new Error("Failed to get 2D context");l.drawImage(r,0,0);const f=l.getImageData(0,0,a.width,a.height);o({bits:new Uint8Array(f.data.buffer),width:f.width,height:f.height})}catch(a){i(`Error loading image ${r.src} with exception: ${a}`)}},r.onerror=a=>{i(`Error loading image ${r.src} with exception: ${a}`)},r.crossOrigin="anonymous";let n;if(typeof m=="string"){if(!e)throw new Error("filename is required when using a URL");r.src=m+e}else{const a=new Blob([m],{type:"image/webp"});n=URL.createObjectURL(a),r.src=n}})}async function Gt(m,e,t){const s=m.count?m.count:m.means.shape[0],o=3*4+3*4+4+4,i=new ArrayBuffer(o*s),r=new Float32Array(i),n=new Float32Array(i),a=new Uint8ClampedArray(i),l=new Uint8ClampedArray(i),f=c=>Math.sign(c)*(Math.exp(Math.abs(c))-1),p=e[0].bits,S=e[1].bits;if(!Array.isArray(m.means.mins)||!Array.isArray(m.means.maxs))throw new Error("Missing arrays in SOG data.");for(let c=0;c<s;c++){const g=c*4;for(let h=0;h<3;h++){const y=m.means.mins[h],M=m.means.maxs[h],u=S[g+h],d=p[g+h],w=u<<8|d,v=he.Lerp(y,M,w/65535);r[c*8+h]=f(v)}}const _=e[2].bits;if(m.version===2){if(!m.scales.codebook)throw new Error("Missing codebook in SOG version 2 scales data.");for(let c=0;c<s;c++){const g=c*4;for(let h=0;h<3;h++){const y=m.scales.codebook[_[g+h]],M=Math.exp(y);n[c*8+3+h]=M}}}else{if(!Array.isArray(m.scales.mins)||!Array.isArray(m.scales.maxs))throw new Error("Missing arrays in SOG scales data.");for(let c=0;c<s;c++){const g=c*4;for(let h=0;h<3;h++){const y=_[g+h],M=he.Lerp(m.scales.mins[h],m.scales.maxs[h],y/255),u=Math.exp(M);n[c*8+3+h]=u}}}const x=e[4].bits;if(m.version===2){if(!m.sh0.codebook)throw new Error("Missing codebook in SOG version 2 sh0 data.");for(let c=0;c<s;c++){const g=c*4;for(let h=0;h<3;h++){const y=.5+m.sh0.codebook[x[g+h]]*St;a[c*32+24+h]=Math.max(0,Math.min(255,Math.round(255*y)))}a[c*32+24+3]=x[g+3]}}else{if(!Array.isArray(m.sh0.mins)||!Array.isArray(m.sh0.maxs))throw new Error("Missing arrays in SOG sh0 data.");for(let c=0;c<s;c++){const g=c*4;for(let h=0;h<4;h++){const y=m.sh0.mins[h],M=m.sh0.maxs[h],u=x[g+h],d=he.Lerp(y,M,u/255);let w;h<3?w=.5+d*St:w=1/(1+Math.exp(-d)),a[c*32+24+h]=Math.max(0,Math.min(255,Math.round(255*w)))}}}const b=c=>(c/255-.5)*2/Math.SQRT2,C=e[3].bits;for(let c=0;c<s;c++){const g=C[c*4+0],h=C[c*4+1],y=C[c*4+2],M=C[c*4+3],u=b(g),d=b(h),w=b(y),v=M-252,E=u*u+d*d+w*w,A=Math.sqrt(Math.max(0,1-E));let R;switch(v){case 0:R=[A,u,d,w];break;case 1:R=[u,A,d,w];break;case 2:R=[u,d,A,w];break;case 3:R=[u,d,w,A];break;default:throw new Error("Invalid quaternion mode")}l[c*32+28+0]=R[0]*127.5+127.5,l[c*32+28+1]=R[1]*127.5+127.5,l[c*32+28+2]=R[2]*127.5+127.5,l[c*32+28+3]=R[3]*127.5+127.5}if(m.shN){const c=m.shN.bands?(m.shN.bands+1)**2-1:m.shN.shape[1]/3,g=m.shN.bands!==void 0&&m.shN.bands!==null?m.shN.bands:Math.round(Math.sqrt(c+1)-1),h=e[5].bits,y=e[6].bits,M=e[5].width,u=c*3,d=Math.ceil(u/16),v=t.getEngine().getCaps().maxTextureSize,E=Math.ceil(s/v),A=je(d,E*v*4*4);if(m.version===2){if(!m.shN.codebook)throw new Error("Missing codebook in SOG version 2 shN data.");for(let R=0;R<s;R++){const k=y[R*4+0]+(y[R*4+1]<<8),O=k%64*c,D=Math.floor(k/64);for(let z=0;z<c;z++)for(let F=0;F<3;F++){const T=z*3+F,B=Math.floor(T/16),N=A[B],j=T%16,I=R*16,L=m.shN.codebook[h[(O+z)*4+F+D*M*4]]*127.5+127.5;N[j+I]=Math.max(0,Math.min(255,L))}}}else for(let R=0;R<s;R++){const k=y[R*4+0]+(y[R*4+1]<<8),O=k%64*c,D=Math.floor(k/64),z=m.shN.mins,F=m.shN.maxs;for(let T=0;T<3;T++)for(let B=0;B<c/3;B++){const N=B*3+T,j=Math.floor(N/16),I=A[j],L=N%16,X=R*16,$=he.Lerp(z,F,h[(O+B)*4+T+D*M*4]/255)*127.5+127.5;I[L+X]=Math.max(0,Math.min(255,$))}}return await new Promise(R=>{R({mode:0,data:i,hasVertexColors:!1,sh:A,shDegree:g})})}return await new Promise(c=>{c({mode:0,data:i,hasVertexColors:!1})})}async function Xt(m,e,t){let s,o;if(m instanceof Map){o=m;const n=o.get("meta.json");if(!n)throw new Error("meta.json not found in files Map");s=JSON.parse(new TextDecoder().decode(n))}else s=m;const i=[...s.means.files,...s.scales.files,...s.quats.files,...s.sh0.files];s.shN&&i.push(...s.shN.files);const r=await Promise.all(i.map(async n=>{if(o&&o.has(n)){const a=o.get(n);return await de(a,n,t.getEngine())}else return await de(e,n,t.getEngine())}));return await Gt(s,r,t)}function Ht(m,e,t,s){const o=new qe(e,t,s,P.TEXTUREFORMAT_RGBA,m,!1,!1,P.TEXTURE_NEAREST_SAMPLINGMODE,P.TEXTURETYPE_UNSIGNED_BYTE);return o.wrapU=P.TEXTURE_CLAMP_ADDRESSMODE,o.wrapV=P.TEXTURE_CLAMP_ADDRESSMODE,o}function Ve(m,e){return Ht(m,e.bits,e.width,e.height)}async function Ie(m,e,t){const s=t.getEngine();if(typeof createImageBitmap=="function")try{const i=e.toLowerCase().endsWith(".png")?"image/png":"image/webp";let r;if(typeof m=="string"){const a=await Ae.LoadFileAsync(m+e,!0);r=new Blob([a],{type:i})}else r=new Blob([m],{type:i});const n=await createImageBitmap(r,{premultiplyAlpha:"none",colorSpaceConversion:"none"});try{const a=new qe(null,n.width,n.height,P.TEXTUREFORMAT_RGBA,t,!1,!1,P.TEXTURE_NEAREST_SAMPLINGMODE,P.TEXTURETYPE_UNSIGNED_BYTE);a.wrapU=P.TEXTURE_CLAMP_ADDRESSMODE,a.wrapV=P.TEXTURE_CLAMP_ADDRESSMODE;const l=a.getInternalTexture();return l&&s.updateDynamicTexture(l,n,!1,!1),a}finally{n.close()}}catch{}const o=await de(m,e,s);return Ve(t,o)}function jt(m,e,t,s){const o=r=>Math.sign(r)*(Math.exp(Math.abs(r))-1);if(!Array.isArray(m.means.mins)||!Array.isArray(m.means.maxs))throw new Error("Missing arrays in SOG data.");const i=new Float32Array(s*4);for(let r=0;r<s;r++){const n=r*4;for(let a=0;a<3;a++){const l=t[n+a]<<8|e[n+a],f=he.Lerp(m.means.mins[a],m.means.maxs[a],l/65535);i[r*4+a]=o(f)}i[r*4+3]=1}return i}async function Ge(m,e,t,s=!0,o,i){var O,D,z,F;let r,n;if(m instanceof Map){n=m;const T=n.get("meta.json");if(!T)throw new Error("meta.json not found in files Map");r=JSON.parse(new TextDecoder().decode(T))}else r=m;const a=async T=>{if(n&&n.has(T))return await de(n.get(T),T,t.getEngine());if(o){const B=new Uint8Array(await o.loadFileAsync(e+T,i));return await de(B,T,t.getEngine())}return await de(e,T,t.getEngine())},l=async T=>{if(n&&n.has(T))return await Ie(n.get(T),T,t);if(o){const B=new Uint8Array(await o.loadFileAsync(e+T,i));return await Ie(B,T,t)}return await Ie(e,T,t)},f=[...r.scales.files,...r.quats.files,...r.sh0.files,...((O=r.shN)==null?void 0:O.files)??[]];let p,S,_,x,b=null,C;if(s){const[T,B]=await Promise.all([Promise.all(r.means.files.map(a)),Promise.all(f.map(l))]);b=[T[0],T[1]],C=B,p=Ve(t,T[0]),S=Ve(t,T[1]),_=T[0].width,x=T[0].height}else{const[T,B]=await Promise.all([Promise.all(r.means.files.map(l)),Promise.all(f.map(l))]);C=B,p=T[0],S=T[1];const N=p.getSize();_=N.width,x=N.height}const c=r.count??r.means.shape[0],g=_*x;if(g<c)throw new Error(`SOG texture contains ${g} texels, but metadata references ${c} splats.`);const h=C[0],y=C[1],M=C[2];let u,d,w=0,v=0;r.shN&&C.length>=5&&(u=C[3],d=C[4],w=r.shN.bands?(r.shN.bands+1)**2-1:r.shN.shape[1]/3,v=r.shN.bands??Math.round(Math.sqrt(w+1)-1));let E;if(r.version===2){const B=new Float32Array(768);r.scales.codebook&&B.set(r.scales.codebook.slice(0,256),0),r.sh0.codebook&&B.set(r.sh0.codebook.slice(0,256),256),(D=r.shN)!=null&&D.codebook&&B.set(r.shN.codebook.slice(0,256),256*2),E=new qe(B,256*3,1,P.TEXTUREFORMAT_R,t,!1,!1,P.TEXTURE_NEAREST_SAMPLINGMODE,P.TEXTURETYPE_FLOAT),E.wrapU=P.TEXTURE_CLAMP_ADDRESSMODE,E.wrapV=P.TEXTURE_CLAMP_ADDRESSMODE}const A=r.means.mins,R=r.means.maxs,k={version:r.version===2?2:1,splatCount:c,shDegree:v,meansTextureL:p,meansTextureU:S,scalesTexture:h,quatsTexture:y,sh0Texture:M,shCentroidsTexture:u,shLabelsTexture:d,codebookTexture:E,meansMin:[A[0],A[1],A[2]],meansMax:[R[0],R[1],R[2]],scalesMin:Array.isArray(r.scales.mins)?[r.scales.mins[0],r.scales.mins[1],r.scales.mins[2]]:void 0,scalesMax:Array.isArray(r.scales.maxs)?[r.scales.maxs[0],r.scales.maxs[1],r.scales.maxs[2]]:void 0,sh0Min:Array.isArray(r.sh0.mins)?[r.sh0.mins[0],r.sh0.mins[1],r.sh0.mins[2],r.sh0.mins[3]]:void 0,sh0Max:Array.isArray(r.sh0.maxs)?[r.sh0.maxs[0],r.sh0.maxs[1],r.sh0.maxs[2],r.sh0.maxs[3]]:void 0,shnMin:typeof((z=r.shN)==null?void 0:z.mins)=="number"?r.shN.mins:void 0,shnMax:typeof((F=r.shN)==null?void 0:F.maxs)=="number"?r.shN.maxs:void 0,shCoeffCount:w,positions:b?jt(r,b[0].bits,b[1].bits,c):new Float32Array(0)};return{mode:0,data:new ArrayBuffer(0),hasVertexColors:!1,shDegree:v,sogTextures:k}}const le=`precision highp float;
attribute vec3 position;
void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
}
`,Zt=`precision highp float;
precision highp int;

uniform sampler2D sogMeansLTex;
uniform sampler2D sogMeansUTex;
uniform sampler2D sogScalesTex;
uniform sampler2D sogQuatsTex;
uniform sampler2D sogSh0Tex;
uniform sampler2D sogCodebookTex;

uniform vec3 sogMeansMin;
uniform vec3 sogMeansMax;
uniform vec3 sogScalesMin;
uniform vec3 sogScalesMax;
uniform vec4 sogSh0Min;
uniform vec4 sogSh0Max;
uniform int uVersion;
uniform int uOffset;
uniform int uCount;
uniform int uDestWidth;
uniform int uSrcWidth;

layout(location = 0) out vec4 glFragData[4];

mat3 transposeM(mat3 m) {
    return mat3(m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]);
}

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int global = p.y * uDestWidth + p.x;
    if (global < uOffset || global >= uOffset + uCount) {
        discard;
    }
    int k = global - uOffset;
    ivec2 src = ivec2(k - (k / uSrcWidth) * uSrcWidth, k / uSrcWidth);

    vec3 mL = texelFetch(sogMeansLTex, src, 0).xyz;
    vec3 mU = texelFetch(sogMeansUTex, src, 0).xyz;
    vec3 sRaw = texelFetch(sogScalesTex, src, 0).xyz;
    vec4 qRaw = texelFetch(sogQuatsTex, src, 0);
    vec4 c0 = texelFetch(sogSh0Tex, src, 0);

    // Position: q16 = (u<<8)|l normalized; n = lerp(min,max,q16); pos = sign(n)*(exp(|n|)-1)
    vec3 q16 = (mU * 256.0 + mL) * (255.0 / 65535.0);
    vec3 nPos = mix(sogMeansMin, sogMeansMax, q16);
    vec3 center = sign(nPos) * (exp(abs(nPos)) - vec3(1.0));

    // Scale (v1: lerp+exp ; v2: codebook lookup)
    vec3 splatScale;
    if (uVersion == 2) {
        vec3 sIdx = floor(sRaw * 255.0 + 0.5);
        splatScale.x = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.x), 0), 0).r);
        splatScale.y = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.y), 0), 0).r);
        splatScale.z = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.z), 0), 0).r);
    } else {
        splatScale = exp(mix(sogScalesMin, sogScalesMax, sRaw));
    }

    // Quaternion (largest-omitted, mode in alpha as 252 + omitted-index)
    const float invSqrt2 = 0.70710678118;
    vec3 qabc = (qRaw.xyz - vec3(0.5)) * 2.0 * invSqrt2;
    int qMode = int(qRaw.w * 255.0 + 0.5) - 252;
    float qd = sqrt(max(0.0, 1.0 - dot(qabc, qabc)));
    vec4 quat;
    if (qMode == 0) {
        quat = vec4(qd, qabc.x, qabc.y, qabc.z);
    } else if (qMode == 1) {
        quat = vec4(qabc.x, qd, qabc.y, qabc.z);
    } else if (qMode == 2) {
        quat = vec4(qabc.x, qabc.y, qd, qabc.z);
    } else {
        quat = vec4(qabc.x, qabc.y, qabc.z, qd);
    }

    float qw = quat.x, qx = quat.y, qy = quat.z, qz = quat.w;
    mat3 R = mat3(
        1.0 - 2.0 * (qy * qy + qz * qz), 2.0 * (qx * qy + qw * qz), 2.0 * (qx * qz - qw * qy),
        2.0 * (qx * qy - qw * qz), 1.0 - 2.0 * (qx * qx + qz * qz), 2.0 * (qy * qz + qw * qx),
        2.0 * (qx * qz + qw * qy), 2.0 * (qy * qz - qw * qx), 1.0 - 2.0 * (qx * qx + qy * qy)
    );
    mat3 S2 = mat3(
        4.0 * splatScale.x * splatScale.x, 0.0, 0.0,
        0.0, 4.0 * splatScale.y * splatScale.y, 0.0,
        0.0, 0.0, 4.0 * splatScale.z * splatScale.z
    );
    mat3 Sigma = R * S2 * transposeM(R);

    // Color (sh0)
    const float SH_C0 = 0.28209479177387814;
    vec3 colRgb;
    float colA;
    if (uVersion == 2) {
        vec3 c3;
        c3.x = texelFetch(sogCodebookTex, ivec2(256 + int(c0.x * 255.0 + 0.5), 0), 0).r;
        c3.y = texelFetch(sogCodebookTex, ivec2(256 + int(c0.y * 255.0 + 0.5), 0), 0).r;
        c3.z = texelFetch(sogCodebookTex, ivec2(256 + int(c0.z * 255.0 + 0.5), 0), 0).r;
        colRgb = vec3(0.5) + c3 * SH_C0;
        colA = c0.w;
    } else {
        vec4 cLerp = mix(sogSh0Min, sogSh0Max, c0);
        colRgb = vec3(0.5) + cLerp.xyz * SH_C0;
        colA = 1.0 / (1.0 + exp(-cLerp.w));
    }

    glFragData[0] = vec4(center, 1.0);
    glFragData[1] = vec4(Sigma[0][0], Sigma[0][1], Sigma[0][2], Sigma[1][1]);
    glFragData[2] = vec4(Sigma[1][2], Sigma[2][2], 0.0, 0.0);
    glFragData[3] = vec4(colRgb, colA);
}
`,ue=`
attribute position : vec3<f32>;
@vertex
fn main(input : VertexInputs) -> FragmentInputs {
    vertexOutputs.position = vec4<f32>(input.position.xy, 0.0, 1.0);
}
`,Yt=`
var sogMeansLTexSampler : sampler;
var sogMeansLTex : texture_2d<f32>;
var sogMeansUTexSampler : sampler;
var sogMeansUTex : texture_2d<f32>;
var sogScalesTexSampler : sampler;
var sogScalesTex : texture_2d<f32>;
var sogQuatsTexSampler : sampler;
var sogQuatsTex : texture_2d<f32>;
var sogSh0TexSampler : sampler;
var sogSh0Tex : texture_2d<f32>;
var sogCodebookTexSampler : sampler;
var sogCodebookTex : texture_2d<f32>;

uniform sogMeansMin : vec3<f32>;
uniform sogMeansMax : vec3<f32>;
uniform sogScalesMin : vec3<f32>;
uniform sogScalesMax : vec3<f32>;
uniform sogSh0Min : vec4<f32>;
uniform sogSh0Max : vec4<f32>;
uniform uVersion : i32;
uniform uOffset : i32;
uniform uCount : i32;
uniform uDestWidth : i32;
uniform uSrcWidth : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    let global : i32 = p.y * uniforms.uDestWidth + p.x;
    if (global < uniforms.uOffset || global >= uniforms.uOffset + uniforms.uCount) {
        discard;
    }
    let k : i32 = global - uniforms.uOffset;
    let src : vec2<i32> = vec2<i32>(k - (k / uniforms.uSrcWidth) * uniforms.uSrcWidth, k / uniforms.uSrcWidth);

    let mL : vec3<f32> = textureLoad(sogMeansLTex, src, 0).xyz;
    let mU : vec3<f32> = textureLoad(sogMeansUTex, src, 0).xyz;
    let sRaw : vec3<f32> = textureLoad(sogScalesTex, src, 0).xyz;
    let qRaw : vec4<f32> = textureLoad(sogQuatsTex, src, 0);
    let c0 : vec4<f32> = textureLoad(sogSh0Tex, src, 0);

    let q16 : vec3<f32> = (mU * 256.0 + mL) * (255.0 / 65535.0);
    let nPos : vec3<f32> = mix(uniforms.sogMeansMin, uniforms.sogMeansMax, q16);
    let center : vec3<f32> = sign(nPos) * (exp(abs(nPos)) - vec3<f32>(1.0));

    var splatScale : vec3<f32>;
    if (uniforms.uVersion == 2) {
        let sIdx : vec3<f32> = floor(sRaw * 255.0 + 0.5);
        splatScale.x = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.x), 0), 0).r);
        splatScale.y = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.y), 0), 0).r);
        splatScale.z = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.z), 0), 0).r);
    } else {
        splatScale = exp(mix(uniforms.sogScalesMin, uniforms.sogScalesMax, sRaw));
    }

    let invSqrt2 : f32 = 0.70710678118;
    let qabc : vec3<f32> = (qRaw.xyz - vec3<f32>(0.5)) * 2.0 * invSqrt2;
    let qMode : i32 = i32(qRaw.w * 255.0 + 0.5) - 252;
    let qd : f32 = sqrt(max(0.0, 1.0 - dot(qabc, qabc)));
    var quat : vec4<f32>;
    if (qMode == 0) {
        quat = vec4<f32>(qd, qabc.x, qabc.y, qabc.z);
    } else if (qMode == 1) {
        quat = vec4<f32>(qabc.x, qd, qabc.y, qabc.z);
    } else if (qMode == 2) {
        quat = vec4<f32>(qabc.x, qabc.y, qd, qabc.z);
    } else {
        quat = vec4<f32>(qabc.x, qabc.y, qabc.z, qd);
    }

    let qw : f32 = quat.x;
    let qx : f32 = quat.y;
    let qy : f32 = quat.z;
    let qz : f32 = quat.w;
    let R : mat3x3<f32> = mat3x3<f32>(
        1.0 - 2.0 * (qy * qy + qz * qz), 2.0 * (qx * qy + qw * qz), 2.0 * (qx * qz - qw * qy),
        2.0 * (qx * qy - qw * qz), 1.0 - 2.0 * (qx * qx + qz * qz), 2.0 * (qy * qz + qw * qx),
        2.0 * (qx * qz + qw * qy), 2.0 * (qy * qz - qw * qx), 1.0 - 2.0 * (qx * qx + qy * qy)
    );
    let S2 : mat3x3<f32> = mat3x3<f32>(
        4.0 * splatScale.x * splatScale.x, 0.0, 0.0,
        0.0, 4.0 * splatScale.y * splatScale.y, 0.0,
        0.0, 0.0, 4.0 * splatScale.z * splatScale.z
    );
    let Sigma : mat3x3<f32> = R * S2 * transpose(R);

    let SH_C0 : f32 = 0.28209479177387814;
    var colRgb : vec3<f32>;
    var colA : f32;
    if (uniforms.uVersion == 2) {
        var c3 : vec3<f32>;
        c3.x = textureLoad(sogCodebookTex, vec2<i32>(256 + i32(c0.x * 255.0 + 0.5), 0), 0).r;
        c3.y = textureLoad(sogCodebookTex, vec2<i32>(256 + i32(c0.y * 255.0 + 0.5), 0), 0).r;
        c3.z = textureLoad(sogCodebookTex, vec2<i32>(256 + i32(c0.z * 255.0 + 0.5), 0), 0).r;
        colRgb = vec3<f32>(0.5) + c3 * SH_C0;
        colA = c0.w;
    } else {
        let cLerp : vec4<f32> = mix(uniforms.sogSh0Min, uniforms.sogSh0Max, c0);
        colRgb = vec3<f32>(0.5) + cLerp.xyz * SH_C0;
        colA = 1.0 / (1.0 + exp(-cLerp.w));
    }

    fragmentOutputs.fragData0 = vec4<f32>(center, 1.0);
    fragmentOutputs.fragData1 = vec4<f32>(Sigma[0][0], Sigma[0][1], Sigma[0][2], Sigma[1][1]);
    fragmentOutputs.fragData2 = vec4<f32>(Sigma[1][2], Sigma[2][2], 0.0, 0.0);
    fragmentOutputs.fragData3 = vec4<f32>(colRgb, colA);
}
`,Qt="gsSogRotDecodeToWorkBuffer",$t=`precision highp float;
precision highp int;

uniform sampler2D sogScalesTex;
uniform sampler2D sogQuatsTex;
uniform sampler2D sogCodebookTex;

uniform vec3 sogScalesMin;
uniform vec3 sogScalesMax;
uniform int uVersion;
uniform int uOffset;
uniform int uCount;
uniform int uDestWidth;
uniform int uSrcWidth;

layout(location = 0) out vec4 glFragData[3];

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int global = p.y * uDestWidth + p.x;
    if (global < uOffset || global >= uOffset + uCount) {
        discard;
    }
    int k = global - uOffset;
    ivec2 src = ivec2(k - (k / uSrcWidth) * uSrcWidth, k / uSrcWidth);

    vec3 sRaw = texelFetch(sogScalesTex, src, 0).xyz;
    vec4 qRaw = texelFetch(sogQuatsTex, src, 0);

    vec3 splatScale;
    if (uVersion == 2) {
        vec3 sIdx = floor(sRaw * 255.0 + 0.5);
        splatScale.x = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.x), 0), 0).r);
        splatScale.y = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.y), 0), 0).r);
        splatScale.z = exp(texelFetch(sogCodebookTex, ivec2(int(sIdx.z), 0), 0).r);
    } else {
        splatScale = exp(mix(sogScalesMin, sogScalesMax, sRaw));
    }

    const float invSqrt2 = 0.70710678118;
    vec3 qabc = (qRaw.xyz - vec3(0.5)) * 2.0 * invSqrt2;
    int qMode = int(qRaw.w * 255.0 + 0.5) - 252;
    float qd = sqrt(max(0.0, 1.0 - dot(qabc, qabc)));
    vec4 quat;
    if (qMode == 0) {
        quat = vec4(qd, qabc.x, qabc.y, qabc.z);
    } else if (qMode == 1) {
        quat = vec4(qabc.x, qd, qabc.y, qabc.z);
    } else if (qMode == 2) {
        quat = vec4(qabc.x, qabc.y, qd, qabc.z);
    } else {
        quat = vec4(qabc.x, qabc.y, qabc.z, qd);
    }

    float qw = quat.x, qx = quat.y, qy = quat.z, qz = quat.w;
    mat3 R = mat3(
        1.0 - 2.0 * (qy * qy + qz * qz), 2.0 * (qx * qy + qw * qz), 2.0 * (qx * qz - qw * qy),
        2.0 * (qx * qy - qw * qz), 1.0 - 2.0 * (qx * qx + qz * qz), 2.0 * (qy * qz + qw * qx),
        2.0 * (qx * qz + qw * qy), 2.0 * (qy * qz - qw * qx), 1.0 - 2.0 * (qx * qx + qy * qy)
    );

    glFragData[0] = vec4(R[0], R[1].x);
    glFragData[1] = vec4(R[1].y, R[1].z, R[2].x, R[2].y);
    glFragData[2] = vec4(R[2].z, 2.0 * splatScale.x, 2.0 * splatScale.y, 2.0 * splatScale.z);
}
`,Kt=`
var sogScalesTexSampler : sampler;
var sogScalesTex : texture_2d<f32>;
var sogQuatsTexSampler : sampler;
var sogQuatsTex : texture_2d<f32>;
var sogCodebookTexSampler : sampler;
var sogCodebookTex : texture_2d<f32>;

uniform sogScalesMin : vec3<f32>;
uniform sogScalesMax : vec3<f32>;
uniform uVersion : i32;
uniform uOffset : i32;
uniform uCount : i32;
uniform uDestWidth : i32;
uniform uSrcWidth : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    let global : i32 = p.y * uniforms.uDestWidth + p.x;
    if (global < uniforms.uOffset || global >= uniforms.uOffset + uniforms.uCount) {
        discard;
    }
    let k : i32 = global - uniforms.uOffset;
    let src : vec2<i32> = vec2<i32>(k - (k / uniforms.uSrcWidth) * uniforms.uSrcWidth, k / uniforms.uSrcWidth);

    let sRaw : vec3<f32> = textureLoad(sogScalesTex, src, 0).xyz;
    let qRaw : vec4<f32> = textureLoad(sogQuatsTex, src, 0);

    var splatScale : vec3<f32>;
    if (uniforms.uVersion == 2) {
        let sIdx : vec3<f32> = floor(sRaw * 255.0 + 0.5);
        splatScale.x = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.x), 0), 0).r);
        splatScale.y = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.y), 0), 0).r);
        splatScale.z = exp(textureLoad(sogCodebookTex, vec2<i32>(i32(sIdx.z), 0), 0).r);
    } else {
        splatScale = exp(mix(uniforms.sogScalesMin, uniforms.sogScalesMax, sRaw));
    }

    let invSqrt2 : f32 = 0.70710678118;
    let qabc : vec3<f32> = (qRaw.xyz - vec3<f32>(0.5)) * 2.0 * invSqrt2;
    let qMode : i32 = i32(qRaw.w * 255.0 + 0.5) - 252;
    let qd : f32 = sqrt(max(0.0, 1.0 - dot(qabc, qabc)));
    var quat : vec4<f32>;
    if (qMode == 0) {
        quat = vec4<f32>(qd, qabc.x, qabc.y, qabc.z);
    } else if (qMode == 1) {
        quat = vec4<f32>(qabc.x, qd, qabc.y, qabc.z);
    } else if (qMode == 2) {
        quat = vec4<f32>(qabc.x, qabc.y, qd, qabc.z);
    } else {
        quat = vec4<f32>(qabc.x, qabc.y, qabc.z, qd);
    }

    let qw : f32 = quat.x;
    let qx : f32 = quat.y;
    let qy : f32 = quat.z;
    let qz : f32 = quat.w;
    let R : mat3x3<f32> = mat3x3<f32>(
        1.0 - 2.0 * (qy * qy + qz * qz), 2.0 * (qx * qy + qw * qz), 2.0 * (qx * qz - qw * qy),
        2.0 * (qx * qy - qw * qz), 1.0 - 2.0 * (qx * qx + qz * qz), 2.0 * (qy * qz + qw * qx),
        2.0 * (qx * qz + qw * qy), 2.0 * (qy * qz - qw * qx), 1.0 - 2.0 * (qx * qx + qy * qy)
    );

    fragmentOutputs.fragData0 = vec4<f32>(R[0], R[1].x);
    fragmentOutputs.fragData1 = vec4<f32>(R[1].y, R[1].z, R[2].x, R[2].y);
    fragmentOutputs.fragData2 = vec4<f32>(R[2].z, 2.0 * splatScale.x, 2.0 * splatScale.y, 2.0 * splatScale.z);
}
`,Jt="gsSogShDecodeToWorkBuffer",es=`precision highp float;
precision highp int;

uniform sampler2D sogShLabelsTex;
uniform sampler2D sogShCentroidsTex;
uniform sampler2D sogCodebookTex;
uniform float sogShnMin;
uniform float sogShnMax;
uniform int uVersion;
uniform int uOffset;
uniform int uCount;
uniform int uDestWidth;
uniform int uSrcWidth;
uniform int uCoeffs;
uniform int uShTextureIndex;

layout(location = 0) out uvec4 outSh;

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int global = p.y * uDestWidth + p.x;
    if (global < uOffset || global >= uOffset + uCount) {
        discard;
    }
    int kLocal = global - uOffset;

    // 16-bit label for this source splat (LSB in r, MSB in g), indexed over the labels texture's own width.
    ivec2 lsz = textureSize(sogShLabelsTex, 0);
    ivec2 lsrc = ivec2(kLocal - (kLocal / lsz.x) * lsz.x, kLocal / lsz.x);
    vec4 labelRaw = texelFetch(sogShLabelsTex, lsrc, 0);
    int n = int(labelRaw.r * 255.0 + 0.5) + int(labelRaw.g * 255.0 + 0.5) * 256;
    int u = (n - (n / 64) * 64) * uCoeffs;
    int v = n / 64;

    uint packed0 = 0u;
    uint packed1 = 0u;
    uint packed2 = 0u;
    uint packed3 = 0u;

    for (int b = 0; b < 16; b++) {
        int s = uShTextureIndex * 16 + b; // flat SH scalar index
        int kc = s / 3;                    // higher-order coefficient (0-based)
        int j = s - kc * 3;                // channel (0=r,1=g,2=b)
        float byteVal = 128.0;             // neutral (decompose(128) ~= 0)
        if (kc < uCoeffs) {
            vec4 centroidRaw = texelFetch(sogShCentroidsTex, ivec2(u + kc, v), 0);
            float ch = (j == 0) ? centroidRaw.r : ((j == 1) ? centroidRaw.g : centroidRaw.b);
            float coeff;
            if (uVersion == 2) {
                int cidx = int(ch * 255.0 + 0.5);
                coeff = texelFetch(sogCodebookTex, ivec2(512 + cidx, 0), 0).r;
            } else {
                coeff = mix(sogShnMin, sogShnMax, ch);
            }
            byteVal = clamp(coeff * 127.5 + 127.5, 0.0, 255.0);
        }
        uint bv = uint(byteVal + 0.5);
        int comp = b / 4;
        uint contrib = bv << uint((b - comp * 4) * 8);
        if (comp == 0) { packed0 |= contrib; }
        else if (comp == 1) { packed1 |= contrib; }
        else if (comp == 2) { packed2 |= contrib; }
        else { packed3 |= contrib; }
    }
    outSh = uvec4(packed0, packed1, packed2, packed3);
}
`,ts=`
var sogShLabelsTexSampler : sampler;
var sogShLabelsTex : texture_2d<f32>;
var sogShCentroidsTexSampler : sampler;
var sogShCentroidsTex : texture_2d<f32>;
var sogCodebookTexSampler : sampler;
var sogCodebookTex : texture_2d<f32>;

uniform sogShnMin : f32;
uniform sogShnMax : f32;
uniform uVersion : i32;
uniform uOffset : i32;
uniform uCount : i32;
uniform uDestWidth : i32;
uniform uSrcWidth : i32;
uniform uCoeffs : i32;
uniform uShTextureIndex : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    let global : i32 = p.y * uniforms.uDestWidth + p.x;
    if (global < uniforms.uOffset || global >= uniforms.uOffset + uniforms.uCount) {
        discard;
    }
    let kLocal : i32 = global - uniforms.uOffset;

    let lsz : vec2<i32> = vec2<i32>(textureDimensions(sogShLabelsTex, 0));
    let lsrc : vec2<i32> = vec2<i32>(kLocal - (kLocal / lsz.x) * lsz.x, kLocal / lsz.x);
    let labelRaw : vec4<f32> = textureLoad(sogShLabelsTex, lsrc, 0);
    let n : i32 = i32(labelRaw.r * 255.0 + 0.5) + i32(labelRaw.g * 255.0 + 0.5) * 256;
    let u : i32 = (n - (n / 64) * 64) * uniforms.uCoeffs;
    let v : i32 = n / 64;

    var packed : array<u32, 4> = array<u32, 4>(0u, 0u, 0u, 0u);

    for (var b : i32 = 0; b < 16; b = b + 1) {
        let s : i32 = uniforms.uShTextureIndex * 16 + b;
        let kc : i32 = s / 3;
        let j : i32 = s - kc * 3;
        var byteVal : f32 = 128.0;
        if (kc < uniforms.uCoeffs) {
            let centroidRaw : vec4<f32> = textureLoad(sogShCentroidsTex, vec2<i32>(u + kc, v), 0);
            var ch : f32 = centroidRaw.b;
            if (j == 0) { ch = centroidRaw.r; } else if (j == 1) { ch = centroidRaw.g; }
            var coeff : f32;
            if (uniforms.uVersion == 2) {
                let cidx : i32 = i32(ch * 255.0 + 0.5);
                coeff = textureLoad(sogCodebookTex, vec2<i32>(512 + cidx, 0), 0).r;
            } else {
                coeff = mix(uniforms.sogShnMin, uniforms.sogShnMax, ch);
            }
            byteVal = clamp(coeff * 127.5 + 127.5, 0.0, 255.0);
        }
        let bv : u32 = u32(byteVal + 0.5);
        let comp : i32 = b / 4;
        packed[comp] = packed[comp] | (bv << u32((b - comp * 4) * 8));
    }
    fragmentOutputs.fragData0 = vec4<u32>(packed[0], packed[1], packed[2], packed[3]);
}
`,ss="gsWorkBufferRelayout",is=`precision highp float;
precision highp int;

uniform sampler2D uMapTex;
uniform sampler2D uSrc0;
uniform sampler2D uSrc1;
uniform sampler2D uSrc2;
uniform sampler2D uSrc3;
uniform int uDstWidth;
uniform int uSrcWidth;
uniform int uUseMap;
// Region-scoped relayout (hosted compound atlas), both default 0 (standalone square path unchanged):
//   uSrcBaseOffset — added to the map's (region-local) source index so pass 1 reads the correct GLOBAL atlas texel.
//   uDstBaseRow    — subtracted from the atlas destination row so pass 2's identity copy reads the region-local temp.
uniform int uSrcBaseOffset;
uniform int uDstBaseRow;

layout(location = 0) out vec4 glFragData[4];

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int srcIdx;
    if (uUseMap == 1) {
        float m = texelFetch(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uSrcBaseOffset + int(m + 0.5);
    } else {
        srcIdx = (p.y - uDstBaseRow) * uDstWidth + p.x;
    }
    ivec2 s = ivec2(srcIdx - (srcIdx / uSrcWidth) * uSrcWidth, srcIdx / uSrcWidth);
    glFragData[0] = texelFetch(uSrc0, s, 0);
    glFragData[1] = texelFetch(uSrc1, s, 0);
    glFragData[2] = texelFetch(uSrc2, s, 0);
    glFragData[3] = texelFetch(uSrc3, s, 0);
}
`,os="gsWorkBufferShCopy",rs=`precision highp float;
precision highp int;
precision highp usampler2D;

uniform sampler2D uMapTex;
uniform usampler2D uSrcSh;
uniform int uDstWidth;
uniform int uSrcWidth;
uniform int uUseMap;
uniform int uSrcBaseOffset;
uniform int uDstBaseRow;

layout(location = 0) out uvec4 outSh;

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int srcIdx;
    if (uUseMap == 1) {
        float m = texelFetch(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uSrcBaseOffset + int(m + 0.5);
    } else {
        srcIdx = (p.y - uDstBaseRow) * uDstWidth + p.x;
    }
    ivec2 s = ivec2(srcIdx - (srcIdx / uSrcWidth) * uSrcWidth, srcIdx / uSrcWidth);
    outSh = texelFetch(uSrcSh, s, 0);
}
`,ns=`
var uMapTexSampler : sampler;
var uMapTex : texture_2d<f32>;
// Integer source sampled via textureLoad only — NO paired sampler (a sampler on a Uint texture fails WebGPU
// validation: "None of the supported sample types (Uint)"). Mirrors the draw shader's shTexture0 declaration.
var uSrcSh : texture_2d<u32>;

uniform uDstWidth : i32;
uniform uSrcWidth : i32;
uniform uUseMap : i32;
uniform uSrcBaseOffset : i32;
uniform uDstBaseRow : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    var srcIdx : i32;
    if (uniforms.uUseMap == 1) {
        let m : f32 = textureLoad(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uniforms.uSrcBaseOffset + i32(m + 0.5);
    } else {
        srcIdx = (p.y - uniforms.uDstBaseRow) * uniforms.uDstWidth + p.x;
    }
    let s : vec2<i32> = vec2<i32>(srcIdx - (srcIdx / uniforms.uSrcWidth) * uniforms.uSrcWidth, srcIdx / uniforms.uSrcWidth);
    // Wrap in an explicit vec4<u32> so the WGSL processor emits an integer fragData location (its detection keys
    // off a literal vec4<u32>/vec4u in the assignment; a bare textureLoad(...) would default to vec4<f32>).
    fragmentOutputs.fragData0 = vec4<u32>(textureLoad(uSrcSh, s, 0));
}
`,as="gsWorkBufferRotCopy",ls=`precision highp float;
precision highp int;

uniform sampler2D uMapTex;
uniform sampler2D uSrc0;
uniform sampler2D uSrc1;
uniform sampler2D uSrc2;
uniform int uDstWidth;
uniform int uSrcWidth;
uniform int uUseMap;
uniform int uSrcBaseOffset;
uniform int uDstBaseRow;

layout(location = 0) out vec4 glFragData[3];

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int srcIdx;
    if (uUseMap == 1) {
        float m = texelFetch(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uSrcBaseOffset + int(m + 0.5);
    } else {
        srcIdx = (p.y - uDstBaseRow) * uDstWidth + p.x;
    }
    ivec2 s = ivec2(srcIdx - (srcIdx / uSrcWidth) * uSrcWidth, srcIdx / uSrcWidth);
    glFragData[0] = texelFetch(uSrc0, s, 0);
    glFragData[1] = texelFetch(uSrc1, s, 0);
    glFragData[2] = texelFetch(uSrc2, s, 0);
}
`,us=`
var uMapTexSampler : sampler;
var uMapTex : texture_2d<f32>;
var uSrc0Sampler : sampler;
var uSrc0 : texture_2d<f32>;
var uSrc1Sampler : sampler;
var uSrc1 : texture_2d<f32>;
var uSrc2Sampler : sampler;
var uSrc2 : texture_2d<f32>;

uniform uDstWidth : i32;
uniform uSrcWidth : i32;
uniform uUseMap : i32;
uniform uSrcBaseOffset : i32;
uniform uDstBaseRow : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    var srcIdx : i32;
    if (uniforms.uUseMap == 1) {
        let m : f32 = textureLoad(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uniforms.uSrcBaseOffset + i32(m + 0.5);
    } else {
        srcIdx = (p.y - uniforms.uDstBaseRow) * uniforms.uDstWidth + p.x;
    }
    let s : vec2<i32> = vec2<i32>(srcIdx - (srcIdx / uniforms.uSrcWidth) * uniforms.uSrcWidth, srcIdx / uniforms.uSrcWidth);
    fragmentOutputs.fragData0 = textureLoad(uSrc0, s, 0);
    fragmentOutputs.fragData1 = textureLoad(uSrc1, s, 0);
    fragmentOutputs.fragData2 = textureLoad(uSrc2, s, 0);
}
`,cs=`
var uMapTexSampler : sampler;
var uMapTex : texture_2d<f32>;
var uSrc0Sampler : sampler;
var uSrc0 : texture_2d<f32>;
var uSrc1Sampler : sampler;
var uSrc1 : texture_2d<f32>;
var uSrc2Sampler : sampler;
var uSrc2 : texture_2d<f32>;
var uSrc3Sampler : sampler;
var uSrc3 : texture_2d<f32>;

uniform uDstWidth : i32;
uniform uSrcWidth : i32;
uniform uUseMap : i32;
// Region-scoped relayout (hosted compound atlas), both default 0 (standalone square path unchanged).
uniform uSrcBaseOffset : i32;
uniform uDstBaseRow : i32;

@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
    let p : vec2<i32> = vec2<i32>(i32(fragmentInputs.position.x), i32(fragmentInputs.position.y));
    var srcIdx : i32;
    if (uniforms.uUseMap == 1) {
        let m : f32 = textureLoad(uMapTex, p, 0).r;
        if (m < 0.0) {
            discard;
        }
        srcIdx = uniforms.uSrcBaseOffset + i32(m + 0.5);
    } else {
        srcIdx = (p.y - uniforms.uDstBaseRow) * uniforms.uDstWidth + p.x;
    }
    let s : vec2<i32> = vec2<i32>(srcIdx - (srcIdx / uniforms.uSrcWidth) * uniforms.uSrcWidth, srcIdx / uniforms.uSrcWidth);
    fragmentOutputs.fragData0 = textureLoad(uSrc0, s, 0);
    fragmentOutputs.fragData1 = textureLoad(uSrc1, s, 0);
    fragmentOutputs.fragData2 = textureLoad(uSrc2, s, 0);
    fragmentOutputs.fragData3 = textureLoad(uSrc3, s, 0);
}
`;class Mt{get supportsAsyncCentersReadback(){const e=this._scene.getEngine();if(e.isWebGPU)return!0;const t=e;return!!t._gl&&typeof t._readPixelsAsync=="function"&&(t.webGLVersion??0)>=2}get textureSize(){return this._textureSize}get textures(){return this._mrt.textures}get shTextures(){return this._shMrts.map(e=>e.textures[0])}get rotationTextures(){return this._rotMrt?this._rotMrt.textures:[]}constructor(e,t,s,o,i){if(this._copyMaterial=null,this._relayoutMapData=null,this._relayoutMapTexture=null,this._backupMrt=null,this._disposed=!1,this._readFbo=null,this._shMrts=[],this._ownsShMrts=!1,this._shMaterial=null,this._shCopyMaterial=null,this._backupShMrts=null,this._rotMrt=null,this._ownsRotMrt=!1,this._rotMaterial=null,this._rotCopyMaterial=null,this._backupRotMrt=null,this._scene=e,this._shaderLanguage=e.getEngine().isWebGPU?1:0,this._capacity=Math.max(1,t),s?(this._mrt=s.mrt,this._textureSize=s.width,this._baseOffset=s.baseOffset,this._ownsMrt=!1):(this._textureSize=Math.max(1,Math.ceil(Math.sqrt(Math.max(1,t)))),this._baseOffset=0,this._ownsMrt=!0,this._mrt=this._createMrt("gsWorkBuffer",!0)),o&&o.textureCount>0){if(o.externalMrts)this._shMrts=o.externalMrts.slice(0,o.textureCount),this._ownsShMrts=!1;else{for(let r=0;r<o.textureCount;r++)this._shMrts.push(this._createShMrt(`gsWorkBufferSh${r}`,!0));this._ownsShMrts=!0}this._shMaterial=this._createShMaterial()}i&&(i.externalMrt?(this._rotMrt=i.externalMrt,this._ownsRotMrt=!1):(this._rotMrt=this._createRotMrt("gsWorkBufferRot",!0),this._ownsRotMrt=!0),this._rotMaterial=this._createRotMaterial()),this._material=this._createMaterial(),this._quad=this._createQuad(),this._quad.material=this._material,this._ownsMrt||this.isRelayoutReady()}rebindAtlas(e){this._ownsMrt||(this._mrt=e)}rebindShAtlas(e){!this._ownsShMrts&&e&&this._shMrts.length&&(this._shMrts=e.slice(0,this._shMrts.length))}rebindRotAtlas(e){!this._ownsRotMrt&&e&&this._rotMrt&&(this._rotMrt=e)}setBaseOffset(e){this._ownsMrt||(this._baseOffset=e)}get canBackup(){return this._disposed||this._ownsMrt?!1:this.isRelayoutReady()}backupRegion(){if(this._disposed||this._ownsMrt)return;if(!this.isRelayoutReady()){H.Warn("GaussianSplattingWorkBuffer: backup skipped because the copy shaders are not ready; streamed region data may be lost on the atlas rebuild.");return}const e=this._textureSize,t=Math.max(1,Math.floor(this._capacity/e)),s=Math.floor(this._baseOffset/e);if(this._backupMrt||(this._backupMrt=this._createMrt("gsAtlasBackup",!1,e,t)),this._renderRelayoutPass(this._backupMrt,this._mrt.textures,this._mrt.textures[0],0,e,e,0,-s),this._shMrts.length&&this._shCopyMaterial){this._backupShMrts||(this._backupShMrts=this._shMrts.map((o,i)=>this._createShMrt(`gsShAtlasBackup${i}`,!1,e,t)));for(let o=0;o<this._shMrts.length;o++)this._renderShCopyPass(this._backupShMrts[o],this._shMrts[o].textures[0],this._mrt.textures[0],0,e,e,0,-s)}this._rotMrt&&this._rotCopyMaterial&&(this._backupRotMrt||(this._backupRotMrt=this._createRotMrt("gsRotAtlasBackup",!1,e,t)),this._renderRotCopyPass(this._backupRotMrt,this._rotMrt.textures,this._mrt.textures[0],0,e,e,0,-s)),this._quad.material=this._material}restoreRegion(){var i;if(this._disposed||this._ownsMrt||!this._backupMrt||!this._copyMaterial)return;const e=this._textureSize,t=Math.max(1,Math.floor(this._capacity/e)),s=Math.floor(this._baseOffset/e),o=this._scene.getEngine();o.enableScissor(0,s,e,t);try{if(this._renderRelayoutPass(this._mrt,this._backupMrt.textures,this._backupMrt.textures[0],0,e,e,0,s),this._backupShMrts&&this._shMrts.length&&this._shCopyMaterial)for(let r=0;r<this._shMrts.length&&r<this._backupShMrts.length;r++)this._renderShCopyPass(this._shMrts[r],this._backupShMrts[r].textures[0],this._mrt.textures[0],0,e,e,0,s);this._backupRotMrt&&this._rotMrt&&this._rotCopyMaterial&&this._renderRotCopyPass(this._rotMrt,this._backupRotMrt.textures,this._mrt.textures[0],0,e,e,0,s)}finally{o.disableScissor(),this._quad.material=this._material}if(this._backupMrt.dispose(),this._backupMrt=null,this._backupShMrts){for(const r of this._backupShMrts)r.dispose();this._backupShMrts=null}(i=this._backupRotMrt)==null||i.dispose(),this._backupRotMrt=null}_createMrt(e,t,s=this._textureSize,o=this._textureSize){const i=this._scene.getEngine()._caps.textureHalfFloatRender?P.TEXTURETYPE_HALF_FLOAT:P.TEXTURETYPE_FLOAT,r=new ze(e,{width:s,height:o},4,this._scene,{types:[P.TEXTURETYPE_FLOAT,i,i,P.TEXTURETYPE_UNSIGNED_BYTE],samplingModes:[P.TEXTURE_NEAREST_SAMPLINGMODE,P.TEXTURE_NEAREST_SAMPLINGMODE,P.TEXTURE_NEAREST_SAMPLINGMODE,P.TEXTURE_NEAREST_SAMPLINGMODE],formats:[P.TEXTUREFORMAT_RGBA,P.TEXTUREFORMAT_RGBA,P.TEXTUREFORMAT_RGBA,P.TEXTUREFORMAT_RGBA],generateDepthBuffer:!1,generateDepthTexture:!1,generateMipMaps:!1},[`${e}Centers`,`${e}CovA`,`${e}CovB`,`${e}Colors`]);return r.clearColor=new V(0,0,0,0),r.renderList=[],t&&r.onClearObservable.add(()=>{}),r}_createShMrt(e,t,s=this._textureSize,o=this._textureSize){const i=new ze(e,{width:s,height:o},1,this._scene,{types:[P.TEXTURETYPE_UNSIGNED_INTEGER],formats:[P.TEXTUREFORMAT_RGBA_INTEGER],samplingModes:[P.TEXTURE_NEAREST_SAMPLINGMODE],generateDepthBuffer:!1,generateDepthTexture:!1,generateMipMaps:!1},[e]);return i.clearColor=new V(0,0,0,0),i.renderList=[],t&&i.onClearObservable.add(()=>{}),i}_createRotMrt(e,t,s=this._textureSize,o=this._textureSize){const i=this._scene.getEngine()._caps.textureHalfFloatRender?P.TEXTURETYPE_HALF_FLOAT:P.TEXTURETYPE_FLOAT,r=new ze(e,{width:s,height:o},3,this._scene,{types:[i,i,i],formats:[P.TEXTUREFORMAT_RGBA,P.TEXTUREFORMAT_RGBA,P.TEXTUREFORMAT_RGBA],samplingModes:[P.TEXTURE_NEAREST_SAMPLINGMODE,P.TEXTURE_NEAREST_SAMPLINGMODE,P.TEXTURE_NEAREST_SAMPLINGMODE],generateDepthBuffer:!1,generateDepthTexture:!1,generateMipMaps:!1},[`${e}A`,`${e}B`,`${e}Scale`]);return r.clearColor=new V(0,0,0,0),r.renderList=[],t&&r.onClearObservable.add(()=>{}),r}async decodeAsync(e,t){if(this._disposed)return;this._applyPack(e);const s=this._shMaterial!==null&&this._shMrts.length>0;s&&this._applyShPack(e);const o=this._rotMaterial!==null&&this._rotMrt!==null;o&&this._applyRotPack(e),await new Promise(i=>{const r=()=>{if(this._disposed){i();return}if(!this._material.isReady(this._quad)||s&&!this._shMaterial.isReady(this._quad)||o&&!this._rotMaterial.isReady(this._quad)){this._scene.onBeforeRenderObservable.addOnce(r);return}const n=this._textureSize,a=this._baseOffset+t;this._material.setInt("uOffset",a),s&&this._shMaterial.setInt("uOffset",a),o&&this._rotMaterial.setInt("uOffset",a);const l=Math.floor(a/n),f=Math.max(1,Math.ceil((a+e.splatCount)/n)-l),p=this._scene.getEngine();p.enableScissor(0,l,n,f);try{if(this._quad.material=this._material,this._mrt.renderList=[this._quad],this._mrt.render(),s){for(let S=0;S<this._shMrts.length;S++)this._shMaterial.setInt("uShTextureIndex",S),this._quad.material=this._shMaterial,this._shMrts[S].renderList=[this._quad],this._shMrts[S].render();this._quad.material=this._material}o&&(this._quad.material=this._rotMaterial,this._rotMrt.renderList=[this._quad],this._rotMrt.render(),this._quad.material=this._material)}finally{p.disableScissor()}i()};this._scene.onBeforeRenderObservable.addOnce(r)})}isRelayoutReady(){if(this._disposed)return!1;this._copyMaterial||(this._copyMaterial=this._createCopyMaterial()),this._shMrts.length&&!this._shCopyMaterial&&(this._shCopyMaterial=this._createShCopyMaterial()),this._rotMrt&&!this._rotCopyMaterial&&(this._rotCopyMaterial=this._createRotCopyMaterial()),this._bindCopyMaterialsToAtlas();const e=this._shMrts.length===0||this._shCopyMaterial!==null&&this._shCopyMaterial.isReady(this._quad),t=!this._rotMrt||this._rotCopyMaterial!==null&&this._rotCopyMaterial.isReady(this._quad);return this._copyMaterial.isReady(this._quad)&&e&&t}_bindCopyMaterialsToAtlas(){const e=this._mrt.textures;if(this._copyMaterial&&(this._copyMaterial.setTexture("uMapTex",e[0]),this._copyMaterial.setTexture("uSrc0",e[0]),this._copyMaterial.setTexture("uSrc1",e[1]),this._copyMaterial.setTexture("uSrc2",e[2]),this._copyMaterial.setTexture("uSrc3",e[3])),this._shCopyMaterial&&this._shMrts.length&&(this._shCopyMaterial.setTexture("uMapTex",e[0]),this._shCopyMaterial.setTexture("uSrcSh",this._shMrts[0].textures[0])),this._rotCopyMaterial&&this._rotMrt){const t=this._rotMrt.textures;this._rotCopyMaterial.setTexture("uMapTex",e[0]),this._rotCopyMaterial.setTexture("uSrc0",t[0]),this._rotCopyMaterial.setTexture("uSrc1",t[1]),this._rotCopyMaterial.setTexture("uSrc2",t[2])}}relayoutSync(e){if(this._disposed||!this._copyMaterial)return;const t=this._textureSize,s=t,o=this._ownsMrt?t:Math.max(1,Math.floor(this._capacity/t));this._relayoutMapData||(this._relayoutMapData=new Float32Array(s*o));const i=this._relayoutMapData;i.fill(-1),i.set(e.subarray(0,Math.min(e.length,i.length))),this._relayoutMapTexture?this._relayoutMapTexture.update(i):this._relayoutMapTexture=new qe(i,s,o,P.TEXTUREFORMAT_R,this._scene,!1,!1,P.TEXTURE_NEAREST_SAMPLINGMODE,P.TEXTURETYPE_FLOAT);const r=this._relayoutMapTexture;if(this._ownsMrt){const _=this._createMrt("gsRelayoutTemp",!1);try{this._renderRelayoutPass(_,this._mrt.textures,r,1),this._renderRelayoutPass(this._mrt,_.textures,r,0)}finally{_.dispose()}if(this._shMrts.length&&this._shCopyMaterial)for(let x=0;x<this._shMrts.length;x++){const b=this._createShMrt("gsShRelayoutTemp",!1);try{this._renderShCopyPass(b,this._shMrts[x].textures[0],r,1),this._renderShCopyPass(this._shMrts[x],b.textures[0],r,0)}finally{b.dispose()}}if(this._rotMrt&&this._rotCopyMaterial){const x=this._createRotMrt("gsRotRelayoutTemp",!1);try{this._renderRotCopyPass(x,this._rotMrt.textures,r,1),this._renderRotCopyPass(this._rotMrt,x.textures,r,0)}finally{x.dispose()}}this._quad.material=this._material;return}const n=Math.floor(this._baseOffset/t),a=o,l=this._scene.getEngine(),f=this._createMrt("gsRelayoutTemp",!1,t,a),p=this._shMrts.length&&this._shCopyMaterial?this._shMrts.map((_,x)=>this._createShMrt(`gsShRelayoutTemp${x}`,!1,t,a)):[],S=this._rotMrt&&this._rotCopyMaterial?this._createRotMrt("gsRotRelayoutTemp",!1,t,a):null;try{this._renderRelayoutPass(f,this._mrt.textures,r,1,t,t,this._baseOffset,0);for(let _=0;_<p.length;_++)this._renderShCopyPass(p[_],this._shMrts[_].textures[0],r,1,t,t,this._baseOffset,0);S&&this._renderRotCopyPass(S,this._rotMrt.textures,r,1,t,t,this._baseOffset,0),l.enableScissor(0,n,t,a);try{this._renderRelayoutPass(this._mrt,f.textures,r,0,t,t,0,n);for(let _=0;_<p.length;_++)this._renderShCopyPass(this._shMrts[_],p[_].textures[0],r,0,t,t,0,n);S&&this._renderRotCopyPass(this._rotMrt,S.textures,r,0,t,t,0,n)}finally{l.disableScissor()}}finally{f.dispose();for(const _ of p)_.dispose();S==null||S.dispose(),this._quad.material=this._material}}_renderRelayoutPass(e,t,s,o,i=this._textureSize,r=this._textureSize,n=0,a=0){const l=this._copyMaterial;l.setTexture("uMapTex",s),l.setTexture("uSrc0",t[0]),l.setTexture("uSrc1",t[1]),l.setTexture("uSrc2",t[2]),l.setTexture("uSrc3",t[3]),l.setInt("uDstWidth",i),l.setInt("uSrcWidth",r),l.setInt("uUseMap",o),l.setInt("uSrcBaseOffset",n),l.setInt("uDstBaseRow",a),this._quad.material=l,e.renderList=[this._quad],e.render()}_createCopyMaterial(){const e=this._shaderLanguage===1,t=new ne(ss,this._scene,{vertexSource:e?ue:le,fragmentSource:e?cs:is},{attributes:["position"],uniforms:["uDstWidth","uSrcWidth","uUseMap","uSrcBaseOffset","uDstBaseRow"],samplers:["uMapTex","uSrc0","uSrc1","uSrc2","uSrc3"],shaderLanguage:this._shaderLanguage});return t.backFaceCulling=!1,t.disableDepthWrite=!0,t}_renderShCopyPass(e,t,s,o,i=this._textureSize,r=this._textureSize,n=0,a=0){const l=this._shCopyMaterial;l.setTexture("uMapTex",s),l.setTexture("uSrcSh",t),l.setInt("uDstWidth",i),l.setInt("uSrcWidth",r),l.setInt("uUseMap",o),l.setInt("uSrcBaseOffset",n),l.setInt("uDstBaseRow",a),this._quad.material=l,e.renderList=[this._quad],e.render()}_createShCopyMaterial(){const e=this._shaderLanguage===1,t=new ne(os,this._scene,{vertexSource:e?ue:le,fragmentSource:e?ns:rs},{attributes:["position"],uniforms:["uDstWidth","uSrcWidth","uUseMap","uSrcBaseOffset","uDstBaseRow"],samplers:["uMapTex","uSrcSh"],shaderLanguage:this._shaderLanguage});return t.backFaceCulling=!1,t.disableDepthWrite=!0,t}_renderRotCopyPass(e,t,s,o,i=this._textureSize,r=this._textureSize,n=0,a=0){const l=this._rotCopyMaterial;l.setTexture("uMapTex",s),l.setTexture("uSrc0",t[0]),l.setTexture("uSrc1",t[1]),l.setTexture("uSrc2",t[2]),l.setInt("uDstWidth",i),l.setInt("uSrcWidth",r),l.setInt("uUseMap",o),l.setInt("uSrcBaseOffset",n),l.setInt("uDstBaseRow",a),this._quad.material=l,e.renderList=[this._quad],e.render()}_createRotCopyMaterial(){const e=this._shaderLanguage===1,t=new ne(as,this._scene,{vertexSource:e?ue:le,fragmentSource:e?us:ls},{attributes:["position"],uniforms:["uDstWidth","uSrcWidth","uUseMap","uSrcBaseOffset","uDstBaseRow"],samplers:["uMapTex","uSrc0","uSrc1","uSrc2"],shaderLanguage:this._shaderLanguage});return t.backFaceCulling=!1,t.disableDepthWrite=!0,t}async readCentersRangeAsync(e,t){var g,h;if(this._disposed||t<=0||!this.supportsAsyncCentersReadback)return null;const s=this._textureSize,o=this._baseOffset+e,i=Math.floor(o/s),n=Math.ceil((o+t)/s)-i,a=(o-i*s)*4,l=a+t*4,f=this._mrt.textures[0],p=this._scene.getEngine();if(p.isWebGPU){const y=await f.readPixels(0,0,null,!0,!0,0,i,s,n);if(this._disposed||!y)return null;const M=y instanceof Float32Array?y:new Float32Array(y.buffer,y.byteOffset,y.byteLength/4);return M.length>=l?M.subarray(a,l):null}const S=p,_=S._gl,x=(h=(g=f.getInternalTexture())==null?void 0:g._hardwareTexture)==null?void 0:h.underlyingResource;if(!x)return null;const b=new Float32Array(s*n*4);this._readFbo||(this._readFbo=_.createFramebuffer());const C=S._currentFramebuffer;_.bindFramebuffer(_.FRAMEBUFFER,this._readFbo),_.framebufferTexture2D(_.FRAMEBUFFER,_.COLOR_ATTACHMENT0,_.TEXTURE_2D,x,0),_.readBuffer(_.COLOR_ATTACHMENT0);const c=S._readPixelsAsync(0,i,s,n,_.RGBA,_.FLOAT,b);return _.bindFramebuffer(_.FRAMEBUFFER,C),C||_.readBuffer(_.BACK),!c||(await c,this._disposed||b.length<l)?null:b.subarray(a,l)}dispose(){var e,t,s,o,i,r,n,a,l,f;if(this._disposed=!0,this._readFbo&&((e=this._scene.getEngine()._gl)==null||e.deleteFramebuffer(this._readFbo),this._readFbo=null),this._quad.dispose(),this._material.dispose(!0,!1),(t=this._shMaterial)==null||t.dispose(!0,!1),(s=this._rotMaterial)==null||s.dispose(!0,!1),(o=this._copyMaterial)==null||o.dispose(!0,!1),(i=this._shCopyMaterial)==null||i.dispose(!0,!1),(r=this._rotCopyMaterial)==null||r.dispose(!0,!1),(n=this._relayoutMapTexture)==null||n.dispose(),(a=this._backupMrt)==null||a.dispose(),this._backupMrt=null,this._backupShMrts){for(const p of this._backupShMrts)p.dispose();this._backupShMrts=null}if((l=this._backupRotMrt)==null||l.dispose(),this._backupRotMrt=null,this._ownsMrt&&this._mrt.dispose(),this._ownsShMrts)for(const p of this._shMrts)p.dispose();this._shMrts=[],this._ownsRotMrt&&((f=this._rotMrt)==null||f.dispose()),this._rotMrt=null}_createQuad(){const e=new He("gsWorkBufferQuad",this._scene),t=new Xe;return t.positions=[-1,-1,0,3,-1,0,-1,3,0],t.indices=[0,1,2],t.applyToMesh(e),this._scene.removeMesh(e),e}_createMaterial(){const e=this._shaderLanguage===1,t=new ne("gsSogDecode",this._scene,{vertexSource:e?ue:le,fragmentSource:e?Yt:Zt},{attributes:["position"],uniforms:["sogMeansMin","sogMeansMax","sogScalesMin","sogScalesMax","sogSh0Min","sogSh0Max","uVersion","uOffset","uCount","uDestWidth","uSrcWidth"],samplers:["sogMeansLTex","sogMeansUTex","sogScalesTex","sogQuatsTex","sogSh0Tex","sogCodebookTex"],shaderLanguage:this._shaderLanguage});return t.backFaceCulling=!1,t.disableDepthWrite=!0,t}_applyPack(e){const t=this._material,s=e.meansTextureL.getSize().width;t.setTexture("sogMeansLTex",e.meansTextureL),t.setTexture("sogMeansUTex",e.meansTextureU),t.setTexture("sogScalesTex",e.scalesTexture),t.setTexture("sogQuatsTex",e.quatsTexture),t.setTexture("sogSh0Tex",e.sh0Texture),t.setTexture("sogCodebookTex",e.codebookTexture??e.sh0Texture),t.setVector3("sogMeansMin",new q(e.meansMin[0],e.meansMin[1],e.meansMin[2])),t.setVector3("sogMeansMax",new q(e.meansMax[0],e.meansMax[1],e.meansMax[2]));const o=e.scalesMin??[0,0,0],i=e.scalesMax??[0,0,0];t.setVector3("sogScalesMin",new q(o[0],o[1],o[2])),t.setVector3("sogScalesMax",new q(i[0],i[1],i[2]));const r=e.sh0Min??[0,0,0,0],n=e.sh0Max??[0,0,0,0];t.setVector4("sogSh0Min",new J(r[0],r[1],r[2],r[3])),t.setVector4("sogSh0Max",new J(n[0],n[1],n[2],n[3])),t.setInt("uVersion",e.version),t.setInt("uCount",e.splatCount),t.setInt("uDestWidth",this._textureSize),t.setInt("uSrcWidth",s)}_createShMaterial(){const e=this._shaderLanguage===1,t=new ne(Jt,this._scene,{vertexSource:e?ue:le,fragmentSource:e?ts:es},{attributes:["position"],uniforms:["sogShnMin","sogShnMax","uVersion","uOffset","uCount","uDestWidth","uSrcWidth","uCoeffs","uShTextureIndex"],samplers:["sogShLabelsTex","sogShCentroidsTex","sogCodebookTex"],shaderLanguage:this._shaderLanguage});return t.backFaceCulling=!1,t.disableDepthWrite=!0,t}_applyShPack(e){const t=this._shMaterial,s=!!e.shLabelsTexture&&!!e.shCentroidsTexture,o=e.shLabelsTexture??e.sh0Texture,i=e.shCentroidsTexture??e.sh0Texture;t.setTexture("sogShLabelsTex",o),t.setTexture("sogShCentroidsTex",i),t.setTexture("sogCodebookTex",e.codebookTexture??o),t.setFloat("sogShnMin",e.shnMin??0),t.setFloat("sogShnMax",e.shnMax??0),t.setInt("uVersion",e.version),t.setInt("uCount",e.splatCount),t.setInt("uDestWidth",this._textureSize),t.setInt("uSrcWidth",o.getSize().width),t.setInt("uCoeffs",s?e.shCoeffCount:0)}_createRotMaterial(){const e=this._shaderLanguage===1,t=new ne(Qt,this._scene,{vertexSource:e?ue:le,fragmentSource:e?Kt:$t},{attributes:["position"],uniforms:["sogScalesMin","sogScalesMax","uVersion","uOffset","uCount","uDestWidth","uSrcWidth"],samplers:["sogScalesTex","sogQuatsTex","sogCodebookTex"],shaderLanguage:this._shaderLanguage});return t.backFaceCulling=!1,t.disableDepthWrite=!0,t}_applyRotPack(e){const t=this._rotMaterial,s=e.scalesTexture.getSize().width;t.setTexture("sogScalesTex",e.scalesTexture),t.setTexture("sogQuatsTex",e.quatsTexture),t.setTexture("sogCodebookTex",e.codebookTexture??e.scalesTexture);const o=e.scalesMin??[0,0,0],i=e.scalesMax??[0,0,0];t.setVector3("sogScalesMin",new q(o[0],o[1],o[2])),t.setVector3("sogScalesMax",new q(i[0],i[1],i[2])),t.setInt("uVersion",e.version),t.setInt("uCount",e.splatCount),t.setInt("uDestWidth",this._textureSize),t.setInt("uSrcWidth",s)}}class hs{constructor(e){this._activeCount=0,this._queue=[],this._pending=new Map,this._groups=new Map,this._disposed=!1,this.maxConcurrent=Math.max(1,(e==null?void 0:e.maxConcurrent)??2),this.maxRetries=Math.max(0,(e==null?void 0:e.maxRetries)??2)}get isIdle(){return this._pending.size===0}async loadFileAsync(e,t){if(this._disposed)throw new Error("GaussianSplattingDownloadManager has been disposed.");const s=this._pending.get(e);if(s)return await s.promise;const o={url:e,groupId:t,settled:!1,cancelled:!1,started:!1,slotReleased:!1};if(o.promise=new Promise((i,r)=>{o.resolve=i,o.reject=r}),this._pending.set(e,o),t!==void 0){let i=this._groups.get(t);i||(i=new Set,this._groups.set(t,i)),i.add(e)}return this._queue.push(o),this._pump(),await o.promise}cancel(e){const t=this._pending.get(e);t&&this._abort(t,new Error(`GaussianSplattingDownloadManager: download cancelled (${e}).`))}cancelGroup(e){const t=this._groups.get(e);if(t){for(const s of Array.from(t))this.cancel(s);this._groups.delete(e)}}dispose(){if(!this._disposed){this._disposed=!0,this._queue.length=0;for(const e of Array.from(this._pending.values()))this._abort(e,new Error("GaussianSplattingDownloadManager has been disposed."))}}_abort(e,t){var o,i;if(e.settled)return;e.cancelled=!0;const s=this._queue.indexOf(e);s!==-1&&this._queue.splice(s,1),(o=e.request)==null||o.abort(),(i=e.cancelAttempt)==null||i.call(e,t),this._settle(e,()=>e.reject(t)),e.started&&this._releaseSlot(e)}_settle(e,t){if(!e.settled){if(e.settled=!0,this._pending.delete(e.url),e.groupId!==void 0){const s=this._groups.get(e.groupId);s&&(s.delete(e.url),s.size===0&&this._groups.delete(e.groupId))}t()}}_releaseSlot(e){e.slotReleased||(e.slotReleased=!0,this._activeCount--,this._pump())}_pump(){for(;!this._disposed&&this._activeCount<this.maxConcurrent&&this._queue.length>0;){const e=this._queue.shift();e.settled||(e.started=!0,this._activeCount++,this._runTaskAsync(e).finally(()=>{this._releaseSlot(e)}))}}async _runTaskAsync(e){let t;for(let s=0;s<=this.maxRetries;s++){if(this._disposed||e.cancelled)return;try{const o=await this._downloadAttemptAsync(e);this._settle(e,()=>e.resolve(o));return}catch(o){if(e.cancelAttempt=void 0,this._disposed||e.cancelled)return;t=o}}this._settle(e,()=>e.reject(t))}async _downloadAttemptAsync(e){return await new Promise((t,s)=>{e.cancelAttempt=s,e.request=Ae.LoadFile(e.url,o=>t(o),void 0,void 0,!0,(o,i)=>s(i instanceof Error?i:new Error(`GaussianSplattingDownloadManager: failed to load ${e.url}.`)))})}}class ds{constructor(){this._offset=0,this._size=0,this._free=!0,this._prev=null,this._next=null,this._prevFree=null,this._nextFree=null,this._bucket=-1}get offset(){return this._offset}get size(){return this._size}}class fs{constructor(e=0,t=1.1){if(this._headAll=null,this._tailAll=null,this._freeBucketHeads=[],this._pool=[],this._capacity=0,this._usedSize=0,this._freeSize=0,this._freeRegionCount=0,this._growMultiplier=t,e>0){this._capacity=e,this._freeSize=e;const s=this._obtain(0,e,!0);this._headAll=s,this._tailAll=s,this._addToBucket(s)}}get capacity(){return this._capacity}get usedSize(){return this._usedSize}get freeSize(){return this._freeSize}get fragmentation(){return this._freeSize>0?1-1/this._freeRegionCount:0}allocate(e){if(e<=0)return null;const t=this._findFreeBlock(e);if(!t)return null;if(this._usedSize+=e,this._freeSize-=e,t._size===e)return t._free=!1,this._removeFromBucket(t),t;const s=this._obtain(t._offset,e,!1);return t._offset+=e,t._size-=e,this._rebucket(t),this._insertAfterInMainList(s,t._prev),s}free(e){if(!e||e._free)return;e._free=!0,this._usedSize-=e._size,this._freeSize+=e._size;const t=e._prev,s=e._next,o=t&&t._free,i=s&&s._free;o&&i?(t._size+=e._size+s._size,this._removeFromMainList(e),this._removeFromMainList(s),this._removeFromBucket(s),this._release(e),this._release(s),this._rebucket(t)):o?(t._size+=e._size,this._removeFromMainList(e),this._release(e),this._rebucket(t)):i?(e._size+=s._size,this._removeFromMainList(s),this._removeFromBucket(s),this._release(s),this._addToBucket(e)):this._addToBucket(e)}grow(e){if(e<=this._capacity)return;const t=e-this._capacity;if(this._capacity=e,this._freeSize+=t,this._tailAll&&this._tailAll._free)this._tailAll._size+=t,this._rebucket(this._tailAll);else{const s=this._obtain(this._capacity-t,t,!0);this._insertAfterInMainList(s,this._tailAll),this._addToBucket(s)}}defrag(e=0,t=new Set){return t.clear(),this._freeRegionCount===0||(e===0?this._defragFull(t):this._defragIncremental(e,t)),t}updateAllocation(e,t){for(let s=0;s<e.length;s++)this.free(e[s]);for(let s=0;s<t.length;s++){const o=t[s],i=this.allocate(o);if(i)t[s]=i;else{let r=o;for(let l=s+1;l<t.length;l++)r+=t[l];const n=this._usedSize+r,a=Math.ceil(n*this._growMultiplier);a>this._capacity&&this.grow(a),this.defrag(0);for(let l=s;l<t.length;l++)t[l]=this.allocate(t[l]);return!0}}return!1}_bucketFor(e){return 31-Math.clz32(e)}_addToBucket(e){const t=this._bucketFor(e._size);for(e._bucket=t;t>=this._freeBucketHeads.length;)this._freeBucketHeads.push(null);e._prevFree=null,e._nextFree=this._freeBucketHeads[t],this._freeBucketHeads[t]&&(this._freeBucketHeads[t]._prevFree=e),this._freeBucketHeads[t]=e,this._freeRegionCount++}_removeFromBucket(e){const t=e._bucket;e._prevFree?e._prevFree._nextFree=e._nextFree:this._freeBucketHeads[t]=e._nextFree,e._nextFree&&(e._nextFree._prevFree=e._prevFree),e._prevFree=null,e._nextFree=null,e._bucket=-1,this._freeRegionCount--}_rebucket(e){this._bucketFor(e._size)!==e._bucket&&(this._removeFromBucket(e),this._addToBucket(e))}_obtain(e,t,s){const o=this._pool.length>0?this._pool.pop():new ds;return o._offset=e,o._size=t,o._free=s,o._prev=null,o._next=null,o._prevFree=null,o._nextFree=null,o._bucket=-1,o}_release(e){e._prev=null,e._next=null,e._prevFree=null,e._nextFree=null,e._bucket=-1,this._pool.push(e)}_insertAfterInMainList(e,t){t===null?(e._prev=null,e._next=this._headAll,this._headAll&&(this._headAll._prev=e),this._headAll=e,this._tailAll||(this._tailAll=e)):(e._prev=t,e._next=t._next,t._next&&(t._next._prev=e),t._next=e,this._tailAll===t&&(this._tailAll=e))}_removeFromMainList(e){e._prev?e._prev._next=e._next:this._headAll=e._next,e._next?e._next._prev=e._prev:this._tailAll=e._prev,e._prev=null,e._next=null}_findFreeBlock(e){const t=this._bucketFor(e),s=this._freeBucketHeads.length;if(t<s){let o=null,i=this._freeBucketHeads[t];for(;i&&!(i._size>=e&&(!o||i._size<o._size)&&(o=i,i._size===e));)i=i._nextFree;if(o)return o}for(let o=t+1;o<s;o++)if(this._freeBucketHeads[o])return this._freeBucketHeads[o];return null}_defragFull(e){for(let i=0;i<this._freeBucketHeads.length;i++){let r=this._freeBucketHeads[i];for(;r;){const n=r._nextFree;this._removeFromMainList(r),r._prevFree=null,r._nextFree=null,r._bucket=-1,this._pool.push(r),r=n}this._freeBucketHeads[i]=null}this._freeRegionCount=0;let t=0,s=this._headAll;for(;s;)s._offset!==t&&(s._offset=t,e.add(s)),t+=s._size,s=s._next;const o=this._capacity-t;if(o>0){const i=this._obtain(t,o,!0);this._insertAfterInMainList(i,this._tailAll),this._addToBucket(i)}}_defragIncremental(e,t){const s=Math.ceil(e/2),o=e-s;for(let r=0;r<s;r++){let n=this._tailAll;for(;n&&n._free;)n=n._prev;if(!n)break;const a=this._findFreeBlock(n._size);if(!a||a._offset>=n._offset)break;this._moveBlock(n,a),t.add(n)}let i=this._headAll;for(let r=0;r<o&&i;){const n=i._next;if(i._free&&n&&!n._free){const a=n,l=i;a._offset=l._offset,l._offset=a._offset+a._size;const f=l._prev,p=a._next;if(a._prev=f,a._next=l,l._prev=a,l._next=p,f?f._next=a:this._headAll=a,p?p._prev=l:this._tailAll=l,l._next&&l._next._free){const S=l._next;l._size+=S._size,this._removeFromMainList(S),this._removeFromBucket(S),this._release(S),this._rebucket(l)}t.add(a),r++,i=l._next}else i=n}}_moveBlock(e,t){const s=e._size,o=t._offset,i=e._prev;this._removeFromMainList(e);const r=this._obtain(e._offset,s,!0);if(this._insertAfterInMainList(r,i),this._addToBucket(r),r._next&&r._next._free){const n=r._next;r._size+=n._size,this._removeFromMainList(n),this._removeFromBucket(n),this._release(n),this._rebucket(r)}if(r._prev&&r._prev._free){const n=r._prev;n._size+=r._size,this._removeFromMainList(r),this._removeFromBucket(r),this._release(r),this._rebucket(n)}if(e._offset=o,t._size===s){const n=t._prev;this._removeFromMainList(t),this._removeFromBucket(t),this._release(t),this._insertAfterInMainList(e,n)}else t._offset+=s,t._size-=s,this._rebucket(t),this._insertAfterInMainList(e,t._prev)}}class _s{constructor(e,t,s){this._blocks=new Map,this._cooldown=new Map,this._pinned=new Set,this._allocator=new fs(e),this._cooldownFrames=Math.max(0,t),this._onEvict=s}get capacity(){return this._allocator.capacity}get residentCount(){return this._blocks.size}get freeSize(){return this._allocator.freeSize}has(e){return this._blocks.has(e)}offset(e){var t;return(t=this._blocks.get(e))==null?void 0:t.offset}allocate(e,t){const s=this._blocks.get(e);if(s)return s.offset;let o=this._allocator.allocate(t);return!o&&(this._evictAllCooled(),o=this._allocator.allocate(t),!o)?null:(this._blocks.set(e,o),o.offset)}pin(e,t){const s=this.allocate(e,t);return s!==null&&this._pinned.add(e),s}free(e){if(this._pinned.has(e))return;const t=this._blocks.get(e);t&&(this._allocator.free(t),this._blocks.delete(e),this._cooldown.delete(e))}compact(){const e=new Map;for(const[s,o]of Array.from(this._blocks))e.set(s,o.offset);this._allocator.defrag(0);const t=[];for(const[s,o]of Array.from(this._blocks)){const i=e.get(s);i!==o.offset&&t.push({file:s,oldOffset:i,newOffset:o.offset,count:o.size})}return t}getResidentBlocks(){const e=[];for(const[t,s]of Array.from(this._blocks))e.push({file:t,offset:s.offset,count:s.size});return e}scheduleEviction(e){this._pinned.has(e)||!this._blocks.has(e)||this._cooldown.set(e,this._cooldownFrames)}cancelEviction(e){this._cooldown.delete(e)}tick(){if(this._cooldown.size===0)return[];const e=[];for(const[t,s]of Array.from(this._cooldown))s<=1?e.push(t):this._cooldown.set(t,s-1);for(const t of e)this._evict(t);return e}dispose(){this._blocks.clear(),this._cooldown.clear(),this._pinned.clear()}_evictAllCooled(){const e=Array.from(this._cooldown.keys());for(const t of e)this._evict(t)}_evict(e){const t=this._blocks.get(e);t&&(this._allocator.free(t),this._blocks.delete(e)),this._cooldown.delete(e),this._onEvict(e)}}const ps=Math.tan(22.5*Math.PI/180),ms=-2,vt=-1,gs=84,We=new Te,xs=new q,bs=new q,wt=new q,ys=new q(0,0,1),At=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]],Rt=At.length*2,Re=[new V(1,.2,.2,1),new V(1,.6,.1,1),new V(1,1,.2,1),new V(.3,1,.3,1),new V(.2,1,1,1),new V(.4,.5,1,1),new V(.9,.4,1,1),new V(1,1,1,1)];class K extends me{static IsLODMetadata(e){if(typeof e!="object"||e===null)return!1;const t=e;return typeof t.lodLevels=="number"&&Array.isArray(t.filenames)&&typeof t.tree=="object"&&t.tree!==null}constructor(e,t,s,o,i={}){super(e,null,o,!1),this._leafNodes=[],this._lodBaseDistance=5,this._lodMultiplier=3,this._lodBehindPenalty=1,this._lodRangeMin=0,this._maxDecodesPerFrame=1,this._lodCooldownFrames=10,this._lodUpdateInterval=4,this._lodUpdateDistance=.5,this._maxDetailLod=0,this._lodPixelThreshold=1,this._hostBudgetAllocation=null,this._frustumCulling=!0,this._frustumPlanes=[new ae(0,0,0,0),new ae(0,0,0,0),new ae(0,0,0,0),new ae(0,0,0,0),new ae(0,0,0,0),new ae(0,0,0,0)],this._cullViewProj=new Te,this._frustumScratch=[],this._workBuffer=null,this._streamShDegree=0,this._shTextureCount=0,this._needsRotationScale=!1,this._useGpuPositionReadback=!1,this._readbackCandidate=!1,this._readbackProbed=!1,this._residency=null,this._fileCounts=new Map,this._fileMeta=new Map,this._decodedFiles=new Set,this._loadingFiles=new Set,this._decodeQueue=[],this._fileRefs=new Map,this._cancelledDecodes=new Set,this._evictionEnabled=!1,this._residentBudget=0,this._maxResidentSplats=0,this._memoryBudgetMb=0,this._evictionCooldownFrames=100,this._decodeGate=Promise.resolve(),this._relayoutOldOffsets=new Map,this._relayoutSrcIndex=null,this._environmentRange=null,this._environmentFiles=null,this._lodObserver=null,this._baseLayerReady=!1,this._framesSinceLodUpdate=0,this._lastLodCamPositions=[],this._lastLodSignature="",this._forceLodUpdate=!1,this._boundsMin=new q(Number.MAX_VALUE,Number.MAX_VALUE,Number.MAX_VALUE),this._boundsMax=new q(-Number.MAX_VALUE,-Number.MAX_VALUE,-Number.MAX_VALUE),this._debugDisplay=!1,this._debugLodSource="optimal",this._debugMesh=null,this._debugObserver=null,this._debugColorData=null,this._debugSignature=0,this._disposed=!1,this._hostCompound=null,this._host=null,this._positionBase=0,this._unsubBeforeRebuild=null,this._unsubAfterRebuild=null,this._hostUnsubRemove=null,this._hostUnsubDispose=null,this._partReleasedByHost=!1,this._positionSnapshot=null,this._partReadyPromise=null,this._partReadyResolve=null,this._partReadyReject=null,this._partReadySettled=!1,this._metadata=t,this._rootUrl=s,this._streamOptions=i,this._hostCompound=i.hostCompound??null,this._decodeSh=i.decodeSh??!0,this._needsRotationScale=i.needsRotationScale??!1;const r=Math.max(0,t.lodLevels-1);if(this._lodRangeMax=r,i.lodBaseDistance!==void 0&&(this._lodBaseDistance=Math.max(.1,i.lodBaseDistance)),i.lodMultiplier!==void 0&&(this._lodMultiplier=Math.max(1.2,i.lodMultiplier)),i.lodBehindPenalty!==void 0&&(this._lodBehindPenalty=Math.max(1,i.lodBehindPenalty)),i.lodRangeMin!==void 0&&(this._lodRangeMin=Math.max(0,Math.min(i.lodRangeMin,r))),i.lodRangeMax!==void 0&&(this._lodRangeMax=Math.max(this._lodRangeMin,Math.min(i.lodRangeMax,r))),i.maxDecodesPerFrame!==void 0&&(this._maxDecodesPerFrame=Math.max(1,i.maxDecodesPerFrame)),i.lodCooldownFrames!==void 0&&(this._lodCooldownFrames=Math.max(0,i.lodCooldownFrames)),i.lodUpdateInterval!==void 0&&(this._lodUpdateInterval=Math.max(1,i.lodUpdateInterval)),i.lodUpdateDistance!==void 0&&(this._lodUpdateDistance=Math.max(0,i.lodUpdateDistance)),i.maxDetailLod!==void 0&&(this._maxDetailLod=Math.max(0,Math.floor(i.maxDetailLod))),this._splatBudget=this._resolveSplatBudget(i.splatBudget),i.frustumCulling!==void 0&&(this._frustumCulling=i.frustumCulling),i.debugLodSource&&(this._debugLodSource=i.debugLodSource),i.evictionCooldownFrames!==void 0&&(this._evictionCooldownFrames=Math.max(0,Math.floor(i.evictionCooldownFrames))),i.maxResidentSplats!==void 0&&i.maxResidentSplats>0&&(this._maxResidentSplats=Math.floor(i.maxResidentSplats)),i.memoryBudgetMb!==void 0&&i.memoryBudgetMb>0&&(this._memoryBudgetMb=i.memoryBudgetMb),this._downloadManager=new hs({maxConcurrent:i.maxConcurrentDownloads,maxRetries:i.maxDownloadRetries}),!this._hostCompound)this.scaling.y*=-1,this.rotation.x=-Math.PI/2;else{this.setEnabled(!1),this.isPickable=!1,this.doNotSerialize=!0,this._partReadyPromise=new Promise((a,l)=>{this._partReadyResolve=a,this._partReadyReject=l}),this._partReadyPromise.catch(()=>{});const n=this._hostCompound.onDisposeObservable.add(()=>{this._disposed||(this._partReleasedByHost=!0,this.dispose())});this._hostUnsubDispose=()=>this._hostCompound.onDisposeObservable.remove(n)}this._collectLodEntries(t.tree),i.debugDisplay&&(this.debugDisplay=!0),this._streamAllAsync().then(()=>{const n=this._partReadySettled;this._rejectPartReady("GaussianSplattingStream: stream produced no splats."),!n&&this._hostCompound&&!this._disposed&&this._disposeAndReclaim()},n=>{H.Error("GaussianSplattingStream: streaming failed: "+((n==null?void 0:n.message)??n)),this._rejectPartReady("GaussianSplattingStream: streaming failed: "+((n==null?void 0:n.message)??n)),this._hostCompound&&!this._disposed&&this._disposeAndReclaim()})}getClassName(){return"GaussianSplattingStream"}isReady(e=!1){return this._hostCompound?!0:super.isReady(e)}get streamingPartProxy(){var e;return((e=this._host)==null?void 0:e.proxy)??null}async whenPartReadyAsync(){await(this._partReadyPromise??Promise.resolve())}_resolvePartReady(){var e;this._partReadySettled||(this._partReadySettled=!0,(e=this._partReadyResolve)==null||e.call(this))}_rejectPartReady(e){var t;this._partReadySettled||(this._partReadySettled=!0,(t=this._partReadyReject)==null||t.call(this,new Error(e)))}async whenSettledAsync(e=3){if(this._disposed)return;this._forceLodUpdate=!0;const t=Math.max(1,e),s=this._scene;let o=0;const i=()=>this._isLoadingIdle()&&this._sinkIsDepthSortSettled?++o>=t:(o=0,!1);if(s.getEngine().activeRenderLoops.length>0){await new Promise(a=>{let l=null;l=s.onAfterRenderObservable.add(()=>{(this._disposed||i())&&(l&&(s.onAfterRenderObservable.remove(l),l=null),a())})});return}const r=s.getEngine(),n=globalThis.requestAnimationFrame;for(;!this._disposed;){if(r.beginFrame(),s.render(),r.endFrame(),i())return;await new Promise(a=>{typeof n=="function"?n(()=>a()):setTimeout(a,16)})}}_isLoadingIdle(){return this._baseLayerReady&&this._decodeQueue.length===0&&this._loadingFiles.size===0&&this._downloadManager.isIdle}get maxDetailLod(){return this._maxDetailLod}set maxDetailLod(e){const t=Math.max(0,Math.floor(e));this._maxDetailLod!==t&&(this._maxDetailLod=t,this._forceLodUpdate=!0)}get splatBudget(){return this._splatBudget}set splatBudget(e){const t=e>0?Math.floor(e):0;t!==this._splatBudget&&(this._splatBudget=t,this._forceLodUpdate=!0)}get effectiveSplatBudget(){return this._effectiveSplatBudget()}_resolveSplatBudget(e){return e===void 0?0:e==="auto"?this._computeDefaultSplatBudget():e>0?Math.floor(e):0}_computeDefaultSplatBudget(){var t;return!((t=this._scene.getEngine().hostInformation)!=null&&t.isMobile)?25e5:typeof navigator<"u"&&navigator.userAgent&&/iPad|iPhone|iPod/.test(navigator.userAgent)?15e5:1e6}_effectiveSplatBudget(){if(this._hostBudgetAllocation!==null){const e=Math.max(1,this._hostBudgetAllocation);return this._residentBudget>0?Math.min(e,this._residentBudget):e}return this._splatBudget<=0?0:this._residentBudget>0?Math.min(this._splatBudget,this._residentBudget):this._splatBudget}_splatBudgetEnabled(){return this._effectiveSplatBudget()>0}getBudgetDemand(){if(!this._baseLayerReady)return 0;let e=this._environmentSplatCount();for(const t of this._leafNodes){const s=t.optimalLod??t.baseLod;e+=this._countAtLevel(t,this._cappedLevelForNode(t,s))}return e}setBudgetAllocation(e){if(e===null){this._hostBudgetAllocation!==null&&(this._hostBudgetAllocation=null,this._forceLodUpdate=!0);return}const t=this._hostBudgetAllocation;this._hostBudgetAllocation=e,(t===null||e!==t)&&(this._forceLodUpdate=!0)}get maxLodLevel(){return Math.max(0,this._metadata.lodLevels-1)}get frustumCulling(){return this._frustumCulling}set frustumCulling(e){this._frustumCulling!==e&&(this._frustumCulling=e,this._forceLodUpdate=!0)}get debugDisplay(){return this._debugDisplay}set debugDisplay(e){this._debugDisplay!==e&&(this._debugDisplay=e,e?this._refreshDebugDisplay():this._clearDebugDisplay())}get debugLodSource(){return this._debugLodSource}set debugLodSource(e){this._debugLodSource!==e&&(this._debugLodSource=e,this._debugDisplay&&this._refreshDebugDisplay())}dispose(e){var t,s,o,i,r,n;this._disposed||(this._disposed=!0,this._rejectPartReady("GaussianSplattingStream: disposed before the part was ready."),(t=this._unsubBeforeRebuild)==null||t.call(this),(s=this._unsubAfterRebuild)==null||s.call(this),this._unsubBeforeRebuild=null,this._unsubAfterRebuild=null,(o=this._hostUnsubRemove)==null||o.call(this),(i=this._hostUnsubDispose)==null||i.call(this),this._hostUnsubRemove=null,this._hostUnsubDispose=null,this._hostCompound&&!this._hostCompound.isDisposed()&&this._hostCompound.unregisterLodBudgetParticipant(this),this._host&&this._hostCompound&&!this._partReleasedByHost&&!this._hostCompound.isDisposed()&&this._hostCompound.removePart(this._host.partIndex),this._host=null,this._lodObserver&&(this._scene.onBeforeRenderObservable.remove(this._lodObserver),this._lodObserver=null),this._clearDebugDisplay(),this._downloadManager.dispose(),(r=this._residency)==null||r.dispose(),this._residency=null,(n=this._workBuffer)==null||n.dispose(),this._workBuffer=null,super.dispose(e))}_disposeAndReclaim(){const e=this._hostCompound,t=!!this._host&&!this._partReleasedByHost;this.dispose(),t&&e&&!e.isDisposed()&&e.compactAtlas()}_getEffectiveWorldMatrix(e){return this._host?this._host.proxy.computeWorldMatrix(e):this.computeWorldMatrix(e)}_getActiveLodCameras(){var t;return((t=this._scene.activeCameras)!=null&&t.length?this._scene.activeCameras:this._scene.activeCamera?[this._scene.activeCamera]:[]).filter(s=>!!s)}evaluateOptimalLods(e=null){const t=e?[e]:this._getActiveLodCameras();if(t.length===0||this._leafNodes.length===0)return;const s=Math.max(0,this._metadata.lodLevels-1),o=this._lodBaseDistance,i=this._lodMultiplier,r=this._lodBehindPenalty,n=this._lodRangeMin,a=this._lodRangeMax,l=this._splatBudgetEnabled(),f=this._scene.getEngine().getRenderHeight()||1,p=this._scene.getEngine();this._getEffectiveWorldMatrix(!1).invertToRef(We);const S=t.map(_=>{const x=p.getAspectRatio(_)||1;let b=Math.tan(_.fov*.5);_.fovMode===Pt.FOVMODE_HORIZONTAL_FIXED&&(b/=x);const C=b*x,c=Math.min(b,C)/ps,g=f*(_.viewport?_.viewport.height:1),h=q.TransformCoordinatesToRef(_.globalPosition,We,xs),y={px:h.x,py:h.y,pz:h.z,fwx:0,fwy:0,fwz:0,fovScale:c,tanHalfV:b,pixelHeight:g};if(r>1){_.getDirectionToRef(ys,wt);const M=q.TransformNormalToRef(wt,We,bs);M.normalize(),y.fwx=M.x,y.fwy=M.y,y.fwz=M.z}return y});for(const _ of this._leafNodes){const x=_.bound.min,b=_.bound.max,C=(x[0]+b[0])*.5,c=(x[1]+b[1])*.5,g=(x[2]+b[2])*.5,h=b[0]-x[0],y=b[1]-x[1],M=b[2]-x[2],u=.5*Math.sqrt(h*h+y*y+M*M);let d=Number.POSITIVE_INFINITY,w=0;for(const v of S){const E=v.px<x[0]?x[0]:v.px>b[0]?b[0]:v.px,A=v.py<x[1]?x[1]:v.py>b[1]?b[1]:v.py,R=v.pz<x[2]?x[2]:v.pz>b[2]?b[2]:v.pz,k=E-v.px,O=A-v.py,D=R-v.pz,z=Math.sqrt(k*k+O*O+D*D);let F=z;if(r>1&&z>.01){const N=(v.fwx*k+v.fwy*O+v.fwz*D)/z;N<0&&(F=z*(1+-N*(r-1)))}const T=F*v.fovScale;let B;if(s===0||T<o)B=0;else for(B=s;B>1&&T<o*Math.pow(i,B-1);)B--;if(B<d&&(d=B),l){const N=C-v.px,j=c-v.py,I=g-v.pz,L=Math.sqrt(N*N+j*j+I*I),X=u*v.pixelHeight/(Math.max(L,1e-4)*v.tanHalfV);X>w&&(w=X)}}d<n?d=n:d>a&&(d=a),this._frustumCulling&&_.inFrustum===!1&&(d=a),_.optimalLod=d,l&&(_.pixelSize=w)}}_displayedLodLevel(e){return this._debugLodSource==="optimal"?e.optimalLod??e.activeLod??0:e.activeLod??0}_refreshDebugDisplay(){this._debugLodSource==="optimal"&&this.evaluateOptimalLods(),this._buildDebugMesh();const e=this._debugDisplay;e&&!this._debugObserver?this._debugObserver=this._scene.onBeforeRenderObservable.add(()=>this._onDebugFrame()):!e&&this._debugObserver&&(this._scene.onBeforeRenderObservable.remove(this._debugObserver),this._debugObserver=null)}_onDebugFrame(){this._debugLodSource==="optimal"&&this.evaluateOptimalLods(),this._computeDebugSignature()!==this._debugSignature&&this._updateDebugColors()}_buildDebugMesh(){this._debugMesh&&(this._debugMesh.dispose(),this._debugMesh=null),this._debugColorData=null;const e=[],t=[];for(const o of this._leafNodes){const i=Re[this._displayedLodLevel(o)%Re.length],r=o.bound.min,n=o.bound.max,a=[new q(r[0],r[1],r[2]),new q(n[0],r[1],r[2]),new q(n[0],n[1],r[2]),new q(r[0],n[1],r[2]),new q(r[0],r[1],n[2]),new q(n[0],r[1],n[2]),new q(n[0],n[1],n[2]),new q(r[0],n[1],n[2])];for(const l of At)e.push([a[l[0]],a[l[1]]]),t.push([i,i])}if(this._debugSignature=this._computeDebugSignature(),e.length===0)return;const s=kt(this.name+"_lodDebug",{lines:e,colors:t,updatable:!0,useVertexAlpha:!1},this._scene);s.parent=this,s.isPickable=!1,s.doNotSerialize=!0,s.reservedDataStore={hidden:!0},this._debugMesh=s,this._debugColorData=new Float32Array(this._leafNodes.length*Rt*4)}_updateDebugColors(){if(!this._debugMesh||!this._debugColorData)return;const e=this._debugColorData;let t=0;for(const s of this._leafNodes){const o=Re[this._displayedLodLevel(s)%Re.length];for(let i=0;i<Rt;i++)e[t++]=o.r,e[t++]=o.g,e[t++]=o.b,e[t++]=o.a}this._debugMesh.updateVerticesData(Y.ColorKind,e),this._debugSignature=this._computeDebugSignature()}_computeDebugSignature(){let e=0;for(const t of this._leafNodes)e=e*31+this._displayedLodLevel(t)|0;return e}_clearDebugDisplay(){this._debugObserver&&(this._scene.onBeforeRenderObservable.remove(this._debugObserver),this._debugObserver=null),this._debugMesh&&(this._debugMesh.dispose(),this._debugMesh=null),this._debugColorData=null,this._debugSignature=0}_collectLodEntries(e){var _,x;if(e.children){for(const b of e.children)this._collectLodEntries(b);return}if(!e.lods)return;const t=(_=e.bound)==null?void 0:_.min,s=(x=e.bound)==null?void 0:x.max;if(!t||!s||t.length<3||s.length<3||!t.every(b=>Number.isFinite(b))||!s.every(b=>Number.isFinite(b)))return;const o=s[0]-t[0],i=s[1]-t[1],r=s[2]-t[2],n=Math.sqrt(o*o+i*i+r*r);if(!Number.isFinite(n)||n<=0)return;const a=Math.floor(Number(this._metadata.lodLevels)),l=Number.isFinite(a)&&a>0?a-1:0,f=[];for(const b of Object.keys(e.lods)){const C=Number(b),c=e.lods[b],g=c?Math.floor(Number(c.count)):NaN;Number.isInteger(C)&&String(C)===b&&C>=0&&C<=l&&c&&Number.isFinite(g)&&g>0&&(c.count=g,f.push(C))}if(f.length===0)return;f.sort((b,C)=>b-C);const p=[];let S=1/0;for(const b of f){const C=e.lods[String(b)].count;C<=S&&(p.push(b),S=C)}e.availableLevels=p,e.baseLod=p[p.length-1],e.activeLod=void 0,e.lodCooldown=0,e.inFrustum=!0,e.cullBounds=new bt(q.FromArray(t),q.FromArray(s)),this._leafNodes.push(e)}async _streamAllAsync(){const e=this._collectAllFileIds(),t=await this._gatherCountsAsync(e);if(this._disposed)return;this._resolveResidentBudget();let s=1;t>0&&(s+=t);for(const r of e){const n=this._fileCounts.get(r);n!==void 0&&n>0&&(s+=n)}if(s<=1)return;this._evictionEnabled=this._residentBudget>0&&this._residentBudget<s;const o=this._evictionEnabled?Math.max(this._residentBudget,1):s;if(this._residency=new _s(o,this._evictionCooldownFrames,r=>this._onFileEvicted(r)),this._residency.pin(ms,1),t>0){const r=this._residency.pin(vt,t);r!==null?this._environmentRange={offset:r,count:t}:(H.Warn("GaussianSplattingStream: environment does not fit the memory budget; skipping it."),this._environmentFiles=null)}if(this._hostCompound){const r=Te.Compose(new q(1,-1,1),qt.RotationYawPitchRoll(0,-Math.PI/2,0),q.ZeroReadOnly),n=this._hostCompound.reserveStreamingPart(o,r,this.name+"_part",this._shTextureCount,this._streamShDegree,this._needsRotationScale);this._host=n,this._positionBase=n.base,this._hostCompound.registerLodBudgetParticipant(this);const a=this._hostCompound,l=a.onPartRemovedObservable.add(_=>{!this._disposed&&this._host&&_===this._host.partIndex&&(this._partReleasedByHost=!0,this.dispose())});this._hostUnsubRemove=()=>a.onPartRemovedObservable.remove(l);const f=this._shTextureCount>0&&n.shMrtAtlas?{textureCount:this._shTextureCount,externalMrts:n.shMrtAtlas}:void 0,p=this._needsRotationScale&&n.rotMrtAtlas?{externalMrt:n.rotMrtAtlas}:void 0;this._workBuffer=new Mt(this._scene,n.capacity,{mrt:n.mrtAtlas,width:n.atlasWidth,baseOffset:n.base},f,p),this._readbackCandidate=this._workBuffer.supportsAsyncCentersReadback,this._splatPositions=n.splatPositions,this._vertexCount=o;const S=this._workBuffer;this._unsubBeforeRebuild=n.onBeforeAtlasRebuild(()=>{S.backupRegion(),this._positionSnapshot=this._splatPositions?this._splatPositions.slice(this._positionBase*4,(this._positionBase+this._vertexCount)*4):null}),this._unsubAfterRebuild=n.onAfterAtlasRebuild(()=>{n.mrtAtlas&&S.rebindAtlas(n.mrtAtlas),S.rebindShAtlas(n.shMrtAtlas),S.rebindRotAtlas(n.rotMrtAtlas),this._positionBase=n.base,S.setBaseOffset(n.base),S.restoreRegion(),this._splatPositions=n.splatPositions,this._positionSnapshot&&this._splatPositions&&(this._splatPositions.set(this._positionSnapshot,this._positionBase*4),this._positionSnapshot=null)}),n.setActiveRanges([])}else{const r=this._shTextureCount>0?{textureCount:this._shTextureCount}:void 0,n=this._needsRotationScale?{}:void 0;this._workBuffer=new Mt(this._scene,o,void 0,r,n),this._readbackCandidate=this._workBuffer.supportsAsyncCentersReadback;const a=new Float32Array(o*4),l=this._workBuffer.textures,f=r?this._workBuffer.shTextures:void 0,p=n?this._workBuffer.rotationTextures:void 0;this._setExternalWorkBuffer(l[0],l[1],l[2],l[3],a,o,f,this._streamShDegree,p),this.setSplatIndexRanges([]),this.setEnabled(!0)}if(this._host&&this._workBuffer&&(await this._waitForCanBackupAsync(this._workBuffer),this._disposed))return;this._environmentRange&&this._environmentFiles&&await this._decodeEnvironmentAsync(),this._environmentFiles=null;const i=new Set;for(const r of this._leafNodes){const n=r.lods[String(r.baseLod)];n&&this._fileCounts.has(n.file)&&i.add(n.file)}for(const r of Array.from(i)){if(this._disposed)return;await this._decodeFileAsync(r)}this._disposed||(this._baseLayerReady=!0,this._lodObserver||(this._lodObserver=this._scene.onBeforeRenderObservable.add(()=>this._onLodFrame())),this._resolvePartReady())}async _waitForCanBackupAsync(e){for(let t=0;t<600&&!this._disposed;t++){if(e.canBackup)return;await new Promise(s=>this._scene.onBeforeRenderObservable.addOnce(()=>s()))}!this._disposed&&!e.canBackup&&H.Warn("GaussianSplattingStream: backup/restore copy shaders did not compile in time; a grow/compaction before they are ready may drop streamed data.")}_resolveResidentBudget(){let e=this._maxResidentSplats;if(this._memoryBudgetMb>0){const t=this._scene.getEngine().getCaps().textureHalfFloatRender?24:48,s=gs+this._shTextureCount*16+(this._needsRotationScale?t:0),o=Math.floor(this._memoryBudgetMb*1024*1024/s);e=e>0?Math.min(e,o):o}this._residentBudget=e}_collectAllFileIds(){const e=new Set;for(const t of this._leafNodes)for(const s of t.availableLevels){const o=t.lods[String(s)];o&&e.add(o.file)}return Array.from(e).sort((t,s)=>t-s)}async _gatherCountsAsync(e){let t=0,s=0,o=0;const i=r=>{const n=K._GetShInfo(r);n.degree>s&&(s=n.degree),n.coeffs>o&&(o=n.coeffs)};if(this._metadata.environment)try{const r=this._rootUrl+this._metadata.environment,n=await this._downloadManager.loadFileAsync(r),a=await this._unzipAsync(new Uint8Array(n)),l=a.get("meta.json");if(l){const f=JSON.parse(new TextDecoder().decode(l));t=K._GetSplatCount(f),i(f),this._environmentFiles=a}}catch(r){H.Warn("GaussianSplattingStream: failed to load environment: "+((r==null?void 0:r.message)??r))}await Promise.all(e.map(async r=>{const n=this._metadata.filenames[r];if(!n){H.Warn(`GaussianSplattingStream: missing filename for file index ${r}.`);return}try{const a=this._rootUrl+n,l=a.substring(0,a.lastIndexOf("/")+1),f=await this._downloadManager.loadFileAsync(a),p=JSON.parse(new TextDecoder().decode(new Uint8Array(f)));this._fileCounts.set(r,K._GetSplatCount(p)),this._fileMeta.set(r,{sogData:p,subRootUrl:l})}catch(a){H.Warn(`GaussianSplattingStream: failed to load metadata for ${n}: ${(a==null?void 0:a.message)??a}`)}}));for(const{sogData:r}of this._fileMeta.values())i(r);return this._decodeSh&&s>0&&o>0&&(this._streamShDegree=s,this._shTextureCount=Math.ceil(o*3/16)),t}_enqueueDecode(e){this._decodedFiles.has(e)||this._loadingFiles.has(e)||!this._fileMeta.has(e)||this._decodeQueue.indexOf(e)===-1&&this._decodeQueue.push(e)}_pumpDecodeQueue(){let e=0;for(;this._decodeQueue.length>0&&e<this._maxDecodesPerFrame;){const t=this._decodeQueue.shift();this._decodedFiles.has(t)||this._loadingFiles.has(t)||(e++,this._decodeFileAsync(t).catch(s=>{H.Warn("GaussianSplattingStream: decode failed: "+((s==null?void 0:s.message)??s))}))}}_applyPositions(e,t,s){this._splatPositions.set(e,(this._positionBase+t)*4),this._updateBounds(e,s),this._sinkPostPositionsRange(t,s)}_sinkSetActiveRanges(e){this._host?this._host.setActiveRanges(e):this.setSplatIndexRanges(e)}_sinkPostPositionsRange(e,t){this._host?this._host.postPositionsRange(e,t):this._postWorkerPositionsRange(e,t)}_sinkNotifyDataChanged(){this._host?this._host.notifyDataChanged():this._notifyWorkerNewData()}get _sinkIsDepthSortSettled(){return this._host?this._host.isDepthSortSettled:this._isDepthSortSettled}async _probeReadbackAsync(e,t,s){if(this._readbackProbed=!0,!this._workBuffer)return;const o=Math.min(t,1024);let i=!1;try{const r=await this._workBuffer.readCentersRangeAsync(e,o);if(this._disposed)return;if(r&&r.length>=o*4){i=!0;for(let n=0;n<o&&i;n++)for(let a=0;a<3;a++){const l=r[n*4+a],f=s[n*4+a];if(Math.abs(l-f)>.01*(1+Math.abs(f))){i=!1;break}}}}catch{i=!1}this._useGpuPositionReadback=i,H.Log(i?"GaussianSplattingStream: GPU position readback validated; streamed LOD positions are read back from the GPU.":"GaussianSplattingStream: GPU position readback unavailable; decoding LOD positions on the CPU.")}async _applyDecodedPositionsAsync(e,t,s){if(this._useGpuPositionReadback&&this._workBuffer){const i=await this._workBuffer.readCentersRangeAsync(t,s);if(this._disposed)return!1;if(i&&this._splatPositions)return this._applyPositions(i,t,s),!0}const o=e.positions.length>=s*4?e.positions.subarray(0,s*4):null;return!o||!this._splatPositions?!1:(this._applyPositions(o,t,s),!this._readbackProbed&&this._readbackCandidate&&await this._probeReadbackAsync(t,s,o),!0)}async _decodeEnvironmentAsync(){if(!this._environmentRange||!this._environmentFiles||!this._workBuffer)return;const e=this._environmentRange;try{const s=(await Ge(this._environmentFiles,"",this._scene,!this._useGpuPositionReadback,this._downloadManager)).sogTextures;if(!s)return;try{if(this._disposed||!this._workBuffer||(await this._workBuffer.decodeAsync(s,e.offset),this._disposed)||(await this._applyDecodedPositionsAsync(s,e.offset,e.count),this._disposed))return;this._refreshActiveRanges()}finally{K._DisposePack(s)}}catch(t){H.Warn("GaussianSplattingStream: failed to decode environment: "+((t==null?void 0:t.message)??t))}}async _decodeFileAsync(e){if(this._decodedFiles.has(e)||this._loadingFiles.has(e)||!this._residency)return;const t=this._fileMeta.get(e),s=this._fileCounts.get(e);if(!t||s===void 0)return;this._loadingFiles.add(e),this._cancelledDecodes.delete(e);let o=!1;try{const r=(await Ge(t.sogData,t.subRootUrl,this._scene,!this._useGpuPositionReadback,this._downloadManager,e)).sogTextures;if(!r)return;const n=await this._acquireDecodeGateAsync();try{if(this._disposed||!this._workBuffer||this._cancelledDecodes.has(e))return;let a=this._residency.allocate(e,s);if(a===null&&(a=await this._relayoutAndAllocateAsync(e,s)),a===null){this._cancelledDecodes.has(e)||H.Warn(`GaussianSplattingStream: resident memory budget full; skipping LOD file ${e}.`);return}if(o=!0,this._disposed||!this._workBuffer||this._cancelledDecodes.has(e)||(await this._workBuffer.decodeAsync(r,a),this._disposed||this._cancelledDecodes.has(e))||(await this._applyDecodedPositionsAsync(r,a,s),this._disposed))return;this._decodedFiles.add(e),this._applyDesiredLods()&&this._refreshActiveRanges()}finally{K._DisposePack(r),n()}}catch(i){if(!this._cancelledDecodes.has(e))throw i}finally{o&&!this._decodedFiles.has(e)&&this._residency.free(e),this._loadingFiles.delete(e),this._cancelledDecodes.delete(e)}}async _acquireDecodeGateAsync(){const e=this._decodeGate;let t;return this._decodeGate=new Promise(s=>{t=s}),await e,t}async _relayoutAndAllocateAsync(e,t){return!this._residency||!this._workBuffer||this._residency.freeSize<t?null:await new Promise(s=>{const o=()=>{if(this._disposed||!this._residency||!this._workBuffer||this._cancelledDecodes.has(e)){s(null);return}if(!this._workBuffer.isRelayoutReady()){this._scene.onBeforeRenderObservable.addOnce(o);return}this._performRelayout(),s(this._residency.allocate(e,t))};this._scene.onBeforeRenderObservable.addOnce(o)})}_performRelayout(){if(!this._residency||!this._workBuffer||!this._splatPositions)return;const e=this._relayoutOldOffsets;e.clear();for(const a of this._residency.getResidentBlocks())e.set(a.file,a.offset);if(this._residency.compact().length===0)return;const s=this._residency.capacity;(!this._relayoutSrcIndex||this._relayoutSrcIndex.length!==s)&&(this._relayoutSrcIndex=new Float32Array(s));const o=this._relayoutSrcIndex;o.fill(-1);const i=this._residency.getResidentBlocks();for(const a of i){const l=e.get(a.file);for(let f=0;f<a.count;f++)o[a.offset+f]=l+f}this._workBuffer.relayoutSync(o);const r=this._splatPositions,n=this._positionBase;i.sort((a,l)=>a.offset-l.offset);for(const a of i){const l=e.get(a.file);l!==a.offset&&r.copyWithin((n+a.offset)*4,(n+l)*4,(n+l+a.count)*4)}if(this._environmentRange){const a=this._residency.offset(vt);a!==void 0&&(this._environmentRange.offset=a)}this._sinkNotifyDataChanged(),this._refreshActiveRanges()}_onFileEvicted(e){this._decodedFiles.delete(e)}_cappedLevelForNode(e,t){const s=e.availableLevels,o=this._maxDetailLod;let i=-1,r=Number.POSITIVE_INFINITY;for(const n of s){if(n<o)continue;const a=Math.abs(n-t);a<r&&(i=n,r=a)}return i<0?e.baseLod:i}_computeTargetLevels(){const e=this._effectiveSplatBudget();if(e<=0){for(const o of this._leafNodes){const i=o.optimalLod??o.baseLod;o.targetLevel=this._cappedLevelForNode(o,i)}return}const t=Math.max(0,e-this._environmentSplatCount());this._convergePixelThreshold(t);const s=this._lodPixelThreshold;for(const o of this._leafNodes)o.targetLevel=this._budgetedLevel(o,s)}_environmentSplatCount(){const e=this._environmentRange?Math.floor(Number(this._environmentRange.count)):0;return Number.isFinite(e)&&e>0?e:0}_budgetedLevel(e,t){const s=e.optimalLod??e.baseLod,o=e.pixelSize??0;let i=0;return o>0&&t>o&&(i=Math.max(0,Math.round(Math.log(t/o)/Math.log(this._lodMultiplier)))),this._cappedLevelForNode(e,s+i)}_countAtLevel(e,t){const s=e.lods[String(t)];return s?s.count:0}_totalSplatsAtThreshold(e){let t=0;for(const s of this._leafNodes)t+=this._countAtLevel(s,this._budgetedLevel(s,e));return t}_convergePixelThreshold(e){if(this._totalSplatsAtThreshold(1)<=e){this._lodPixelThreshold=1;return}let s=1;for(const a of this._leafNodes)a.pixelSize&&a.pixelSize>s&&(s=a.pixelSize);const o=Math.min(32,Math.max(1,this._metadata.lodLevels)),i=s*Math.pow(this._lodMultiplier,o+1);if(this._totalSplatsAtThreshold(i)>e){this._lodPixelThreshold=i;return}let r=1,n=i;for(let a=0;a<40&&n-r>.001*n;a++){const l=.5*(r+n);this._totalSplatsAtThreshold(l)<=e?n=l:r=l}this._lodPixelThreshold=n}_residentLevelAtLeast(e,t){for(const s of e.availableLevels)if(s>=t&&this._decodedFiles.has(e.lods[String(s)].file))return s;return null}_applyDesiredLods(){let e=!1;for(const t of this._leafNodes){const s=t.targetLevel??t.baseLod;if(this._splatBudgetEnabled()&&t.activeLod!==void 0&&t.activeLod<s){const i=this._residentLevelAtLeast(t,s);i!==null&&i!==t.activeLod&&(this._switchActiveFile(t,t.lods[String(i)].file),t.activeLod=i,t.lodCooldown=this._lodCooldownFrames,e=!0)}if(t.lodCooldown&&t.lodCooldown>0)continue;let o;if(s!==t.activeLod){const i=t.lods[String(s)];i&&(this._decodedFiles.has(i.file)?(this._switchActiveFile(t,i.file),t.activeLod=s,t.lodCooldown=this._lodCooldownFrames,e=!0):o=i.file)}t.pendingFile!==o&&(t.pendingFile!==void 0&&this._releaseFileRef(t.pendingFile),o!==void 0&&this._acquirePendingFile(o),t.pendingFile=o)}return e}_switchActiveFile(e,t){e.activeFile!==t&&(e.activeFile!==void 0&&this._releaseFileRef(e.activeFile),this._acquireFileRef(t),e.activeFile=t)}_acquireFileRef(e){var s;const t=(this._fileRefs.get(e)??0)+1;this._fileRefs.set(e,t),t===1&&((s=this._residency)==null||s.cancelEviction(e))}_acquirePendingFile(e){this._acquireFileRef(e),this._enqueueDecode(e)}_releaseFileRef(e){var o;const t=(this._fileRefs.get(e)??0)-1;if(t>0){this._fileRefs.set(e,t);return}if(this._fileRefs.delete(e),this._decodedFiles.has(e)){this._evictionEnabled&&((o=this._residency)==null||o.scheduleEviction(e));return}const s=this._decodeQueue.indexOf(e);s!==-1&&this._decodeQueue.splice(s,1),this._loadingFiles.has(e)&&(this._cancelledDecodes.add(e),this._downloadManager.cancelGroup(e))}_onLodFrame(){var o;if(this._disposed||!this._baseLayerReady)return;let e=!1;for(const i of this._leafNodes)i.lodCooldown&&i.lodCooldown>0&&(i.lodCooldown--,i.lodCooldown===0&&i.targetLevel!==void 0&&i.targetLevel!==i.activeLod&&(e=!0));this._evictionEnabled&&((o=this._residency)==null||o.tick()),this._pumpDecodeQueue();const t=this._updateNodeFrustum();let s=this._forceLodUpdate||t||e;if(!s&&++this._framesSinceLodUpdate>=this._lodUpdateInterval){const i=this._getActiveLodCameras(),r=this._lodUpdateDistance;if(i.length!==this._lastLodCamPositions.length||this._computeLodSignature(i)!==this._lastLodSignature)s=!0;else for(let n=0;n<i.length;n++)if(q.DistanceSquared(i[n].globalPosition,this._lastLodCamPositions[n])>=r*r){s=!0;break}}if(s){this._forceLodUpdate=!1,this._framesSinceLodUpdate=0;const i=this._getActiveLodCameras();this._lastLodCamPositions.length=0;for(const r of i)this._lastLodCamPositions.push(r.globalPosition.clone());this._lastLodSignature=this._computeLodSignature(i),this.evaluateOptimalLods(),this._computeTargetLevels(),this._applyDesiredLods()&&this._refreshActiveRanges()}}_computeLodSignature(e){const t=this._scene.getEngine();let s=`${t.getRenderWidth()}x${t.getRenderHeight()}#${this._getEffectiveWorldMatrix(!1).updateFlag}`;for(const o of e){const i=o.viewport;s+=`|${o.uniqueId}:${o.fov}:${o.fovMode}:${i.x},${i.y},${i.width},${i.height}`}return s}_updateNodeFrustum(){const e=this._getActiveLodCameras();let t=!1;if(!this._frustumCulling||e.length===0){for(const r of this._leafNodes)r.inFrustum===!1&&(r.inFrustum=!0,t=!0);return t}const s=this._leafNodes,o=this._frustumScratch,i=this._getEffectiveWorldMatrix(!1);for(let r=0;r<s.length;r++)s[r].cullBounds.update(i),o[r]=!1;for(const r of e){r.getViewMatrix().multiplyToRef(r.getProjectionMatrix(),this._cullViewProj),zt.GetPlanesToRef(this._cullViewProj,this._frustumPlanes);for(let n=0;n<s.length;n++)!o[n]&&s[n].cullBounds.isInFrustum(this._frustumPlanes)&&(o[n]=!0)}for(let r=0;r<s.length;r++)o[r]!==s[r].inFrustum&&(s[r].inFrustum=o[r],t=!0);return t}static _GetSplatCount(e){const t=e.count??(Array.isArray(e.means.shape)?e.means.shape[0]:0),s=Math.floor(Number(t));return Number.isFinite(s)&&s>0?s:0}static _GetShInfo(e){if(!e.shN)return{degree:0,coeffs:0};const t=4;let s=0;const o=e.shN.bands;if(typeof o=="number"&&Number.isFinite(o)&&o>0)s=Math.floor(o);else if(Array.isArray(e.shN.shape)&&Number.isFinite(e.shN.shape[1])&&e.shN.shape[1]>0){const i=Math.floor(e.shN.shape[1]/3);s=i>0?Math.round(Math.sqrt(i+1)-1):0}return s>0?(s>t&&(H.Warn(`GaussianSplattingStream: SH degree ${s} exceeds the maximum supported (${t}); clamping.`),s=t),{degree:s,coeffs:(s+1)**2-1}):{degree:0,coeffs:0}}static _DisposePack(e){var t,s,o;e.meansTextureL.dispose(),e.meansTextureU.dispose(),e.scalesTexture.dispose(),e.quatsTexture.dispose(),e.sh0Texture.dispose(),(t=e.shCentroidsTexture)==null||t.dispose(),(s=e.shLabelsTexture)==null||s.dispose(),(o=e.codebookTexture)==null||o.dispose()}_updateBounds(e,t){const s=this._boundsMin,o=this._boundsMax;for(let i=0;i<t;i++){const r=e[i*4+0],n=e[i*4+1],a=e[i*4+2];s.minimizeInPlaceFromFloats(r,n,a),o.maximizeInPlaceFromFloats(r,n,a)}this._host?this._host.expandBounds(s,o):this.setBoundingInfo(new bt(s,o))}_refreshActiveRanges(){var t;const e=[];this._environmentRange&&e.push({offset:this._environmentRange.offset,count:this._environmentRange.count});for(const s of this._leafNodes){if(s.activeLod===void 0)continue;const o=s.lods[String(s.activeLod)];if(!o)continue;const i=(t=this._residency)==null?void 0:t.offset(o.file);i!==void 0&&e.push({offset:i+o.offset,count:o.count})}this._sinkSetActiveRanges(K._CoalesceRanges(e))}static _CoalesceRanges(e){if(e.length<=1)return e;const t=e.slice().sort((o,i)=>o.offset-i.offset),s=[{offset:t[0].offset,count:t[0].count}];for(let o=1;o<t.length;o++){const i=s[s.length-1],r=t[o],n=i.offset+i.count;if(r.offset<=n){const a=Math.max(n,r.offset+r.count);i.count=a-i.offset}else s.push({offset:r.offset,count:r.count})}return s}async _unzipAsync(e){let t=this._streamOptions.fflate;t||(typeof window.fflate>"u"&&await Ae.LoadScriptAsync(this._streamOptions.deflateURL??"https://unpkg.com/fflate/umd/index.js"),t=window.fflate);const s=t.unzipSync(e),o=new Map;for(const[i,r]of Object.entries(s))o.set(i,r);return o}}const Ss=32768,Ce=.28209479177387814;let Ue=null,Ct=null;function Ms(m,e,t){const s=new Uint8Array(m),o=new Uint32Array(m.slice(0,12)),i=o[2],r=s[12],n=s[13],a=s[14],l=s[15],f=o[1];if(l||o[0]!=1347635022||f<2||f>4)return new Promise(u=>{u({mode:3,data:new ArrayBuffer(0),hasVertexColors:!1})});const p=3*4+3*4+4+4,S=new ArrayBuffer(p*i),_=1/(1<<n),x=new Int32Array(1),b=new Uint8Array(x.buffer),C=function(u,d){return b[0]=u[d+0],b[1]=u[d+1],b[2]=u[d+2],b[3]=u[d+2]&128?255:0,x[0]*_};let c=16;const g=new Float32Array(S),h=new Float32Array(S),y=new Uint8ClampedArray(S),M=new Uint8ClampedArray(S);for(let u=0;u<i;u++)g[u*8+0]=C(s,c+0),g[u*8+1]=C(s,c+3),g[u*8+2]=C(s,c+6),c+=9;for(let u=0;u<i;u++){for(let d=0;d<3;d++){const v=(s[c+i+u*3+d]-127.5)/(.15*255);y[u*32+24+d]=he.Clamp((.5+Ce*v)*255,0,255)}y[u*32+24+3]=s[c+u]}c+=i*4;for(let u=0;u<i;u++)h[u*8+3+0]=Math.exp(s[c+0]/16-10),h[u*8+3+1]=Math.exp(s[c+1]/16-10),h[u*8+3+2]=Math.exp(s[c+2]/16-10),c+=3;if(f>=3){const u=Math.SQRT1_2;for(let d=0;d<i;d++){const w=[s[c+0],s[c+1],s[c+2],s[c+3]],v=w[0]+(w[1]<<8)+(w[2]<<16)+(w[3]<<24),E=511,A=[],R=v>>>30;let k=v,O=0;for(let F=3;F>=0;--F)if(F!==R){const T=k&E,B=k>>>9&1;k=k>>>10,A[F]=u*(T/E),B===1&&(A[F]=-A[F]),O+=A[F]*A[F]}const D=1-O;A[R]=Math.sqrt(Math.max(D,0));const z=[3,0,1,2];for(let F=0;F<4;F++)M[d*32+28+F]=Math.round(127.5+A[z[F]]*127.5);c+=4}}else for(let u=0;u<i;u++){const d=s[c+0],w=s[c+1],v=s[c+2],E=d/127.5-1,A=w/127.5-1,R=v/127.5-1;M[u*32+28+1]=d,M[u*32+28+2]=w,M[u*32+28+3]=v;const k=1-(E*E+A*A+R*R);M[u*32+28+0]=127.5+Math.sqrt(k<0?0:k)*127.5,c+=3}if(r){const d=((r+1)*(r+1)-1)*3,w=Math.ceil(d/16);let v=c;const A=e.getEngine().getCaps().maxTextureSize,R=Math.ceil(i/A),k=je(w,R*A*4*4);for(let O=0;O<i;O++)for(let D=0;D<d;D++){const z=s[v++],F=Math.floor(D/16),T=k[F],B=D%16,N=O*16;T[B+N]=z}return new Promise(O=>{O({mode:0,data:S,hasVertexColors:!1,sh:k,shDegree:r,trainedWithAntialiasing:!!a})})}return new Promise(u=>{u({mode:0,data:S,hasVertexColors:!1,trainedWithAntialiasing:!!a})})}async function vs(m){if(Ue&&Ct===m)return await Ue;const e=Et(`import createSpzModule from '${m}';
         const module = await createSpzModule();
         const returnedValue = module;`);return Ct=m,Ue=e,await e}function*ws(m,e,t=!1){const s=m.numPoints,o=3*4+3*4+4+4,i=new ArrayBuffer(o*s),r=new Float32Array(i),n=new Uint8Array(i),a=m.positions,l=m.scales,f=m.colors,p=m.alphas,S=m.rotations;let _=null;const x=m.shDegree;let b=null,C=0,c=null,g=null,h=null;if(x>0&&m.sh.length>0){C=((x+1)*(x+1)-1)*3;const d=Math.ceil(C/16),v=e.getEngine().getCaps().maxTextureSize,E=Math.ceil(s/v);_=je(d,E*v*4*4),c=new Int32Array(d),g=new Int32Array(d);for(let A=0;A<d;A++)c[A]=A*16,g[A]=Math.min((A+1)*16,C);h=_,b=m.sh}for(let u=0;u<s;u++){const d=u*8,w=u*32,v=u*3,E=u*4;r[d+0]=a[v+0],r[d+1]=a[v+1],r[d+2]=a[v+2],r[d+3]=Math.exp(l[v+0]),r[d+4]=Math.exp(l[v+1]),r[d+5]=Math.exp(l[v+2]);const A=(.5+Ce*f[v+0])*255,R=(.5+Ce*f[v+1])*255,k=(.5+Ce*f[v+2])*255;n[w+24]=A<=0?0:A>=255?255:A+.5|0,n[w+25]=R<=0?0:R>=255?255:R+.5|0,n[w+26]=k<=0?0:k>=255?255:k+.5|0,n[w+27]=1/(1+Math.exp(-p[u]))*255+.5|0;const O=S[E+3]*127.5+127.5,D=S[E+0]*127.5+127.5,z=S[E+1]*127.5+127.5,F=S[E+2]*127.5+127.5;if(n[w+28]=O<=0?0:O>=255?255:O+.5|0,n[w+29]=D<=0?0:D>=255?255:D+.5|0,n[w+30]=z<=0?0:z>=255?255:z+.5|0,n[w+31]=F<=0?0:F>=255?255:F+.5|0,b&&h&&c&&g){const T=u*C,B=u*16;for(let N=0;N<h.length;N++){const j=h[N],I=c[N],L=g[N];for(let X=I;X<L;X++){const $=b[T+X]*128+128;j[B+X-I]=$<=0?0:$>=255?255:$+.5|0}}}u%Ss===0&&t&&(yield)}let y,M;if(m.extensions)for(const u of m.extensions){const d=u;if(d.safeOrbitRadiusMin!==void 0){y=d.safeOrbitRadiusMin,M=[d.safeOrbitElevationMin,d.safeOrbitElevationMax];break}}return{mode:0,data:i,hasVertexColors:!1,sh:_!==null?_:void 0,shDegree:x>0?x:void 0,trainedWithAntialiasing:!!m.antialiased,safeOrbitCameraRadiusMin:y,safeOrbitCameraElevationMinMax:M}}async function Rs(m,e){return await Ot(ws(m,e,!0),It())}class Q{constructor(e={}){this.name=Ee.name,this._assetContainer=null,this.extensions=Ee.extensions,this._loadingOptions={...Q._DefaultLoadingOptions,...e}}createPlugin(e){return new Q(e[Ee.name])}async importMeshAsync(e,t,s,o,i,r){const n=this._tryCreateLODStream(t,s,o);return n?{meshes:[n],particleSystems:[],skeletons:[],animationGroups:[],transformNodes:[],geometries:[],lights:[],spriteManagers:[]}:await this._parseAsync(e,t,s,o).then(a=>({meshes:a,particleSystems:[],skeletons:[],animationGroups:[],transformNodes:[],geometries:[],lights:[],spriteManagers:[]}))}_tryCreateLODStream(e,t,s){if(typeof t!="string")return null;let o;try{o=JSON.parse(t)}catch{return null}if(!K.IsLODMetadata(o))return null;const i=e._blockEntityCollection;e._blockEntityCollection=!!this._assetContainer;try{const r=new K("GaussianSplattingStream",o,s,e,{deflateURL:this._loadingOptions.deflateURL,fflate:this._loadingOptions.fflate});return r._parentContainer=this._assetContainer,r}finally{e._blockEntityCollection=i}}static _BuildPointCloud(e,t){if(!t.byteLength)return!1;const s=new Uint8Array(t),o=new Float32Array(t),i=3*4+3*4+4+4,r=s.length/i,n=function(a,l){const f=o[8*l+0],p=o[8*l+1],S=o[8*l+2];a.position=new q(f,p,S);const _=s[i*l+24+0]/255,x=s[i*l+24+1]/255,b=s[i*l+24+2]/255;a.color=new V(_,x,b,1)};return e.addPoints(r,n),!0}static _BuildMesh(e,t){const s=new He("PLYMesh",e),o=new Uint8Array(t.data),i=new Float32Array(t.data),r=3*4+3*4+4+4,n=o.length/r,a=[],l=new Xe;for(let f=0;f<n;f++){const p=i[8*f+0],S=i[8*f+1],_=i[8*f+2];a.push(p,S,_)}if(t.hasVertexColors){const f=new Float32Array(n*4);for(let p=0;p<n;p++){const S=o[r*p+24+0]/255,_=o[r*p+24+1]/255,x=o[r*p+24+2]/255;f[p*4+0]=S,f[p*4+1]=_,f[p*4+2]=x,f[p*4+3]=1}l.colors=f}return l.positions=a,l.indices=t.faces,l.applyToMesh(s),s}async _unzipWithFFlateAsync(e){let t=this._loadingOptions.fflate;t||(typeof window.fflate>"u"&&await Ae.LoadScriptAsync(this._loadingOptions.deflateURL??"https://unpkg.com/fflate/umd/index.js"),t=window.fflate);const{unzipSync:s}=t,o=s(e),i=new Map;for(const[r,n]of Object.entries(o))i.set(r,n);return i}_parseAsync(e,t,s,o){const i=[],r=g=>{t._blockEntityCollection=!!this._assetContainer;const h=this._loadingOptions.gaussianSplattingMesh??new me("GaussianSplatting",null,t,this._loadingOptions.keepInRam,this._loadingOptions.needsRotationScaleTextures);h._parentContainer=this._assetContainer,i.push(h),g.sogTextures?h.setSogTextureData(g.sogTextures):h.updateData(g.data,g.sh,{flipY:!1},void 0,g.shDegree),h.scaling.y*=-1,h.computeWorldMatrix(!0),h.safeOrbitCameraLimits=Q._ExtractSafeOrbitLimits(g),t._blockEntityCollection=!1},n=t.getEngine();let a=this._loadingOptions.useSogTextures;a&&!n.isWebGPU&&n.version<2&&(H.Warn("SPLATFileLoader: useSogTextures requires WebGL2 or WebGPU. Falling back to CPU path."),a=!1);const l=a?Ge:Xt;if(typeof s=="string"){const g=JSON.parse(s);if(g&&g.means&&g.scales&&g.quats&&g.sh0)return new Promise((h,y)=>{l(g,o,t).then(M=>{r(M),h(i)}).catch(M=>{y(new Error("Failed to parse SOG data.",{cause:M}))})})}const f=s instanceof ArrayBuffer?new Uint8Array(s):s;if(f[0]===80&&f[1]===75)return new Promise((g,h)=>{this._unzipWithFFlateAsync(f).then(y=>{l(y,o,t).then(M=>{r(M),g(i)}).catch(M=>{h(new Error("Failed to parse SOG zip data.",{cause:M}))})})});const p=g=>{Q._ConvertPLYToSplat(s).then(async h=>{switch(t._blockEntityCollection=!!this._assetContainer,h.mode){case 0:{const y=this._loadingOptions.gaussianSplattingMesh??new me("GaussianSplatting",null,t,this._loadingOptions.keepInRam,this._loadingOptions.needsRotationScaleTextures);switch(y._parentContainer=this._assetContainer,i.push(y),y.updateData(h.data,h.sh,{flipY:!1},void 0,h.shDegree),y.scaling.y*=-1,h.chirality==="RightHanded"&&(y.scaling.y*=-1),h.upAxis){case"X":y.rotation=new q(0,0,Math.PI/2);break;case"Y":y.rotation=new q(0,0,Math.PI);break;case"Z":y.rotation=new q(-Math.PI/2,Math.PI,0);break}y.computeWorldMatrix(!0),y.safeOrbitCameraLimits=Q._ExtractSafeOrbitLimits(h)}break;case 1:{const y=new Vt("PointCloud",1,t);Q._BuildPointCloud(y,h.data)?await y.buildMeshAsync().then(M=>{i.push(M)}):y.dispose()}break;case 2:if(h.faces)i.push(Q._BuildMesh(t,h));else throw new Error("PLY mesh doesn't contain face informations.");break;default:throw new Error("Unsupported Splat mode")}t._blockEntityCollection=!1,this.applyAutoCameraLimits(Q._ExtractSafeOrbitLimits(h),t),g(i)})},S=f[0]===31&&f[1]===139,_=f[0]===78&&f[1]===71&&f[2]===83&&f[3]===80;if(!S&&!_)return new Promise(g=>{p(g)});const x=(g,h)=>{t._blockEntityCollection=!!this._assetContainer;const y=this._loadingOptions.gaussianSplattingMesh??new me("GaussianSplatting",null,t,this._loadingOptions.keepInRam,this._loadingOptions.needsRotationScaleTextures);if(g.trainedWithAntialiasing){const u=y.material;u.kernelSize=.1,u.compensation=!0}y._parentContainer=this._assetContainer,i.push(y),y.updateData(g.data,g.sh,{flipY:!1},void 0,g.shDegree),this._loadingOptions.flipY||(y.scaling.y*=-1,y.computeWorldMatrix(!0)),t._blockEntityCollection=!1;const M=Q._ExtractSafeOrbitLimits(g);y.safeOrbitCameraLimits=M,this.applyAutoCameraLimits(M,t),h(i)};if(this._loadingOptions.spzLibraryUrl)return vs(this._loadingOptions.spzLibraryUrl).then(g=>{const h=g.loadSpzFromBuffer(new Uint8Array(s),{to:g.CoordinateSystem.RUB});return Rs(h,t).then(y=>new Promise(M=>{x(y,M)}))});if(_)return Promise.reject(new Error("SPZ V4+ files (NGSP format) are not supported by the native fallback loader. Please provide a valid 'spzLibraryUrl' in the loading options to use the WASM-based SPZ library, or ensure WebAssembly is available in your environment."));const b=new ReadableStream({start(g){g.enqueue(new Uint8Array(s)),g.close()}}),C=new DecompressionStream("gzip"),c=b.pipeThrough(C);return new Promise(g=>{new Response(c).arrayBuffer().then(h=>{Ms(h,t,this._loadingOptions).then(y=>{x(y,g)})}).catch(()=>{p(g)})})}static _ExtractSafeOrbitLimits(e){return e.safeOrbitCameraRadiusMin===void 0&&e.safeOrbitCameraElevationMinMax===void 0?null:{radiusMin:e.safeOrbitCameraRadiusMin,elevationMinMax:e.safeOrbitCameraElevationMinMax}}applyAutoCameraLimits(e,t){var s;if(!(this._loadingOptions.disableAutoCameraLimits||!e)&&((s=t.activeCamera)==null?void 0:s.getClassName())==="ArcRotateCamera"){const o=t.activeCamera;e.elevationMinMax&&(o.lowerBetaLimit=Math.PI*.5-e.elevationMinMax[1],o.upperBetaLimit=Math.PI*.5-e.elevationMinMax[0]),e.radiusMin&&(o.lowerRadiusLimit=e.radiusMin)}}loadAssetContainerAsync(e,t,s){const o=new Ut(e);return this._assetContainer=o,this.importMeshAsync(null,e,t,s).then(i=>{for(const r of i.meshes)o.meshes.push(r);return this._assetContainer=null,o}).catch(i=>{throw this._assetContainer=null,i})}loadAsync(e,t,s){return this.importMeshAsync(null,e,t,s).then(()=>{})}static _ConvertPLYToSplat(e){const t=new Uint8Array(e),s=new TextDecoder().decode(t.slice(0,1024*10)),o=`end_header
`,i=s.indexOf(o);if(i<0||!s)return new Promise(M=>{M({mode:0,data:e,rawSplat:!0})});const r=parseInt(/element vertex (\d+)\n/.exec(s)[1]),n=/element face (\d+)\n/.exec(s);let a=0;n&&(a=parseInt(n[1]));const l=/element chunk (\d+)\n/.exec(s);let f=0;l&&(f=parseInt(l[1]));let p=0,S=0;const _={double:8,int:4,uint:4,float:4,short:2,ushort:2,uint16:2,uchar:1,list:0},x={Vertex:0,Chunk:1,SH:2,Float_Tuple:3,Float:4,Uchar:5};let b=x.Chunk;const C=[],c=s.slice(0,i).split(`
`),g={};for(const M of c)if(M.startsWith("property ")){const[,u,d]=M.split(" ");if(b==x.Chunk)S+=_[u];else if(b==x.Vertex)C.push({name:d,type:u,offset:p}),p+=_[u];else if(b==x.SH)C.push({name:d,type:u,offset:p});else if(b==x.Float_Tuple){const w=new DataView(e,S,_.float*2);g.safeOrbitCameraElevationMinMax=[w.getFloat32(0,!0),w.getFloat32(4,!0)]}else if(b==x.Float){const w=new DataView(e,S,_.float);g.safeOrbitCameraRadiusMin=w.getFloat32(0,!0)}else if(b==x.Uchar){const w=new DataView(e,S,_.uchar);d=="up_axis"?g.upAxis=w.getUint8(0)==0?"X":w.getUint8(0)==1?"Y":"Z":d=="chirality"&&(g.chirality=w.getUint8(0)==0?"LeftHanded":"RightHanded")}_[u]||H.Warn(`Unsupported property type: ${u}.`)}else if(M.startsWith("element ")){const[,u]=M.split(" ");u=="chunk"?b=x.Chunk:u=="vertex"?b=x.Vertex:u=="sh"?b=x.SH:u=="safe_orbit_camera_elevation_min_max_radians"?b=x.Float_Tuple:u=="safe_orbit_camera_radius_min"?b=x.Float:(u=="up_axis"||u=="chirality")&&(b=x.Uchar)}const h=p,y=S;return me.ConvertPLYWithSHToSplatAsync(e).then(async M=>{const u=new DataView(e,i+o.length);let d=y*f+h*r;const w=[];if(a)for(let D=0;D<a;D++){const z=u.getUint8(d);if(z==3){d+=1;for(let F=0;F<z;F++){const T=u.getUint32(d+(2-F)*4,!0);w.push(T)}d+=12}}if(f)return await new Promise(D=>{D({mode:0,data:M.buffer,sh:M.sh,shDegree:M.shDegree,faces:w,hasVertexColors:!1,compressed:!0,rawSplat:!1})});let v=0,E=0;const A=["x","y","z","scale_0","scale_1","scale_2","opacity","rot_0","rot_1","rot_2","rot_3"],R=["red","green","blue","f_dc_0","f_dc_1","f_dc_2"];for(let D=0;D<C.length;D++){const z=C[D];A.includes(z.name)&&v++,R.includes(z.name)&&E++}const k=v==A.length&&E>=3,O=a?2:k?0:1;return await new Promise(D=>{D({...g,mode:O,data:M.buffer,sh:M.sh,shDegree:M.shDegree,faces:w,hasVertexColors:!!E,compressed:!1,rawSplat:!1})})})}}Q._DefaultLoadingOptions={keepInRam:!1,flipY:!1,needsRotationScaleTextures:!1,spzLibraryUrl:typeof WebAssembly=="object"?"https://unpkg.com/@adobe/spz@0.2.2/dist/spz.js":void 0};let Tt=!1;function Ls(){Tt||(Tt=!0,Wt(new Q))}export{Ls as RegisterSPLATFileLoader,Q as SPLATFileLoader};
