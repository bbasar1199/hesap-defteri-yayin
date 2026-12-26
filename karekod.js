'use strict';
const KR_EXP=[],KR_LOG=[];
(function(){ let x=1; for(let i=0;i<255;i++){ KR_EXP[i]=x; KR_LOG[x]=i; x<<=1; if(x&256) x^=285; }
  for(let i=255;i<510;i++) KR_EXP[i]=KR_EXP[i-255]; })();
const krMul=(a,b)=>(!a||!b)?0:KR_EXP[(KR_LOG[a]+KR_LOG[b])%255];
function krGenPoly(n){
  let g=[1];
  for(let i=0;i<n;i++){
    const y=new Array(g.length+1).fill(0);
    for(let j=0;j<g.length;j++){ y[j]^=g[j]; y[j+1]^=krMul(g[j],KR_EXP[i]); }
    g=y;
  }
  return g;
}
function krEcc(veri,n){
  const gen=krGenPoly(n), res=veri.concat(new Array(n).fill(0));
  for(let i=0;i<veri.length;i++){
    const f=res[i]; if(!f) continue;
    for(let j=0;j<gen.length;j++) res[i+j]^=krMul(gen[j],f);
  }
  return res.slice(veri.length);
}
const KR_VER=[[21,16,10,1],[25,28,16,1],[29,44,26,1],[33,64,18,2],[37,86,24,2],[41,108,16,4]];
function karekodMatris(metin){
  const B=[...new TextEncoder().encode(String(metin))];
  const vi=KR_VER.findIndex(v=>B.length+2<=v[1]);
  if(vi<0) return null;
  const [boy,veriCw,eccCw,blok]=KR_VER[vi];
  const bit=[]; const koy=(v,n)=>{ for(let i=n-1;i>=0;i--) bit.push((v>>i)&1); };
  koy(4,4); koy(B.length,8); B.forEach(b=>koy(b,8));
  koy(0,Math.min(4,veriCw*8-bit.length));
  while(bit.length%8) bit.push(0);
  const cw=[];
  for(let i=0;i<bit.length;i+=8){ let v=0; for(let j=0;j<8;j++) v=(v<<1)|bit[i+j]; cw.push(v); }
  let di=0; while(cw.length<veriCw) cw.push([236,17][(di++)%2]);
  const boyB=veriCw/blok, veriB=[], eccB=[], hepsi=[];
  for(let b=0;b<blok;b++){ veriB.push(cw.slice(b*boyB,(b+1)*boyB)); eccB.push(krEcc(veriB[b],eccCw)); }
  for(let i=0;i<boyB;i++) for(let b=0;b<blok;b++) hepsi.push(veriB[b][i]);
  for(let i=0;i<eccCw;i++) for(let b=0;b<blok;b++) hepsi.push(eccB[b][i]);
  const M=Array.from({length:boy},()=>Array(boy).fill(null));
  const bulucu=(r,c)=>{ for(let y=-1;y<=7;y++)for(let x=-1;x<=7;x++){
    const rr=r+y,cc=c+x; if(rr<0||cc<0||rr>=boy||cc>=boy) continue;
    M[rr][cc]=y>=0&&y<=6&&x>=0&&x<=6&&(y===0||y===6||x===0||x===6||(y>=2&&y<=4&&x>=2&&x<=4));
  }};
  bulucu(0,0); bulucu(0,boy-7); bulucu(boy-7,0);
  for(let i=8;i<boy-8;i++){ if(M[6][i]==null) M[6][i]=i%2===0; if(M[i][6]==null) M[i][6]=i%2===0; }
  if(vi>0){ const m=boy-7;
    for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++) M[m+y][m+x]=Math.max(Math.abs(x),Math.abs(y))!==1;
  }
  const fb=0x5412;
  for(let i=0;i<15;i++){
    const kara=((fb>>i)&1)===1;
    if(i<6) M[i][8]=kara; else if(i<8) M[i+1][8]=kara; else M[boy-15+i][8]=kara;
    if(i<8) M[8][boy-i-1]=kara; else if(i<9) M[8][15-i]=kara; else M[8][14-i]=kara;
  }
  M[boy-8][8]=true;   // koyu modül
  let yon=-1,row=boy-1,bitIdx=7,bIdx=0;
  for(let col=boy-1;col>0;col-=2){
    if(col===6) col--;
    while(true){
      for(let c=0;c<2;c++){
        const cc=col-c;
        if(M[row][cc]===null){
          let kara=false;
          if(bIdx<hepsi.length) kara=((hepsi[bIdx]>>bitIdx)&1)===1;
          if((row+cc)%2===0) kara=!kara;
          M[row][cc]=kara;
          if(--bitIdx<0){ bIdx++; bitIdx=7; }
        }
      }
      row+=yon;
      if(row<0||row>=boy){ row-=yon; yon=-yon; break; }
    }
  }
  return M;
}
function karekodSvg(metin, boyut) {
  const M = karekodMatris(metin);
  if (!M) return null;
  const n = M.length, k = n + 8;
  let yol = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (M[y][x]) yol += `M${x + 4} ${y + 4}h1v1h-1z`;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${k} ${k}`); svg.setAttribute('width', boyut || 180); svg.setAttribute('height', boyut || 180);
  svg.setAttribute('shape-rendering', 'crispEdges'); svg.setAttribute('class', 'karekod');
  const zemin = document.createElementNS(ns, 'rect'); zemin.setAttribute('width', k); zemin.setAttribute('height', k); zemin.setAttribute('fill', '#fff');
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', yol); p.setAttribute('fill', '#000');
  svg.append(zemin, p);
  return svg;
}
