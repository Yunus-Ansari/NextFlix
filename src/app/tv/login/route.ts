import { getCurrentUser } from "@/lib/auth";
import { escHtml, renderTvDocument, tvHtmlResponse } from "@/lib/tvHtml";

export const dynamic = "force-dynamic";

/**
 * GET /tv/login — Minimal plain-HTML Sign In / Sign Up / Account page for TV Lite.
 * Uses existing /api/auth/* endpoints with XMLHttpRequest (Android 5+ compatible).
 */
export async function GET() {
  const user = await getCurrentUser().catch(() => null);

  if (user) {
    const bodyHtml =
      `<div class="tv-auth-box">` +
      `<h1 class="tv-detail-title" style="font-size:22px">Signed In</h1>` +
      `<p class="tv-overview" style="margin-top:4px">Account: <strong>${escHtml(user.name)}</strong><br/>${escHtml(user.email)}</p>` +
      `<div id="tv-auth-msg"></div>` +
      `<div style="margin-top:14px">` +
      `<a class="tv-btn tv-btn-primary" href="/tv" data-tv-autofocus="true">Go to Home</a>` +
      `<a class="tv-btn" href="/tv?tab=history">Watch History</a>` +
      `<button class="tv-btn" id="tv-logout-btn" type="button">Sign Out</button>` +
      `</div></div>`;

    const extraScript =
      `(function(){var btn=document.getElementById('tv-logout-btn');if(!btn)return;` +
      `btn.addEventListener('click',function(){var x=new XMLHttpRequest();x.open('POST','/api/auth/logout',true);` +
      `x.onreadystatechange=function(){if(x.readyState===4){window.location.href='/tv';}};x.send();});})();`;

    return tvHtmlResponse(
      renderTvDocument({
        title: "Account",
        activeTab: "account",
        user,
        bodyHtml,
        backMode: "history",
        extraScript,
      })
    );
  }

  const bodyHtml =
    `<div class="tv-auth-box">` +
    `<h1 class="tv-detail-title" style="font-size:22px" id="tv-auth-heading">Sign In to NextFlix TV Lite</h1>` +
    `<p class="tv-overview" style="margin:4px 0 14px">Sync Continue Watching, History &amp; My List across all devices.</p>` +
    `<div id="tv-auth-msg"></div>` +
    `<form id="tv-auth-form">` +
    `<div class="tv-field" id="tv-name-wrap" style="display:none"><label class="tv-label" for="tv-name">Name</label><input class="tv-input" id="tv-name" type="text" placeholder="Your name" /></div>` +
    `<div class="tv-field"><label class="tv-label" for="tv-email">Email</label><input class="tv-input" id="tv-email" type="email" required="required" placeholder="you@example.com" data-tv-autofocus="true" /></div>` +
    `<div class="tv-field"><label class="tv-label" for="tv-pass">Password</label><input class="tv-input" id="tv-pass" type="password" required="required" placeholder="Password" /></div>` +
    `<button class="tv-btn tv-btn-primary" id="tv-submit-btn" type="submit" style="width:100%;margin:6px 0 10px">Sign In</button>` +
    `</form>` +
    `<div style="text-align:center">` +
    `<button class="tv-btn tv-btn-sm" id="tv-mode-btn" type="button">Need an account? Sign Up</button>` +
    `<a class="tv-btn tv-btn-sm" href="/tv">Continue as Guest</a>` +
    `</div></div>`;

  const extraScript =
    `(function(){` +
    `var mode='login';` +
    `var form=document.getElementById('tv-auth-form');` +
    `var nameWrap=document.getElementById('tv-name-wrap');` +
    `var heading=document.getElementById('tv-auth-heading');` +
    `var submitBtn=document.getElementById('tv-submit-btn');` +
    `var modeBtn=document.getElementById('tv-mode-btn');` +
    `var msg=document.getElementById('tv-auth-msg');` +
    `function show(t,ok){msg.innerHTML='';var d=document.createElement('div');d.className='tv-msg '+(ok?'tv-msg-ok':'tv-msg-err');d.textContent=t;msg.appendChild(d);}` +
    `modeBtn.addEventListener('click',function(){` +
    `mode=(mode==='login')?'signup':'login';` +
    `nameWrap.style.display=(mode==='signup')?'block':'none';` +
    `heading.innerHTML=(mode==='signup')?'Create TV Lite Account':'Sign In to NextFlix TV Lite';` +
    `submitBtn.innerHTML=(mode==='signup')?'Sign Up':'Sign In';` +
    `modeBtn.innerHTML=(mode==='signup')?'Already have an account? Sign In':'Need an account? Sign Up';` +
    `msg.innerHTML='';` +
    `});` +
    `form.addEventListener('submit',function(e){` +
    `e.preventDefault();` +
    `var email=document.getElementById('tv-email').value;` +
    `var password=document.getElementById('tv-pass').value;` +
    `var name=document.getElementById('tv-name').value;` +
    `var payload=(mode==='signup')?{name:name,email:email,password:password}:{email:email,password:password};` +
    `submitBtn.disabled=true;show('Please wait...',true);` +
    `var x=new XMLHttpRequest();` +
    `x.open('POST',mode==='signup'?'/api/auth/signup':'/api/auth/login',true);` +
    `x.setRequestHeader('Content-Type','application/json');` +
    `x.onreadystatechange=function(){` +
    `if(x.readyState!==4)return;submitBtn.disabled=false;` +
    `var d={};try{d=JSON.parse(x.responseText);}catch(err){}` +
    `if(x.status>=200&&x.status<300){window.location.href='/tv';}` +
    `else{show(d.error||'Sign in failed. Please check your details.',false);}` +
    `};` +
    `x.send(JSON.stringify(payload));` +
    `});` +
    `})();`;

  return tvHtmlResponse(
    renderTvDocument({
      title: "Sign In",
      activeTab: "account",
      user: null,
      bodyHtml,
      backMode: "history",
      extraScript,
    })
  );
}
