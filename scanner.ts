import { ranks, lineageFor, TaxonomyTracker, sceneDifference, type ModelResult, type StableEvidence } from "./scanner-confidence";
import type { Match } from "./photo";
export type ScannerCapture={blob:Blob;match:Match;provider:string;metric:string;score:number;lineage:(string|null)[]};
type ScannerOptions={
 model:()=>string; identify:(blob:Blob,signal:AbortSignal)=>Promise<ModelResult>;
 confirm:(capture:ScannerCapture)=>Promise<void>; onOpen:()=>void; onClose:()=>void;
};
type Frame={blob:Blob;signature:Uint8Array;at:number};
export class LiveScanner{
 private overlay:HTMLElement;private video:HTMLVideoElement;
 private stream:MediaStream|null=null;private session=0;private scene=0;private busy=false;
 private timer=0;private monitor=0;private abort:AbortController|null=null;
 private tracker=new TaxonomyTracker();private evidence:StableEvidence|null=null;
 private lastFrame:Frame|null=null;private sceneBase:Uint8Array|null=null;
 private review:ScannerCapture|null=null;private reviewUrl="";private saving=false;
 private active=false;private latestMotion=0;private progressAt=0;
 private sigCanvas=document.createElement("canvas");private frameCanvas=document.createElement("canvas");
 constructor(private opts:ScannerOptions){
  this.overlay=document.createElement("section");this.overlay.id="live-scanner";this.overlay.hidden=true;
  this.overlay.setAttribute("role","dialog");this.overlay.setAttribute("aria-modal","true");this.overlay.setAttribute("aria-label","Live plant scanner");
  this.overlay.innerHTML='<video id="scan-video" autoplay muted playsinline aria-label="Live rear camera"></video><div class="scan-shade"></div>'+
   '<div class="scan-top"><button type="button" id="scan-close" aria-label="Close scanner">×</button><span>Plant scanner</span><div class="scan-top-state" id="scan-model"></div></div>'+
   '<div id="scan-live"><div class="scan-target" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="scan-bottom">'+
   '<div id="scan-result" aria-live="polite"><div id="scan-rank">Live camera</div><h2 id="scan-identification">Point at a plant</h2><p id="scan-guide">Allow camera access to begin.</p></div>'+
   '<ol id="scan-meter" aria-label="Taxonomic identification stages">'+ranks.map(r=>'<li data-status="pending"><span class="scan-meter-track"></span><span>'+r+'</span></li>').join("")+'</ol>'+
   '<div class="scan-actions"><button type="button" id="scan-retry" hidden>Retry camera</button><button type="button" id="scan-capture" disabled aria-label="Capture identified species"><span></span></button></div><p id="scan-confidence">Waiting for camera</p></div></div>'+
   '<div id="scan-review" hidden><div class="scan-review-picture"><img id="scan-review-image" alt="Captured plant"></div><div class="scan-review-content"><p class="scan-review-kicker">Review identification</p><h2 id="scan-review-name"></h2><p id="scan-review-common"></p><dl id="scan-review-taxonomy"></dl><p id="scan-review-source"></p><p>Confirm only if the plant matches. The seed and low-poly specimen will be added to your garden.</p><div class="scan-review-actions"><button type="button" id="scan-rescan">Rescan</button><button type="button" id="scan-confirm">Confirm &amp; unlock seed</button></div><p id="scan-review-error" role="alert"></p></div></div>';
  document.body.append(this.overlay);this.video=this.el("scan-video") as HTMLVideoElement;
  this.sigCanvas.width=this.sigCanvas.height=24;this.frameCanvas.width=this.frameCanvas.height=512;
  this.el("scan-close").onclick=()=>{if(!this.saving)this.close()};
  this.el("scan-retry").onclick=()=>void this.start();
  this.el("scan-capture").onclick=()=>this.capture();
  this.el("scan-rescan").onclick=()=>void this.start();
  this.el("scan-confirm").onclick=()=>void this.confirm();
  document.addEventListener("keydown",e=>{if(this.active&&e.key==="Escape"&&!this.saving){e.preventDefault();this.close()}});
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&this.active&&!this.review)this.close()});
  window.addEventListener("pagehide",()=>this.close());
 }
 get isOpen(){return this.active}
 private el(id:string){return this.overlay.querySelector<HTMLElement>("#"+id)!}
 private guide(text:string){this.el("scan-guide").textContent=text}
 private stopStream(){clearTimeout(this.timer);clearInterval(this.monitor);this.abort?.abort();this.abort=null;
  this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.video.srcObject=null;}
 private resetEvidence(){this.tracker.reset();this.evidence=null;this.lastFrame=null;this.sceneBase=null;this.scene++;this.renderEvidence()}
 private clearReview(){this.review=null;if(this.reviewUrl)URL.revokeObjectURL(this.reviewUrl);this.reviewUrl="";this.el("scan-review-image").removeAttribute("src")}
 async start(){
  this.stopStream();this.clearReview();this.resetEvidence();const id=++this.session;
  if(!this.active){this.active=true;this.opts.onOpen()}
  this.overlay.hidden=false;this.el("scan-live").hidden=false;this.el("scan-review").hidden=true;
  this.el("scan-retry").hidden=true;this.el("scan-model").textContent=this.opts.model()==="offline"?"Model unavailable":"Live";
  this.guide("Opening rear camera…");this.el("scan-confidence").textContent="Waiting for camera permission";
  this.el("scan-close").focus({preventScroll:true});
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error("Camera access needs the Android app or a secure HTTPS page.");
   const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}});
   if(id!==this.session||!this.active){stream.getTracks().forEach(t=>t.stop());return}
   this.stream=stream;this.video.srcObject=stream;
   await this.video.play();if(id!==this.session||!this.active)return;
   const track=stream.getVideoTracks()[0];track?.addEventListener("ended",()=>{if(id===this.session&&this.active&&!this.review)this.cameraError("Camera stopped. Retry to continue.")},{once:true});
   // Supported devices can keep the rear lens continuously focused.
   try{const caps=track?.getCapabilities() as MediaTrackCapabilities&{focusMode?:string[]};
    if(caps?.focusMode?.includes("continuous"))await track.applyConstraints({advanced:[{focusMode:"continuous"} as MediaTrackConstraintSet]});}catch{}
   this.guide(this.opts.model()==="offline"?"Identification model unavailable. Start the included recognition server.":"Fill the frame with leaves or flowers.");
   this.el("scan-confidence").textContent=this.opts.model()==="offline"?"No identification model":"Analyzing live frames";
   this.monitor=window.setInterval(()=>this.watchMotion(id),180);
   this.schedule(id,100);
  }catch(e){if(id===this.session&&this.active)this.cameraError(e instanceof DOMException&&e.name==="NotAllowedError"?"Camera permission denied. Allow camera access in device settings and retry.":e instanceof Error?e.message:"Unable to open camera.")}
 }
 private cameraError(message:string){this.stopStream();this.resetEvidence();this.guide(message);this.el("scan-retry").hidden=false;this.el("scan-confidence").textContent="Camera unavailable"}
 close(){
  if(!this.active)return;this.active=false;this.session++;this.stopStream();this.clearReview();this.resetEvidence();this.overlay.hidden=true;this.opts.onClose();
 }
 progress(message:string){if(!this.active||this.review)return;this.progressAt=Date.now();this.guide(message)}
 private drawSquare(canvas:HTMLCanvasElement){
  if(this.video.readyState<2||!this.video.videoWidth||!this.video.videoHeight)return null;
  const ctx=canvas.getContext("2d",{willReadFrequently:canvas===this.sigCanvas});if(!ctx)return null;
  const {videoWidth:w,videoHeight:h}=this.video,size=Math.min(w,h)*.84;
  ctx.drawImage(this.video,(w-size)/2,(h-size)/2,size,size,0,0,canvas.width,canvas.height);return ctx;
 }
 private signature(){
  const ctx=this.drawSquare(this.sigCanvas);if(!ctx)return null;
  const rgba=ctx.getImageData(0,0,24,24).data,sig=new Uint8Array(24*24*3),grey=new Float32Array(576);
  let sum=0,sq=0,edges=0;
  for(let i=0,j=0;i<rgba.length;i+=4,j++){const r=rgba[i],g=rgba[i+1],b=rgba[i+2];sig[j*3]=r;sig[j*3+1]=g;sig[j*3+2]=b;const l=.299*r+.587*g+.114*b;grey[j]=l;sum+=l;sq+=l*l;
   if(j%24)edges+=Math.abs(l-grey[j-1]);if(j>=24)edges+=Math.abs(l-grey[j-24]);}
  const mean=sum/576,contrast=Math.sqrt(Math.max(0,sq/576-mean*mean));
  return {sig,good:mean>23&&mean<239&&contrast>11&&edges/1104>3.0,mean,contrast};
 }
 private watchMotion(id:number){
  if(id!==this.session||!this.active||this.review)return;
  const current=this.signature();if(!current)return;
  if(!current.good||(this.sceneBase&&sceneDifference(this.sceneBase,current.sig)>.15)){
   if(this.sceneBase||this.evidence){this.resetEvidence();this.latestMotion=Date.now();this.guide(current.good?"Subject changed. Hold steady.":"Move closer or improve lighting and focus.")}
  }
  if(this.evidence?.canCapture&&this.lastFrame&&Date.now()-this.lastFrame.at>15000){this.resetEvidence();this.guide("Hold steady for a fresh identification.")}
 }
 private schedule(id:number,delay:number){clearTimeout(this.timer);if(id===this.session&&this.active&&!this.review&&this.stream)this.timer=window.setTimeout(()=>void this.infer(id),delay)}
 private async infer(id:number){
  if(id!==this.session||!this.active||!this.stream||this.review)return;
  if(this.busy){this.schedule(id,300);return}
  if(this.opts.model()==="offline"){this.schedule(id,1200);return}
  const current=this.signature();
  if(!current?.good){if(this.sceneBase||this.evidence)this.resetEvidence();if(Date.now()-this.progressAt>3500)this.guide("Move closer, steady the camera, or improve lighting.");this.schedule(id,450);return;}
  if(Date.now()-this.latestMotion<300){this.schedule(id,350);return}
  if(this.sceneBase&&sceneDifference(this.sceneBase,current.sig)>.15)this.resetEvidence();
  this.sceneBase=current.sig;const epoch=this.scene;const started=Date.now();
  if(!this.drawSquare(this.frameCanvas)){this.schedule(id,400);return}
  this.busy=true;this.abort=new AbortController();
  try{
   const blob=await new Promise<Blob>((resolve,reject)=>this.frameCanvas.toBlob(b=>b?resolve(b):reject(Error("Camera frame unavailable")),"image/jpeg",.84));
   if(id!==this.session||epoch!==this.scene)return;
   const result=await this.opts.identify(blob,this.abort.signal);
   if(id!==this.session||epoch!==this.scene||!this.active||this.review)return;
   const latest=this.signature();
   if(!latest?.good||sceneDifference(current.sig,latest.sig)>.15){this.resetEvidence();this.latestMotion=Date.now();this.guide("Subject changed. Hold steady.");return;}
   const next=this.tracker.push(result);this.evidence=next;
   this.lastFrame=next.canCapture?{blob,signature:current.sig,at:Date.now()}:null;
   this.renderEvidence();
  }catch(e){if(id===this.session&&this.active&&!this.review){this.resetEvidence();this.guide(e instanceof Error?e.message:"Recognition unavailable. Keep the camera steady and retry.");}}
  finally{this.busy=false;this.abort=null;this.schedule(id,Math.max(450,900-(Date.now()-started)))}
 }
 private renderEvidence(){
  const e=this.evidence,deep=e?.deepest??-1;
  this.el("scan-rank").textContent=deep>=0?ranks[deep]:"Live camera";
  this.el("scan-identification").textContent=deep>=0?e!.labels[deep]!:"Point at a plant";
  const items=this.el("scan-meter").querySelectorAll("li");items.forEach((li,i)=>{
   const name=e?.labels[i];li.dataset.status=name?"confirmed":"pending";li.title=name?String(name):ranks[i]+": not reliable yet";
   li.setAttribute("aria-label",ranks[i]+": "+(name||"not reliable yet"));
  });
  const capture=this.el("scan-capture") as HTMLButtonElement;capture.disabled=!e?.canCapture;capture.classList.toggle("identified",Boolean(e?.canCapture));
  if(e){this.el("scan-confidence").textContent=e.metric==="cosine"?"Model similarity "+e.score.toFixed(3)+" · "+(e.canCapture?"consistent species":"checking frame agreement"):"Recognition "+(e.canCapture?"consistent species":"checking frame agreement");
   this.guide(e.canCapture?"Species consistent across frames. Capture to review.":deep>=4?"Try a close-up of a flower or a distinctive leaf.":deep>=0?"Hold steady and show more of the plant.":"Move closer, focus, or try another angle.");
  }else this.el("scan-confidence").textContent="Waiting for consistent model evidence";
 }
 private capture(){
  if(!this.active||!this.evidence?.canCapture||!this.evidence.match||!this.lastFrame)return;
  const live=this.signature();if(!live?.good||sceneDifference(live.sig,this.lastFrame.signature)>.15||Date.now()-this.lastFrame.at>15000){this.resetEvidence();this.guide("Subject changed. Rescan before capturing.");return;}
  const e=this.evidence, match=e.match!;
  const review:ScannerCapture={blob:this.lastFrame.blob,match,provider:e.provider,score:e.score,metric:e.metric,lineage:lineageFor(match)};
  this.review=review;
  this.session++;this.stopStream();this.el("scan-live").hidden=true;this.el("scan-review").hidden=false;
  this.reviewUrl=URL.createObjectURL(review.blob);(this.el("scan-review-image") as HTMLImageElement).src=this.reviewUrl;
  this.el("scan-review-name").textContent=match.species;this.el("scan-review-common").textContent=match.common||"";
  const list=this.el("scan-review-taxonomy");list.replaceChildren();
  review.lineage.forEach((v,i)=>{if(!v)return;const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=ranks[i];dd.textContent=v;list.append(dt,dd)});
  this.el("scan-review-source").textContent=e.provider+(e.metric==="cosine"?" · similarity "+e.score.toFixed(3)+" (not a probability)":" · consistent prediction")+" · Classification: GBIF Backbone Taxonomy";
  this.el("scan-confirm").focus();
 }
 private async confirm(){
  if(!this.review||this.saving)return;this.saving=true;const button=this.el("scan-confirm") as HTMLButtonElement;button.disabled=true;
  try{await this.opts.confirm(this.review);this.saving=false;this.close()}catch(e){this.el("scan-review-error").textContent=e instanceof Error?e.message:"Could not save plant."}finally{this.saving=false;button.disabled=false}
 }
}
