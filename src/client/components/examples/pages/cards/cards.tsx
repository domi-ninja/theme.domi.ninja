// Big shoutout to https://x.com/shadcn/ for creating this component or is the inspiration for this component

import { AccordionDemo } from "@/client/components/examples/accordion";
import { BadgeDemo } from "@/client/components/examples/badge";
import { ButtonsDemo } from "@/client/components/examples/buttons";
import { CalendarDemo } from "@/client/components/examples/calendar";
import { CommandDemo } from "@/client/components/examples/command";
import { Chat } from "@/client/components/examples/pages/cards/chat";
import { CookieSettings } from "@/client/components/examples/pages/cards/cookie-settings";
import { CreateProject } from "@/client/components/examples/pages/cards/create-project";
import { DeleteAccount } from "@/client/components/examples/pages/cards/delete-account";
import { Invoices } from "@/client/components/examples/pages/cards/invoices";
import { Notifications } from "@/client/components/examples/pages/cards/notifications";
import { ReportIssue } from "@/client/components/examples/pages/cards/report-issue";
import { ShareDocument } from "@/client/components/examples/pages/cards/share-document";
import { StatusMessages } from "@/client/components/examples/pages/cards/status-messages";
import { PopoverDemo } from "@/client/components/examples/popover";
import { TabsDemo } from "@/client/components/examples/tabs";
import { cn } from "@/client/lib/cn";

export const Cards = () => {
  return (
    <div>
      <div
        data-demo-cards
        className="grid grid-cols-1 items-start gap-6 @2xl:block @2xl:columns-2 @5xl:grid @5xl:columns-auto @5xl:grid-cols-3"
      >
        <div className="flex flex-col gap-6 @2xl:contents @5xl:flex">
          <DemoContainer>
            <Notifications />
          </DemoContainer>
          <DemoContainer>
            <ButtonsDemo />
          </DemoContainer>
          <DemoContainer>
            <CookieSettings />
          </DemoContainer>
          <DemoContainer>
            <DeleteAccount />
          </DemoContainer>
          <DemoContainer>
            <AccordionDemo />
          </DemoContainer>
          <DemoContainer>
            <StatusMessages />
          </DemoContainer>
        </div>

        <div className="flex flex-col gap-6 @2xl:contents @5xl:flex">
          <DemoContainer>
            <ShareDocument />
          </DemoContainer>
          <DemoContainer>
            <CommandDemo />
          </DemoContainer>
          <DemoContainer>
            <ReportIssue />
          </DemoContainer>
          <DemoContainer>
            <CreateProject />
          </DemoContainer>
          <DemoContainer className="py-12 @2xl:py-4 @5xl:py-12">
            <PopoverDemo />
          </DemoContainer>
        </div>
        <div className="flex flex-col gap-6 @2xl:contents @5xl:flex">
          <DemoContainer>
            <Chat />
          </DemoContainer>
          <DemoContainer>
            <BadgeDemo />
          </DemoContainer>
          <DemoContainer>
            <TabsDemo />
          </DemoContainer>
          <DemoContainer>
            <CalendarDemo />
          </DemoContainer>
          <DemoContainer>
            <Invoices />
          </DemoContainer>
        </div>
      </div>
    </div>
  );
};

function DemoContainer({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-center @2xl:mb-6 @2xl:break-inside-avoid @5xl:mb-0 [&>div]:w-full",
        className,
      )}
      {...props}
    />
  );
}
