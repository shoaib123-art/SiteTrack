import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { APP_NAME, APP_DESCRIPTION } from "@/lib/constants";

export const metadata: Metadata = {
  title: `${APP_NAME} - Construction Monitoring & Supervision`,
  description: APP_DESCRIPTION,
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: APP_NAME,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F6F8" },
    { media: "(prefers-color-scheme: dark)", color: "#101B2D" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

const THEME_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem('sitetrack-ui-prefs');var parsed=raw?JSON.parse(raw):null;var st=parsed&&parsed.state?parsed.state:null;var mode=st&&st.themeMode?st.themeMode:(st&&st.highContrast?'dark':'system');var sysDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var isDark=mode==='dark'||(mode==='system'&&sysDark);var root=document.documentElement;root.classList.toggle('dark',isDark);root.classList.toggle('dark-hc',isDark);root.dataset.theme=isDark?'dark':'light';root.style.colorScheme=isDark?'dark':'light';var metas=document.querySelectorAll('meta[name="theme-color"]');metas.forEach(function(m){m.setAttribute('content',isDark?'#101B2D':'#F4F6F8');});}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body className="min-h-full bg-[var(--st-bg)] text-[var(--st-text)]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
