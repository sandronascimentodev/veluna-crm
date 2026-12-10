import type { Metadata } from "next";
import "./globals.css";
import { CrmProvider } from "@/context/CrmContext";
import { ToastContainer } from "@/components/ui/ToastContainer";

export const metadata: Metadata = {
  title: "Veluna — CRM Delivery Porto Velho",
  description:
    "Sistema interno discreto de gestão de clientes, pedidos, estoque, entregas e financeiro para Veluna (Porto Velho, RO).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#F7F4EE] text-[#1F2A24] antialiased"
      >
        <CrmProvider>
          {children}
          <ToastContainer />
        </CrmProvider>
      </body>
    </html>
  );
}
