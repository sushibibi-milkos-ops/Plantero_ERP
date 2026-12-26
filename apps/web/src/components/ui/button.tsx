import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  // Geçiş ve basma küçülmesi burada sınıf olarak yazılmaz, globals.css'teki temel kural verir
  // (renk 200ms, transform 140ms, %2 küçülme). `transition-*` sınıfı o kuralı ezer,
  // `active:scale-*` küçülmeyi ikiye katlar, `transition-all` ise layout'u da animasyonlar.
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // disabled: opacity yerine düz gri zemin + iç çizgi — %50 opaklık 2:1 kontrast veriyordu,
        // çizgi de gri pencere altlığında düğmenin kaybolmasını önler.
        default: "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80 disabled:bg-secondary disabled:text-muted-foreground disabled:inset-ring disabled:inset-ring-border",
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 active:bg-destructive/80 focus-visible:ring-destructive/25 dark:text-destructive-foreground disabled:opacity-50",
        // Tint zemin: ikincil ama belirgin eylemler
        tinted:
          "bg-primary/15 text-(--ink-primary) hover:bg-primary/20 active:bg-primary/25 disabled:opacity-50",
        outline:
          "border border-border bg-field text-foreground hover:bg-accent active:bg-accent disabled:opacity-50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/70 active:bg-secondary/60 disabled:opacity-50",
        ghost:
          "hover:bg-accent hover:text-accent-foreground active:bg-accent disabled:opacity-50",
        link: "link disabled:opacity-50 rounded-md",
      },
      size: {
        // Mobilde (md altı) tüm boyutlar en az 44px dokunma hedefi (WCAG 2.5.8); masaüstü yoğunluğu md: ile.
        default: "h-11 px-4 py-2 has-[>svg]:px-3 md:h-9",
        xs: "h-11 gap-1 px-3 text-xs has-[>svg]:px-2.5 md:h-7 md:px-2 md:has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-11 gap-1.5 px-3 has-[>svg]:px-2.5 md:h-8",
        lg: "h-12 px-6 text-base has-[>svg]:px-4 md:h-10",
        icon: "size-11 md:size-9",
        "icon-xs": "size-11 md:size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-11 md:size-8",
        "icon-lg": "size-11 md:size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      // `asChild` ile <a> olarak çizilen düğme de basılsın
      data-pressable
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
