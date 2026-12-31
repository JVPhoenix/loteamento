import AdminLayout from "@/components/layout/AdminLayout";
import RouteProgress from "@/components/layout/RouteProgress";
import PublicLayout from "@/components/layout/PublicLayout";
import { ClientsDataContextProvider } from "@/context/ClientsDataContext";
import { ExpensesDataContextProvider } from "@/context/ExpensesDataContext";
import { LotesDataContextProvider } from "@/context/LotesDataContext";
import { PhotosDataContextProvider } from "@/context/PhotosDataContext";
import { SessionProvider } from "@/context/SessionContext";
import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"] });

export default function App({ Component, pageProps, router }: AppProps) {
  const Layout = router.pathname.startsWith("/admin") ? AdminLayout : PublicLayout;

  return (
    <div className={inter.className}>
      <SessionProvider>
        <LotesDataContextProvider>
          <ClientsDataContextProvider>
            <ExpensesDataContextProvider>
              <PhotosDataContextProvider>
                <RouteProgress />
                <Layout>
                  <Component {...pageProps} />
                </Layout>
              </PhotosDataContextProvider>
            </ExpensesDataContextProvider>
          </ClientsDataContextProvider>
        </LotesDataContextProvider>
      </SessionProvider>
    </div>
  );
}
