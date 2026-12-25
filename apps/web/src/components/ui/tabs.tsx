"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Tabs as TabsPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-[orientation=horizontal]:flex-col",
        className
      )}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  // Alt çizgili sekmeler. Taşan sekmeler listenin kendi içinde yatay kayar (app-shell yatay taşmayı
  // kırpar, sayfaya taşan sekmeye ulaşılamaz).
  "group/tabs-list relative inline-flex w-fit max-w-full items-center justify-start gap-4 overflow-x-auto border-b border-border text-muted-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col group-data-[orientation=vertical]/tabs:items-stretch group-data-[orientation=vertical]/tabs:gap-0 group-data-[orientation=vertical]/tabs:border-r group-data-[orientation=vertical]/tabs:border-b-0",
  {
    // İki varyant aynı görünür; `line` çağıranlar için korunur
    variants: {
      variant: {
        default: "",
        line: "",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  const ref = React.useRef<HTMLDivElement>(null)
  // Kaydırma ipucu: daha fazla sekme varken kenarda ince iç gölge. `box-shadow` her zeminde aynı
  // çalışır, çağıranın zemin rengi vermesi gerekmez.
  const [edge, setEdge] = React.useState({ left: false, right: false })
  const updateEdge = React.useCallback(() => {
    const el = ref.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setEdge({ left: el.scrollLeft > 1, right: max > 1 && el.scrollLeft < max - 1 })
  }, [])
  React.useEffect(() => {
    updateEdge()
    const el = ref.current
    if (!el || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(updateEdge)
    ro.observe(el)
    el.querySelectorAll('[data-slot="tabs-trigger"]').forEach((n) => ro.observe(n))
    return () => ro.disconnect()
  }, [updateEdge])

  return (
    <div className="relative min-w-0">
      <TabsPrimitive.List
        ref={ref}
        onScroll={updateEdge}
        data-slot="tabs-list"
        data-variant={variant}
        className={cn(tabsListVariants({ variant }), className)}
        {...props}
      >
        {children}
      </TabsPrimitive.List>
      {edge.left ? (
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-4 shadow-[inset_10px_0_8px_-8px_rgba(0,0,0,0.16)] dark:shadow-[inset_10px_0_8px_-8px_rgba(0,0,0,0.5)]" />
      ) : null}
      {edge.right ? (
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-4 shadow-[inset_-10px_0_8px_-8px_rgba(0,0,0,0.16)] dark:shadow-[inset_-10px_0_8px_-8px_rgba(0,0,0,0.5)]" />
      ) : null}
    </div>
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        // h-11: mobilde 44px dokunma hedefi. Odak halkası içe çizilir, kaydırma kabı dışını kırpar.
        "relative inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-md px-1 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50 md:h-9 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        // Seçili: koyu metin + 2px primary alt çizgi (dikeyde sağ kenar)
        "data-[state=active]:text-foreground after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 data-[state=active]:after:bg-primary group-data-[orientation=vertical]/tabs:justify-start group-data-[orientation=vertical]/tabs:after:inset-y-0 group-data-[orientation=vertical]/tabs:after:left-auto group-data-[orientation=vertical]/tabs:after:h-auto group-data-[orientation=vertical]/tabs:after:w-0.5",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
