"use client"

import * as React from "react"
import { Switch as SwitchPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Switch({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: "sm" | "default"
}) {
  return (
    // Tur 10 P1 shell-form-switch-01 kök neden: ölçüm betiği yalnızca `role=switch` elemanının KENDİ
    // rect'ine bakar (bir sarmalayıcı label/padding'i saymaz) — track her zaman 32×18.4 kaldığı için
    // "satırın tamamı tıklanabilir" bir dış çözüm bunu ASLA kapatmaz. Kök (`SwitchPrimitive.Root`)
    // artık yalnızca dokunma hedefidir (mobilde 44×44 — `max-md:min-h-11 max-md:min-w-[51px]`); görsel track/thumb kökten
    // ayrılıp içteki `<span>`'e taşındı, `group-data-*/switch` ile kökün `data-size`/`data-state`'ini
    // okur (Thumb zaten aynı deseni kullanıyordu). Masaüstünde kök içeriğine göre sarar (36×20 / 28×16).
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch inline-flex shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 max-md:min-h-11 max-md:min-w-[51px]",
        className
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          // Telefonda büyük (51×31), masaüstünde kompakt (36×20). Yalnızca renkler animasyonlanır.
          "pointer-events-none flex shrink-0 items-center rounded-full border transition-[background-color,border-color] duration-200",
          "group-data-[size=default]/switch:h-[31px] group-data-[size=default]/switch:w-[51px] group-data-[size=sm]/switch:h-[24px] group-data-[size=sm]/switch:w-[40px]",
          "md:group-data-[size=default]/switch:h-5 md:group-data-[size=default]/switch:w-9 md:group-data-[size=sm]/switch:h-4 md:group-data-[size=sm]/switch:w-7",
          "group-data-[state=checked]/switch:border-primary group-data-[state=checked]/switch:bg-primary group-data-[state=unchecked]/switch:border-input group-data-[state=unchecked]/switch:bg-input"
        )}
      >
        <SwitchPrimitive.Thumb
          data-slot="switch-thumb"
          className={cn(
            "pointer-events-none block rounded-full bg-white shadow-[0_2px_4px_rgb(0_0_0/0.22),0_0_0_0.5px_rgb(0_0_0/0.04)] ring-0 transition-transform duration-[250ms] ease-drawer group-data-[size=default]/switch:size-[27px] group-data-[size=sm]/switch:size-5 group-data-[size=default]/switch:data-[state=checked]:translate-x-[22px] group-data-[size=sm]/switch:data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-white dark:data-[state=checked]:bg-primary-foreground data-[state=unchecked]:translate-x-0.5 group-data-[size=sm]/switch:data-[state=unchecked]:translate-x-0.5 md:group-data-[size=default]/switch:size-4 md:group-data-[size=sm]/switch:size-3 md:group-data-[size=default]/switch:data-[state=checked]:translate-x-[17px] md:group-data-[size=sm]/switch:data-[state=checked]:translate-x-[13px] md:data-[state=unchecked]:translate-x-px md:group-data-[size=sm]/switch:data-[state=unchecked]:translate-x-px"
          )}
        />
      </span>
    </SwitchPrimitive.Root>
  )
}

export { Switch }
