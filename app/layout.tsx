import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: "树洞",
  description: "一个匿名倾诉和回应的小站"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" className="dark" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('theme');var a=localStorage.getItem('accent')||'blue';var c=localStorage.getItem('customAccent')||'#8aa9ff';var b=localStorage.getItem('backgroundImage');var s=localStorage.getItem('backgroundSolid');var r=document.documentElement;r.classList.toggle('dark',t!=='light');r.dataset.accent=a;if(a==='custom'&&/^#[0-9a-f]{6}$/i.test(c)){var v=[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];r.style.setProperty('--color-moss',v.join(' '));r.style.setProperty('--color-on-moss',(0.2126*v[0]+0.7152*v[1]+0.0722*v[2])>150?'11 17 32':'255 255 255')}if(s&&/^#[0-9a-f]{6}$/i.test(s)){r.style.setProperty('--background-image','linear-gradient('+s+', '+s+')')}else if(b&&b.indexOf('data:image/')===0){r.style.setProperty('--background-image','url(\"'+b+'\") center / cover fixed')}}catch(e){}"
          }}
        />
        <div className="min-h-screen">
          <SiteHeader />
          {children}
        </div>
      </body>
    </html>
  );
}
