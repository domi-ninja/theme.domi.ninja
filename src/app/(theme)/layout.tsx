import { type PropsWithChildren } from "react";

import { ThemeBanner } from "@/client/components/theme-banner";

const Layout = ({ children }: PropsWithChildren) => {
  return (
    <div className="relative flex h-dvh w-full flex-col overflow-clip">
      <ThemeBanner />
      {children}
    </div>
  );
};

export default Layout;
