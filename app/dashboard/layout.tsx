import "../globals.css";
import Provider from "@/components/provider";
import { ThemeProvider } from "@/components/theme-provider";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class">
      <Provider theme={false}>{children}</Provider>
    </ThemeProvider>
  );
}
