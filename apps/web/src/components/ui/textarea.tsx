import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-md border border-input bg-field px-3 py-2 text-base transition-[color,background-color,border-color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-field-disabled disabled:text-muted-foreground [&[readonly]]:bg-field-disabled aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
