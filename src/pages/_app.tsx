import AdminLayout from "@/components/layout/AdminLayout";
import PublicLayout from "@/components/layout/PublicLayout";
import { ClientsDataContextProvider } from "@/context/ClientsDataContext";
import { LotesDataContextProvider } from "@/context/LotesDataContext";
import { PhotosDataContextProvider } from "@/context/PhotosDataContext";
import "@/styles/globals.css";
import { UserProvider } from "@auth0/nextjs-auth0/client";
import type { AppProps } from "next/app";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"] });

export default function App({ Component, pageProps, router }: AppProps) {
  const Layout = router.pathname.startsWith("/admin") ? AdminLayout : PublicLayout;

  return (
    <div className={inter.className}>
      <UserProvider>
        <LotesDataContextProvider>
          <ClientsDataContextProvider>
            <PhotosDataContextProvider>
              <Layout>
                <Component {...pageProps} />
              </Layout>
            </PhotosDataContextProvider>
          </ClientsDataContextProvider>
        </LotesDataContextProvider>
      </UserProvider>
    </div>
  );
}
