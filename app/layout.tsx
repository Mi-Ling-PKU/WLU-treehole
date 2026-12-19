import type { Metadata } from "next";
import { ReturnAnchorRestorer } from "@/components/ReturnAnchorRestorer";
import { SiteHeader } from "@/components/SiteHeader";
import { DEFAULT_BACKGROUND_DIM } from "@/lib/appearance";
import { LanguageProvider } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "W大树洞",
  description: "W大树洞"
};

const appearanceBootstrap = `try{
  var t=localStorage.getItem('theme');
  var a=localStorage.getItem('accent')||'blue';
  var c=localStorage.getItem('customAccent')||'#8aa9ff';
  var b=localStorage.getItem('backgroundImage');
  var s=localStorage.getItem('backgroundSolid');
  var d=localStorage.getItem('backgroundDim');
  var r=document.documentElement;
  r.classList.toggle('dark',t!=='light');
  r.dataset.accent=a;
  if(a==='custom'&&/^#[0-9a-f]{6}$/i.test(c)){
    var v=[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
    r.style.setProperty('--color-moss',v.join(' '));
    r.style.setProperty('--color-on-moss',(0.2126*v[0]+0.7152*v[1]+0.0722*v[2])>150?'11 17 32':'255 255 255');
  }
  if(s&&/^#[0-9a-f]{6}$/i.test(s)){
    r.style.setProperty('--background-image','linear-gradient('+s+', '+s+')');
    r.dataset.surface='solid';
  }else if(b&&b.indexOf('data:image/')===0){
    r.style.setProperty('--background-image','url("'+b+'") center / cover fixed');
    r.dataset.surface='image';
  }else{
    r.removeAttribute('data-surface');
  }
  var n=d===null?${DEFAULT_BACKGROUND_DIM}:parseInt(d,10);
  if(!isFinite(n))n=${DEFAULT_BACKGROUND_DIM};
  n=Math.min(100,Math.max(0,n));
  r.style.setProperty('--background-dim',String(n/100));
}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" className="dark" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: appearanceBootstrap }} />
        <LanguageProvider>
          <div className="min-h-screen">
            <ReturnAnchorRestorer />
            <SiteHeader />
            {children}
          </div>
        </LanguageProvider>
      </body>
    </html>
  );
}
