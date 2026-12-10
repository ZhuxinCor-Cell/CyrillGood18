(() => {
  const cfg = window.CYRIL_CONFIG || {};
  const configured = cfg.SUPABASE_URL?.startsWith("https://") && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const cloudReady = cfg.CLOUDINARY_CLOUD_NAME && !cfg.CLOUDINARY_CLOUD_NAME.includes("YOUR_") && cfg.CLOUDINARY_UPLOAD_PRESET && !cfg.CLOUDINARY_UPLOAD_PRESET.includes("YOUR_");
  const db = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY) : null;
  let user=null, videos=[], activeVideo=null, selectedCategory="All", view="home", authMode="login", toastTimer;
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),3200)}
  function dateAgo(v){if(!v)return "";const d=(Date.now()-new Date(v).getTime())/86400000;return d<1?"Today":d<2?"1 day ago":`${Math.floor(d)} days ago`}
  function initials(v){return (v||"C").trim().slice(0,1).toUpperCase()}
  function fallbackThumb(title){return "https://placehold.co/640x360/102b50/8bdcff?text="+encodeURIComponent(title||"CyrilGood18")}
  async function loadVideos(){
    if(!db){$("videoGrid").innerHTML="";$("videoCount").textContent="Connect Supabase to load community videos";$("emptyState").classList.remove("hidden");$("emptyState").querySelector("h3").textContent="Backend setup needed";$("emptyState").querySelector("p").textContent="Add your Supabase keys in config.js and run supabase.sql in your project.";return}
    let q=db.from("videos").select("*, profiles(display_name)").order("created_at",{ascending:false});
    if(view==="myvideos"){if(!user){toast("Sign in to see your videos");return}q=q.eq("user_id",user.id)}
    if(view==="liked"&&user){const {data:likes}=await db.from("likes").select("video_id").eq("user_id",user.id);q=q.in("id",(likes||[]).map(x=>x.video_id));}
    if(view==="subscriptions"&&user){const {data:subs}=await db.from("subscriptions").select("creator_id").eq("subscriber_id",user.id);q=q.in("user_id",(subs||[]).map(x=>x.creator_id))}
    const {data,error}=await q.limit(100);if(error){toast(error.message);return}videos=data||[];renderVideos();
  }
  function renderVideos(){
    let list=[...videos];if(selectedCategory!=="All")list=list.filter(v=>v.category===selectedCategory);
    const term=$("searchInput").value.trim().toLowerCase();if(term)list=list.filter(v=>(v.title+" "+v.description+" "+(v.profiles?.display_name||"")).toLowerCase().includes(term));
    if($("sortSelect").value==="popular")list.sort((a,b)=>(b.like_count||0)-(a.like_count||0));
    $("videoGrid").innerHTML=list.map(v=>`<article class="video-card" data-id="${v.id}"><div class="thumb-wrap"><img loading="lazy" src="${esc(v.thumbnail_url||fallbackThumb(v.title))}" onerror="this.src='${fallbackThumb("CyrilGood18")}'"><div class="play-overlay"><span>▶</span></div><span class="duration">▶ VIDEO</span></div><div class="video-details"><div class="creator-avatar">${esc(initials(v.profiles?.display_name||"C"))}</div><div class="video-copy"><h3>${esc(v.title)}</h3><p>${esc(v.profiles?.display_name||"CyrilGood18")} · ${Number(v.view_count||0).toLocaleString("id-ID")} views · ${dateAgo(v.created_at)}</p><p class="category-tag">${esc(v.category||"Other")}</p></div></div></article>`).join("");
    $("videoCount").textContent=`${list.length} ${list.length===1?"video":"videos"} to discover`;$("emptyState").classList.toggle("hidden",list.length>0);$("videoGrid").classList.toggle("hidden",list.length===0);
    document.querySelectorAll(".video-card").forEach(el=>el.addEventListener("click",()=>openPlayer(el.dataset.id)));
  }
  async function refreshAuth(){if(!db)return;const {data}=await db.auth.getSession();user=data.session?.user||null;$("accountBtn").textContent=user?initials(user.user_metadata?.display_name||user.email):"?";$("openUpload").title=user?"Upload a video":"Sign in to upload"}
  async function openPlayer(id){
    activeVideo=videos.find(v=>v.id===id);if(!activeVideo)return;
    $("playerTitle").textContent=activeVideo.title;$("playerMeta").textContent=`${activeVideo.profiles?.display_name||"Creator"} · ${activeVideo.category||"Other"} · ${activeVideo.view_count||0} views`;$("playerDescription").textContent=activeVideo.description||"";
    $("player").src=activeVideo.video_url;$("playerModal").classList.remove("hidden");
    $("deleteVideoBtn").classList.toggle("hidden",!user||user.id!==activeVideo.user_id);
    if(db){db.from("videos").update({view_count:(activeVideo.view_count||0)+1}).eq("id",id).then(()=>{});activeVideo.view_count=(activeVideo.view_count||0)+1;
      const {data:like}=user?await db.from("likes").select("id").eq("video_id",id).eq("user_id",user.id).maybeSingle():{data:null};$("likeBtn").classList.toggle("liked",!!like);$("likeBtn").dataset.liked=like?"1":"0";
      const {data:comments}=await db.from("comments").select("*,profiles(display_name)").eq("video_id",id).order("created_at",{ascending:false});$("commentList").innerHTML=(comments||[]).map(c=>`<div class="comment"><b>${esc(c.profiles?.display_name||"Viewer")}</b><p>${esc(c.body)}</p></div>`).join("")||'<p class="subheading">No comments yet. Start the conversation.</p>';
    }
  }
  async function uploadCloudinary(file,kind,onProgress){
    const endpoint=`https://api.cloudinary.com/v1_1/${cfg.CLOUDINARY_CLOUD_NAME}/${kind}/upload`;
    const form=new FormData();form.append("file",file);form.append("upload_preset",cfg.CLOUDINARY_UPLOAD_PRESET);
    return new Promise((resolve,reject)=>{const xhr=new XMLHttpRequest();xhr.open("POST",endpoint);xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded/e.total*100))};xhr.onload=()=>{let r;try{r=JSON.parse(xhr.responseText)}catch{};if(xhr.status>=200&&xhr.status<300)resolve(r);else reject(new Error(r?.error?.message||"Upload failed"))};xhr.onerror=()=>reject(new Error("Network error during upload"));xhr.send(form)});
  }
  $("openUpload").onclick=()=>{if(!user){openAuth();return}$("uploadModal").classList.remove("hidden")};
  $("emptyUpload").onclick=()=>$("openUpload").click();
  $("videoFile").onchange=e=>$("videoFileLabel").textContent=e.target.files[0]?.name||"Choose video file";
  $("uploadForm").onsubmit=async e=>{
    e.preventDefault();if(!db||!cloudReady){toast("Isi konfigurasi Supabase dan Cloudinary dulu");return}if(!user){openAuth();return}
    const file=$("videoFile").files[0],thumb=$("videoThumbnail").files[0];if(!file)return;if(!file.type.startsWith("video/")){toast("Choose a valid video file");return}
    const btn=$("publishBtn");btn.disabled=true;$("progressWrap").classList.remove("hidden");
    try{
      const vid=await uploadCloudinary(file,"video",p=>{$("progressBar").style.width=p+"%";$("progressText").textContent=`Uploading video ${p}%`});
      let thumbnail=vid.secure_url.replace(/\.[^/.]+$/, ".jpg");
      let thumbnailPublicId=null;
      if(thumb){const t=await uploadCloudinary(thumb,"image",p=>{$("progressText").textContent=`Uploading thumbnail ${p}%`});thumbnail=t.secure_url;thumbnailPublicId=t.public_id}
      $("progressText").textContent="Saving video details...";
      const {error}=await db.from("videos").insert({user_id:user.id,title:$("videoTitle").value.trim(),description:$("videoDescription").value.trim(),category:$("videoCategory").value,video_url:vid.secure_url,thumbnail_url:thumbnail,cloudinary_public_id:vid.public_id,cloudinary_thumbnail_public_id:thumbnailPublicId});
      if(error)throw error;
      $("uploadForm").reset();$("videoFileLabel").textContent="Choose video file";$("uploadModal").classList.add("hidden");$("progressWrap").classList.add("hidden");$("progressBar").style.width="0";toast("Your video is now live!");view="home";setActiveNav("home");await loadVideos();
    }catch(err){toast(err.message||"Could not publish video")}
    finally{btn.disabled=false}
  };
  function openAuth(){authMode="login";updateAuthMode();$("authModal").classList.remove("hidden")}
  function updateAuthMode(){$("authTitle").textContent=authMode==="login"?"Sign in":"Create account";$("authSubmit").innerHTML=authMode==="login"?'Sign in <span>→</span>':'Create account <span>→</span>';$("nameField").classList.toggle("hidden",authMode==="login");$("switchAuth").innerHTML=authMode==="login"?'New here? <button type="button" id="toggleAuth">Create an account</button>':'Already have an account? <button type="button" id="toggleAuth">Sign in</button>';$("toggleAuth").onclick=()=>{authMode=authMode==="login"?"signup":"login";updateAuthMode()}}
  $("accountBtn").onclick=async()=>{if(user){if(confirm("Sign out of CyrilGood18?")){await db.auth.signOut();await refreshAuth();toast("Signed out");}}else openAuth()};
  $("authForm").onsubmit=async e=>{e.preventDefault();if(!db){toast("Set Supabase configuration first");return}const email=$("authEmail").value,password=$("authPassword").value;let result;
    if(authMode==="login")result=await db.auth.signInWithPassword({email,password});else result=await db.auth.signUp({email,password,options:{data:{display_name:$("authName").value.trim()||email.split("@")[0]}}});
    if(result.error){toast(result.error.message);return}if(authMode==="signup"&&!result.data.session){toast("Check your email to confirm your account.");$("authModal").classList.add("hidden");return}user=result.data.user;$("authModal").classList.add("hidden");await refreshAuth();toast("Welcome to CyrilGood18");await loadVideos();
  };
  // Secure deletion is handled by a Supabase Edge Function. Cloudinary secrets stay server-side.
  window.CyrilGood18DeleteVideo=async()=>{
    if(!db){toast("Supabase belum dikonfigurasi");return}
    if(!user){toast("Login terlebih dahulu untuk menghapus video");return}
    if(!activeVideo||activeVideo.user_id!==user.id){toast("Kamu hanya bisa menghapus video milikmu");return}
    if(!confirm(`Hapus video "${activeVideo.title}" secara permanen? File video juga akan dihapus dari Cloudinary.`))return;
    const btn=$("deleteVideoBtn");btn.disabled=true;btn.textContent="Deleting...";
    try{
      const {data,error}=await db.functions.invoke("delete-video",{body:{videoId:activeVideo.id}});
      if(error){
        const detail=error.context?.json?.error || error.message;
        throw new Error(detail || "Edge Function delete-video gagal dipanggil");
      }
      if(data?.error)throw new Error(data.error);
      if(data?.success!==true)throw new Error("Server tidak mengonfirmasi penghapusan video");
      const removedId=activeVideo.id;
      videos=videos.filter(v=>v.id!==removedId);
      $("player").pause();$("player").removeAttribute("src");$("player").load();
      $("playerModal").classList.add("hidden");activeVideo=null;
      toast("Video dan file Cloudinary berhasil dihapus");
      await loadVideos();
    }catch(err){
      console.error(err);
      toast(err.message||"Gagal menghapus video. Pastikan Edge Function sudah di-deploy.");
    }finally{btn.disabled=false;btn.textContent="⌫ Delete video"}
  };
  $("likeBtn").onclick=async()=>{if(!user){toast("Sign in to like videos");return}const liked=$("likeBtn").dataset.liked==="1";if(liked){await db.from("likes").delete().eq("video_id",activeVideo.id).eq("user_id",user.id);$("likeBtn").dataset.liked="0";$("likeBtn").classList.remove("liked")}else{const {error}=await db.from("likes").insert({video_id:activeVideo.id,user_id:user.id});if(error){toast(error.message);return}$("likeBtn").dataset.liked="1";$("likeBtn").classList.add("liked")}};
  $("commentForm").onsubmit=async e=>{e.preventDefault();if(!user){toast("Sign in to comment");return}const body=$("commentInput").value.trim();if(!body)return;const {error}=await db.from("comments").insert({video_id:activeVideo.id,user_id:user.id,body});if(error){toast(error.message);return}$("commentInput").value="";openPlayer(activeVideo.id)};
  function setActiveNav(v){document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===v));}
  document.querySelectorAll(".nav-item").forEach(b=>b.onclick=()=>{view=b.dataset.view;setActiveNav(view);$("sidebar").classList.remove("open");$("pageTitle").textContent=({home:"Explore videos",trending:"Trending videos",subscriptions:"Subscriptions",liked:"Liked videos",myvideos:"My videos"})[view];$("sectionTitle").textContent=({home:"Recommended for you",trending:"Trending now",subscriptions:"From your subscriptions",liked:"Videos you liked",myvideos:"Your uploads"})[view];loadVideos()});
  $("chips").onclick=e=>{const b=e.target.closest("[data-category]");if(!b)return;selectedCategory=b.dataset.category;document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("selected",x===b));renderVideos()};
  $("searchForm").onsubmit=e=>{e.preventDefault();renderVideos()};
  $("searchInput").oninput=renderVideos;$("sortSelect").onchange=renderVideos;
  $("menuBtn").onclick=()=>$("sidebar").classList.toggle("open");
  document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>{const m=$(b.dataset.close);m.classList.add("hidden");if(m.id==="playerModal"){$("player").pause();$("player").removeAttribute("src")}});
  document.querySelectorAll(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m){m.classList.add("hidden");if(m.id==="playerModal")$("player").pause()}}));
  (async()=>{if(!db){loadVideos();return}await refreshAuth();await loadVideos();db.auth.onAuthStateChange(()=>refreshAuth())})();
})();