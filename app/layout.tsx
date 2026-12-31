import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./style.css";
import "./glass.css";

export const metadata = {
  title: "Nirakar Sahoo | HR Operations & Shared Services",
  description:
    "Nirakar Sahoo’s experience in HR operations, employee relations, timekeeping and workforce planning across fulfillment, transportation and last-mile delivery in India.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={GeistSans.variable + " " + GeistMono.variable}
    >
      <head>
        <script
          id="theme"
          dangerouslySetInnerHTML={{
            __html:
              'try{if(localStorage.getItem("ns:theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}',
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
