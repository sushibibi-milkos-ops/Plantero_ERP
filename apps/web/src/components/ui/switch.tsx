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
    // okur (Thumb zaten aynı deseni kullanıyordu). Masaüstünde kök hâlâ içeriğine göre sarar (36×20/
    // 24×14) — hiçbir görsel/davranış farkı yok, yalnızca mobil hit-area büyüdü.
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
          // iOS 3 klasik ON/OFF sürgüsü: 94×27 kapsül (sm: 72×22); açıkken sol yarı yeşil "ON", kapalıyken
          // sağ yarı gri "OFF"; 39px yuvarlak parlak düğme. Görünüm globals → ios3.css `.ios-switch-track`.
          "ios-switch-track pointer-events-none flex shrink-0 items-center",
          "group-data-[size=default]/switch:h-[27px] group-data-[size=default]/switch:w-[94px] group-data-[size=sm]/switch:h-[22px] group-data-[size=sm]/switch:w-[72px]"
        )}
      >
        <span className="ios-switch-label group-data-[size=sm]/switch:text-[12px] group-data-[state=unchecked]/switch:hidden" data-side="on">
          ON
        </span>
        <span className="ios-switch-label group-data-[size=sm]/switch:text-[12px] group-data-[state=checked]/switch:hidden" data-side="off">
          OFF
        </span>
        <SwitchPrimitive.Thumb
          data-slot="switch-thumb"
          className={cn(
            "pointer-events-none relative z-[1] block ring-0 transition-transform duration-[250ms] ease-drawer group-data-[size=default]/switch:h-[25px] group-data-[size=default]/switch:w-[39px] group-data-[size=sm]/switch:h-5 group-data-[size=sm]/switch:w-[30px] group-data-[size=default]/switch:data-[state=checked]:translate-x-[53px] group-data-[size=sm]/switch:data-[state=checked]:translate-x-[40px] data-[state=unchecked]:translate-x-0"
          )}
        />
      </span>
    </SwitchPrimitive.Root>
  )
}

export { Switch }
