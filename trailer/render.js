const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const http=require('http');const {spawn}=require('child_process');
// שרת מקומי: מ-file:// התמונות "מזהמות" את ה-canvas ואי אפשר לייצא אותו
const MIME={'.html':'text/html; charset=utf-8','.jpg':'image/jpeg','.js':'text/javascript'};
const srv=http.createServer((q,s)=>{const f=path.join(__dirname,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(__dirname)||!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s);}).listen(0,'127.0.0.1');
const [,, mode='video',...pick]=process.argv;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:${srv.address().port}/compose.html`);await p.evaluate(()=>window.ready);
if(mode==='stills'){for(const f of pick){const d=await p.evaluate(f=>render(+f),f);fs.writeFileSync(`${__dirname}/still-${f}.jpg`,Buffer.from(d.split(',')[1],'base64'));}}
else{const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','slow','-crf','17','-pix_fmt','yuv420p',__dirname+'/video.mp4'],{stdio:['pipe','inherit','inherit']});
 for(let f=0;f<600;f++){const d=await p.evaluate(f=>render(f),f);ff.stdin.write(Buffer.from(d.split(',')[1],'base64'));}
 ff.stdin.end();await new Promise(r=>ff.on('close',r));}
console.log(errs.length?errs:'ok');await b.close();srv.close();})();
