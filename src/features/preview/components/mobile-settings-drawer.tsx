import { appConfig } from "@/config/app-config";
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { Settings2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Field, FieldLabel } from "@/components/ui/field";
import { PageSettingsFields } from "./page-settings-fields";
import { StyleSettingsFields } from "./style-settings-fields";
import { PreviewZoomSelect } from "./preview-zoom-select";
import type { PreviewZoomMode } from "@/features/preview/hooks/use-preview-zoom";

const drawerSnapPoints = [...appConfig.workspace.mobileDrawerSnapPoints];

export function MobileSettingsDrawer({
  zoomMode,
  onZoomChange,
}: {
  zoomMode: PreviewZoomMode;
  onZoomChange: (value: PreviewZoomMode) => void;
}) {
  return (
    <Drawer
      showSwipeHandle
      snapPoints={drawerSnapPoints}
      defaultSnapPoint={appConfig.workspace.mobileDrawerDefaultSnapPoint}
    >
      <DrawerPrimitive.VirtualKeyboardProvider>
        <DrawerTrigger
          render={<Button variant="ghost" size="icon" aria-label="Document settings" />}
        >
          <Settings2Icon />
        </DrawerTrigger>
        <DrawerContent
          className="mobile-settings-drawer"
          initialFocus={(interaction) => interaction === "keyboard"}
        >
          <DrawerHeader className="shrink-0">
            <div className="flex items-center justify-between gap-2">
              <DrawerTitle>Document settings</DrawerTitle>
              <DrawerClose render={<Button variant="default" className="min-w-20" />}>
                Done
              </DrawerClose>
            </div>
            <DrawerDescription className="py-3">
              Adjust the page, typography, and preview zoom.
            </DrawerDescription>
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Field className="mb-4">
              <FieldLabel htmlFor="mobile-preview-zoom">Preview zoom</FieldLabel>
              <PreviewZoomSelect
                id="mobile-preview-zoom"
                value={zoomMode}
                onChange={onZoomChange}
              />
            </Field>
            <Tabs defaultValue="page">
              <TabsList
                className="min-h-11 w-full"
                activateOnFocus
                aria-label="Document settings sections"
              >
                <TabsTrigger className="min-h-11" value="page">
                  Page
                </TabsTrigger>
                <TabsTrigger className="min-h-11" value="styles">
                  Styles
                </TabsTrigger>
              </TabsList>
              <TabsContent value="page" className="flex flex-col gap-4 pt-3">
                <PageSettingsFields />
              </TabsContent>
              <TabsContent value="styles" className="flex flex-col gap-4 pt-3">
                <StyleSettingsFields />
              </TabsContent>
            </Tabs>
          </div>
        </DrawerContent>
      </DrawerPrimitive.VirtualKeyboardProvider>
    </Drawer>
  );
}
